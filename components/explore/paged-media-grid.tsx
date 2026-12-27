"use client";

import { useRef, useState } from "react";
import useSWR from "swr";
import type { ExploreMediaItem } from "@/actions/explore";
import { ExploreMediaGrid } from "./explore-media-grid";

interface Page {
  items: ExploreMediaItem[];
  hasNextPage: boolean;
  page: number;
}

interface PagedMediaGridProps {
  cacheKey: string | null;
  fetchPage: (page: number) => Promise<{
    success: boolean;
    data?: ExploreMediaItem[];
    hasNextPage?: boolean;
    error?: string;
  }>;
  onAddToList: (item: ExploreMediaItem) => void;
}

export function PagedMediaGrid({ cacheKey, fetchPage, onAddToList }: PagedMediaGridProps) {
  const [current, setCurrent] = useState<Page | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  async function load(page: number): Promise<Page> {
    const result = await fetchPage(page);
    if (!result.success || !result.data) {
      throw new Error(result.error ?? "Failed to load");
    }
    return { page, items: result.data, hasNextPage: result.hasNextPage ?? false };
  }

  const first = useSWR(cacheKey, () => load(1), {
    dedupingInterval: 5 * 60 * 1000,
    shouldRetryOnError: false,
  });
  const displayed = current ?? first.data;

  async function navigate(page: number, append = false) {
    if (inFlight.current || !displayed) return;
    setError(null);
    if (page === 1) {
      setCurrent(null);
      return;
    }
    inFlight.current = true;
    setPending(true);
    try {
      const next = await load(page);
      setCurrent(append ? { ...next, items: [...displayed.items, ...next.items] } : next);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Failed to load");
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return (
    <ExploreMediaGrid
      items={displayed?.items ?? []}
      isLoading={!cacheKey || pending || first.isLoading}
      error={error ?? (!displayed && first.error ? first.error.message ?? "Failed to load" : null)}
      hasNextPage={displayed?.hasNextPage}
      page={displayed?.page}
      onRetry={() => void first.mutate()}
      onLoadMore={() => void navigate((displayed?.page ?? 1) + 1, true)}
      onGoToPage={(page) => void navigate(page)}
      onAddToList={onAddToList}
    />
  );
}
