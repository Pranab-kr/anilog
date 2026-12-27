"use server";

import { anilistFetch } from "@/lib/anilist/client";

/* Cache TTLs — AniList allows ~90 req/min (can degrade), and these are public reads shared across users. */

/** Charts, seasonal lists, trending — reorder slowly. */
const CATALOG_TTL = 60 * 60;
/** Airing times — should stay fresh enough for a countdown. */
const SCHEDULE_TTL = 15 * 60;
const SEARCH_TTL = 5 * 60;

const MAX_PER_PAGE = 50;
const MAX_RESULTS = 5_000;
const MAX_SCHEDULE_SPAN_SECONDS = 14 * 24 * 3600;

function clampPerPage(perPage: number): number {
  return Math.min(MAX_PER_PAGE, Math.max(1, Math.trunc(perPage) || 20));
}

/** Snap a unix timestamp down to a fixed grid. */
function bucketedNow(bucketSeconds: number): number {
  const now = Math.floor(Date.now() / 1000);
  return Math.floor(now / bucketSeconds) * bucketSeconds;
}

export interface ExploreMediaItem {
  id: number;
  isAdult?: boolean | null;
  title: { romaji: string | null; english: string | null; native: string | null };
  type: "ANIME" | "MANGA" | null;
  format: string | null;
  coverImage: { large: string | null; extraLarge: string | null };
  bannerImage: string | null;
  averageScore: number | null;
  episodes: number | null;
  chapters: number | null;
  seasonYear: number | null;
  genres: string[];
  nextAiringEpisode: {
    episode: number;
    airingAt: number;
  } | null;
  startDate: { year: number | null; month: number | null; day: number | null } | null;
}

export interface AiringScheduleItem {
  id: number;
  airingAt: number;
  episode: number;
  media: {
    id: number;
    isAdult?: boolean | null;
    title: { romaji: string | null; english: string | null };
    coverImage: { large: string | null };
  };
}

type ScheduleResponse = Omit<AiringScheduleItem, "media"> & {
  media: AiringScheduleItem["media"] | null;
};

type SortOption =
  | "POPULARITY_DESC"
  | "SCORE_DESC"
  | "TRENDING_DESC"
  | "START_DATE"
  | "START_DATE_DESC"
  | "END_DATE";

const EXPLORE_MEDIA_FRAGMENT = `
  id
  isAdult
  title { romaji english native }
  type
  format
  coverImage { large extraLarge }
  bannerImage
  averageScore
  episodes
  chapters
  seasonYear
  genres
  nextAiringEpisode { episode airingAt }
  startDate { year month day }
`;

type CatalogResult = {
  success: boolean;
  data?: ExploreMediaItem[];
  hasNextPage?: boolean;
  error?: string;
};

async function fetchCatalogPage(
  page: number,
  perPage: number,
  query: string,
  variables: Record<string, unknown>,
  fallback: string,
  revalidate = CATALOG_TTL,
): Promise<CatalogResult> {
  const safePage = Math.max(1, Math.trunc(page) || 1);
  const safePerPage = clampPerPage(perPage);
  // AniList limits page × perPage. Never clamp to a page we already appended.
  const lastPage = Math.floor(MAX_RESULTS / safePerPage);
  if (safePage > lastPage) return { success: true, data: [], hasNextPage: false };

  try {
    const { Page } = await anilistFetch<{
      Page: { pageInfo: { hasNextPage: boolean }; media: ExploreMediaItem[] };
    }>(
      query,
      { ...variables, page: safePage, perPage: safePerPage },
      undefined,
      { revalidate },
    );
    return {
      success: true,
      data: Page.media,
      hasNextPage: safePage < lastPage && Page.pageInfo.hasNextPage,
    };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : fallback };
  }
}

export async function getSeasonalAnime(
  season: "WINTER" | "SPRING" | "SUMMER" | "FALL",
  year: number,
  sort: SortOption = "POPULARITY_DESC",
  page = 1,
  perPage = 30,
) {
  return fetchCatalogPage(
    page,
    perPage,
    `query ($season: MediaSeason!, $year: Int!, $sort: [MediaSort]!, $page: Int!, $perPage: Int!) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { hasNextPage }
        media(season: $season, seasonYear: $year, type: ANIME, sort: $sort, isAdult: false) {
          ${EXPLORE_MEDIA_FRAGMENT}
        }
      }
    }`,
    { season, year, sort: [sort] },
    "Failed to fetch seasonal anime",
  );
}

export async function getTopMedia(
  type: "ANIME" | "MANGA",
  sort: SortOption = "SCORE_DESC",
  page = 1,
  perPage = 30,
) {
  return fetchCatalogPage(
    page,
    perPage,
    `query ($type: MediaType!, $sort: [MediaSort]!, $page: Int!, $perPage: Int!) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { hasNextPage }
        media(type: $type, sort: $sort, isAdult: false) {
          ${EXPLORE_MEDIA_FRAGMENT}
        }
      }
    }`,
    { type, sort: [sort] },
    "Failed to fetch top media",
  );
}

const filters = {
  "airing anime": "type: ANIME, status: RELEASING",
  "upcoming anime": "type: ANIME, status: NOT_YET_RELEASED",
  "top movies": "type: ANIME, format: MOVIE",
  "publishing manga": "type: MANGA, status: RELEASING",
  "upcoming manga": "type: MANGA, status: NOT_YET_RELEASED",
};

function getFilteredMedia(list: keyof typeof filters, page: number, perPage: number, sort: SortOption) {
  return fetchCatalogPage(
    page,
    perPage,
    `query ($page: Int!, $perPage: Int!, $sort: [MediaSort]!) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { hasNextPage }
        media(${filters[list]}, sort: $sort, isAdult: false) {
          ${EXPLORE_MEDIA_FRAGMENT}
        }
      }
    }`,
    { sort: [sort] },
    `Failed to fetch ${list}`,
  );
}

export async function getAiringAnime(
  page = 1,
  perPage = 30,
  sort: SortOption = "POPULARITY_DESC",
) {
  return getFilteredMedia("airing anime", page, perPage, sort);
}

export async function getUpcomingAnime(
  page = 1,
  perPage = 30,
  sort: SortOption = "POPULARITY_DESC",
) {
  return getFilteredMedia("upcoming anime", page, perPage, sort);
}

export async function getTopMovies(
  page = 1,
  perPage = 30,
  sort: SortOption = "POPULARITY_DESC",
) {
  return getFilteredMedia("top movies", page, perPage, sort);
}

export async function getPublishingManga(
  page = 1,
  perPage = 30,
  sort: SortOption = "POPULARITY_DESC",
) {
  return getFilteredMedia("publishing manga", page, perPage, sort);
}

export async function getUpcomingManga(
  page = 1,
  perPage = 30,
  sort: SortOption = "POPULARITY_DESC",
) {
  return getFilteredMedia("upcoming manga", page, perPage, sort);
}

export async function getTrendingMedia(type: "ANIME" | "MANGA", page = 1, perPage = 20) {
  return getTopMedia(type, "TRENDING_DESC", page, perPage);
}

export async function getRecentlyAdded(type: "ANIME" | "MANGA", page = 1, perPage = 20) {
  return fetchCatalogPage(
    page,
    perPage,
    `query ($type: MediaType!, $page: Int!, $perPage: Int!) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { hasNextPage }
        media(type: $type, sort: ID_DESC, isAdult: false) {
          ${EXPLORE_MEDIA_FRAGMENT}
        }
      }
    }`,
    { type },
    "Failed to fetch recently added",
  );
}

/** Anime airing within the next hours, soonest first. */
export async function getAiringSoon(
  hours = 48,
  perPage = 20,
): Promise<{ success: boolean; data?: ExploreMediaItem[]; error?: string }> {
  try {
    const safeHours = Math.min(168, Math.max(1, Math.trunc(hours) || 48));
    const safePerPage = clampPerPage(perPage);
    // Bucketed to the TTL so the window boundaries — and therefore the cache
    // key — hold still for the life of the entry.
    const now = bucketedNow(SCHEDULE_TTL);
    const data = await anilistFetch<{
      Page: { airingSchedules: Array<{ airingAt: number; media: ExploreMediaItem | null } | null> };
    }>(
      `query ($from: Int!, $to: Int!, $perPage: Int!) {
        Page(page: 1, perPage: $perPage) {
          airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) {
            airingAt
            media {
              ${EXPLORE_MEDIA_FRAGMENT}
            }
          }
        }
      }`,
      { from: now, to: now + safeHours * 3600, perPage: safePerPage },
      undefined,
      { revalidate: SCHEDULE_TTL },
    );

    // A schedule can carry adult media, and the same show can appear twice if it
    // airs more than once in the window — filter adult titles and dedupe by media id.
    const seen = new Set<number>();
    const items: ExploreMediaItem[] = [];
    const current = Math.floor(Date.now() / 1000);
    for (const schedule of data.Page.airingSchedules) {
      if (!schedule || schedule.airingAt <= current) continue;
      const item = schedule.media;
      if (!item || item.isAdult || seen.has(item.id)) continue;
      seen.add(item.id);
      items.push(item);
    }

    return { success: true, data: items };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch airing soon" };
  }
}

/** Weekly airing schedule — paginates up to 8 pages so we get the full week. */
export async function getAiringSchedule(
  weekStart: number,
  weekEnd: number,
): Promise<{ success: boolean; data?: AiringScheduleItem[]; error?: string }> {
  try {
    const start = Math.trunc(weekStart);
    const end = Math.min(Math.trunc(weekEnd), start + MAX_SCHEDULE_SPAN_SECONDS);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      return { success: true, data: [] };
    }

    const all: AiringScheduleItem[] = [];
    let page = 1;
    let hasMore = true;

    while (hasMore && page <= 8) {
      const data = await anilistFetch<{
        Page: { pageInfo: { hasNextPage: boolean }; airingSchedules: (ScheduleResponse | null)[] };
      }>(
        `query ($weekStart: Int!, $weekEnd: Int!, $page: Int!) {
          Page(page: $page, perPage: 50) {
            pageInfo { hasNextPage }
            airingSchedules(airingAt_greater: $weekStart, airingAt_lesser: $weekEnd, sort: TIME) {
              id
              airingAt
              episode
              media {
                id
                isAdult
                title { romaji english }
                coverImage { large }
              }
            }
          }
        }`,
        // AniList uses strict comparisons, so include the first second of Sunday.
        { weekStart: start - 1, weekEnd: end, page },
        undefined,
        { revalidate: SCHEDULE_TTL },
      );
      all.push(
        ...data.Page.airingSchedules.filter(
          (entry): entry is AiringScheduleItem =>
            !!entry?.media && !entry.media.isAdult && entry.airingAt >= start && entry.airingAt < end,
        ),
      );
      hasMore = data.Page.pageInfo.hasNextPage;
      page++;
    }

    return { success: true, data: all };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch airing schedule" };
  }
}

export async function exploreSearch(
  term: string,
  type?: "ANIME" | "MANGA",
  page = 1,
  perPage = 20,
): Promise<CatalogResult> {
  const search = term.trim();
  if (search.length < 2) return { success: true, data: [] };
  return fetchCatalogPage(
    page,
    perPage,
    `query ($search: String!, ${type ? "$type: MediaType!, " : ""}$page: Int!, $perPage: Int!) {
      Page(page: $page, perPage: $perPage) {
        pageInfo { hasNextPage }
        media(search: $search, ${type ? "type: $type, " : ""}sort: SEARCH_MATCH, isAdult: false) {
          ${EXPLORE_MEDIA_FRAGMENT}
        }
      }
    }`,
    type ? { search, type } : { search },
    "Search failed",
    SEARCH_TTL,
  );
}
