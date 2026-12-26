"use client";

import { useState, useCallback, useRef } from "react";
import useSWR from "swr";
import type { ExploreMediaItem } from "@/actions/explore";
import { ExploreMediaGrid } from "./explore-media-grid";
import {
  SortDrawer,
  SortTriggerButton,
  type SortOptionItem,
} from "./sort-drawer";
import { LazyAddMediaModal } from "@/components/lazy-add-media-modal";
import { SectionHeader } from "@/components/section-header";
import { useMobileBreakpoint } from "@/hooks/use-mobile";

export type ListSort = "POPULARITY_DESC" | "SCORE_DESC" | "TRENDING_DESC" | "START_DATE_DESC";

export const LIST_SORT_OPTIONS: SortOptionItem<ListSort>[] = [
  { label: "Popularity", value: "POPULARITY_DESC" },
  { label: "Score", value: "SCORE_DESC" },
  { label: "Trending", value: "TRENDING_DESC" },
  { label: "Newest", value: "START_DATE_DESC" },
];

type FetchFn = (
  page: number,
  perPage: number,
  sort?: ListSort,
) => Promise<{
  success: boolean;
  data?: ExploreMediaItem[];
  hasNextPage?: boolean;
  error?: string;
}>;

interface PagedState {
  key: string;
  items: ExploreMediaItem[];
  hasNextPage: boolean;
  page: number;
  isLoading: boolean;
  error: string | null;
}

interface ListBrowserProps {
  title: string;
  fetchFn: FetchFn;
  mediaType?: "anime" | "manga";
  /** Omit to hide the sort control for lists whose order is intrinsic. */
  defaultSort?: ListSort;
  /** Allows deep links to open a sortable list with a specific sort selected. */
  initialSort?: ListSort;
}

const EMPTY_ITEMS: ExploreMediaItem[] = [];

export function ListBrowser({
  title,
  fetchFn,
  mediaType = "anime",
  defaultSort,
  initialSort,
}: ListBrowserProps) {
  const isMobile = useMobileBreakpoint();
  const perPage = isMobile === true ? 18 : 30;
  const [sort, setSort] = useState<ListSort | undefined>(
    initialSort ?? defaultSort,
  );
  const [selectedItem, setSelectedItem] = useState<ExploreMediaItem | null>(null);
  const [sortOpen, setSortOpen] = useState(false);
  const [pagedState, setPagedState] = useState<PagedState | null>(null);
  const requestIdRef = useRef(0);

  const cacheKey =
    isMobile === undefined
      ? null
      : `explore-list:${mediaType}:${title}:${sort ?? "default"}:${perPage}`;

  const {
    data: firstPage,
    error: firstError,
    isLoading: firstLoading,
  } = useSWR(
    cacheKey,
    async () => {
      const res = await fetchFn(1, perPage, sort);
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

      const res = await fetchFn(newPage, perPage, sort);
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
    [cacheKey, fetchFn, hasNextPage, items, page, perPage, sort],
  );

  return (
    <div className="space-y-5">
      <SectionHeader
        eyebrow={mediaType === "manga" ? "Manga" : "Anime"}
        title={title}
        size="lg"
        actions={
          defaultSort ? (
            <SortTriggerButton
              onClick={() => setSortOpen(true)}
              label={LIST_SORT_OPTIONS.find((o) => o.value === sort)?.label}
            />
          ) : null
        }
        className="border-b border-hairline pb-4"
      />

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

      {defaultSort && sortOpen && (
        <SortDrawer
          open={sortOpen}
          onOpenChange={setSortOpen}
          options={LIST_SORT_OPTIONS}
          value={sort ?? defaultSort}
          onChange={setSort}
        />
      )}

      {selectedItem && (
        <LazyAddMediaModal
          open={!!selectedItem}
          onOpenChange={(open) => {
            if (!open) setSelectedItem(null);
          }}
          defaultType={selectedItem.type === "MANGA" ? "manga" : mediaType}
          prefillAnilistId={selectedItem.id}
          prefillTitle={
            selectedItem.title.english ?? selectedItem.title.romaji ?? ""
          }
          prefillCover={
            selectedItem.coverImage.extraLarge ?? selectedItem.coverImage.large ?? undefined
          }
          prefillEpisodes={
            selectedItem.episodes ?? selectedItem.chapters ?? undefined
          }
        />
      )}
    </div>
  );
}
