"use client";

import { useCallback, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface YearStripProps {
  years: number[];
  value: number;
  onChange: (year: number) => void;
}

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

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;

      // Let the page scroll once the strip reaches either end.
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (event.deltaY > 0 ? el.scrollLeft >= maxScroll - 1 : el.scrollLeft <= 0) return;
      event.preventDefault();
      el.scrollLeft += event.deltaY;
    };

    // React's delegated wheel listener is passive and cannot prevent page scroll.
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, []);

  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label="Scroll to newer years"
        onClick={() => scrollByPage(-1)}
        className="hidden size-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground sm:flex"
      >
        <ChevronLeft className="size-4" />
      </button>

      <div
        ref={scrollerRef}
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
        aria-label="Scroll to earlier years"
        onClick={() => scrollByPage(1)}
        className="hidden size-8 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground sm:flex"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}
