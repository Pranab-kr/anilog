import { MediaCardGridSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { AppShell } from "@/components/app-shell";

/** Explore route shell — sidebar rail + media grid, matching the real page's shapes. */
export default function ExploreLoading() {
  return (
    <AppShell>
      {/* Header skeleton */}
      <div className="sticky top-0 z-50 h-14 w-full border-b bg-app-shell/80 backdrop-blur-md" />

      <div className="container mx-auto px-3 py-6 pb-10 sm:px-4 sm:py-8">
        <div className="flex gap-6">
          {/* Sidebar skeleton (desktop) */}
          <div className="hidden w-52 shrink-0 flex-col gap-2 lg:flex">
            {Array.from({ length: 16 }).map((_, i) => (
              <Skeleton
                key={i}
                className="h-9 rounded-xl"
                // Fades down the rail so it reads as depth rather than a wall.
                style={{ opacity: 1 - i * 0.04 }}
              />
            ))}
          </div>

          {/* Content skeleton — same component and column ramp as the live grid. */}
          <div className="min-w-0 flex-1">
            <MediaCardGridSkeleton
              count={21}
              className="grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7"
            />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
