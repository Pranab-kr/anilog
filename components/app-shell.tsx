import { cn } from "@/lib/utils";

/**
 * Contained app shell — a centered sheet on a recessed canvas, with hatched
 * rails marking its edges. Adapted from the portfolio's Container/SideScale.
 *
 * Wraps a whole route (header included), so the header's sticky backdrop stays
 * inside the sheet rather than spanning the viewport. Pages keep their own
 * `PageFrame` for inner padding; this only owns the outer bounds.
 *
 * Width note: the shell is `max-w-[80rem]` (1280px), not the portfolio's
 * `max-w-4xl` (56rem). That site is reading-width prose; this app runs 6–7
 * column media grids, and clamping to 4xl would drop the explore grid to about
 * 3 columns on a desktop display — a real loss of density for a browsing UI.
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
          "app-shell mx-auto min-h-screen w-full max-w-[80rem]",
          // Only draw the sheet edge once there is actually canvas beside it.
          // The shell is 80rem (1280px); the rails outside it need 2rem each,
          // so below 84rem the sheet effectively fills the viewport and a
          // border would just be a hairline at the screen edge. Kept in sync
          // with the rail media query in globals.css.
          "min-[84rem]:border-x min-[84rem]:border-border/60 min-[84rem]:shadow-xl",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
