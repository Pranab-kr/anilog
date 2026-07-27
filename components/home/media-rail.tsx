"use client";

import { useState } from "react";
import type { ExploreMediaItem } from "@/actions/explore";
import { AddMediaModal } from "@/components/add-media-modal";
import { ExploreMediaCard } from "@/components/explore/explore-media-card";
import { RailScroller } from "@/components/home/rail-scroller";
import { SectionHeader } from "@/components/section-header";

interface MediaRailProps {
  title: string;
  items: ExploreMediaItem[];
  /** Mono label naming the kind of rail — "Catalog", "Season", "Airing". */
  eyebrow?: string;
  /** Detail on the title's baseline — a season, a window, a count. */
  meta?: string;
  /**
   * Explore URL the header's see-all links to. A plain href rather than a
   * callback so server components can render this rail directly (a closure
   * can't cross the server/client boundary).
   */
  seeAllHref?: string;
}

export function MediaRail({
  title,
  items,
  eyebrow,
  meta,
  seeAllHref,
}: MediaRailProps) {
  const [selectedItem, setSelectedItem] = useState<ExploreMediaItem | null>(
    null,
  );

  if (items.length === 0) return null;

  return (
    <section className="space-y-4">
      <SectionHeader
        eyebrow={eyebrow}
        title={title}
        meta={meta}
        seeAllHref={seeAllHref}
      />

      <RailScroller label={title}>
        {items.map((item) => (
          <ExploreMediaCard
            key={item.id}
            item={item}
            onAddToList={setSelectedItem}
            className="w-[124px] shrink-0 snap-start sm:w-[158px]"
          />
        ))}
      </RailScroller>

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
