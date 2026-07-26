"use client";

import { useCallback, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface YearStripProps {
  years: number[];
  value: number;
  onChange: (year: number) => void;
}

/**
 * Horizontal year picker.
 *
 * The strip hides its scrollbar, so on a pointer device there is nothing to
 * drag and a vertical wheel does not scroll a horizontal container — the list
 * would be unreachable past the first screenful. Chevrons and wheel-mapping
 * restore that reach without bringing the scrollbar back.
 */
export function YearStrip({ years, value, onChange }: YearStripProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef<HTMLButtonElement | null>(null);

  const scrollByPage = useCallback((direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  }, []);

  useEffect(() => {
    activeRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [value]);

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;

    // Only claim the gesture while the strip can still move that way. At either
    // end, fall through so the wheel scrolls the page instead of the strip
    // silently eating it and leaving the pointer parked on a dead zone.
    const maxScroll = el.scrollWidth - el.clientWidth;
    const atEnd =
      event.deltaY > 0 ? el.scrollLeft >= maxScroll - 1 : el.scrollLeft <= 0;
    if (atEnd) return;

    event.preventDefault();
    el.scrollLeft += event.deltaY;
  };

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label="Scroll to earlier years"
        onClick={() => scrollByPage(-1)}
        className="hidden size-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground sm:flex"
      >
        <ChevronLeft className="size-4" />
      </button>

      <div
        ref={scrollerRef}
        onWheel={handleWheel}
        // The onWheel handler maps vertical wheel to horizontal scroll here;
        // Lenis would otherwise consume the event before it reaches us.
        data-lenis-prevent
        className="no-scrollbar flex flex-1 gap-2 overflow-x-auto pb-1"
      >
        {years.map((y) => (
          <button
            key={y}
            ref={y === value ? activeRef : undefined}
            onClick={() => onChange(y)}
            aria-pressed={y === value}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-sm transition-colors",
              y === value
                ? "border-primary bg-primary font-semibold text-primary-foreground"
                : "border-border text-muted-foreground hover:border-primary/50",
            )}
          >
            {y}
          </button>
        ))}
      </div>

      <button
        type="button"
        aria-label="Scroll to later years"
        onClick={() => scrollByPage(1)}
        className="hidden size-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground sm:flex"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}
