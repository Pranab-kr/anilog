import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Reusable skeleton shapes for media grids, home rails, and the home shell.
 *
 * Geometry mirrors the real cards so the skeleton→content swap is jitter-free:
 * `ExploreMediaCard` / `MediaCard` use a 2:3 poster over a `p-2` info block
 * with two text lines; `MediaRail` cards are `w-[120px] sm:w-[150px]`.
 *
 * The underlying `Skeleton` carries the shimmer sweep (`.skeleton-shimmer` in
 * globals.css), which reduces to a static placeholder under
 * `prefers-reduced-motion`.
 */

/** One explore/list card silhouette — 2:3 poster + 2 text lines. */
export function MediaCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg border border-border/40 bg-card">
      <Skeleton className="aspect-[2/3] w-full rounded-none" />
      <div className="space-y-1.5 p-2">
        <Skeleton className="h-2.5 w-full" />
        <Skeleton className="h-2.5 w-2/3" />
      </div>
    </div>
  );
}

/**
 * Responsive grid of card skeletons.
 *
 * The two real grids do NOT share a column ramp — `media-list.tsx` runs
 * 1/2/3/4/6 and `explore-media-grid.tsx` runs 3/4/5/6/7 — so the caller passes
 * its own grid classes via `className`. A skeleton whose column count differs
 * from the content it stands in for causes the exact layout shift it exists to
 * prevent, so there is deliberately no one-size default here.
 */
export function MediaCardGridSkeleton({
  count = 12,
  className,
}: {
  count?: number;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <MediaCardSkeleton key={i} />
      ))}
    </div>
  );
}

/**
 * One library-list card silhouette.
 *
 * `MediaCard` is NOT a single shape across breakpoints: below `sm` it is a
 * horizontal row (`min-h-[168px]`, a `w-28` poster on the left, text + a
 * pill-sized `+1` control on the right) and at `sm` and up it flips to a
 * stacked 3:4 poster with the info block underneath. `MediaCardSkeleton`'s
 * full-width 2:3 poster is right for the explore grid but on a one-column
 * phone layout it renders as a tall empty slab that looks nothing like the
 * row it precedes — hence a separate shape here.
 */
export function MediaListCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-lg bg-card/40 ring-1 ring-foreground/10 dark:bg-card/20">
      <div className="flex min-h-[168px] sm:block sm:min-h-0">
        <Skeleton className="w-28 shrink-0 rounded-none sm:aspect-[3/4] sm:w-full" />
        <div className="flex min-w-0 flex-1 flex-col p-3 sm:block sm:space-y-3 sm:p-4">
          {/* Title — two clamped lines, matching `line-clamp-2`. */}
          <div className="space-y-1.5 sm:min-h-10">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-3/5" />
          </div>
          <div className="mt-auto space-y-2 pt-3 sm:mt-0 sm:space-y-1.5 sm:pt-0">
            <div className="flex items-end justify-between gap-2">
              <Skeleton className="h-4 w-12 sm:h-3" />
              {/* The `+1` button is a 40px pill on phones, a 24px icon at sm+. */}
              <Skeleton className="h-10 w-14 shrink-0 rounded-full sm:size-6" />
            </div>
            <Skeleton className="h-1.5 w-full rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Grid of library-list card skeletons. The column ramp is fixed here (rather
 * than passed in, as with `MediaCardGridSkeleton`) because only one grid uses
 * this shape and it must stay in lockstep with `media-list.tsx`.
 */
export function MediaListGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {Array.from({ length: count }).map((_, i) => (
        <MediaListCardSkeleton key={i} />
      ))}
    </div>
  );
}

/**
 * One home-rail skeleton: a title bar and a horizontal strip of card posters.
 * Card widths match `MediaRail` (`w-[120px] sm:w-[150px]`).
 */
export function MediaRailSkeleton() {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="hidden size-8 rounded-full sm:block" />
      </div>
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={i}
            className="w-[120px] shrink-0 space-y-1.5 sm:w-[150px]"
          >
            <Skeleton className="aspect-[2/3] w-full rounded-lg" />
            <Skeleton className="h-2.5 w-full" />
            <Skeleton className="h-2.5 w-2/3" />
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Full home-page skeleton: header bar + a continue-watching rail placeholder +
 * N catalog rails. Used by `app/home/loading.tsx` for the first navigation.
 */
export function HomeSkeleton({ rails = 7 }: { rails?: number }) {
  return (
    <div className="min-h-screen">
      <div className="sticky top-0 z-50 h-14 w-full border-b bg-app-shell/80 backdrop-blur-md" />
      <div className="container mx-auto space-y-8 px-3 py-6 pb-10 sm:px-4 sm:py-8">
        {Array.from({ length: rails }).map((_, i) => (
          <MediaRailSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
