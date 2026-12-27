import { afterEach, describe, expect, it, vi } from "vitest";
import {
  exploreSearch,
  getAiringAnime,
  getAiringSchedule,
  getAiringSoon,
  getPublishingManga,
  getTopMedia,
  getTopMovies,
  getUpcomingAnime,
  getUpcomingManga,
} from "@/actions/explore";
import { formatAiringCountdown } from "@/components/explore/airing-countdown";
import { nextSeasonOf, NextSeasonRail } from "@/components/home/rails";

const { fetchAniList } = vi.hoisted(() => ({ fetchAniList: vi.fn() }));
vi.mock("@/lib/anilist/client", () => ({ anilistFetch: fetchAniList }));
vi.mock("@/components/home/media-rail", () => ({ MediaRail: () => null }));
vi.mock("@/components/home/spotlight", () => ({ Spotlight: () => null }));

afterEach(() => {
  fetchAniList.mockReset();
  vi.useRealTimers();
});

describe("Explore schedules", () => {
  it("includes Sunday midnight and excludes the next week across a daylight saving change", async () => {
    const start = Date.parse("2026-03-08T00:00:00-05:00") / 1000;
    const end = Date.parse("2026-03-15T00:00:00-04:00") / 1000;
    const opening = { airingAt: start, media: { id: 1 } };
    const closing = { airingAt: end - 1, media: { id: 2 } };
    fetchAniList.mockResolvedValueOnce({
      Page: {
        pageInfo: { hasNextPage: true },
        airingSchedules: [
          { airingAt: start - 1, media: { id: 3 } },
          opening,
          null,
          { airingAt: start + 1, media: null },
          { airingAt: start + 2, media: { id: 4, isAdult: true } },
        ],
      },
    }).mockResolvedValueOnce({
      Page: {
        pageInfo: { hasNextPage: false },
        airingSchedules: [closing, { airingAt: end, media: { id: 5 } }],
      },
    });

    expect(await getAiringSchedule(start, end)).toEqual({ success: true, data: [opening, closing] });
    expect(fetchAniList.mock.calls.map((call) => call[1])).toEqual([
      { weekStart: start - 1, weekEnd: end, page: 1 },
      { weekStart: start - 1, weekEnd: end, page: 2 },
    ]);
  });

  it("filters already aired entries from cached schedules before deduplicating", async () => {
    vi.useFakeTimers();
    const now = 1_800_000_200;
    vi.setSystemTime(now * 1000);
    fetchAniList.mockResolvedValueOnce({
      Page: {
        airingSchedules: [
          null,
          { airingAt: now - 1, media: { id: 1 } },
          { airingAt: now, media: { id: 2 } },
          { airingAt: now + 1, media: null },
          { airingAt: now + 2, media: { id: 2 } },
          { airingAt: now + 3, media: { id: 2 } },
        ],
      },
    });
    expect(await getAiringSoon()).toEqual({ success: true, data: [{ id: 2 }] });
  });

  it("distinguishes imminent episodes from ones already aired", () => {
    expect(formatAiringCountdown(60)).toBe("in 1m");
    expect(formatAiringCountdown(1)).toBe("in <1m");
    expect(formatAiringCountdown(0)).toBe("aired");
    expect(formatAiringCountdown(-60)).toBe("aired");
  });
});

it("links an autumn viewer to the same winter year that Home queried", async () => {
  fetchAniList.mockResolvedValueOnce({ Page: { media: [{ id: 1 }], pageInfo: { hasNextPage: false } } });
  const rail = await NextSeasonRail(nextSeasonOf(new Date(2026, 11, 20)));
  expect(fetchAniList.mock.calls[0][1]).toMatchObject({ season: "WINTER", year: 2027 });
  expect(rail.props.seeAllHref).toBe("/explore?section=anime-winter&year=2027");
});

describe("Explore catalog", () => {
  it.each([18, 20, 30, 50])("stops before exceeding 5,000 results at %i per page", async (size) => {
    const last = Math.floor(5000 / size);
    fetchAniList.mockResolvedValue({ Page: { media: [{ id: 4 }], pageInfo: { hasNextPage: true } } });
    const load = (page: number) => getTopMedia("ANIME", "SCORE_DESC", page, size);
    expect((await load(last - 1)).hasNextPage).toBe(true);
    expect(await load(last)).toEqual({ success: true, data: [{ id: 4 }], hasNextPage: false });
    expect(await load(last + 1)).toEqual({ success: true, data: [], hasNextPage: false });
    expect(fetchAniList).toHaveBeenCalledTimes(2);
  });

  it.each([
    { load: getAiringAnime, filter: "type: ANIME, status: RELEASING" },
    { load: getUpcomingAnime, filter: "type: ANIME, status: NOT_YET_RELEASED" },
    { load: getTopMovies, filter: "type: ANIME, format: MOVIE" },
    { load: getPublishingManga, filter: "type: MANGA, status: RELEASING" },
    { load: getUpcomingManga, filter: "type: MANGA, status: NOT_YET_RELEASED" },
  ])("preserves the list filter $filter", async ({ load, filter }) => {
    fetchAniList.mockResolvedValue({ Page: { media: [], pageInfo: { hasNextPage: false } } });
    await load(3, 18, "TRENDING_DESC");
    const [query, variables] = fetchAniList.mock.calls[0];
    expect(query).toContain(filter);
    expect(query).toContain("isAdult: false");
    expect(variables).toEqual({ sort: ["TRENDING_DESC"], page: 3, perPage: 18 });
  });

  it("omits the type filter in mixed search and sends a variable in manga search", async () => {
    fetchAniList.mockResolvedValue({ Page: { media: [], pageInfo: { hasNextPage: false } } });
    await exploreSearch(" Space ");
    await exploreSearch("Space", "MANGA");
    const [[mixed, mixedVars], [manga, mangaVars]] = fetchAniList.mock.calls;
    expect(mixed).not.toContain("$type");
    expect(mixedVars).toEqual({ search: "Space", page: 1, perPage: 20 });
    expect(manga).toContain("type: $type");
    expect(mangaVars).toEqual({ ...mixedVars, type: "MANGA" });
  });
});
