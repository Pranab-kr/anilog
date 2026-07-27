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
    <div className="overflow-hidden rounded-xl bg-card shadow-rest">
      <Skeleton className="aspect-[2/3] w-full rounded-none" />
      <div className="space-y-1.5 p-2.5">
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
    <div className="overflow-hidden rounded-xl bg-card/50 shadow-rest dark:bg-card/25">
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
 * One home-rail skeleton: the two-line section header and a horizontal strip of
 * card posters. Geometry tracks `MediaRail` — an eyebrow above the title, and
 * cards at `w-[124px] sm:w-[158px]` with a `gap-3 sm:gap-4` rhythm.
 */
export function MediaRailSkeleton() {
  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between">
        <div className="space-y-2">
          <Skeleton className="h-2.5 w-16" />
          <Skeleton className="h-5 w-40" />
        </div>
        <Skeleton className="hidden h-4 w-14 sm:block" />
      </div>
      <div className="flex gap-3 overflow-hidden sm:gap-4">
        {Array.from({ length: 7 }).map((_, i) => (
          <div key={i} className="w-[124px] shrink-0 space-y-2 sm:w-[158px]">
            <Skeleton className="aspect-[2/3] w-full rounded-xl" />
            <Skeleton className="h-2.5 w-full" />
            <Skeleton className="h-2.5 w-2/3" />
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * The home spotlight, held open while AniList answers.
 *
 * Matches the real section's `min-h` at both breakpoints — this is the tallest
 * thing on the page, so a fallback that's even slightly short throws every rail
 * below it down the screen the moment the data lands.
 */
export function SpotlightSkeleton() {
  return (
    <div className="relative overflow-hidden rounded-2xl shadow-rest">
      <div className="flex min-h-[17rem] items-end gap-6 p-5 sm:min-h-[20rem] sm:p-7">
        <Skeleton className="hidden aspect-[2/3] w-[8.5rem] shrink-0 rounded-xl sm:block" />
        <div className="w-full max-w-2xl">
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="mt-3 h-9 w-3/4" />
          <Skeleton className="mt-4 h-3 w-1/2" />
          <div className="mt-6 flex gap-2.5">
            <Skeleton className="h-10 w-32 rounded-md sm:h-9" />
            <Skeleton className="h-10 w-40 rounded-md sm:h-9" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Full home-page skeleton: header bar + a continue-watching rail placeholder +
 * N catalog rails. Used by `app/home/loading.tsx` for the first navigation.
 */
export function HomeSkeleton({ rails = 7 }: { rails?: number }) {
  return (
    <div className="min-h-screen">
      {/* Borderless, like the real header at scroll position zero — which is
          where the page always is when this renders. */}
      <div className="sticky top-0 z-50 h-14 w-full bg-app-shell/80 backdrop-blur-md" />
      <div className="container mx-auto space-y-10 px-3 py-6 pb-12 sm:space-y-12 sm:px-5 sm:py-9">
        <SpotlightSkeleton />
        {Array.from({ length: rails }).map((_, i) => (
          <MediaRailSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}
