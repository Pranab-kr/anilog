"use server";

import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth-session";
import { sendInngestEvent } from "@/lib/inngest/client";
import { anilistAccount, anilistImportJob } from "@/schema/media-schema";
import { normalizeAniListUsername } from "@/lib/anilist/importer";

const jobFields = {
  id: anilistImportJob.id,
  source: anilistImportJob.source,
  status: anilistImportJob.status,
  username: anilistImportJob.username,
  anilistUserId: anilistImportJob.anilistUserId,
  imported: anilistImportJob.imported,
  updated: anilistImportJob.updated,
  errors: anilistImportJob.errors,
  error: anilistImportJob.error,
  createdAt: anilistImportJob.createdAt,
  startedAt: anilistImportJob.startedAt,
  completedAt: anilistImportJob.completedAt,
  updatedAt: anilistImportJob.updatedAt,
};

export type ImportJob = Pick<typeof anilistImportJob.$inferSelect, keyof typeof jobFields>;

export interface QueuedImport {
  jobId: string;
  job: ImportJob;
}

export async function importPublicAniListList(
  username: string,
): Promise<{
  success: boolean;
  data?: QueuedImport;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    const normalizedUsername = normalizeAniListUsername(username);

    if (!normalizedUsername) {
      return { success: false, error: "AniList username is required" };
    }

    const [job] = await db
      .insert(anilistImportJob)
      .values({
        userId: user.id,
        source: "public",
        username: normalizedUsername,
      })
      .returning(jobFields);

    return await enqueueImportJob(user.id, job);
  } catch (error) {
    console.error("Import enqueue error:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to queue AniList import",
    };
  }
}

export async function syncFromAniList(): Promise<{
  success: boolean;
  data?: QueuedImport;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();

    const [acct] = await db
      .select()
      .from(anilistAccount)
      .where(eq(anilistAccount.userId, user.id));

    if (!acct) {
      return { success: false, error: "AniList is not connected" };
    }

    const [job] = await db
      .insert(anilistImportJob)
      .values({
        userId: user.id,
        source: "connected",
        username: acct.anilistUsername,
        anilistUserId: acct.anilistUserId,
      })
      .returning(jobFields);

    return await enqueueImportJob(user.id, job);
  } catch (error) {
    console.error("Sync enqueue error:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to queue AniList sync",
    };
  }
}

export async function getAniListImportJob(
  jobId: string,
): Promise<{ success: boolean; data?: ImportJob; error?: string }> {
  try {
    const user = await getCurrentUser();
    const [job] = await db
      .select(jobFields)
      .from(anilistImportJob)
      .where(and(eq(anilistImportJob.id, jobId), eq(anilistImportJob.userId, user.id)));

    if (!job) {
      return { success: false, error: "Import job not found" };
    }

    return { success: true, data: job };
  } catch (error) {
    console.error("Import job lookup error:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to load import job",
    };
  }
}

async function enqueueImportJob(
  userId: string,
  job: ImportJob,
) {
  const jobId = job.id;
  const result = await sendInngestEvent({
    name: "anilist/import.requested",
    data: { userId, jobId },
  });

  if (!result.ok) {
    const message = result.error ?? "Failed to queue background import job";
    await db
      .update(anilistImportJob)
      .set({
        status: "failed",
        error: message,
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(anilistImportJob.id, jobId), eq(anilistImportJob.userId, userId)));
    return { success: false, error: message };
  }

  return { success: true, data: { jobId, job } };
}
