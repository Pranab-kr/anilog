"use client";

import type { ExploreMediaItem } from "@/actions/explore";
import { LazyAddMediaModal } from "@/components/lazy-add-media-modal";

export function CatalogEntryModal({
  item,
  onClose,
  fallbackType = "anime",
}: {
  item: ExploreMediaItem | null;
  onClose: () => void;
  fallbackType?: "anime" | "manga";
}) {
  if (!item) return null;
  return (
    <LazyAddMediaModal
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      defaultType={item.type === "MANGA" ? "manga" : fallbackType}
      prefillAnilistId={item.id}
      prefillTitle={item.title.english ?? item.title.romaji ?? ""}
      prefillCover={item.coverImage.extraLarge ?? item.coverImage.large ?? undefined}
      prefillEpisodes={item.episodes ?? item.chapters ?? undefined}
    />
  );
}
