import { CompletionRating } from "@/components/completion-rating";
import { MobileNav } from "@/components/mobile-nav";
import { cn } from "@/lib/utils";

/** Contained app shell   constrains the app to a centered column. */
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
          "app-shell mx-auto min-h-screen w-full max-w-[80rem] pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0",
          className,
        )}
      >
        {children}
      </div>
      <MobileNav />
      <CompletionRating />
    </div>
  );
}
