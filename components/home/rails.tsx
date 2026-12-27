import type { ExploreMediaItem } from "@/actions/explore";
import {
  getAiringSoon,
  getRecentlyAdded,
  getSeasonalAnime,
  getTrendingMedia,
} from "@/actions/explore";
import { MediaRail } from "@/components/home/media-rail";
import { Spotlight } from "@/components/home/spotlight";

/** One async server component per home rail. */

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

/** Renders a rail from a settled action result, or nothing if it failed/empty. */
function renderRail(
  {
    eyebrow,
    title,
    meta,
  }: { eyebrow: string; title: string; meta?: string },
  result: { data?: ExploreMediaItem[] },
  section: string,
  { sort, year, label }: { sort?: string; year?: number; label?: string } = {},
) {
  const params = new URLSearchParams({ section });
  if (sort) params.set("sort", sort);
  if (year) params.set("year", String(year));
  return (
    <MediaRail
      eyebrow={eyebrow}
      title={title}
      meta={meta}
      items={result.data ?? []}
      seeAllHref={`/explore?${params.toString()}`}
      seeAllLabel={label}
    />
  );
}

const SPOTLIGHT_COUNT = 10;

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
    { label: "All airing" },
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
    { year },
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
    { year },
  );
}

export async function TrendingAnimeRail() {
  const result = await getTrendingMedia("ANIME", 1, 20);
  return renderRail(
    { eyebrow: "Anime", title: "Trending now" },
    result,
    "anime-popular",
    { sort: "TRENDING_DESC" },
  );
}

export async function TrendingMangaRail() {
  const result = await getTrendingMedia("MANGA", 1, 20);
  return renderRail(
    { eyebrow: "Manga", title: "Trending now" },
    result,
    "manga-popular",
    { sort: "TRENDING_DESC" },
  );
}

export async function NewAnimeRail() {
  const result = await getRecentlyAdded("ANIME", 1, 20);
  return renderRail(
    { eyebrow: "Anime", title: "Newly added" },
    result,
    "anime-upcoming",
    { label: "Upcoming" },
  );
}

export async function NewMangaRail() {
  const result = await getRecentlyAdded("MANGA", 1, 20);
  return renderRail(
    { eyebrow: "Manga", title: "Newly added" },
    result,
    "manga-upcoming",
    { label: "Upcoming" },
  );
}
