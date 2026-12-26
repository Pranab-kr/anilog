"use server";

import "server-only";

import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth-session";
import { sendInngestEvent } from "@/lib/inngest/client";
import { anilistAccount, anilistImportJob } from "@/schema/media-schema";
import { normalizeAniListUsername } from "@/lib/anilist/importer";

export interface ImportJob {
  id: string;
  source: "connected" | "public";
  status: "queued" | "running" | "completed" | "failed";
  username: string | null;
  anilistUserId: number | null;
  imported: number;
  updated: number;
  errors: string | null;
  error: string | null;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  updatedAt: Date;
}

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
      .returning();

    const enqueued = await enqueueImportJob(user.id, job.id);
    if (!enqueued.ok) {
      return { success: false, error: enqueued.error };
    }

    return {
      success: true,
      data: { jobId: job.id, job: job as ImportJob },
    };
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
      .returning();

    const enqueued = await enqueueImportJob(user.id, job.id);
    if (!enqueued.ok) {
      return { success: false, error: enqueued.error };
    }

    return {
      success: true,
      data: { jobId: job.id, job: job as ImportJob },
    };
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
      .select()
      .from(anilistImportJob)
      .where(and(eq(anilistImportJob.id, jobId), eq(anilistImportJob.userId, user.id)));

    if (!job) {
      return { success: false, error: "Import job not found" };
    }

    return { success: true, data: job as ImportJob };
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
  jobId: string,
): Promise<{ ok: boolean; error?: string }> {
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
    return { ok: false, error: message };
  }

  return { ok: true };
}
