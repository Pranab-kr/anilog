"use client";

import { useEffect, useRef } from "react";
import { Loader2, AlertCircle } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ExploreMediaCard } from "./explore-media-card";
import { MediaCardGridSkeleton } from "@/components/skeletons";
import type { ExploreMediaItem } from "@/actions/explore";

interface ExploreMediaGridProps {
  items: ExploreMediaItem[];
  isLoading?: boolean;
  error?: string | null;
  hasNextPage?: boolean;
  onLoadMore?: () => void;
  onAddToList?: (item: ExploreMediaItem) => void;
}

export function ExploreMediaGrid({
  items,
  isLoading,
  error,
  hasNextPage,
  onLoadMore,
  onAddToList,
}: ExploreMediaGridProps) {
  const shouldReduceMotion = useReducedMotion();
  const observerTarget = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const target = observerTarget.current;
    if (!target || !hasNextPage || isLoading) return;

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
  }, [hasNextPage, isLoading, onLoadMore]);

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
      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2 sm:gap-3">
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

      {/* Infinite Scroll Sentinel */}
      {hasNextPage && (
        <div ref={observerTarget} className="flex justify-center py-6 w-full min-h-[48px]">
          {isLoading && (
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          )}
        </div>
      )}
    </div>
  );
}
