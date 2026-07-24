"use client";

import useSWR from "swr";
import {
  getMediaAiringInfo,
  type MediaAiringInfo,
} from "@/actions/media";

export function useMediaAiringInfo(anilistMediaIds: number[]) {
  const ids = [...new Set(anilistMediaIds)]
    .filter((id) => Number.isInteger(id) && id > 0)
    .sort((a, b) => a - b);
  const cacheKey = ids.length > 0 ? `media-airing-info:${ids.join(",")}` : null;

  const { data, error, isLoading } = useSWR(
    cacheKey,
    async () => {
      const result = await getMediaAiringInfo(ids);
      if (!result.success) {
        throw new Error(result.error ?? "Failed to load airing information");
      }
      return result.data ?? ({} as Record<number, MediaAiringInfo>);
    },
    {
      dedupingInterval: 5 * 60 * 1000,
      revalidateOnFocus: false,
    },
  );

  return {
    airingInfo: data ?? {},
    error,
    isLoading,
  };
}
