"use client";

import { useState, useEffect, useCallback } from "react";
import { Snowflake, Flower2, Sun, CloudRain } from "lucide-react";
import {
  SortDrawer,
  SortTriggerButton,
  type SortOptionItem,
} from "@/components/explore/sort-drawer";
import { cn } from "@/lib/utils";
import { YearStrip } from "@/components/explore/year-strip";
import { getSeasonalAnime } from "@/actions/explore";
import type { ExploreMediaItem } from "@/actions/explore";
import { ExploreMediaGrid } from "./explore-media-grid";
import { AddMediaModal } from "@/components/add-media-modal";
import { SectionHeader } from "@/components/section-header";

type Season = "WINTER" | "SPRING" | "SUMMER" | "FALL";
type SortOption = "POPULARITY_DESC" | "SCORE_DESC" | "START_DATE" | "END_DATE";

interface SeasonIcon {
  icon: React.ReactNode;
  label: string;
  value: Season;
  color: string;
}

/*
 * Season tints come from the theme's status hues rather than stock Tailwind
 * (`text-blue-400`, `text-pink-400`, `text-yellow-400`, `text-orange-400`).
 * The four are still visibly distinct from one another — that's all this needs
 * to do — but on gruvbox they're now gruvbox colours instead of four imports
 * from a palette the rest of the screen doesn't use.
 */
const SEASON_ICONS: SeasonIcon[] = [
  { icon: <Snowflake className="size-5" />, label: "Winter", value: "WINTER", color: "text-status-watching" },
  { icon: <Flower2 className="size-5" />, label: "Spring", value: "SPRING", color: "text-status-rewatching" },
  { icon: <Sun className="size-5" />, label: "Summer", value: "SUMMER", color: "text-status-paused" },
  { icon: <CloudRain className="size-5" />, label: "Fall", value: "FALL", color: "text-status-plan" },
];

export const SEASON_SORT_OPTIONS: SortOptionItem<SortOption>[] = [
  { label: "Popularity", value: "POPULARITY_DESC" },
  { label: "Score", value: "SCORE_DESC" },
  { label: "Start date", value: "START_DATE" },
  { label: "End date", value: "END_DATE" },
];

function getCurrentSeason(): Season {
  const month = new Date().getMonth() + 1;
  if (month >= 1 && month <= 3) return "WINTER";
  if (month >= 4 && month <= 6) return "SPRING";
  if (month >= 7 && month <= 9) return "SUMMER";
  return "FALL";
}

const START_YEAR = 1990;

export function SeasonBrowser({ initialSeason }: { initialSeason?: Season } = {}) {
  const currentYear = new Date().getFullYear();
  // Build descending list from currentYear+2 down to START_YEAR
  const years: number[] = [];
  for (let y = currentYear + 2; y >= START_YEAR; y--) years.push(y);

  const [season, setSeason] = useState<Season>(initialSeason ?? getCurrentSeason());
  const [year, setYear] = useState(currentYear);
  const [sort, setSort] = useState<SortOption>("POPULARITY_DESC");
  const [filterOpen, setFilterOpen] = useState(false);

  const [items, setItems] = useState<ExploreMediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [page, setPage] = useState(1);

  // selected item for quick-add
  const [selectedItem, setSelectedItem] = useState<ExploreMediaItem | null>(null);

  const fetchData = useCallback(
    async (newPage = 1, append = false) => {
      setIsLoading(true);
      if (!append) setError(null);
      const res = await getSeasonalAnime(season, year, sort, newPage);
      setIsLoading(false);
      if (res.success && res.data) {
        setItems((prev) => (append ? [...prev, ...res.data!] : res.data!));
        setHasNextPage(res.hasNextPage ?? false);
        setPage(newPage);
      } else {
        setError(res.error ?? "Failed to load");
      }
    },
    [season, year, sort],
  );

  useEffect(() => {
    setItems([]);
    setPage(1);
    fetchData(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [season, year, sort]);

  const selectedSeasonObj = SEASON_ICONS.find((s) => s.value === season)!;

  return (
    <div className="space-y-5">
      {/* Header */}
      <SectionHeader
        eyebrow="Season"
        title={`${selectedSeasonObj.label} ${year}`}
        size="lg"
        className="border-b border-hairline pb-4"
        actions={
          <SortTriggerButton
            onClick={() => setFilterOpen(true)}
            label={
              SEASON_SORT_OPTIONS.find((o) => o.value === sort)?.label ?? "Sort"
            }
          />
        }
      />

      {/* Year strip */}
      <YearStrip years={years} value={year} onChange={setYear} />

      {/* Season icon strip */}
      <div className="flex gap-2">
        {SEASON_ICONS.map((s) => (
          <button
            key={s.value}
            onClick={() => setSeason(s.value)}
            aria-pressed={season === s.value}
            className={cn(
              "focus-ring flex flex-1 flex-col items-center gap-1.5 rounded-xl border py-2.5 text-meta font-medium",
              "transition-[background-color,border-color,color,box-shadow] duration-150 ease-[var(--ease-out-snap)]",
              season === s.value
                ? "border-primary/40 bg-primary/10 text-foreground shadow-[0_1px_2px_-1px_rgb(0_0_0/0.2)]"
                : "border-hairline text-muted-foreground hover:border-hairline-strong hover:bg-foreground/[0.04] hover:text-foreground",
            )}
          >
            <span className={s.color}>{s.icon}</span>
            {s.label}
          </button>
        ))}
      </div>

      {/* Grid */}
      <ExploreMediaGrid
        items={items}
        isLoading={isLoading}
        error={error}
        hasNextPage={hasNextPage}
        page={page}
        onLoadMore={() => fetchData(page + 1, true)}
        onGoToPage={(p) => fetchData(p, false)}
        onAddToList={setSelectedItem}
      />

      {/* Sort drawer */}
      <SortDrawer
        open={filterOpen}
        onOpenChange={setFilterOpen}
        options={SEASON_SORT_OPTIONS}
        value={sort}
        onChange={setSort}
      />

      {/* Quick-add modal */}
      {selectedItem && (
        <AddMediaModal
          open={!!selectedItem}
          onOpenChange={(open) => { if (!open) setSelectedItem(null); }}
          defaultType={selectedItem.type === "MANGA" ? "manga" : "anime"}
          prefillAnilistId={selectedItem.id}
          prefillTitle={selectedItem.title.english ?? selectedItem.title.romaji ?? ""}
          prefillCover={selectedItem.coverImage.extraLarge ?? selectedItem.coverImage.large ?? undefined}
          prefillEpisodes={selectedItem.episodes ?? selectedItem.chapters ?? undefined}
        />
      )}
    </div>
  );
}
