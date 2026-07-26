import type { ExploreMediaItem } from "@/actions/explore";
import {
  getAiringSoon,
  getRecentlyAdded,
  getSeasonalAnime,
  getTrendingMedia,
} from "@/actions/explore";
import { MediaRail } from "@/components/home/media-rail";
import { Spotlight } from "@/components/home/spotlight";

/**
 * One async server component per home rail.
 *
 * Each is rendered inside its own `<Suspense>` in `app/home/page.tsx`, so Next
 * streams them independently — the shell and header paint immediately and each
 * rail pops in as its AniList call resolves, instead of every rail waiting on
 * the slowest one (the old single `Promise.all`).
 *
 * Failure is per-rail: the explore actions return `{success,data}` rather than
 * throwing, and `MediaRail` renders nothing for an empty list, so one
 * rate-limited call drops one rail rather than blanking the page.
 */

type Season = "WINTER" | "SPRING" | "SUMMER" | "FALL";

const SEASON_ORDER: Season[] = ["WINTER", "SPRING", "SUMMER", "FALL"];

export function seasonOf(date: Date): Season {
  return SEASON_ORDER[Math.floor(date.getMonth() / 3)];
}

export function nextSeasonOf(date: Date): { season: Season; year: number } {
  const index = Math.floor(date.getMonth() / 3);
  return index === 3
    ? { season: "WINTER", year: date.getFullYear() + 1 }
    : { season: SEASON_ORDER[index + 1], year: date.getFullYear() };
}

export function seasonLabel(season: Season, year: number) {
  return `${season.charAt(0)}${season.slice(1).toLowerCase()} ${year}`;
}

const exploreHref = (section: string) => `/explore?section=${section}`;

/** Renders a rail from a settled action result, or nothing if it failed/empty. */
function renderRail(
  {
    eyebrow,
    title,
    meta,
  }: { eyebrow: string; title: string; meta?: string },
  result: { data?: ExploreMediaItem[] },
  section: string,
) {
  return (
    <MediaRail
      eyebrow={eyebrow}
      title={title}
      meta={meta}
      items={result.data ?? []}
      seeAllHref={exploreHref(section)}
    />
  );
}

/**
 * How many titles the hero cycles through.
 *
 * Four, not "all of them": every backdrop is mounted up front so the
 * cross-fades never wait on a download (see the note in `spotlight.tsx`), and
 * banners are wide images. Four is enough that the slot feels alive on a repeat
 * visit without turning the top of the page into a megabyte of artwork.
 */
const SPOTLIGHT_COUNT = 4;

/**
 * The page's opening beat.
 *
 * Prefers entries that actually have a `bannerImage` — AniList leaves it null
 * often enough that taking the first four outright would land several on the
 * blurred-cover fallback, and the banner is most of what makes the section read
 * as a hero. Falls back to whatever came back if none have one, so a thin
 * response degrades to the old look rather than to nothing.
 *
 * Asks for the same `(ANIME, 1, 20)` page as `TrendingAnimeRail` on purpose:
 * identical arguments mean an identical cache key, so the two share one
 * upstream AniList call instead of spending two of a ~30/min budget. Changing
 * this page size silently un-shares them.
 */
export async function SpotlightSection() {
  const result = await getTrendingMedia("ANIME", 1, 20);
  const all = result.data ?? [];
  if (all.length === 0) return null;

  const withBanner = all.filter((item) => item.bannerImage);
  const picks = (withBanner.length > 0 ? withBanner : all).slice(
    0,
    SPOTLIGHT_COUNT,
  );

  return <Spotlight items={picks} />;
}

export async function AiringSoonRail() {
  return renderRail(
    { eyebrow: "Schedule", title: "Airing soon", meta: "Next 48 hours" },
    await getAiringSoon(48, 20),
    "anime-airing",
  );
}

export async function ThisSeasonRail({
  season,
  year,
}: {
  season: Season;
  year: number;
}) {
  const result = await getSeasonalAnime(season, year, "POPULARITY_DESC", 1, 20);
  return renderRail(
    {
      eyebrow: "Season",
      title: "This season",
      meta: seasonLabel(season, year),
    },
    result,
    `anime-${season.toLowerCase()}`,
  );
}

export async function NextSeasonRail({
  season,
  year,
}: {
  season: Season;
  year: number;
}) {
  const result = await getSeasonalAnime(season, year, "POPULARITY_DESC", 1, 20);
  return renderRail(
    {
      eyebrow: "Season",
      title: "Next season",
      meta: seasonLabel(season, year),
    },
    result,
    `anime-${season.toLowerCase()}`,
  );
}

export async function TrendingAnimeRail() {
  const result = await getTrendingMedia("ANIME", 1, 20);
  return renderRail(
    { eyebrow: "Anime", title: "Trending now" },
    result,
    "anime-popular",
  );
}

export async function TrendingMangaRail() {
  const result = await getTrendingMedia("MANGA", 1, 20);
  return renderRail(
    { eyebrow: "Manga", title: "Trending now" },
    result,
    "manga-popular",
  );
}

export async function NewAnimeRail() {
  const result = await getRecentlyAdded("ANIME", 1, 20);
  return renderRail(
    { eyebrow: "Anime", title: "Newly added" },
    result,
    "anime-upcoming",
  );
}

export async function NewMangaRail() {
  const result = await getRecentlyAdded("MANGA", 1, 20);
  return renderRail(
    { eyebrow: "Manga", title: "Newly added" },
    result,
    "manga-upcoming",
  );
}
