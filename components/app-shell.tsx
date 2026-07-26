import { cn } from "@/lib/utils";

/**
 * Contained app shell — a centered sheet on a recessed canvas.
 *
 * Wraps a whole route (header included), so the header's sticky backdrop stays
 * inside the sheet rather than spanning the viewport. Pages keep their own
 * `PageFrame` for inner padding; this only owns the outer bounds.
 *
 * Width note: the shell is `max-w-[80rem]` (1280px). This app runs 6–7 column
 * media grids, so a narrower reading-width clamp would drop the explore grid
 * to about 3 columns on a desktop display — a real loss of density for a
 * browsing UI.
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
          // Soft lift once there is canvas beside the sheet to cast onto.
          // No border: the tone change between sheet and canvas carries the
          // edge on its own.
          "min-[84rem]:shadow-xl",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
