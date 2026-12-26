"use server";

import { anilistFetch } from "@/lib/anilist/client";

/* Cache TTLs — AniList allows ~90 req/min (can degrade), and these are public reads shared across users. */

/** Charts, seasonal lists, trending — reorder slowly. */
const CATALOG_TTL = 60 * 60;
/** Airing times — should stay fresh enough for a countdown. */
const SCHEDULE_TTL = 15 * 60;
/** Search. */
const SEARCH_TTL = 5 * 60;

const MAX_PER_PAGE = 50;
const MAX_PAGE = 500;
const MAX_SCHEDULE_SPAN_SECONDS = 14 * 24 * 3600;

function clampPage(page: number): number {
  return Math.min(MAX_PAGE, Math.max(1, Math.trunc(page) || 1));
}

function clampPerPage(perPage: number): number {
  return Math.min(MAX_PER_PAGE, Math.max(1, Math.trunc(perPage) || 20));
}

/** Snap a unix timestamp down to a fixed grid. */
function bucketedNow(bucketSeconds: number): number {
  const now = Math.floor(Date.now() / 1000);
  return Math.floor(now / bucketSeconds) * bucketSeconds;
}

// TYPES

export interface ExploreMediaItem {
  id: number;
  isAdult?: boolean | null;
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
    isAdult?: boolean | null;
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

// MEDIA FRAGMENT

const EXPLORE_MEDIA_FRAGMENT = `
  id
  isAdult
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

// ACTIONS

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
      { season, year, sort: [sort], page: clampPage(page), perPage: clampPerPage(perPage) },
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
      { type, sort: [sort], page: clampPage(page), perPage: clampPerPage(perPage) },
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
      { page: clampPage(page), perPage: clampPerPage(perPage), sort: [sort] },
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
      { page: clampPage(page), perPage: clampPerPage(perPage), sort: [sort] },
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
      { page: clampPage(page), perPage: clampPerPage(perPage), sort: [sort] },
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
      { page: clampPage(page), perPage: clampPerPage(perPage), sort: [sort] },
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
      { page: clampPage(page), perPage: clampPerPage(perPage), sort: [sort] },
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
      { type, page: clampPage(page), perPage: clampPerPage(perPage) },
      undefined,
      { revalidate: CATALOG_TTL },
    );
    return { success: true, data: data.Page.media, hasNextPage: data.Page.pageInfo.hasNextPage };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch recently added" };
  }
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
      { from: now, to: now + safeHours * 3600, perPage: safePerPage },
      undefined,
      { revalidate: SCHEDULE_TTL },
    );

    // A schedule can carry adult media, and the same show can appear twice if it
    // airs more than once in the window — filter adult titles and dedupe by media id.
    const seen = new Set<number>();
    const items: ExploreMediaItem[] = [];
    for (const schedule of data.Page.airingSchedules) {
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
                isAdult
                title { romaji english }
                coverImage { large }
                status
              }
            }
          }
        }`,
        { weekStart: start, weekEnd: end, page },
        undefined,
        { revalidate: SCHEDULE_TTL },
      );
      all.push(
        ...data.Page.airingSchedules.filter((entry) => !entry.media?.isAdult),
      );
      hasMore = data.Page.pageInfo.hasNextPage;
      page++;
    }

    return { success: true, data: all };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to fetch airing schedule" };
  }
}

/** Full-text search. */
export async function exploreSearch(
  term: string,
  type?: "ANIME" | "MANGA",
  page = 1,
  perPage = 20,
): Promise<{ success: boolean; data?: ExploreMediaItem[]; hasNextPage?: boolean; error?: string }> {
  const trimmed = term.trim();
  if (!trimmed || trimmed.length < 2) return { success: true, data: [] };
  try {
    const safePage = clampPage(page);
    const safePerPage = clampPerPage(perPage);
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
        { search: trimmed, type, page: safePage, perPage: safePerPage },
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
        { search: trimmed, page: safePage, perPage: safePerPage },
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
