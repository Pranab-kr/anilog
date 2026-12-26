"use server";

import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth-session";
import { anilistAccount, media } from "@/schema/media-schema";
import { getMediaListCollection } from "@/lib/anilist/client";
import {
  anilistStatusToLocal,
  anilistTypeToLocal,
  pickTitle,
  pickTotal,
} from "@/lib/anilist/mapping";
import { decryptAniListToken } from "@/lib/anilist/token-crypto";
import {
  buildExportPayload,
  type ExportEntry,
  type ExportFormat,
  type ExportPayload,
} from "@/lib/export/serializers";

/** AniList returns fuzzy dates as {year, month, day} with nullable parts. */
function fuzzyDateToISO(date: {
  year: number | null;
  month: number | null;
  day: number | null;
}): string | null {
  if (!date?.year) return null;
  const month = String(date.month ?? 1).padStart(2, "0");
  const day = String(date.day ?? 1).padStart(2, "0");
  return `${date.year}-${month}-${day}`;
}

export async function exportLocalLibrary(
  format: ExportFormat,
): Promise<{ success: boolean; data?: ExportPayload; error?: string }> {
  try {
    const user = await getCurrentUser();
    const rows = await db
      .select()
      .from(media)
      .where(eq(media.userId, user.id));

    const entries: ExportEntry[] = rows.map((row) => ({
      title: row.title,
      type: row.type,
      status: row.status,
      progress: row.progress,
      total: row.total,
      rating: row.rating,
      rewatchCount: row.rewatchCount,
      notes: row.notes,
      anilistMediaId: row.anilistMediaId,
      startedAt: null,
      completedAt:
        row.status === "completed" ? row.updatedAt.toISOString() : null,
      updatedAt: row.updatedAt.toISOString(),
    }));

    return {
      success: true,
      data: buildExportPayload(
        entries,
        format,
        "local",
        new Date().toISOString(),
      ),
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to export library",
    };
  }
}

export async function exportAniListLibrary(
  format: ExportFormat,
): Promise<{ success: boolean; data?: ExportPayload; error?: string }> {
  try {
    const user = await getCurrentUser();
    const [account] = await db
      .select()
      .from(anilistAccount)
      .where(eq(anilistAccount.userId, user.id));

    if (!account) {
      return { success: false, error: "No AniList account connected" };
    }

    const accessToken = decryptAniListToken(account.accessToken);
    const [animeCollection, mangaCollection] = await Promise.all([
      getMediaListCollection(account.anilistUserId, "ANIME", accessToken),
      getMediaListCollection(account.anilistUserId, "MANGA", accessToken),
    ]);

    // Deduplicate across AniList custom lists by mediaId.
    const entriesByMediaId = new Map<number, ExportEntry>();
    for (const list of [...animeCollection.lists, ...mangaCollection.lists]) {
      for (const entry of list.entries) {
        if (!entry.media?.id || entriesByMediaId.has(entry.mediaId)) continue;
        entriesByMediaId.set(entry.mediaId, {
          title: pickTitle(entry.media),
          type: anilistTypeToLocal(entry.media.type),
          status: anilistStatusToLocal(entry.status),
          progress: entry.progress,
          total: pickTotal(entry),
          rating: entry.score || null,
          rewatchCount: entry.repeat,
          notes: entry.notes,
          anilistMediaId: entry.mediaId,
          malId: entry.media.idMal ?? null,
          startedAt: fuzzyDateToISO(entry.startedAt),
          completedAt: fuzzyDateToISO(entry.completedAt),
          updatedAt: entry.updatedAt
            ? new Date(entry.updatedAt * 1000).toISOString()
            : null,
        });
      }
    }

    return {
      success: true,
      data: buildExportPayload(
        [...entriesByMediaId.values()],
        format,
        "anilist",
        new Date().toISOString(),
      ),
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to export AniList list",
    };
  }
}
