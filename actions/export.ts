"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { anilistAccount, media } from "@/schema/media-schema";
import { getMediaListCollection } from "@/lib/anilist/client";
import {
  anilistStatusToLocal,
  anilistTypeToLocal,
  pickTitle,
  pickTotal,
} from "@/lib/anilist/mapping";
import {
  buildExportPayload,
  type ExportEntry,
  type ExportFormat,
  type ExportPayload,
} from "@/lib/export/serializers";

async function getCurrentUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");
  return session.user;
}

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

    const [animeCollection, mangaCollection] = await Promise.all([
      getMediaListCollection(account.anilistUserId, "ANIME", account.accessToken),
      getMediaListCollection(account.anilistUserId, "MANGA", account.accessToken),
    ]);

    const entries: ExportEntry[] = [
      ...animeCollection.lists,
      ...mangaCollection.lists,
    ].flatMap((list) =>
      list.entries.map((entry) => ({
        title: pickTitle(entry.media),
        type: anilistTypeToLocal(entry.media.type),
        status: anilistStatusToLocal(entry.status),
        progress: entry.progress,
        total: pickTotal(entry),
        rating: entry.score || null,
        rewatchCount: entry.repeat,
        notes: entry.notes,
        anilistMediaId: entry.mediaId,
        startedAt: fuzzyDateToISO(entry.startedAt),
        completedAt: fuzzyDateToISO(entry.completedAt),
        updatedAt: entry.updatedAt
          ? new Date(entry.updatedAt * 1000).toISOString()
          : null,
      })),
    );

    return {
      success: true,
      data: buildExportPayload(
        entries,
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
