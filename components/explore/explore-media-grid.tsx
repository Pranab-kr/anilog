"use client";

import { useEffect, useRef } from "react";
import { Loader2, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ExploreMediaCard } from "./explore-media-card";
import { MediaCardGridSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { useLenis } from "@/components/lenis-provider";
import { useMobileBreakpoint } from "@/hooks/use-mobile";
import type { ExploreMediaItem } from "@/actions/explore";

interface ExploreMediaGridProps {
  items: ExploreMediaItem[];
  isLoading?: boolean;
  error?: string | null;
  hasNextPage?: boolean;
  /** Append the next page — the desktop infinite-scroll path. */
  onLoadMore?: () => void;
  /** Replace the grid with a specific page   the mobile pagination path. */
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
  onLoadMore,
  onGoToPage,
  page = 1,
  onAddToList,
}: ExploreMediaGridProps) {
  const shouldReduceMotion = useReducedMotion();
  const isMobile = useMobileBreakpoint();
  const lenis = useLenis();
  const observerTarget = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);

  /* Phones page; desktops keep the infinite scroll. */
  const usePagination = isMobile === true && onGoToPage !== undefined;
  const useInfiniteScroll = isMobile === false;

  /* Paging replaces the grid in place, so without this the user lands mid-list on page 2 looking at cards they never sc. */
  const goToPage = (next: number) => {
    onGoToPage?.(next);
    const target = gridRef.current;
    if (!target) return;
    if (lenis) {
      lenis.scrollTo(target, { offset: -80 });
    } else {
      target.scrollIntoView({ behavior: "auto", block: "start" });
    }
  };

  useEffect(() => {
    const target = observerTarget.current;
    if (!target || !useInfiniteScroll || !hasNextPage || isLoading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          onLoadMore?.();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(target);
    return () => {
      if (target) observer.unobserve(target);
    };
  }, [useInfiniteScroll, hasNextPage, isLoading, onLoadMore]);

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
        <p className="text-sm">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div
        ref={gridRef}
        /* Same story as the home rails: scrolling drags 40-odd cards under a stationary cursor, so their hover transitions have to go quiet for the duration. Transitions only here — the grid stays clickable while the page settles. */
        className="motion-idle-while-scrolling grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2 sm:gap-3"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {items.map((item) => (
            <motion.div
              key={item.id}
              layout
              initial={
                shouldReduceMotion ? false : { opacity: 0, y: 8, scale: 0.98 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                shouldReduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: -5, scale: 0.98 }
              }
              transition={{ type: "spring", stiffness: 360, damping: 30 }}
            >
              <ExploreMediaCard item={item} onAddToList={onAddToList} />
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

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

      {useInfiniteScroll && hasNextPage && (
        <div ref={observerTarget} className="flex justify-center py-6 w-full min-h-[48px]">
          {isLoading && (
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          )}
        </div>
      )}
    </div>
  );
}
