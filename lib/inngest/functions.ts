import { and, eq } from "drizzle-orm";
import { NonRetriableError } from "inngest";
import { db } from "@/lib/db";
import { inngest } from "@/lib/inngest/client";
import { anilistAccount, anilistImportJob, media } from "@/schema/media-schema";
import { deleteMediaListEntry, saveMediaListEntry } from "@/lib/anilist/client";
import { localStatusToAnilist } from "@/lib/anilist/mapping";
import {
  importForAniListUser,
  importPublicListForUser,
} from "@/lib/anilist/importer";
import { decryptAniListToken } from "@/lib/anilist/token-crypto";

import type { MediaStatus } from "@/actions/media";

async function loadDecryptedAccessToken(userId: string): Promise<string | null> {
  const [account] = await db
    .select({ accessToken: anilistAccount.accessToken })
    .from(anilistAccount)
    .where(eq(anilistAccount.userId, userId));

  return account ? decryptAniListToken(account.accessToken) : null;
}

export const syncMediaToAniList = inngest.createFunction(
  {
    id: "sync-media-to-anilist",
    triggers: [{ event: "anilist/media.sync.requested" }],
    debounce: {
      key: "event.data.mediaId",
      period: "2s",
      timeout: "15s",
    },
    throttle: {
      limit: 25,
      period: "1m",
      burst: 5,
      key: "event.data.userId",
    },
    concurrency: {
      limit: 1,
      key: "event.data.mediaId",
    },
  },
  async ({ event, step }) => {
    const { mediaId, userId } = event.data as {
      mediaId: string;
      userId: string;
    };

    // Never return accessToken from a step — Inngest persists step outputs in logs.
    const mediaRow = await step.run("load media", async () => {
      const [row] = await db
        .select({
          id: media.id,
          anilistMediaId: media.anilistMediaId,
          status: media.status,
          progress: media.progress,
          rewatchCount: media.rewatchCount,
          rating: media.rating,
          notes: media.notes,
        })
        .from(media)
        .where(and(eq(media.id, mediaId), eq(media.userId, userId)));

      if (!row?.anilistMediaId) return null;

      const [account] = await db
        .select({ id: anilistAccount.id })
        .from(anilistAccount)
        .where(eq(anilistAccount.userId, userId));

      if (!account) return null;
      return row;
    });

    if (!mediaRow) return { skipped: true };

    await step.run("mark syncing", async () => {
      await db
        .update(media)
        .set({
          anilistSyncStatus: "syncing",
          anilistSyncError: null,
        })
        .where(and(eq(media.id, mediaId), eq(media.userId, userId)));
    });

    try {
      const entryId = await step.run("save anilist entry", async () => {
        const accessToken = await loadDecryptedAccessToken(userId);
        if (!accessToken) return null;

        return saveMediaListEntry(
          {
            mediaId: mediaRow.anilistMediaId as number,
            status: localStatusToAnilist(mediaRow.status as MediaStatus),
            progress: mediaRow.progress,
            repeat: mediaRow.rewatchCount,
            score: mediaRow.rating ?? undefined,
            notes: mediaRow.notes ?? undefined,
          },
          accessToken,
        );
      });

      if (entryId === null) return { skipped: true };

      await step.run("mark synced", async () => {
        await db
          .update(media)
          .set({
            anilistListEntryId: entryId,
            anilistSyncStatus: "synced",
            anilistSyncError: null,
            anilistSyncedAt: new Date(),
          })
          .where(and(eq(media.id, mediaId), eq(media.userId, userId)));
      });

      return { synced: true, entryId };
    } catch (error) {
      await step.run("mark sync failed", async () => {
        await db
          .update(media)
          .set({
            anilistSyncStatus: "failed",
            anilistSyncError:
              error instanceof Error ? error.message : "AniList sync failed",
          })
          .where(and(eq(media.id, mediaId), eq(media.userId, userId)));
      });
      throw error;
    }
  },
);

export const deleteMediaFromAniList = inngest.createFunction(
  {
    id: "delete-media-from-anilist",
    triggers: [{ event: "anilist/media.delete.requested" }],
    throttle: {
      limit: 25,
      period: "1m",
      burst: 5,
      key: "event.data.userId",
    },
  },
  async ({ event, step }) => {
    const { userId, anilistListEntryId } = event.data as {
      userId: string;
      anilistListEntryId: number;
    };

    const deleted = await step.run("delete anilist entry", async () => {
      const accessToken = await loadDecryptedAccessToken(userId);
      if (!accessToken) return false;
      await deleteMediaListEntry(anilistListEntryId, accessToken);
      return true;
    });

    return deleted ? { deleted: true } : { skipped: true };
  },
);

export const runAniListImport = inngest.createFunction(
  {
    id: "run-anilist-import",
    triggers: [{ event: "anilist/import.requested" }],
    concurrency: {
      limit: 1,
      key: "event.data.userId",
    },
  },
  async ({ event, step }) => {
    const { jobId, userId } = event.data as {
      jobId: string;
      userId: string;
    };

    const job = await step.run("mark import running", async () => {
      const [row] = await db
        .update(anilistImportJob)
        .set({
          status: "running",
          startedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(anilistImportJob.id, jobId), eq(anilistImportJob.userId, userId)))
        .returning();

      return row;
    });

    if (!job) return { skipped: true };

    try {
      const result = await step.run("import anilist list", async () => {
        if (job.source === "public") {
          return importPublicListForUser(userId, job.username ?? "");
        }

        const [account] = await db
          .select({
            anilistUserId: anilistAccount.anilistUserId,
            accessToken: anilistAccount.accessToken,
          })
          .from(anilistAccount)
          .where(eq(anilistAccount.userId, userId));

        if (!account) {
          return { success: false, error: "AniList is not connected" };
        }

        const importResult = await importForAniListUser(
          userId,
          account.anilistUserId,
          decryptAniListToken(account.accessToken),
        );

        return { ...importResult, anilistUserId: account.anilistUserId };
      });

      await step.run("finish import job", async () => {
        await db
          .update(anilistImportJob)
          .set({
            status: result.success ? "completed" : "failed",
            anilistUserId: result.anilistUserId ?? job.anilistUserId,
            imported: result.data?.imported ?? 0,
            updated: result.data?.skipped ?? 0,
            errors: result.data?.errors.length
              ? result.data.errors.join("\n")
              : null,
            error: result.success ? null : result.error ?? "Import failed",
            completedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(and(eq(anilistImportJob.id, jobId), eq(anilistImportJob.userId, userId)));
      });

      if (!result.success) {
        throw new NonRetriableError(result.error ?? "Import failed");
      }

      return { imported: result.data?.imported ?? 0, updated: result.data?.skipped ?? 0 };
    } catch (error) {
      if (!(error instanceof NonRetriableError)) {
        await step.run("mark import failed", async () => {
          await db
            .update(anilistImportJob)
            .set({
              status: "failed",
              error: error instanceof Error ? error.message : "Import failed",
              completedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(and(eq(anilistImportJob.id, jobId), eq(anilistImportJob.userId, userId)));
        });
      }
      throw error;
    }
  },
);

export const functions = [
  syncMediaToAniList,
  deleteMediaFromAniList,
  runAniListImport,
];
