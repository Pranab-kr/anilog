import "server-only";
import { cache } from "react";
import { cacheGet, cacheSet, hashKey, isCacheEnabled } from "@/lib/cache";
import type {
  AniListCollection,
  AniListMediaType,
  AniListSearchResult,
  AniListStatus,
  AniListStatusList,
  AniListViewer,
} from "./types";

const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const MAX_RETRIES = 3;
const MAX_RETRY_AFTER_MS = 5_000;

export class AniListError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterMs?: number,
  ) {
    super(status === 401 ? "Reconnect your AniList account in Settings and try again." : message);
    this.name = "AniListError";
  }
}

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message: string; status?: number }>;
}

export interface AniListFetchOptions {
  /** Seconds to cache this response, at both the Redis and Next.js data-cache layers. */
  revalidate?: number;
}

/**
 * Per-request memoization for public cacheable POST queries.
 * Next.js only deduplicates GET fetches automatically, so React.cache() prevents
 * parallel Server Components on the same render (e.g. Spotlight + TrendingAnimeRail)
 * from hitting AniList twice.
 */
const memoizedPublicFetch = cache(
  async (
    query: string,
    variablesJson: string,
    revalidate: number,
  ): Promise<unknown> => {
    const cacheKey = isCacheEnabled
      ? `anilist:q${hashKey(query + variablesJson)}`
      : null;

    if (cacheKey) {
      const hit = await cacheGet<unknown>(cacheKey);
      if (hit !== null) return hit;
    }

    const data = await anilistFetchUncached<unknown>(
      query,
      JSON.parse(variablesJson) as Record<string, unknown>,
      {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      { next: { revalidate } },
    );

    if (cacheKey) {
      // Awaited, not fire-and-forget, so serverless runtimes don't freeze before the write finishes.
      await cacheSet(cacheKey, data, revalidate);
    }

    return data;
  },
);

/** Low-level GraphQL request with retry/backoff on rate limiting. */
export async function anilistFetch<T>(
  query: string,
  variables: Record<string, unknown> = {},
  accessToken?: string,
  options: AniListFetchOptions = {},
): Promise<T> {
  // Never cache authenticated responses — they are per-user.
  if (!accessToken && options.revalidate !== undefined) {
    return (await memoizedPublicFetch(
      query,
      JSON.stringify(variables),
      options.revalidate,
    )) as T;
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  return anilistFetchUncached<T>(query, variables, headers, {
    cache: "no-store",
  });
}

/** The network path: retry/backoff around the actual AniList request. */
async function anilistFetchUncached<T>(
  query: string,
  variables: Record<string, unknown>,
  headers: Record<string, string>,
  cacheOption: { next: { revalidate?: number } } | { cache: "no-store" },
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(ANILIST_ENDPOINT, {
        method: "POST",
        headers,
        body: JSON.stringify({ query, variables }),
        ...cacheOption,
      });

      // Rate limited — wait (capped to avoid serverless timeouts) and retry.
      if (res.status === 429) {
        const retryAfterSec = Number(res.headers.get("Retry-After")) || 2 + attempt * 2;
        const retryAfterMs = Math.min(retryAfterSec * 1000, MAX_RETRY_AFTER_MS);
        if (attempt === MAX_RETRIES) {
          throw new AniListError("AniList rate limit exceeded", 429, retryAfterMs);
        }
        await sleep(retryAfterMs);
        continue;
      }

      if (!res.ok) {
        // 5xx is transient — retry. 4xx (other than 429) is a real error.
        if (res.status >= 500 && attempt < MAX_RETRIES) {
          await sleep(Math.min(2 ** attempt * 1000, MAX_RETRY_AFTER_MS));
          continue;
        }
        let message = `AniList request failed (${res.status})`;
        try {
          const body = (await res.json()) as GraphQLResponse<unknown>;
          if (body.errors?.[0]?.message) message = body.errors[0].message;
        } catch {
          /* ignore parse errors */
        }
        throw new AniListError(message, res.status);
      }

      const body = (await res.json()) as GraphQLResponse<T>;

      if (body.errors && body.errors.length > 0) {
        throw new AniListError(
          body.errors[0]?.message ?? "AniList GraphQL error",
          body.errors[0]?.status ?? 400,
        );
      }

      if (!body.data) {
        throw new AniListError("AniList returned no data", 500);
      }

      return body.data;
    } catch (err) {
      // Network errors are retriable.
      if (err instanceof AniListError && err.status !== 429 && err.status < 500) {
        throw err;
      }
      lastError = err;
      if (attempt < MAX_RETRIES) {
        await sleep(Math.min(2 ** attempt * 1000, MAX_RETRY_AFTER_MS));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new AniListError("AniList request failed after retries", 500);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* QUERIES & MUTATIONS — Keep selections narrow to only what the app uses. */

const MEDIA_FRAGMENT = `
  id
  mediaId
  status
  progress
  repeat
  score(format: POINT_10_DECIMAL)
  notes
  updatedAt
  startedAt { year month day }
  completedAt { year month day }
  media {
    id
    idMal
    title { romaji english native }
    type
    coverImage { large medium }
    episodes
    chapters
  }
`;

/** Viewer — identify the authenticated user (id + name). */
export async function getViewer(accessToken: string): Promise<AniListViewer> {
  const data = await anilistFetch<{ Viewer: { id: number; name: string } }>(
    `query { Viewer { id name } }`,
    {},
    accessToken,
  );
  return data.Viewer;
}

/** A user's full anime/manga list collection (public reads need no token). */
export async function getMediaListCollection(
  userId: number,
  type: AniListMediaType,
  accessToken?: string,
): Promise<AniListCollection> {
  const data = await anilistFetch<{
    MediaListCollection: { lists: AniListStatusList[] };
  }>(
    `query ($userId: Int!, $type: MediaType!) {
      MediaListCollection(userId: $userId, type: $type) {
        lists {
          status
          entries { ${MEDIA_FRAGMENT} }
        }
      }
    }`,
    { userId, type },
    accessToken,
  );

  const lists: AniListStatusList[] = (data.MediaListCollection?.lists ?? []).map(
    (l) => ({ status: l.status, entries: l.entries ?? [] }),
  );

  return { userId, lists };
}

/** Save (create or update) a media list entry. */
export async function saveMediaListEntry(
  input: {
    mediaId: number;
    status: AniListStatus;
    progress: number;
    repeat?: number;
    score?: number;
    notes?: string;
  },
  accessToken: string,
): Promise<{ id: number; updatedAt: number }> {
  if ((input.repeat ?? 0) > 1000) {
    throw new AniListError("AniList accepts at most 1,000 repeats. Lower the repeat count to sync.", 400);
  }
  if (input.notes && Array.from(input.notes).length > 6000) {
    throw new AniListError("AniList notes are limited to 6,000 characters. Shorten the notes to sync.", 400);
  }

  const data = await anilistFetch<{ SaveMediaListEntry: { id: number; updatedAt: number } }>(
    `mutation ($mediaId: Int!, $status: MediaListStatus!, $progress: Int!, $repeat: Int, $scoreRaw: Int, $notes: String) {
      SaveMediaListEntry(mediaId: $mediaId, status: $status, progress: $progress, repeat: $repeat, scoreRaw: $scoreRaw, notes: $notes) {
        id updatedAt
      }
    }`,
    {
      mediaId: input.mediaId,
      status: input.status,
      progress: input.progress,
      repeat: input.repeat ?? 0,
      // score uses the viewer's preferred scale. scoreRaw is always out of 100.
      scoreRaw: Math.round((input.score ?? 0) * 10),
      notes: input.notes ?? null,
    },
    accessToken,
  );
  return data.SaveMediaListEntry;
}

/** Delete a media list entry by its AniList entry id. */
export async function deleteMediaListEntry(
  entryId: number,
  accessToken: string,
): Promise<void> {
  const data = await anilistFetch<{ DeleteMediaListEntry: { deleted: boolean } }>(
    `mutation ($id: Int!) {
      DeleteMediaListEntry(id: $id) { deleted }
    }`,
    { id: entryId },
    accessToken,
  );
  if (!data.DeleteMediaListEntry.deleted) {
    throw new Error("AniList did not confirm deletion of the entry");
  }
}

/** Search anime/manga by title. Public — no token needed. */
export async function searchMedia(
  term: string,
  type: AniListMediaType,
  perPage = 10,
): Promise<AniListSearchResult[]> {
  const safePerPage = Math.min(25, Math.max(1, Math.trunc(perPage)));
  const data = await anilistFetch<{
    Page: { media: AniListSearchResult[] };
  }>(
    `query ($search: String!, $type: MediaType!, $perPage: Int!) {
      Page(perPage: $perPage) {
        media(search: $search, type: $type, sort: SEARCH_MATCH, isAdult: false) {
          id
          title { romaji english native }
          type
          format
          coverImage { large medium }
          episodes
          chapters
          averageScore
          seasonYear
          startDate { year }
        }
      }
    }`,
    { search: term, type, perPage: safePerPage },
  );
  return data.Page.media;
}

/** Look up a user id by username (for public-list import). Public. */
export async function getUserIdByName(
  username: string,
): Promise<number | null> {
  const data = await anilistFetch<{ User: { id: number } | null }>(
    `query ($name: String!) { User(name: $name) { id } }`,
    { name: username },
  );
  return data.User?.id ?? null;
}
