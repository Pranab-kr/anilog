"use client";

import useSWR from "swr";
import { getUserMediaStatuses } from "@/actions/media";

export function useUserMediaStatuses() {
  const { data, error, isLoading, mutate } = useSWR(
    "user-media-statuses",
    async () => {
      const res = await getUserMediaStatuses();
      if (res.success && res.data) {
        return res.data;
      }
      throw new Error(res.error ?? "Failed to load library statuses");
    }
  );

  return {
    statuses: data || {},
    error,
    isLoading,
    mutate,
  };
}
