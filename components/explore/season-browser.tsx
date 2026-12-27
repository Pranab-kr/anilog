"use client";

import { useState, useMemo } from "react";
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
import { PagedMediaGrid } from "./paged-media-grid";
import { CatalogEntryModal } from "@/components/explore/catalog-entry-modal";
import { SectionHeader } from "@/components/section-header";
import { useMobileBreakpoint } from "@/hooks/use-mobile";

type Season = "WINTER" | "SPRING" | "SUMMER" | "FALL";
type SortOption = "POPULARITY_DESC" | "SCORE_DESC" | "START_DATE" | "END_DATE";

interface SeasonIcon {
  icon: React.ReactNode;
  label: string;
  value: Season;
  color: string;
}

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

const START_YEAR = 1990;

export function SeasonBrowser({ initialSeason, initialYear }: { initialSeason: Season; initialYear?: number }) {
  const isMobile = useMobileBreakpoint();
  const perPage = isMobile === true ? 18 : 30;
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = currentYear + 2; y >= START_YEAR; y--) list.push(y);
    return list;
  }, [currentYear]);

  const [season, setSeason] = useState<Season>(initialSeason);
  const [year, setYear] = useState(initialYear && years.includes(initialYear) ? initialYear : currentYear);
  const [sort, setSort] = useState<SortOption>("POPULARITY_DESC");
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ExploreMediaItem | null>(null);

  const cacheKey =
    isMobile === undefined
      ? null
      : `explore-season:${season}:${year}:${sort}:${perPage}`;

  const selectedSeasonObj = SEASON_ICONS.find((s) => s.value === season)!;

  return (
    <div className="space-y-5">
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

      <YearStrip years={years} value={year} onChange={setYear} />

      <div className="flex gap-2">
        {SEASON_ICONS.map((s) => (
          <button
            key={s.value}
            type="button"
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

      <PagedMediaGrid
        key={cacheKey}
        cacheKey={cacheKey}
        fetchPage={(page) => getSeasonalAnime(season, year, sort, page, perPage)}
        onAddToList={setSelectedItem}
      />

      {filterOpen && (
        <SortDrawer
          open={filterOpen}
          onOpenChange={setFilterOpen}
          options={SEASON_SORT_OPTIONS}
          value={sort}
          onChange={setSort}
        />
      )}

      <CatalogEntryModal item={selectedItem} onClose={() => setSelectedItem(null)} />
    </div>
  );
}
