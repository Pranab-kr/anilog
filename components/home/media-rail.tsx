"use client";

import { useState } from "react";
import type { ExploreMediaItem } from "@/actions/explore";
import type { MediaStatus } from "@/actions/media";
import { ExploreMediaCard } from "@/components/explore/explore-media-card";
import { RailScroller } from "@/components/home/rail-scroller";
import { CatalogEntryModal } from "@/components/explore/catalog-entry-modal";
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
  seeAllLabel?: string;
}

export function MediaRail({
  title,
  items,
  eyebrow,
  meta,
  seeAllHref,
  seeAllLabel,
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
        seeAllLabel={seeAllLabel}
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

      <CatalogEntryModal item={selectedItem} onClose={() => setSelectedItem(null)} />
    </section>
  );
}
