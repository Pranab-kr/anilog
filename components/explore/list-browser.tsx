"use client";

import { useEffect, useState, useCallback } from "react";
import type { ExploreMediaItem } from "@/actions/explore";
import { ExploreMediaGrid } from "./explore-media-grid";
import {
  SortDrawer,
  SortTriggerButton,
  type SortOptionItem,
} from "./sort-drawer";
import { AddMediaModal } from "@/components/add-media-modal";
import { SectionHeader } from "@/components/section-header";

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

interface ListBrowserProps {
  title: string;
  fetchFn: FetchFn;
  mediaType?: "anime" | "manga";
  /** Omit to hide the sort control for lists whose order is intrinsic. */
  defaultSort?: ListSort;
  /** Allows deep links to open a sortable list with a specific sort selected. */
  initialSort?: ListSort;
}

export function ListBrowser({
  title,
  fetchFn,
  mediaType = "anime",
  defaultSort,
  initialSort,
}: ListBrowserProps) {
  const [items, setItems] = useState<ExploreMediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [page, setPage] = useState(1);
  const [selectedItem, setSelectedItem] = useState<ExploreMediaItem | null>(null);
  const [sort, setSort] = useState<ListSort | undefined>(
    initialSort ?? defaultSort,
  );
  const [sortOpen, setSortOpen] = useState(false);

  const fetchData = useCallback(
    async (newPage: number, append = false) => {
      setIsLoading(true);
      if (!append) setError(null);
      const res = await fetchFn(newPage, 30, sort);
      setIsLoading(false);
      if (res.success && res.data) {
        setItems((prev) => (append ? [...prev, ...res.data!] : res.data!));
        setHasNextPage(res.hasNextPage ?? false);
        setPage(newPage);
      } else {
        setError(res.error ?? "Failed to load");
      }
    },
    [fetchFn, sort],
  );

  useEffect(() => {
    setItems([]);
    fetchData(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchFn, sort]);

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
        onLoadMore={() => fetchData(page + 1, true)}
        onGoToPage={(p) => fetchData(p, false)}
        onAddToList={setSelectedItem}
      />

      {defaultSort && (
        <SortDrawer
          open={sortOpen}
          onOpenChange={setSortOpen}
          options={LIST_SORT_OPTIONS}
          value={sort ?? defaultSort}
          onChange={setSort}
        />
      )}

      {selectedItem && (
        <AddMediaModal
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
