import type { ExploreMediaItem } from "@/actions/explore";
import {
  getAiringSoon,
  getRecentlyAdded,
  getSeasonalAnime,
  getTrendingMedia,
} from "@/actions/explore";
import { MediaRail } from "@/components/home/media-rail";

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
  title: string,
  result: { data?: ExploreMediaItem[] },
  section: string,
) {
  return (
    <MediaRail
      title={title}
      items={result.data ?? []}
      seeAllHref={exploreHref(section)}
    />
  );
}

export async function AiringSoonRail() {
  return renderRail("Airing Soon", await getAiringSoon(48, 20), "anime-airing");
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
    seasonLabel(season, year),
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
  return renderRail("Next Season", result, `anime-${season.toLowerCase()}`);
}

export async function TrendingAnimeRail() {
  const result = await getTrendingMedia("ANIME", 1, 20);
  return renderRail("Trending Now", result, "anime-popular");
}

export async function TrendingMangaRail() {
  const result = await getTrendingMedia("MANGA", 1, 20);
  return renderRail("Trending Manga", result, "manga-popular");
}

export async function NewAnimeRail() {
  const result = await getRecentlyAdded("ANIME", 1, 20);
  return renderRail("Newly Added Anime", result, "anime-upcoming");
}

export async function NewMangaRail() {
  const result = await getRecentlyAdded("MANGA", 1, 20);
  return renderRail("Newly Added Manga", result, "manga-upcoming");
}
