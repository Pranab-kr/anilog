"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { ExploreMediaItem } from "@/actions/explore";
import { ExploreMediaCard } from "@/components/explore/explore-media-card";
import { AddMediaModal } from "@/components/add-media-modal";

interface MediaRailProps {
  title: string;
  items: ExploreMediaItem[];
  /**
   * Explore URL the header arrow links to. A plain href rather than a callback
   * so server components can render this rail directly (a closure can't cross
   * the server/client boundary).
   */
  seeAllHref?: string;
}

export function MediaRail({ title, items, seeAllHref }: MediaRailProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [selectedItem, setSelectedItem] = useState<ExploreMediaItem | null>(null);

  const scrollByPage = useCallback((direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold sm:text-xl">{title}</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Scroll ${title} left`}
            onClick={() => scrollByPage(-1)}
            className="hidden size-8 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground sm:flex"
          >
            <ChevronLeft className="size-4" />
          </button>
          <button
            type="button"
            aria-label={`Scroll ${title} right`}
            onClick={() => scrollByPage(1)}
            className="hidden size-8 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground sm:flex"
          >
            <ChevronRight className="size-4" />
          </button>
          {seeAllHref && (
            <Link
              href={seeAllHref}
              aria-label={`See all ${title}`}
              className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ArrowRight className="size-4" />
            </Link>
          )}
        </div>
      </div>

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
         * 500ms cover scale. Hover goes inert for the length of the scroll so
         * those never queue up against Lenis's frames. See globals.css.
         */
        className="no-scrollbar hover-idle-while-scrolling -mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0"
      >
        {items.map((item) => (
          <ExploreMediaCard
            key={item.id}
            item={item}
            onAddToList={setSelectedItem}
            className="w-[120px] shrink-0 snap-start sm:w-[150px]"
          />
        ))}
      </div>

      {selectedItem && (
        <AddMediaModal
          open={!!selectedItem}
          onOpenChange={(open) => {
            if (!open) setSelectedItem(null);
          }}
          defaultType={selectedItem.type === "MANGA" ? "manga" : "anime"}
          prefillAnilistId={selectedItem.id}
          prefillTitle={
            selectedItem.title.english ?? selectedItem.title.romaji ?? ""
          }
          prefillCover={
            selectedItem.coverImage.extraLarge ??
            selectedItem.coverImage.large ??
            undefined
          }
          prefillEpisodes={
            selectedItem.episodes ?? selectedItem.chapters ?? undefined
          }
        />
      )}
    </section>
  );
}
