"use server";

import { progressTotal } from "@/lib/media-progress";
import { db } from "@/lib/db";
import { media } from "@/schema/media-schema";
import { getCurrentUser } from "@/lib/auth-session";
import { and, asc, desc, eq, ilike, inArray, sql, type SQL } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { sendInngestEvent } from "@/lib/inngest/client";
import { anilistFetch } from "@/lib/anilist/client";
import {
  createMediaSchema,
  updateMediaProgressSchema,
  updateMediaSchema,
} from "@/validation/media.validation";

// Types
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
  airingAt: number | null;
}

function revalidateLibraryPaths() {
  revalidatePath("/");
  revalidatePath("/home");
}

// CREATE - Add new media entry
export async function createMedia(
  rawInput: CreateMediaInput,
): Promise<{ success: boolean; data?: MediaItem; error?: string }> {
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
    const status = input.status ?? "plan";
    const total = input.total ?? null;
    let progress = Math.max(0, input.progress ?? 0);

    if (status === "completed" && total !== null) {
      progress = total;
    } else if (status === "rewatching") {
      progress = 0;
    }

    // Check for duplicate by anilistMediaId (if provided)
    if (input.anilistMediaId) {
      const [existing] = await db
        .select()
        .from(media)
        .where(and(eq(media.userId, user.id), eq(media.anilistMediaId, input.anilistMediaId)));

      if (existing) {
        return { success: false, error: `"${existing.title}" is already in your list` };
      }
    }

    // Check for duplicate by title and type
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

    const [created] = await db
      .insert(media)
      .values({
        title: input.title,
        type: input.type,
        status,
        coverImage: input.coverImage ?? null,
        progress,
        rewatchCount: Math.max(0, input.rewatchCount ?? 0),
        total,
        rating: input.rating ?? null,
        notes: input.notes ?? null,
        userId: user.id,
        anilistMediaId: input.anilistMediaId ?? null,
        anilistSyncStatus: input.anilistMediaId ? "pending" : "idle",
      })
      .returning();

    if (created.anilistMediaId) {
      await enqueueMediaSync(user.id, created.id);
    }

    revalidateLibraryPaths();

    return { success: true, data: created as MediaItem };
  } catch (error) {
    console.error("Error creating media:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create entry",
    };
  }
}

// READ - Get a paginated media page for current user
export async function getMediaPage(input: MediaPageInput = {}): Promise<{
  success: boolean;
  data?: MediaPage;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    const page = Math.max(1, Math.trunc(input.page ?? 1));
    const pageSize = Math.min(60, Math.max(1, Math.trunc(input.pageSize ?? 24)));
    const offset = (page - 1) * pageSize;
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

    const items = await db
      .select()
      .from(media)
      .where(where)
      .orderBy(...sortCol)
      .limit(pageSize)
      .offset(offset);

    const total = countRow?.count ?? 0;

    return {
      success: true,
      data: {
        items: items as MediaItem[],
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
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
}

// UPDATE - Update media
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

    // First check if the media belongs to the user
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

    // Check for duplicate title (if title is being updated)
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
    if (input.total !== undefined) updateData.total = input.total;
    if (input.rating !== undefined) updateData.rating = input.rating;
    if (input.notes !== undefined) updateData.notes = input.notes;

    let nextStatus = input.status ?? existing.status;
    const nextTotal = input.total === undefined ? existing.total : input.total;
    let nextProgress = input.progress ?? existing.progress;

    if (input.status === "completed" && nextTotal !== null) {
      nextProgress = nextTotal;
    } else if (
      input.status === "rewatching" &&
      existing.status !== "rewatching"
    ) {
      nextProgress = 0;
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
      updateData.rewatchCount = Math.max(0, input.rewatchCount);
    } else if (completesRewatch) {
      updateData.rewatchCount = existing.rewatchCount + 1;
    }

    if (existing.anilistMediaId) {
      updateData.anilistSyncStatus = "pending";
      updateData.anilistSyncError = null;
      updateData.anilistUpdatedAt = updatedAt;
    }

    const [updatedMedia] = await db
      .update(media)
      .set(updateData)
      .where(and(eq(media.id, input.id), eq(media.userId, user.id)))
      .returning();

    if (updatedMedia.anilistMediaId) {
      await enqueueMediaSync(user.id, updatedMedia.id);
    }

    revalidateLibraryPaths();

    return {
      success: true,
      data: updatedMedia as MediaItem,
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

// UPDATE - Update progress only (quick update)
export async function updateMediaProgress(
  id: string,
  progress: number,
  episodes?: number,
): Promise<MediaUpdateResult> {
  try {
    const user = await getCurrentUser();
    const parsed = updateMediaProgressSchema.safeParse({ id, progress, episodes });
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Invalid progress update",
      };
    }

    const { id: validId, progress: validProgress } = parsed.data;

    // Get current media to determine new status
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

    // Auto-update status based on progress
    let newStatus: MediaStatus = existing.status as MediaStatus;
    if (validProgress === 0 && existing.status !== "rewatching") {
      newStatus = "plan";
    } else if (validProgress === total) {
      newStatus = "completed";
    } else if (validProgress > 0 && existing.status === "plan") {
      // Only bump plan -> watching; preserve watching/paused/dropped/rewatching
      newStatus = "watching";
    }

    const updatedAt = new Date();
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
        rewatchCount: completesRewatch
          ? existing.rewatchCount + 1
          : existing.rewatchCount,
        anilistSyncStatus: existing.anilistMediaId ? "pending" : existing.anilistSyncStatus,
        anilistSyncError: existing.anilistMediaId ? null : existing.anilistSyncError,
        anilistUpdatedAt: existing.anilistMediaId
          ? updatedAt
          : existing.anilistUpdatedAt,
        updatedAt,
      })
      .where(and(eq(media.id, validId), eq(media.userId, user.id)))
      .returning();

    if (updatedMedia.anilistMediaId) {
      await enqueueMediaSync(user.id, updatedMedia.id);
    }

    revalidateLibraryPaths();

    return {
      success: true,
      data: updatedMedia as MediaItem,
      promptForRating: finished && updatedMedia.type === "anime",
    };
  } catch (error) {
    console.error("Error updating progress:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update progress",
    };
  }
}

// DELETE - Delete media
export async function deleteMedia(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await getCurrentUser();

    // First check if the media belongs to the user
    const [existing] = await db
      .select()
      .from(media)
      .where(and(eq(media.id, id), eq(media.userId, user.id)));

    if (!existing) {
      return {
        success: false,
        error: "Media not found or unauthorized",
      };
    }

    await db
      .delete(media)
      .where(and(eq(media.id, id), eq(media.userId, user.id)));

    if (existing.anilistListEntryId) {
      await sendInngestEvent({
        name: "anilist/media.delete.requested",
        data: {
          userId: user.id,
          mediaId: existing.id,
          anilistListEntryId: existing.anilistListEntryId,
        },
      });
    }

    revalidateLibraryPaths();

    return {
      success: true,
    };
  } catch (error) {
    console.error("Error deleting media:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete media",
    };
  }
}

async function enqueueMediaSync(userId: string, mediaId: string) {
  const result = await sendInngestEvent({
    name: "anilist/media.sync.requested",
    data: { userId, mediaId },
  });

  if (!result.ok) {
    await db
      .update(media)
      .set({
        anilistSyncStatus: "failed",
        anilistSyncError: result.error ?? "Failed to queue AniList sync",
      })
      .where(and(eq(media.id, mediaId), eq(media.userId, userId)));
  }
}

// DELETE ALL - Wipe the current user's entire list (for a fresh AniList import)
export async function deleteAllMedia(): Promise<{
  success: boolean;
  deleted?: number;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();

    const deleted = await db
      .delete(media)
      .where(eq(media.userId, user.id))
      .returning({ id: media.id });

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
            airingAt: number;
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
              airingAt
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
        airingAt: item.nextAiringEpisode?.airingAt ?? null,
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
