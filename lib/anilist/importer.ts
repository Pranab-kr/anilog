import "server-only";

import { and, eq, exists, inArray, isNull, lt, lte, notExists, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { anilistAccount, anilistImportJob, media } from "@/schema/media-schema";
import { getMediaListCollection, getUserIdByName } from "@/lib/anilist/client";
import {
  anilistStatusToLocal,
  anilistTypeToLocal,
  pickCover,
  pickTitle,
  pickTotal,
} from "@/lib/anilist/mapping";
import type { AniListMediaType } from "@/lib/anilist/types";

type MediaInsert = typeof media.$inferInsert;

interface NormalizedAniListEntry {
  title: string;
  type: "anime" | "manga";
  status: "watching" | "rewatching" | "completed" | "paused" | "dropped" | "plan";
  progress: number;
  rewatchCount: number;
  total: number | null;
  rating: number | null;
  coverImage: string | null;
  notes: string | null;
  anilistMediaId: number;
  anilistListEntryId: number | null;
  anilistUpdatedAt: Date | null; // AniList's own per-entry updatedAt
}

export interface ImportResult {
  imported: number;
  updated: number;
  errors: string[];
}

export async function importPublicListForUser(
  appUserId: string,
  username: string,
  jobId: string,
): Promise<{ success: boolean; data?: ImportResult; error?: string; anilistUserId?: number }> {
  const normalizedUsername = normalizeAniListUsername(username);

  if (!normalizedUsername) {
    return { success: false, error: "AniList username is required" };
  }

  const anilistUserId = await getUserIdByName(normalizedUsername);
  if (!anilistUserId) {
    return {
      success: false,
      error: `AniList user "${normalizedUsername}" not found`,
    };
  }

  const result = await importForAniListUser(appUserId, anilistUserId, undefined, jobId);
  return { ...result, anilistUserId };
}

export async function importForAniListUser(
  appUserId: string,
  anilistUserId: number,
  accessToken: string | undefined,
  jobId?: string,
): Promise<{ success: boolean; data?: ImportResult; error?: string }> {
  const result: ImportResult = { imported: 0, updated: 0, errors: [] };

  // Renew before each batch. A retried step or a slow provider reply must not
  // write after a stale job has been closed or its account replaced.
  const renewJob = async () => {
    if (!jobId) return;
    const [active] = await db.update(anilistImportJob)
      .set({ updatedAt: new Date() })
      .where(and(
        eq(anilistImportJob.id, jobId),
        eq(anilistImportJob.userId, appUserId),
        eq(anilistImportJob.status, "running"),
        accessToken ? exists(db.select({ id: anilistAccount.id }).from(anilistAccount).where(and(
          eq(anilistAccount.userId, appUserId),
          eq(anilistAccount.anilistUserId, anilistUserId),
        ))) : undefined,
      )).returning({ id: anilistImportJob.id });
    if (!active) throw new Error("Import is no longer active or the linked account changed.");
  };

  const startedAt = new Date();
  for (const type of ["ANIME", "MANGA"] as AniListMediaType[]) {
    try {
      const collection = await getMediaListCollection(
        anilistUserId,
        type,
        accessToken,
      );

      const entriesByMediaId = new Map<number, NormalizedAniListEntry>();

      for (const list of collection.lists) {
        for (const entry of list.entries) {
          if (!entry.media?.id) {
            result.errors.push(`Skipped AniList entry ${entry.id}: missing media`);
            continue;
          }

          entriesByMediaId.set(entry.mediaId, {
            title: pickTitle(entry.media),
            type: anilistTypeToLocal(entry.media.type),
            status: anilistStatusToLocal(entry.status),
            progress: entry.progress,
            rewatchCount: entry.repeat ?? 0,
            total: pickTotal(entry),
            rating: entry.score > 0 ? entry.score : null,
            coverImage: pickCover(entry.media),
            notes: entry.notes ?? null,
            anilistMediaId: entry.mediaId,
            // A public list's entry IDs belong to its owner, even for a matching title.
            anilistListEntryId: accessToken ? entry.id : null,
            anilistUpdatedAt: entry.updatedAt ? new Date(entry.updatedAt * 1000) : null,
          });
        }
      }

      await importEntriesForType(
        appUserId,
        anilistTypeToLocal(type),
        [...entriesByMediaId.values()],
        result,
        startedAt,
        renewJob,
      );
    } catch (typeErr) {
      result.errors.push(
        `Failed to import ${type} list: ${
          typeErr instanceof Error ? typeErr.message : String(typeErr)
        }`,
      );
    }

    if (type === "ANIME") {
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }

  revalidatePath("/");
  revalidatePath("/home");

  if (result.imported === 0 && result.updated === 0 && result.errors.length > 0) {
    return {
      success: false,
      data: result,
      error: result.errors.join("\n"),
    };
  }

  return { success: true, data: result };
}

async function importEntriesForType(
  appUserId: string,
  localType: "anime" | "manga",
  entries: NormalizedAniListEntry[],
  result: ImportResult,
  startedAt: Date,
  renewJob: () => Promise<void>,
) {
  if (entries.length === 0) return;

  const anilistMediaIds = entries.map((entry) => entry.anilistMediaId);

  const existingLinkedRows = await db
    .select()
    .from(media)
    .where(
      and(
        eq(media.userId, appUserId),
        inArray(media.anilistMediaId, anilistMediaIds),
      ),
    );

  const existingByAniListId = new Map(
    existingLinkedRows.map((row) => [row.anilistMediaId, row]),
  );

  const unmatchedEntries = entries.filter(
    (entry) => !existingByAniListId.has(entry.anilistMediaId),
  );

  // Fetch unlinked manual entries of the same type so title matching is case-insensitive
  // and never overwrites a manga with an anime of the same name (or vice versa).
  const manualRows = unmatchedEntries.length
    ? await db
        .select()
        .from(media)
        .where(
          and(
            eq(media.userId, appUserId),
            eq(media.type, localType),
            isNull(media.anilistMediaId),
          ),
        )
    : [];

  const manualByTitle = new Map(
    manualRows.map((row) => [normalizeTitle(row.title), row]),
  );

  const updates: Array<{ id: string; data: MediaInsert }> = [];
  const inserts: MediaInsert[] = [];
  const now = new Date();

  for (const entry of entries) {
    const existing = existingByAniListId.get(entry.anilistMediaId);
    const title = normalizeTitle(entry.title);
    const manual = existing ? undefined : manualByTitle.get(title);
    const data: MediaInsert = {
      ...entry,
      userId: appUserId,
      anilistSyncStatus: entry.anilistListEntryId ? "synced" : "idle",
      anilistSyncedAt: entry.anilistListEntryId ? now : null,
      anilistSyncError: null,
      updatedAt: now,
    };

    if (existing) {
      updates.push({ id: existing.id, data });
    } else if (manual) {
      manualByTitle.delete(title);
      updates.push({
        id: manual.id,
        data: {
          ...data,
          title: manual.title,
          notes: manual.notes,
          total: entry.total ?? manual.total,
          coverImage: entry.coverImage || manual.coverImage,
        },
      });
    } else {
      inserts.push(data);
    }
  }

  for (const chunk of chunkArray(inserts, 200)) {
    await renewJob();
    try {
      const insertedRows = await db
        .insert(media)
        .values(chunk)
        .onConflictDoNothing()
        .returning({ id: media.id });
      result.imported += insertedRows.length;
      if (insertedRows.length !== chunk.length) {
        result.errors.push(`Kept ${chunk.length - insertedRows.length} entries added during import.`);
      }
    } catch (error) {
      result.errors.push(
        `Failed to insert ${chunk.length} AniList entries: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  await runInChunks(
    updates.map((update) => async () => {
      try {
        // Recheck when writing. A pull can overlap both a local edit and its
        // subsequent sync, even if the entry was clean when first selected.
        const { data, id } = update;
        const [saved] = await db
          .update(media)
          .set(data)
          .where(and(
            eq(media.id, id),
            eq(media.userId, appUserId),
            inArray(media.anilistSyncStatus, ["idle", "synced"]),
            lte(media.updatedAt, startedAt),
            or(isNull(media.anilistSyncedAt), lte(media.anilistSyncedAt, startedAt)),
            data.anilistListEntryId
              ? or(
                  isNull(media.anilistListEntryId),
                  isNull(media.anilistUpdatedAt),
                  // AniList timestamps have second precision, local edits have milliseconds.
                  data.anilistUpdatedAt
                    ? lt(media.anilistUpdatedAt, new Date(data.anilistUpdatedAt.getTime() + 1000))
                    : undefined,
                )
              // Older public imports stored the source owner's entry ID. A user
              // with no linked account can safely refresh and discard that ID.
              : or(
                  isNull(media.anilistListEntryId),
                  notExists(db.select({ id: anilistAccount.id }).from(anilistAccount)
                    .where(eq(anilistAccount.userId, appUserId))),
                ),
          ))
          .returning({ id: media.id });
        if (saved) result.updated++;
        else result.errors.push(`Skipped "${data.title}": protected a changed or linked entry.`);
      } catch (error) {
        result.errors.push(
          `Failed to update "${update.data.title ?? update.id}": ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
    }),
    25,
    renewJob,
  );
}

export function normalizeAniListUsername(input: string): string {
  const value = input.trim();
  if (!value) return "";

  try {
    const url = new URL(value);
    if (url.hostname.endsWith("anilist.co")) {
      const [, userSegment, username] = url.pathname.split("/");
      if (userSegment?.toLowerCase() === "user" && username) {
        return decodeURIComponent(username).replace(/^@/, "").trim();
      }
    }
  } catch {
    // Plain usernames are expected; URL parsing failure is not an error.
  }

  return value.replace(/^@/, "").trim();
}

function normalizeTitle(title: string): string {
  return title.trim().toLowerCase();
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

async function runInChunks(
  tasks: Array<() => Promise<void>>,
  size: number,
  renewJob: () => Promise<void>,
) {
  for (const chunk of chunkArray(tasks, size)) {
    await renewJob();
    await Promise.all(chunk.map((task) => task()));
  }
}
