import { and, eq, inArray, isNotNull, lte } from "drizzle-orm";
import { NonRetriableError } from "inngest";
import { db } from "@/lib/db";
import { inngest } from "@/lib/inngest/client";
import { anilistAccount, anilistImportJob, media } from "@/schema/media-schema";
import { AniListError, deleteMediaListEntry, saveMediaListEntry } from "@/lib/anilist/client";
import { localStatusToAnilist } from "@/lib/anilist/mapping";
import {
  importForAniListUser,
  importPublicListForUser,
} from "@/lib/anilist/importer";
import { decryptAniListToken } from "@/lib/anilist/token-crypto";

async function loadDecryptedAccessToken(
  userId: string,
  anilistUserId: number,
): Promise<string | null> {
  const [account] = await db
    .select({ accessToken: anilistAccount.accessToken })
    .from(anilistAccount)
    .where(and(
      eq(anilistAccount.userId, userId),
      eq(anilistAccount.anilistUserId, anilistUserId),
    ));

  return account ? decryptAniListToken(account.accessToken) : null;
}

export const syncMediaToAniList = inngest.createFunction(
  {
    id: "sync-media-to-anilist",
    triggers: [{ event: "anilist/media.sync.requested" }],
    // An older event delivered late must not debounce away a newer edit.
    debounce: {
      key: "event.data.mediaId + ':' + event.data.updatedAt",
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
    const { mediaId, userId, anilistUserId, updatedAt } = event.data as {
      mediaId: string;
      userId: string;
      anilistUserId?: number;
      updatedAt?: string;
    };

    // Keep the claim and provider request in one step. Inngest re-runs the
    // version and account checks on each retry and never persists tokens.
    return step.run("sync media", async () => {
      const target = and(eq(media.id, mediaId), eq(media.userId, userId));
      if (!anilistUserId || !updatedAt) {
        // A pre-deployment event cannot safely identify its destination.
        await db.update(media).set({
          anilistSyncStatus: "failed",
          anilistSyncError: "This sync predates account verification. Save the entry again to retry.",
        }).where(and(
          target,
          inArray(media.anilistSyncStatus, ["pending", "syncing"]),
          lte(media.updatedAt, new Date(event.ts)),
        ));
        return { skipped: true };
      }

      const version = and(target, eq(media.updatedAt, new Date(updatedAt)));
      const [row] = await db
        .update(media)
        .set({ anilistSyncStatus: "syncing", anilistSyncError: null })
        .where(and(
          version,
          isNotNull(media.anilistMediaId),
          inArray(media.anilistSyncStatus, ["pending", "syncing", "failed"]),
        ))
        .returning();
      if (!row?.anilistMediaId) return { skipped: true };

      const claimed = and(version, eq(media.anilistSyncStatus, "syncing"));
      try {
        const token = await loadDecryptedAccessToken(userId, anilistUserId);
        if (!token) {
          await db.update(media).set({ anilistSyncStatus: "idle" }).where(claimed);
          return { skipped: true };
        }

        const savedEntry = await saveMediaListEntry(
          {
            mediaId: row.anilistMediaId,
            status: localStatusToAnilist(row.status),
            progress: row.progress,
            repeat: row.rewatchCount,
            score: row.rating ?? undefined,
            notes: row.notes ?? undefined,
          },
          token,
        );

        // A later edit owns its own pending status, including after a retry.
        const [saved] = await db
          .update(media)
          .set({
            anilistListEntryId: savedEntry.id,
            anilistUpdatedAt: new Date(savedEntry.updatedAt * 1000),
            anilistSyncStatus: "synced",
            anilistSyncedAt: new Date(),
          })
          .where(claimed)
          .returning({ id: media.id });
        return saved ? { synced: true, entryId: savedEntry.id } : { skipped: true };
      } catch (error) {
        const message = error instanceof Error ? error.message : "AniList sync failed";
        await db
          .update(media)
          .set({ anilistSyncStatus: "failed", anilistSyncError: message })
          .where(claimed);
        if (error instanceof AniListError && error.status < 500 && error.status !== 429) {
          throw new NonRetriableError(message);
        }
        throw error;
      }
    });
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
    const { userId, anilistUserId, anilistListEntryId } = event.data as {
      userId: string;
      anilistUserId?: number;
      anilistListEntryId: number;
    };
    if (!anilistUserId) {
      throw new NonRetriableError("Cannot verify the account for this earlier deletion.");
    }

    const deleted = await step.run("delete anilist entry", async () => {
      const accessToken = await loadDecryptedAccessToken(userId, anilistUserId);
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
    idempotency: "event.data.jobId",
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
        .where(and(
          eq(anilistImportJob.id, jobId),
          eq(anilistImportJob.userId, userId),
          // A committed claim can lose its step response. Allow the same
          // job to resume, but never reopen a completed or expired job.
          inArray(anilistImportJob.status, ["queued", "running"]),
        ))
        .returning();

      return row;
    });

    if (!job) return { skipped: true };
    const runningJob = and(
      eq(anilistImportJob.id, jobId),
      eq(anilistImportJob.userId, userId),
      eq(anilistImportJob.status, "running"),
    );

    try {
      const result = await step.run("import anilist list", async () => {
        if (job.source === "public") {
          return importPublicListForUser(userId, job.username ?? "", jobId);
        }

        const [account] = await db
          .select({
            anilistUserId: anilistAccount.anilistUserId,
            accessToken: anilistAccount.accessToken,
          })
          .from(anilistAccount)
          .where(eq(anilistAccount.userId, userId));

        if (!account || account.anilistUserId !== job.anilistUserId) {
          return { success: false, error: "The linked AniList account changed. Start a new sync." };
        }

        const importResult = await importForAniListUser(
          userId,
          account.anilistUserId,
          decryptAniListToken(account.accessToken),
          jobId,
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
            updated: result.data?.updated ?? 0,
            errors: result.data?.errors.length
              ? result.data.errors.join("\n")
              : null,
            error: result.success ? null : result.error ?? "Import failed",
            completedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(runningJob);
      });

      if (!result.success) {
        throw new NonRetriableError(result.error ?? "Import failed");
      }

      return { imported: result.data?.imported ?? 0, updated: result.data?.updated ?? 0 };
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
            .where(runningJob);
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
