"use server";

import { activeImports, expireStaleImports, linkedUserId } from "@/lib/anilist/connection";
import { progressStatus, progressTotal } from "@/lib/media-progress";
import { db } from "@/lib/db";
import { media } from "@/schema/media-schema";
import { getCurrentUser } from "@/lib/auth-session";
import { and, asc, desc, eq, ilike, inArray, isNotNull, ne, notExists, or, sql, type SQL } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { sendInngestEvent } from "@/lib/inngest/client";
import { anilistFetch } from "@/lib/anilist/client";
import {
  type ProgressWrite,
  createMediaSchema,
  updateMediaProgressSchema,
  updateMediaSchema,
} from "@/validation/media.validation";

export type MediaType = "anime" | "manga";
export type MediaStatus = "watching" | "rewatching" | "completed" | "paused" | "dropped" | "plan";
export type AniListSyncStatus = "idle" | "pending" | "syncing" | "synced" | "failed";
export type MediaSort = "title" | "score" | "progress" | "updatedAt" | "createdAt";

export interface CreateMediaInput {
  title: string;
  type: MediaType;
  status?: MediaStatus;
  coverImage?: string | null;
  progress?: number;
  rewatchCount?: number;
  total?: number | null;
  rating?: number | null;
  notes?: string | null;
  anilistMediaId?: number | null;
}

export interface MediaItem {
  id: string;
  title: string;
  type: MediaType;
  status: MediaStatus;
  coverImage: string | null;
  progress: number;
  rewatchCount: number;
  total: number | null;
  rating: number | null; // 0.0–10.0
  notes: string | null;
  userId: string;
  anilistMediaId: number | null;
  anilistListEntryId: number | null;
  anilistSyncStatus: AniListSyncStatus;
  anilistSyncError: string | null;
  anilistSyncedAt: Date | null;
  anilistUpdatedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpdateMediaInput {
  id: string;
  title?: string;
  type?: MediaType;
  status?: MediaStatus;
  coverImage?: string | null;
  progress?: number;
  rewatchCount?: number;
  total?: number | null;
  rating?: number | null; // 0.0–10.0
  notes?: string | null;
}

export interface MediaPageInput {
  type?: MediaType;
  status?: MediaStatus | "All";
  search?: string;
  page?: number;
  pageSize?: number;
  sort?: MediaSort;
}

export interface MediaPage {
  items: MediaItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface MediaAiringInfo {
  status: string | null;
  episodes: number | null;
  nextEpisode: number | null;
}

function revalidateLibraryPaths() {
  revalidatePath("/");
  revalidatePath("/home");
}

export async function createMedia(
  rawInput: CreateMediaInput,
): Promise<MediaUpdateResult> {
  try {
    const user = await getCurrentUser();
    const parsed = createMediaSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Invalid media input",
      };
    }

    const input = parsed.data;
    const total = input.total || null;
    const progress = input.status === "completed" && total ? total : input.progress ?? 0;
    if (total && progress > total) {
      return { success: false, error: "Progress cannot exceed total" };
    }
    const finishedAnime =
      input.type === "anime" && input.status === "watching" && progress === total;
    const status = finishedAnime ? "completed" : input.status ?? "plan";

    if (input.anilistMediaId) {
      const [existing] = await db
        .select()
        .from(media)
        .where(and(eq(media.userId, user.id), eq(media.anilistMediaId, input.anilistMediaId)));

      if (existing) {
        return { success: false, error: `"${existing.title}" is already in your list` };
      }
    }

    const [existingByTitle] = await db
      .select()
      .from(media)
      .where(
        and(
          eq(media.userId, user.id),
          eq(media.title, input.title),
          eq(media.type, input.type),
        ),
      );

    if (existingByTitle) {
      return { success: false, error: `"${input.title}" is already in your list` };
    }

    const anilistUserId = input.anilistMediaId ? await linkedUserId(user.id) : null;
    const [created] = await db
      .insert(media)
      .values({
        title: input.title,
        type: input.type,
        status,
        coverImage: input.coverImage ?? null,
        progress,
        rewatchCount: input.rewatchCount ?? 0,
        total,
        rating: input.rating ?? null,
        notes: input.notes ?? null,
        userId: user.id,
        anilistMediaId: input.anilistMediaId ?? null,
        anilistSyncStatus: anilistUserId ? "pending" : "idle",
        updatedAt: new Date(),
      })
      .returning();

    const data = await enqueueMediaSync(created, anilistUserId);
    revalidateLibraryPaths();
    return { success: true, data, promptForRating: finishedAnime && data.rating === null };
  } catch (error) {
    console.error("Error creating media:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create entry",
    };
  }
}

export async function getMediaPage(input: MediaPageInput = {}): Promise<{
  success: boolean;
  data?: MediaPage;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    const pageSize = Math.min(60, Math.max(1, Math.trunc(input.pageSize ?? 24)));
    const conditions: SQL[] = [eq(media.userId, user.id)];

    if (input.type) {
      conditions.push(eq(media.type, input.type));
    }

    if (input.status && input.status !== "All") {
      conditions.push(eq(media.status, input.status));
    }

    const search = input.search?.trim();
    if (search) {
      conditions.push(ilike(media.title, `%${search}%`));
    }

    const where = and(...conditions);

    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(media)
      .where(where);

    const sortCol = (() => {
      switch (input.sort) {
        case "title":
          return [asc(media.title)];
        case "score":
          return [sql`${media.rating} DESC NULLS LAST`, desc(media.updatedAt)];
        case "progress":
          return [desc(media.progress), desc(media.updatedAt)];
        case "createdAt":
          return [desc(media.createdAt)];
        // Imported entries use AniList's timestamp; manual entries fall back to local updatedAt.
        default:
          return [
            sql`COALESCE(${media.anilistUpdatedAt}, ${media.updatedAt}) DESC`,
            desc(media.createdAt),
          ];
      }
    })();

    const total = countRow?.count ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(totalPages, Math.max(1, Math.trunc(input.page ?? 1)));
    const items = await db
      .select()
      .from(media)
      .where(where)
      .orderBy(...sortCol, asc(media.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize);

    return {
      success: true,
      data: {
        items: items as MediaItem[],
        total,
        page,
        pageSize,
        totalPages,
      },
    };
  } catch (error) {
    console.error("Error fetching media page:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to fetch media",
    };
  }
}

interface MediaUpdateResult {
  success: boolean;
  data?: MediaItem;
  error?: string;
  promptForRating?: boolean;
  progressWrite?: ProgressWrite;
}

export async function updateMedia(
  rawInput: UpdateMediaInput,
): Promise<MediaUpdateResult> {
  try {
    const user = await getCurrentUser();
    const parsed = updateMediaSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Invalid update input",
      };
    }

    const input = parsed.data;

    const [existing] = await db
      .select()
      .from(media)
      .where(and(eq(media.id, input.id), eq(media.userId, user.id)));

    if (!existing) {
      return {
        success: false,
        error: "Media not found or unauthorized",
      };
    }

    if (input.title !== undefined && input.title !== existing.title) {
      const [duplicateMedia] = await db
        .select()
        .from(media)
        .where(
          and(
            eq(media.title, input.title),
            eq(media.userId, user.id),
            eq(media.type, input.type ?? existing.type),
          ),
        );

      if (duplicateMedia) {
        return {
          success: false,
          error: `A media with the title "${input.title}" already exists in your list`,
        };
      }
    }

    const updatedAt = new Date();
    const updateData: Partial<typeof media.$inferInsert> = {
      updatedAt,
    };

    if (input.title !== undefined) updateData.title = input.title;
    if (input.type !== undefined) updateData.type = input.type;
    if (input.coverImage !== undefined) updateData.coverImage = input.coverImage;
    if (input.total !== undefined) updateData.total = input.total || null;
    if (input.rating !== undefined) updateData.rating = input.rating;
    if (input.notes !== undefined) updateData.notes = input.notes;

    let nextStatus = input.status ?? existing.status;
    const nextTotal = (input.total === undefined ? existing.total : input.total) || null;
    let nextProgress = input.progress ?? existing.progress;

    if (input.status === "completed" && nextTotal !== null) {
      nextProgress = nextTotal;
    } else if (
      input.status === "rewatching" &&
      existing.status !== "rewatching"
    ) {
      nextProgress = input.progress ?? 0;
    }
    if (nextTotal && nextProgress > nextTotal && (input.progress !== undefined || input.total !== undefined)) {
      return { success: false, error: "Progress cannot exceed total" };
    }

    // Only infer completion when the editor left the status unchanged.
    const finishedAnime =
      (input.type ?? existing.type) === "anime" &&
      nextStatus === existing.status &&
      (nextStatus === "watching" || nextStatus === "rewatching" || nextStatus === "plan") &&
      nextTotal !== null &&
      existing.progress < nextTotal &&
      nextProgress === nextTotal;
    if (finishedAnime) nextStatus = "completed";

    if (nextStatus !== existing.status) updateData.status = nextStatus;
    if (input.progress !== undefined || nextProgress !== existing.progress) {
      updateData.progress = Math.max(0, nextProgress);
    }

    const completesRewatch =
      existing.status === "rewatching" &&
      nextStatus === "completed" &&
      nextTotal !== null &&
      nextProgress >= nextTotal;

    if (input.rewatchCount !== undefined) {
      updateData.rewatchCount = input.rewatchCount;
    } else if (completesRewatch) {
      updateData.rewatchCount = existing.rewatchCount + 1;
    }

    const anilistUserId = existing.anilistMediaId ? await linkedUserId(user.id) : null;
    if (existing.anilistMediaId) {
      updateData.anilistSyncStatus = anilistUserId ? "pending" : "idle";
      updateData.anilistSyncError = null;
      updateData.anilistUpdatedAt = updatedAt;
    }

    const [updatedMedia] = await db
      .update(media)
      .set(updateData)
      .where(and(eq(media.id, input.id), eq(media.userId, user.id)))
      .returning();

    if (!updatedMedia) return { success: false, error: "Entry no longer exists" };
    const data = await enqueueMediaSync(updatedMedia, anilistUserId);

    revalidateLibraryPaths();

    return {
      success: true,
      data,
      promptForRating: finishedAnime && updatedMedia.rating === null,
    };
  } catch (error) {
    console.error("Error updating media:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update media",
    };
  }
}

export async function updateMediaProgress(
  id: string,
  progress: number,
  episodes?: number,
  previous?: ProgressWrite,
): Promise<MediaUpdateResult> {
  try {
    const user = await getCurrentUser();
    const parsed = updateMediaProgressSchema.safeParse({ id, progress, episodes, previous });
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Invalid progress update",
      };
    }

    const { id: validId, progress: validProgress } = parsed.data;

    const [existing] = await db
      .select()
      .from(media)
      .where(and(eq(media.id, validId), eq(media.userId, user.id)));

    if (!existing) {
      return {
        success: false,
        error: "Media not found or unauthorized",
      };
    }

    const total = progressTotal(existing, parsed.data.episodes);
    if (total !== null && validProgress > total) {
      return { success: false, error: "Progress cannot exceed total" };
    }

    const anilistUserId = existing.anilistMediaId ? await linkedUserId(user.id) : null;
    const prior = parsed.data.previous;
    if (prior && (prior.anilistUserId !== anilistUserId ||
      prior.updatedAt.getTime() !== existing.updatedAt.getTime())) {
      return { success: false, error: "Entry or linked account changed. Refresh and try again." };
    }
    // A queued minus can reverse a completion already persisted by this burst.
    // A later independent decrement must leave historical repeats untouched.
    const undoRewatch = prior?.completedRewatch && existing.status === "completed" &&
      existing.progress === total && validProgress < total && existing.rewatchCount > 0;
    const newStatus = undoRewatch ? "rewatching" : progressStatus(existing, validProgress, total);
    const updatedAt = new Date(Math.max(Date.now(), (existing.updatedAt?.getTime() ?? 0) + 1));
    const finished =
      validProgress === total &&
      (existing.progress < total ||
        (existing.progress === total && existing.status !== "completed"));
    const completesRewatch = finished && existing.status === "rewatching";

    const [updatedMedia] = await db
      .update(media)
      .set({
        progress: validProgress,
        // Save a newly announced total with the final episode.
        ...(finished && !existing.total ? { total } : {}),
        status: newStatus,
        rewatchCount: existing.rewatchCount + (completesRewatch ? 1 : undoRewatch ? -1 : 0),
        anilistSyncStatus: anilistUserId ? "pending" : "idle",
        anilistSyncError: existing.anilistMediaId ? null : existing.anilistSyncError,
        anilistUpdatedAt: existing.anilistMediaId
          ? updatedAt
          : existing.anilistUpdatedAt,
        updatedAt,
      })
      .where(and(
        eq(media.id, validId),
        eq(media.userId, user.id),
        prior ? eq(media.updatedAt, prior.updatedAt) : undefined,
      ))
      .returning();

    if (!updatedMedia) return { success: false, error: "Entry no longer exists" };
    const data = await enqueueMediaSync(updatedMedia, anilistUserId);

    revalidateLibraryPaths();

    return {
      success: true,
      data,
      promptForRating: finished && updatedMedia.type === "anime",
      progressWrite: { updatedAt: data.updatedAt, anilistUserId, completedRewatch: completesRewatch },
    };
  } catch (error) {
    console.error("Error updating progress:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update progress",
    };
  }
}

export async function deleteMedia(id: string): Promise<{
  success: boolean;
  error?: string;
  warning?: string;
}> {
  try {
    const user = await getCurrentUser();
    const accountId = await linkedUserId(user.id);
    // A new edit can move an in-flight first sync back to pending before
    // the worker has saved the remote ID needed to delete that entry.
    const [deleted] = await db.delete(media)
      .where(and(
        eq(media.id, id),
        eq(media.userId, user.id),
        accountId ? ne(media.anilistSyncStatus, "syncing") : undefined,
        accountId ? or(ne(media.anilistSyncStatus, "pending"), isNotNull(media.anilistListEntryId)) : undefined,
      ))
      .returning({ entryId: media.anilistListEntryId });
    if (!deleted) {
      return { success: false, error: "Entry unavailable or syncing. Refresh and try again." };
    }

    revalidateLibraryPaths();
    if (accountId && deleted.entryId) {
      const result = await sendInngestEvent({
        name: "anilist/media.delete.requested",
        data: {
          userId: user.id,
          mediaId: id,
          anilistUserId: accountId,
          anilistListEntryId: deleted.entryId,
        },
      });
      if (!result.ok) {
        return { success: true, warning: "Removed locally. AniList deletion could not be queued. Remove the entry on AniList before syncing again." };
      }
    }
    return { success: true };
  } catch (error) {
    console.error("Error deleting media:", error);
    return { success: false, error: "Failed to delete media" };
  }
}

async function enqueueMediaSync(row: MediaItem, anilistUserId: number | null): Promise<MediaItem> {
  if (!anilistUserId) return row;

  const result = await sendInngestEvent({
    name: "anilist/media.sync.requested",
    data: {
      userId: row.userId,
      mediaId: row.id,
      anilistUserId,
      updatedAt: row.updatedAt.toISOString(),
    },
  });
  if (result.ok) return row;

  const [failed] = await db
    .update(media)
    .set({
      anilistSyncStatus: "failed",
      anilistSyncError: result.error ?? "Failed to queue AniList sync",
    })
    .where(and(
      eq(media.id, row.id),
      eq(media.userId, row.userId),
      eq(media.updatedAt, row.updatedAt),
      eq(media.anilistSyncStatus, "pending"),
    ))
    .returning();
  return failed ?? row;
}

// DELETE ALL - Wipe the current user's entire list (for a fresh AniList import)
export async function deleteAllMedia(): Promise<{
  success: boolean;
  deleted?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();

    await expireStaleImports(user.id);
    // Check in the DELETE itself so an import cannot slip between read and write.
    const deleted = await db
      .delete(media)
      .where(and(eq(media.userId, user.id), notExists(activeImports(user.id))))
      .returning({ id: media.id });
    if (!deleted.length && (await activeImports(user.id)).length) {
      return { success: false, error: "Wait for the current import or sync before clearing your library." };
    }

    revalidateLibraryPaths();

    return { success: true, deleted: deleted.length };
  } catch (error) {
    console.error("Error deleting all media:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to clear list",
    };
  }
}

/** Fetch current airing data for linked anime visible on the user's list page. */
export async function getMediaAiringInfo(
  anilistMediaIds: number[],
): Promise<{
  success: boolean;
  data?: Record<number, MediaAiringInfo>;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    const requestedIds = [
      ...new Set(
        anilistMediaIds.filter(
          (id) => Number.isInteger(id) && id > 0,
        ),
      ),
    ].slice(0, 50);

    if (requestedIds.length === 0) {
      return { success: true, data: {} };
    }

    const ownedRows = await db
      .select({ anilistMediaId: media.anilistMediaId })
      .from(media)
      .where(
        and(
          eq(media.userId, user.id),
          eq(media.type, "anime"),
          inArray(media.anilistMediaId, requestedIds),
        ),
      );

    const ownedIds = ownedRows.flatMap((row) =>
      row.anilistMediaId === null ? [] : [row.anilistMediaId],
    );

    if (ownedIds.length === 0) {
      return { success: true, data: {} };
    }

    const data = await anilistFetch<{
      Page: {
        media: Array<{
          id: number;
          status: string | null;
          episodes: number | null;
          nextAiringEpisode: {
            episode: number;
          } | null;
        }>;
      };
    }>(
      `query ($ids: [Int], $perPage: Int!) {
        Page(page: 1, perPage: $perPage) {
          media(id_in: $ids, type: ANIME) {
            id
            status
            episodes
            nextAiringEpisode {
              episode
            }
          }
        }
      }`,
      { ids: ownedIds, perPage: ownedIds.length },
    );

    const mapping: Record<number, MediaAiringInfo> = {};
    for (const item of data.Page.media) {
      mapping[item.id] = {
        status: item.status,
        episodes: item.episodes,
        nextEpisode: item.nextAiringEpisode?.episode ?? null,
      };
    }

    return { success: true, data: mapping };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to get airing information",
    };
  }
}

/** Fetch all AniList Media IDs and their watch status for the current user. */
export async function getUserMediaStatuses(): Promise<{
  success: boolean;
  data?: Record<number, MediaStatus>;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    const rows = await db
      .select({
        anilistMediaId: media.anilistMediaId,
        status: media.status,
      })
      .from(media)
      .where(eq(media.userId, user.id));

    const mapping: Record<number, MediaStatus> = {};
    for (const r of rows) {
      if (r.anilistMediaId !== null) {
        mapping[r.anilistMediaId] = r.status;
      }
    }

    return {
      success: true,
      data: mapping,
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to get user media statuses",
    };
  }
}

/** Fetch a media item by its AniList Media ID for the current user. */
export async function getMediaByAnilistId(anilistMediaId: number): Promise<{
  success: boolean;
  data?: MediaItem | null;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    const [row] = await db
      .select()
      .from(media)
      .where(
        and(
          eq(media.userId, user.id),
          eq(media.anilistMediaId, anilistMediaId),
        ),
      );
    return { success: true, data: row ?? null };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to get media by AniList ID",
    };
  }
}
