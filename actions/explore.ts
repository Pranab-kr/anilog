"use server";

import { anilistFetch } from "@/lib/anilist/client";

/* ================================================================
   CACHE TTLs

   AniList allows ~90 req/min (currently degraded to ~30), and these are
   public reads shared by every user, so caching them at the data layer cuts
   both latency and rate-limit pressure.
   ================================================================ */

/** Charts, seasonal lists, trending — reorder slowly. */
const CATALOG_TTL = 60 * 60;
/** Airing times — should stay fresh enough for a countdown. */
const SCHEDULE_TTL = 15 * 60;
/**
 * Search. Short, because a title's metadata can change and results should feel
 * live — but non-zero, because search is the single hottest uncached path and
 * AniList's limit is ~30 req/min shared by every user. Popular terms and the
 * repeated requests a debounced input still emits collapse onto one upstream
 * call within the window.
 */
const SEARCH_TTL = 5 * 60;

/**
 * Snap a unix timestamp down to a fixed grid.
 *
 * Time-windowed queries take `now` as a GraphQL variable, and the variables are
 * part of the cache key — so a raw `Date.now()` produces a brand-new key on
 * every single request. That is a 0% hit rate *and* a slow leak of one dead key
 * per request until it expires. Bucketing makes the key stable for the length
 * of the bucket, which is what makes the TTL mean anything at all.
 */
function bucketedNow(bucketSeconds: number): number {
  const now = Math.floor(Date.now() / 1000);
  return Math.floor(now / bucketSeconds) * bucketSeconds;
}

/* ================================================================
   TYPES
   ================================================================ */

export interface ExploreMediaItem {
  id: number;
  title: { romaji: string | null; english: string | null; native: string | null };
  type: "ANIME" | "MANGA" | null;
  format: string | null;
  status: string | null;
  coverImage: { large: string | null; extraLarge: string | null };
  bannerImage: string | null;
  averageScore: number | null;
  popularity: number | null;
  episodes: number | null;
  chapters: number | null;
  season: string | null;
  seasonYear: number | null;
  genres: string[];
  nextAiringEpisode: {
    episode: number;
    airingAt: number;
    timeUntilAiring: number;
  } | null;
  startDate: { year: number | null; month: number | null; day: number | null } | null;
  endDate: { year: number | null; month: number | null; day: number | null } | null;
}

export interface AiringScheduleItem {
  id: number;
  airingAt: number;
  timeUntilAiring: number;
  episode: number;
  media: {
    id: number;
    title: { romaji: string | null; english: string | null };
    coverImage: { large: string | null };
    status: string | null;
  };
}

type SortOption =
  | "POPULARITY_DESC"
  | "SCORE_DESC"
  | "TRENDING_DESC"
  | "START_DATE"
  | "START_DATE_DESC"
  | "END_DATE";

/* ================================================================
   MEDIA FRAGMENT
   ================================================================ */

const EXPLORE_MEDIA_FRAGMENT = `
  id
  title { romaji english native }
  type
  format
  status
  coverImage { large extraLarge }
  bannerImage
  averageScore
  popularity
  episodes
  chapters
  season
  seasonYear
  genres
  nextAiringEpisode { episode airingAt timeUntilAiring }
  startDate { year month day }
  endDate { year month day }
`;

/* ================================================================
   ACTIONS
   ================================================================ */

export async function getSeasonalAnime(
  season: "WINTER" | "SPRING" | "SUMMER" | "FALL",
  year: number,
  sort: SortOption = "POPULARITY_DESC",
  page = 1,
  perPage = 30,
): Promise<{ success: boolean; data?: ExploreMediaItem[]; hasNextPage?: boolean; error?: string }> {
  try {
    const data = await anilistFetch<{
      Page: {
        pageInfo: { hasNextPage: boolean };
        media: ExploreMediaItem[];
      };
    }>(
      `query ($season: MediaSeason!, $year: Int!, $sort: [MediaSort]!, $page: Int!, $perPage: Int!) {
        Page(page: $page, perPage: $perPage) {
          pageInfo { hasNextPage }
          media(season: $season, seasonYear: $year, type: ANIME, sort: $sort, isAdult: false) {
            ${EXPLORE_MEDIA_FRAGMENT}
          }
        }
      }`,
      { season, year, sort: [sort], page, perPage },
      undefined,
      { revalidate: CATALOG_TTL },
    );
    return { success: true, data: data.Page.media, hasNextPage: data.Page.pageInfo.hasNextPage };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch seasonal anime" };
  }
}

export async function getTopMedia(
  type: "ANIME" | "MANGA",
  sort: SortOption = "SCORE_DESC",
  page = 1,
  perPage = 30,
): Promise<{ success: boolean; data?: ExploreMediaItem[]; hasNextPage?: boolean; error?: string }> {
  try {
    const data = await anilistFetch<{
      Page: { pageInfo: { hasNextPage: boolean }; media: ExploreMediaItem[] };
    }>(
      `query ($type: MediaType!, $sort: [MediaSort]!, $page: Int!, $perPage: Int!) {
        Page(page: $page, perPage: $perPage) {
          pageInfo { hasNextPage }
          media(type: $type, sort: $sort, isAdult: false) {
            ${EXPLORE_MEDIA_FRAGMENT}
          }
        }
      }`,
      { type, sort: [sort], page, perPage },
      undefined,
      { revalidate: CATALOG_TTL },
    );
    return { success: true, data: data.Page.media, hasNextPage: data.Page.pageInfo.hasNextPage };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch top media" };
  }
}

export async function getAiringAnime(
  page = 1,
  perPage = 30,
  sort: SortOption = "POPULARITY_DESC",
): Promise<{ success: boolean; data?: ExploreMediaItem[]; hasNextPage?: boolean; error?: string }> {
  try {
    const data = await anilistFetch<{
      Page: { pageInfo: { hasNextPage: boolean }; media: ExploreMediaItem[] };
    }>(
      `query ($page: Int!, $perPage: Int!, $sort: [MediaSort]!) {
        Page(page: $page, perPage: $perPage) {
          pageInfo { hasNextPage }
          media(type: ANIME, status: RELEASING, sort: $sort, isAdult: false) {
            ${EXPLORE_MEDIA_FRAGMENT}
          }
        }
      }`,
      { page, perPage, sort: [sort] },
      undefined,
      { revalidate: CATALOG_TTL },
    );
    return { success: true, data: data.Page.media, hasNextPage: data.Page.pageInfo.hasNextPage };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch airing anime" };
  }
}

export async function getUpcomingAnime(
  page = 1,
  perPage = 30,
  sort: SortOption = "POPULARITY_DESC",
): Promise<{ success: boolean; data?: ExploreMediaItem[]; hasNextPage?: boolean; error?: string }> {
  try {
    const data = await anilistFetch<{
      Page: { pageInfo: { hasNextPage: boolean }; media: ExploreMediaItem[] };
    }>(
      `query ($page: Int!, $perPage: Int!, $sort: [MediaSort]!) {
        Page(page: $page, perPage: $perPage) {
          pageInfo { hasNextPage }
          media(type: ANIME, status: NOT_YET_RELEASED, sort: $sort, isAdult: false) {
            ${EXPLORE_MEDIA_FRAGMENT}
          }
        }
      }`,
      { page, perPage, sort: [sort] },
      undefined,
      { revalidate: CATALOG_TTL },
    );
    return { success: true, data: data.Page.media, hasNextPage: data.Page.pageInfo.hasNextPage };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch upcoming anime" };
  }
}

export async function getTopMovies(
  page = 1,
  perPage = 30,
  sort: SortOption = "POPULARITY_DESC",
): Promise<{ success: boolean; data?: ExploreMediaItem[]; hasNextPage?: boolean; error?: string }> {
  try {
    const data = await anilistFetch<{
      Page: { pageInfo: { hasNextPage: boolean }; media: ExploreMediaItem[] };
    }>(
      `query ($page: Int!, $perPage: Int!, $sort: [MediaSort]!) {
        Page(page: $page, perPage: $perPage) {
          pageInfo { hasNextPage }
          media(type: ANIME, format: MOVIE, sort: $sort, isAdult: false) {
            ${EXPLORE_MEDIA_FRAGMENT}
          }
        }
      }`,
      { page, perPage, sort: [sort] },
      undefined,
      { revalidate: CATALOG_TTL },
    );
    return { success: true, data: data.Page.media, hasNextPage: data.Page.pageInfo.hasNextPage };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch top movies" };
  }
}

export async function getPublishingManga(
  page = 1,
  perPage = 30,
  sort: SortOption = "POPULARITY_DESC",
): Promise<{ success: boolean; data?: ExploreMediaItem[]; hasNextPage?: boolean; error?: string }> {
  try {
    const data = await anilistFetch<{
      Page: { pageInfo: { hasNextPage: boolean }; media: ExploreMediaItem[] };
    }>(
      `query ($page: Int!, $perPage: Int!, $sort: [MediaSort]!) {
        Page(page: $page, perPage: $perPage) {
          pageInfo { hasNextPage }
          media(type: MANGA, status: RELEASING, sort: $sort, isAdult: false) {
            ${EXPLORE_MEDIA_FRAGMENT}
          }
        }
      }`,
      { page, perPage, sort: [sort] },
      undefined,
      { revalidate: CATALOG_TTL },
    );
    return { success: true, data: data.Page.media, hasNextPage: data.Page.pageInfo.hasNextPage };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch publishing manga" };
  }
}

export async function getUpcomingManga(
  page = 1,
  perPage = 30,
  sort: SortOption = "POPULARITY_DESC",
): Promise<{ success: boolean; data?: ExploreMediaItem[]; hasNextPage?: boolean; error?: string }> {
  try {
    const data = await anilistFetch<{
      Page: { pageInfo: { hasNextPage: boolean }; media: ExploreMediaItem[] };
    }>(
      `query ($page: Int!, $perPage: Int!, $sort: [MediaSort]!) {
        Page(page: $page, perPage: $perPage) {
          pageInfo { hasNextPage }
          media(type: MANGA, status: NOT_YET_RELEASED, sort: $sort, isAdult: false) {
            ${EXPLORE_MEDIA_FRAGMENT}
          }
        }
      }`,
      { page, perPage, sort: [sort] },
      undefined,
      { revalidate: CATALOG_TTL },
    );
    return { success: true, data: data.Page.media, hasNextPage: data.Page.pageInfo.hasNextPage };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch upcoming manga" };
  }
}

/** Trending right now — AniList's own TRENDING_DESC ranking. */
export async function getTrendingMedia(
  type: "ANIME" | "MANGA",
  page = 1,
  perPage = 20,
): Promise<{ success: boolean; data?: ExploreMediaItem[]; hasNextPage?: boolean; error?: string }> {
  return getTopMedia(type, "TRENDING_DESC", page, perPage);
}

/** Newest entries in AniList's database — highest ids first. */
export async function getRecentlyAdded(
  type: "ANIME" | "MANGA",
  page = 1,
  perPage = 20,
): Promise<{ success: boolean; data?: ExploreMediaItem[]; hasNextPage?: boolean; error?: string }> {
  try {
    const data = await anilistFetch<{
      Page: { pageInfo: { hasNextPage: boolean }; media: ExploreMediaItem[] };
    }>(
      `query ($type: MediaType!, $page: Int!, $perPage: Int!) {
        Page(page: $page, perPage: $perPage) {
          pageInfo { hasNextPage }
          media(type: $type, sort: ID_DESC, isAdult: false) {
            ${EXPLORE_MEDIA_FRAGMENT}
          }
        }
      }`,
      { type, page, perPage },
      undefined,
      { revalidate: CATALOG_TTL },
    );
    return { success: true, data: data.Page.media, hasNextPage: data.Page.pageInfo.hasNextPage };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch recently added" };
  }
}

/**
 * Anime airing within the next `hours`, soonest first.
 * Sorted by AniList so the rail leads with whatever airs next.
 */
export async function getAiringSoon(
  hours = 48,
  perPage = 20,
): Promise<{ success: boolean; data?: ExploreMediaItem[]; error?: string }> {
  try {
    // Bucketed to the TTL so the window boundaries — and therefore the cache
    // key — hold still for the life of the entry.
    const now = bucketedNow(SCHEDULE_TTL);
    const data = await anilistFetch<{
      Page: { airingSchedules: Array<{ media: ExploreMediaItem | null }> };
    }>(
      `query ($from: Int!, $to: Int!, $perPage: Int!) {
        Page(page: 1, perPage: $perPage) {
          airingSchedules(airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) {
            media {
              ${EXPLORE_MEDIA_FRAGMENT}
            }
          }
        }
      }`,
      { from: now, to: now + hours * 3600, perPage },
      undefined,
      { revalidate: SCHEDULE_TTL },
    );

    // A schedule can carry adult media, and the same show can appear twice if it
    // airs more than once in the window — dedupe by media id.
    const seen = new Set<number>();
    const items: ExploreMediaItem[] = [];
    for (const schedule of data.Page.airingSchedules) {
      const item = schedule.media;
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      items.push(item);
    }

    return { success: true, data: items };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch airing soon" };
  }
}

/**
 * Weekly airing schedule — paginates all pages so we get the full week.
 * AniList caps perPage at 50, so a 200+ item week needs multiple fetches.
 */
export async function getAiringSchedule(
  weekStart: number,
  weekEnd: number,
): Promise<{ success: boolean; data?: AiringScheduleItem[]; error?: string }> {
  try {
    const all: AiringScheduleItem[] = [];
    let page = 1;
    let hasMore = true;

    while (hasMore && page <= 8) {
      const data = await anilistFetch<{
        Page: { pageInfo: { hasNextPage: boolean }; airingSchedules: AiringScheduleItem[] };
      }>(
        `query ($weekStart: Int!, $weekEnd: Int!, $page: Int!) {
          Page(page: $page, perPage: 50) {
            pageInfo { hasNextPage }
            airingSchedules(airingAt_greater: $weekStart, airingAt_lesser: $weekEnd, sort: TIME) {
              id
              airingAt
              timeUntilAiring
              episode
              media {
                id
                title { romaji english }
                coverImage { large }
                status
              }
            }
          }
        }`,
        { weekStart, weekEnd, page },
        undefined,
        { revalidate: SCHEDULE_TTL },
      );
      all.push(...data.Page.airingSchedules);
      hasMore = data.Page.pageInfo.hasNextPage;
      page++;
    }

    return { success: true, data: all };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch airing schedule" };
  }
}

/**
 * Full-text search.
 * Uses two separate queries — WITH type and WITHOUT type — to avoid GraphQL
 * treating `type: null` differently from a fully-omitted type argument.
 */
export async function exploreSearch(
  term: string,
  type?: "ANIME" | "MANGA",
  page = 1,
  perPage = 20,
): Promise<{ success: boolean; data?: ExploreMediaItem[]; hasNextPage?: boolean; error?: string }> {
  const trimmed = term.trim();
  if (!trimmed || trimmed.length < 2) return { success: true, data: [] };
  try {
    let data: { Page: { pageInfo: { hasNextPage: boolean }; media: ExploreMediaItem[] } };

    if (type) {
      // typed search — pass MediaType variable
      data = await anilistFetch<typeof data>(
        `query ($search: String!, $type: MediaType!, $page: Int!, $perPage: Int!) {
          Page(page: $page, perPage: $perPage) {
            pageInfo { hasNextPage }
            media(search: $search, type: $type, sort: SEARCH_MATCH, isAdult: false) {
              ${EXPLORE_MEDIA_FRAGMENT}
            }
          }
        }`,
        { search: trimmed, type, page, perPage },
        undefined,
        { revalidate: SEARCH_TTL },
      );
    } else {
      // untyped search — omit type argument entirely so AniList returns both
      data = await anilistFetch<typeof data>(
        `query ($search: String!, $page: Int!, $perPage: Int!) {
          Page(page: $page, perPage: $perPage) {
            pageInfo { hasNextPage }
            media(search: $search, sort: SEARCH_MATCH, isAdult: false) {
              ${EXPLORE_MEDIA_FRAGMENT}
            }
          }
        }`,
        { search: trimmed, page, perPage },
        undefined,
        { revalidate: SEARCH_TTL },
      );
    }

    return {
      success: true,
      data: data.Page.media,
      hasNextPage: data.Page.pageInfo.hasNextPage,
    };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Search failed" };
  }
}
