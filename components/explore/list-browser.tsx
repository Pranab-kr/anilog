"use client";

import { useState } from "react";
import type { ExploreMediaItem } from "@/actions/explore";
import { PagedMediaGrid } from "./paged-media-grid";
import {
  SortDrawer,
  SortTriggerButton,
  type SortOptionItem,
} from "./sort-drawer";
import { CatalogEntryModal } from "@/components/explore/catalog-entry-modal";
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
  const isMobile = useMobileBreakpoint();
  const perPage = isMobile === true ? 18 : 30;
  const [sort, setSort] = useState<ListSort | undefined>(
    initialSort ?? defaultSort,
  );
  const [selectedItem, setSelectedItem] = useState<ExploreMediaItem | null>(null);
  const [sortOpen, setSortOpen] = useState(false);

  const cacheKey =
    isMobile === undefined
      ? null
      : `explore-list:${mediaType}:${title}:${sort ?? "default"}:${perPage}`;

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

      <PagedMediaGrid
        key={cacheKey}
        cacheKey={cacheKey}
        fetchPage={(page) => fetchFn(page, perPage, sort)}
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

      <CatalogEntryModal item={selectedItem} onClose={() => setSelectedItem(null)} fallbackType={mediaType} />
    </div>
  );
}
