"use client";

import { useState } from "react";
import type { ExploreMediaItem } from "@/actions/explore";
import type { MediaStatus } from "@/actions/media";
import { ExploreMediaCard } from "@/components/explore/explore-media-card";
import { RailScroller } from "@/components/home/rail-scroller";
import { LazyAddMediaModal } from "@/components/lazy-add-media-modal";
import { SectionHeader } from "@/components/section-header";
import { useMobileBreakpoint } from "@/hooks/use-mobile";
import { useUserMediaStatuses } from "@/hooks/use-user-media-statuses";

interface MediaRailProps {
  title: string;
  items: ExploreMediaItem[];
  /** Mono label naming the kind of rail — "Catalog", "Season", "Airing". */
  eyebrow?: string;
  /** Detail on the title's baseline — a season, a window, a count. */
  meta?: string;
  /** Explore URL the header's see-all links to. */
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
  const isMobile = useMobileBreakpoint();
  const { statuses } = useUserMediaStatuses();

  if (items.length === 0) return null;

  return (
    <section className="cv-auto-rail space-y-4">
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
            userStatus={statuses[item.id] as MediaStatus | undefined}
            isMobile={isMobile}
            onAddToList={setSelectedItem}
            className="w-[124px] shrink-0 snap-start sm:w-[158px]"
          />
        ))}
      </RailScroller>

      {selectedItem && (
        <LazyAddMediaModal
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
