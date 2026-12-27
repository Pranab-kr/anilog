"use client";

import { useEffect, useRef } from "react";
import { Loader2, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { ExploreMediaCard } from "./explore-media-card";
import { MediaCardGridSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { useMobileBreakpoint } from "@/hooks/use-mobile";
import { useUserMediaStatuses } from "@/hooks/use-user-media-statuses";
import type { ExploreMediaItem } from "@/actions/explore";
import type { MediaStatus } from "@/actions/media";

interface ExploreMediaGridProps {
  items: ExploreMediaItem[];
  isLoading?: boolean;
  error?: string | null;
  hasNextPage?: boolean;
  onRetry?: () => void;
  /** Append the next page — the desktop infinite-scroll path. */
  onLoadMore?: () => void;
  /** Replace the grid with a specific page — the mobile pagination path. */
  onGoToPage?: (page: number) => void;
  /** Current page number, required for the mobile pager to label itself. */
  page?: number;
  onAddToList?: (item: ExploreMediaItem) => void;
}

export function ExploreMediaGrid({
  items,
  isLoading,
  error,
  hasNextPage,
  onRetry,
  onLoadMore,
  onGoToPage,
  page = 1,
  onAddToList,
}: ExploreMediaGridProps) {
  const isMobile = useMobileBreakpoint();
  const { statuses } = useUserMediaStatuses();
  const observerTarget = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  /* Phones page; desktops keep the infinite scroll. */
  const usePagination = isMobile === true && onGoToPage !== undefined;
  const useInfiniteScroll = isMobile === false;

  const goToPage = (next: number) => {
    onGoToPage?.(next);
    gridRef.current?.scrollIntoView({ behavior: "auto", block: "start" });
  };

  useEffect(() => {
    const target = observerTarget.current;
    if (!target || !useInfiniteScroll || !hasNextPage || isLoading || error) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          onLoadMore?.();
        }
      },
      { rootMargin: "200px 0px", threshold: 0.01 },
    );

    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [useInfiniteScroll, hasNextPage, isLoading, error, onLoadMore]);

  if (isLoading && items.length === 0) {
    return (
      <MediaCardGridSkeleton
        count={14}
        className="grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7"
      />
    );
  }

  if (error && items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 gap-2 text-muted-foreground">
        <AlertCircle className="h-8 w-8" />
        <p className="text-sm" role="alert">{error}</p>
        {onRetry && <Button size="sm" variant="outline" onClick={onRetry}>Retry</Button>}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        ref={gridRef}
        className="scroll-mt-20 grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2 sm:gap-3"
      >
        {items.map((item) => (
          <ExploreMediaCard
            key={item.id}
            item={item}
            userStatus={statuses[item.id] as MediaStatus | undefined}
            isMobile={isMobile}
            onAddToList={onAddToList}
          />
        ))}
      </div>

      {error && (
        <div role="alert" className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
          {error}
          {useInfiniteScroll && onLoadMore && (
            <Button size="sm" variant="outline" onClick={onLoadMore}>Retry</Button>
          )}
        </div>
      )}

      {usePagination && (page > 1 || hasNextPage) && (
        <nav
          aria-label="Pagination"
          className="flex items-center justify-center gap-3 py-2"
        >
          <Button
            variant="outline"
            size="sm"
            className="gap-1"
            disabled={page <= 1 || isLoading}
            onClick={() => goToPage(page - 1)}
          >
            <ChevronLeft className="size-4" />
            Prev
          </Button>
          <span
            className="min-w-16 text-center text-sm tabular-nums text-muted-foreground"
            aria-live="polite"
          >
            {isLoading ? (
              <Loader2 className="mx-auto size-4 animate-spin text-primary" />
            ) : (
              `Page ${page}`
            )}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="gap-1"
            disabled={!hasNextPage || isLoading}
            onClick={() => goToPage(page + 1)}
          >
            Next
            <ChevronRight className="size-4" />
          </Button>
        </nav>
      )}

      {useInfiniteScroll && hasNextPage && !error && (
        <div ref={observerTarget} className="flex justify-center py-6 w-full min-h-[48px]">
          {isLoading && (
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          )}
        </div>
      )}
    </div>
  );
}
