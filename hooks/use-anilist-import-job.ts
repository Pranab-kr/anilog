"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { mutate } from "swr";
import {
  getAniListImportJob,
  syncFromAniList,
  type ImportJob,
} from "@/actions/anilist-import";
import { useMediaStore } from "@/store/media-store";

const POLL_INTERVAL_MS = 1500;
const MAX_ATTEMPTS = 200;

// Settings and the library share a document. Finish refreshing both caches
// even when the initiating component unmounts during client navigation.
export async function pollJob(jobId: string, onUpdate?: (job: ImportJob) => void) {
  const { markStale, fetchMedia } = useMediaStore.getState();
  markStale();
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    const response = await getAniListImportJob(jobId);
    if (!response.success || !response.data) {
      throw new Error(response.error ?? "Could not check the background job");
    }

    const job = response.data;
    onUpdate?.(job);
    if (job.status === "completed" || job.status === "failed") {
      await fetchMedia({ background: true });
      void mutate("user-media-statuses");
      return job;
    }
  }

  markStale();
  return null;
}

export function useAniListSync() {
  const [syncing, setSyncing] = useState(false);
  const syncFromAniListToLibrary = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await useMediaStore.getState().waitForProgress();
      const result = await syncFromAniList();
      if (!result.success || !result.data) {
        throw new Error(result.error ?? "Sync failed");
      }

      toast.success("AniList sync queued");
      const job = await pollJob(result.data.jobId);
      if (!job) {
        toast.warning("Sync is still running in the background");
      } else if (job.status === "failed") {
        toast.error(job.error ?? "Sync failed");
      } else {
        const message = `Synced ${job.imported} new and ${job.updated} updated entries`;
        if (job.errors) toast.warning(message, { description: job.errors.split("\n")[0] });
        else toast.success(message);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not complete sync");
    } finally {
      setSyncing(false);
    }
  }, [syncing]);

  return { syncing, syncFromAniListToLibrary };
}
