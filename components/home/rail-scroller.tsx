"use client";

import { useCallback, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The horizontal scroller both home rails sit on, plus its paging arrows.
 *
 * `MediaRail` and `ContinueRail` had independently grown the same nine-class
 * scroller string, the same `scrollByPage` callback and the same pair of arrow
 * buttons — so a fix to one (the Lenis gesture handling, the hover-idle class)
 * had to be remembered for the other. One implementation, two callers.
 *
 * The arrows are the visible change: they used to be two outlined circles in
 * the header, which read as decoration sitting next to the section title. Here
 * they overlay the rail's own edges, fade in on hover, and sit on a scrim that
 * fades the covers running underneath them — the shape the gesture actually
 * has. They stay `hidden sm:flex`, since touch devices swipe.
 */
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

  const arrowClass =
    "pointer-events-auto hidden size-9 items-center justify-center rounded-full bg-app-shell/90 text-foreground shadow-raised backdrop-blur-sm transition-[opacity,transform] duration-200 ease-[var(--ease-out-soft)] focus-ring hover:scale-105 active:scale-95 sm:flex sm:opacity-0 sm:group-hover/rail:opacity-100 sm:focus-visible:opacity-100";

  return (
    <div className="group/rail relative">
      <div
        ref={scrollerRef}
        /*
         * Lenis drives vertical scroll globally and would otherwise swallow the
         * horizontal wheel/trackpad gestures this rail needs.
         *
         * `-horizontal`, not the blanket `data-lenis-prevent`: the blanket
         * attribute makes Lenis bail on *every* gesture over the element, so a
         * vertical wheel with the pointer resting on a card scrolled nothing at
         * all and the page appeared frozen until you moved off the rail. Lenis
         * classifies each event by its dominant axis, so the `-horizontal`
         * variant hands horizontal gestures to the native scroller and lets
         * vertical ones through to the page.
         */
        data-lenis-prevent-horizontal
        /*
         * `hover-idle-while-scrolling` is the other half of that story. Letting
         * the vertical gesture through means the cards now slide past a resting
         * cursor, and each one entering hover starts a shadow repaint plus a
         * cover scale. Hover goes inert for the length of the scroll so those
         * never queue up against Lenis's frames. See globals.css.
         */
        className={cn(
          "no-scrollbar hover-idle-while-scrolling -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-2 sm:mx-0 sm:gap-4 sm:px-0",
          className,
        )}
      >
        {children}
      </div>

      {/*
       * `pointer-events-none` on the overlay, re-enabled on the buttons alone —
       * otherwise this layer would sit across the rail and eat the drag and
       * wheel gestures the scroller underneath it needs.
       */}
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
