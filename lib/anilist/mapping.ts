// Client-safe mapping helpers — no server-only import so these can be used in
// client components (e.g. the add-entry modal search).
import type { AniListListEntry, AniListMediaType, AniListStatus } from "./types";
import type { MediaStatus, MediaType } from "@/actions/media";

const TO_LOCAL: Record<string, MediaStatus> = {
  CURRENT: "watching",
  REPEATING: "rewatching",
  COMPLETED: "completed",
  PAUSED: "paused",
  DROPPED: "dropped",
  PLANNING: "plan",
};

export function anilistStatusToLocal(status: string | null): MediaStatus {
  if (!status) return "plan";
  return TO_LOCAL[status] ?? "plan";
}

const TO_ANILIST: Record<MediaStatus, AniListStatus> = {
  watching: "CURRENT",
  rewatching: "REPEATING",
  completed: "COMPLETED",
  paused: "PAUSED",
  dropped: "DROPPED",
  plan: "PLANNING",
};

export function localStatusToAnilist(status: MediaStatus): AniListStatus {
  return TO_ANILIST[status] ?? "PLANNING";
}

/** Map AniList media type to local type (manhwa/manhua are MANGA on AniList). */
export function anilistTypeToLocal(type: AniListMediaType | null): MediaType {
  return type === "ANIME" ? "anime" : "manga";
}

export function pickTitle(entry: {
  title: { romaji: string | null; english: string | null; native: string | null };
}): string {
  return entry.title.english || entry.title.romaji || entry.title.native || "Untitled";
}

/** Total count: episodes for anime, chapters for manga. */
export function pickTotal(entry: AniListListEntry): number | null {
  const m = entry.media;
  if (entry.media.type === "ANIME") return m.episodes;
  return m.chapters;
}

export function pickCover(entry: {
  coverImage: { large: string | null; medium: string | null };
}): string | null {
  return entry.coverImage.large || entry.coverImage.medium || null;
}
