"use client";

import { useRef, useCallback } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MediaItem } from "@/actions/media";
import { Progress } from "@/components/ui/progress";

/**
 * Local-library rail. Distinct from MediaRail because these are the user's own
 * entries — the useful affordance is progress, not add-to-list.
 */
export function ContinueRail({ items }: { items: MediaItem[] }) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  const scrollByPage = useCallback((direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold sm:text-xl">Continue Watching</h2>
        <div className="hidden items-center gap-1 sm:flex">
          <button
            type="button"
            aria-label="Scroll Continue Watching left"
            onClick={() => scrollByPage(-1)}
            className="flex size-8 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Scroll Continue Watching right"
            onClick={() => scrollByPage(1)}
            className="flex size-8 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        // Horizontal-only, so a vertical wheel over a card still scrolls the
        // page — see the note in `media-rail.tsx`.
        data-lenis-prevent-horizontal
        // `hover-idle-while-scrolling`: card hover is inert while Lenis is
        // animating, so scrolling with the cursor over the rail doesn't kick off
        // a dozen shadow/scale transitions at once. See globals.css.
        className="no-scrollbar hover-idle-while-scrolling -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0"
      >
        {items.map((item) => {
          const pct = item.total
            ? Math.min(100, (item.progress / item.total) * 100)
            : 0;
          return (
            <div
              key={item.id}
              className="group w-[120px] shrink-0 snap-start space-y-1.5 sm:w-[150px]"
            >
              <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-muted shadow-none transition-shadow duration-300 hover:shadow-minimal">
                {item.coverImage ? (
                  <Image
                    src={item.coverImage}
                    alt={item.title}
                    fill
                    sizes="150px"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    unoptimized
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-2xl text-muted-foreground">
                    ?
                  </div>
                )}
                {/* No `backdrop-blur` — always visible, so it would be
                    re-blurred every scrolled frame for no visual gain over
                    85% black. See the note in `explore-media-card.tsx`. */}
                {/* `left-1.5` only — `inset-x-1.5` pinned both edges, so the
                    pill stretched the full card width and read as a bar rather
                    than a count. */}
                <div className="absolute bottom-1.5 left-1.5 rounded bg-black/85 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-white">
                  {item.progress} / {item.total ?? "?"}
                </div>
              </div>
              <Progress value={pct} className="h-1" />
              <p className="line-clamp-2 text-xs font-medium leading-snug [overflow-wrap:anywhere]">
                {item.title}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
