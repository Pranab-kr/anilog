"use client";

import { useCallback, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** The horizontal scroller both home rails sit on, plus its paging arrows. */
export function RailScroller({
  children,
  label,
  className,
}: {
  children: React.ReactNode;
  /** Names the rail in the arrows' accessible labels. */
  label: string;
  className?: string;
}) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const scrollByPage = useCallback((direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  }, []);

  /* Opaque background avoids re-blurring scrolling cards beneath hover arrows. */
  const arrowClass =
    "pointer-events-auto hidden size-9 items-center justify-center rounded-full bg-app-shell text-foreground shadow-raised transition-[opacity,scale] duration-200 ease-[var(--ease-out-soft)] focus-ring hover:scale-105 active:scale-95 sm:flex sm:opacity-0 sm:group-hover/rail:opacity-100 sm:focus-visible:opacity-100";

  return (
    <div className="group/rail relative">
      <div
        ref={scrollerRef}
        className={cn(
          "no-scrollbar -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-3 pb-2 sm:mx-0 sm:gap-4 sm:px-0",
          className,
        )}
      >
        {children}
      </div>

      {/* pointer-events-none on the overlay, re-enabled on the buttons alone   otherwise this layer would sit across the rai. */}
      <div className="pointer-events-none absolute inset-y-0 -left-2 -right-2 hidden items-center justify-between sm:flex">
        <button
          type="button"
          aria-label={`Scroll ${label} left`}
          onClick={() => scrollByPage(-1)}
          className={arrowClass}
        >
          <ChevronLeft className="size-4" />
        </button>
        <button
          type="button"
          aria-label={`Scroll ${label} right`}
          onClick={() => scrollByPage(1)}
          className={arrowClass}
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}
