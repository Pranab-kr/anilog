"use client";

import { useCallback, useEffect, useRef } from "react";
import { getAniListImportJob, type ImportJob } from "@/actions/anilist-import";

const POLL_INTERVAL_MS = 1500;
const MAX_ATTEMPTS = 200;

export interface PollJobResult {
  status: "completed" | "failed" | "timeout" | "aborted";
  job?: ImportJob;
}

/**
 * Unmount-safe polling helper for background AniList import/sync jobs.
 * Automatically aborts polling when the calling component unmounts.
 */
export function useAniListJobPoller() {
  const abortedRef = useRef(false);

  useEffect(() => {
    abortedRef.current = false;
    return () => {
      abortedRef.current = true;
    };
  }, []);

  const pollJob = useCallback(
    async (
      jobId: string,
      onUpdate?: (job: ImportJob) => void,
    ): Promise<PollJobResult> => {
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
        if (abortedRef.current) return { status: "aborted" };

        const response = await getAniListImportJob(jobId);
        if (abortedRef.current) return { status: "aborted" };
        if (!response.success || !response.data) continue;

        onUpdate?.(response.data);

        if (response.data.status === "completed") {
          return { status: "completed", job: response.data };
        }
        if (response.data.status === "failed") {
          return { status: "failed", job: response.data };
        }
      }

      return { status: "timeout" };
    },
    [],
  );

  return { pollJob, isAborted: () => abortedRef.current };
}
