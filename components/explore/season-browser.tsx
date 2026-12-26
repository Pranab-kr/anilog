"use client";

import { useState, useCallback, useMemo, useRef } from "react";
import useSWR from "swr";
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
import { LazyAddMediaModal } from "@/components/lazy-add-media-modal";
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

function getCurrentSeason(): Season {
  const month = new Date().getMonth() + 1;
  if (month >= 1 && month <= 3) return "WINTER";
  if (month >= 4 && month <= 6) return "SPRING";
  if (month >= 7 && month <= 9) return "SUMMER";
  return "FALL";
}

interface PagedState {
  key: string;
  items: ExploreMediaItem[];
  hasNextPage: boolean;
  page: number;
  isLoading: boolean;
  error: string | null;
}

const START_YEAR = 1990;
const EMPTY_ITEMS: ExploreMediaItem[] = [];

export function SeasonBrowser({ initialSeason }: { initialSeason?: Season } = {}) {
  const isMobile = useMobileBreakpoint();
  const perPage = isMobile === true ? 18 : 30;
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = currentYear + 2; y >= START_YEAR; y--) list.push(y);
    return list;
  }, [currentYear]);

  const [season, setSeason] = useState<Season>(initialSeason ?? getCurrentSeason());
  const [year, setYear] = useState(currentYear);
  const [sort, setSort] = useState<SortOption>("POPULARITY_DESC");
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ExploreMediaItem | null>(null);
  const [pagedState, setPagedState] = useState<PagedState | null>(null);
  const requestIdRef = useRef(0);

  const cacheKey =
    isMobile === undefined
      ? null
      : `explore-season:${season}:${year}:${sort}:${perPage}`;

  const {
    data: firstPage,
    error: firstError,
    isLoading: firstLoading,
  } = useSWR(
    cacheKey,
    async () => {
      const res = await getSeasonalAnime(season, year, sort, 1, perPage);
      if (!res.success || !res.data) {
        throw new Error(res.error ?? "Failed to load");
      }
      return {
        items: res.data,
        hasNextPage: res.hasNextPage ?? false,
      };
    },
    {
      dedupingInterval: 5 * 60 * 1000,
      revalidateOnFocus: false,
    },
  );

  const activePaged = cacheKey && pagedState?.key === cacheKey ? pagedState : null;
  const items = activePaged ? activePaged.items : (firstPage?.items ?? EMPTY_ITEMS);
  const hasNextPage = activePaged
    ? activePaged.hasNextPage
    : (firstPage?.hasNextPage ?? false);
  const page = activePaged ? activePaged.page : 1;
  const isLoading =
    isMobile === undefined || (activePaged ? activePaged.isLoading : firstLoading);
  const error = activePaged
    ? activePaged.error
    : firstError instanceof Error
      ? firstError.message
      : null;

  const fetchPage = useCallback(
    async (newPage: number, append: boolean) => {
      if (!cacheKey) return;
      if (newPage === 1 && !append) {
        requestIdRef.current++;
        setPagedState(null);
        return;
      }

      const requestId = ++requestIdRef.current;
      const baseItems = append ? items : [];
      setPagedState({
        key: cacheKey,
        items: baseItems,
        hasNextPage,
        page,
        isLoading: true,
        error: null,
      });

      const res = await getSeasonalAnime(season, year, sort, newPage, perPage);
      if (requestId !== requestIdRef.current) return;

      if (res.success && res.data) {
        setPagedState({
          key: cacheKey,
          items: append ? [...baseItems, ...res.data] : res.data,
          hasNextPage: res.hasNextPage ?? false,
          page: newPage,
          isLoading: false,
          error: null,
        });
      } else {
        setPagedState({
          key: cacheKey,
          items: baseItems,
          hasNextPage,
          page,
          isLoading: false,
          error: res.error ?? "Failed to load",
        });
      }
    },
    [cacheKey, hasNextPage, items, page, perPage, season, sort, year],
  );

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

      {/* Grid */}
      <ExploreMediaGrid
        items={items}
        isLoading={isLoading}
        error={error}
        hasNextPage={hasNextPage}
        page={page}
        onLoadMore={() => void fetchPage(page + 1, true)}
        onGoToPage={(p) => void fetchPage(p, false)}
        onAddToList={setSelectedItem}
      />

      {/* Sort drawer */}
      {filterOpen && (
        <SortDrawer
          open={filterOpen}
          onOpenChange={setFilterOpen}
          options={SEASON_SORT_OPTIONS}
          value={sort}
          onChange={setSort}
        />
      )}

      {/* Quick-add modal */}
      {selectedItem && (
        <LazyAddMediaModal
          open={!!selectedItem}
          onOpenChange={(open) => {
            if (!open) setSelectedItem(null);
          }}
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
