import type { MediaItem } from "@/actions/media";

/** Anime added before the episode count was announced may have no saved total. */
export function progressTotal(
  item: Pick<MediaItem, "type" | "total" | "anilistMediaId">,
  episodes?: number | null,
): number | null {
  if (item.total && item.total > 0) return item.total;
  if (item.type !== "anime" || item.anilistMediaId === null) return null;
  return episodes && episodes > 0 ? episodes : null;
}

export function progressStatus(
  item: Pick<MediaItem, "status">,
  progress: number,
  total: number | null,
): MediaItem["status"] {
  if (progress === 0) return item.status === "rewatching" ? "rewatching" : "plan";
  if (progress === total) return "completed";
  if (item.status === "plan" || item.status === "completed") return "watching";
  return item.status;
}
