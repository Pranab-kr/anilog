"use client";

import { useCallback } from "react";
import useSWR from "swr";
import {
  getAniListNotifications,
  type NotificationFeed,
} from "@/actions/notifications";

const KEY = "anilist-notifications";
const REFRESH_MS = 5 * 60 * 1000;

export function useAniListNotifications() {
  const { data, isLoading, mutate } = useSWR<NotificationFeed>(
    KEY,
    async () => {
      const res = await getAniListNotifications(false);
      if (!res.success || !res.data) {
        throw new Error(res.error ?? "Failed to load notifications");
      }
      return res.data;
    },
    {
      refreshInterval: REFRESH_MS,
      revalidateOnFocus: true,
      shouldRetryOnError: false,
    },
  );

  /** Clears the AniList unread badge; safe to call on dropdown open. */
  const markRead = useCallback(async () => {
    if (!data?.connected || data.unreadCount === 0) return;
    await mutate({ ...data, unreadCount: 0 }, { revalidate: false });
    const res = await getAniListNotifications(true);
    if (res.success && res.data) {
      await mutate(res.data, { revalidate: false });
    }
  }, [data, mutate]);

  return {
    connected: data?.connected ?? false,
    unreadCount: data?.unreadCount ?? 0,
    notifications: data?.notifications ?? [],
    loading: isLoading,
    markRead,
  };
}
