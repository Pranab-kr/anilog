import { MobileNav } from "@/components/mobile-nav";
import { cn } from "@/lib/utils";

/**
 * Contained app shell — constrains the app to a centered column.
 *
 * Purely a width constraint: the sheet is the same tone as the page behind it,
 * with no border or shadow, so content is centered without the container
 * reading as a distinct surface.
 *
 * Wraps a whole route (header included), so the header's sticky backdrop stays
 * inside the column rather than spanning the viewport. Pages keep their own
 * `PageFrame` for inner padding; this only owns the outer bounds.
 *
 * Width note: `max-w-[80rem]` (1280px). This app runs 6–7 column media grids,
 * so a narrower reading-width clamp would drop the explore grid to about 3
 * columns on a desktop display — a real loss of density for a browsing UI.
 */
export function AppShell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="app-shell-canvas min-h-screen">
      <div
        className={cn(
          // The bottom padding clears the fixed `MobileNav` bar so the last row
          // of content is reachable rather than sitting under it.
          "app-shell mx-auto min-h-screen w-full max-w-[80rem] pb-[calc(3.75rem+env(safe-area-inset-bottom))] sm:pb-0",
          className,
        )}
      >
        {children}
      </div>
      <MobileNav />
    </div>
  );
}
