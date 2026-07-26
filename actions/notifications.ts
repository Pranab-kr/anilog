"use server";

import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { anilistAccount } from "@/schema/media-schema";
import {
  getNotifications,
  getUnreadCount,
  type AniListNotification,
} from "@/lib/anilist/notifications";

export interface NotificationFeed {
  connected: boolean;
  unreadCount: number;
  notifications: AniListNotification[];
}

const DISCONNECTED: NotificationFeed = {
  connected: false,
  unreadCount: 0,
  notifications: [],
};

async function getAccessToken(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const [row] = await db
    .select({ accessToken: anilistAccount.accessToken })
    .from(anilistAccount)
    .where(eq(anilistAccount.userId, session.user.id));
  return row?.accessToken ?? null;
}

/**
 * Fetch the notification feed.
 *
 * `markRead` is passed through to AniList's `resetNotificationCount`, which is
 * how the unread badge is cleared — there is no separate mutation.
 */
export async function getAniListNotifications(
  markRead = false,
): Promise<{ success: boolean; data?: NotificationFeed; error?: string }> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) return { success: true, data: DISCONNECTED };

    // Read the count before resetting it, or it always comes back as 0.
    const unreadCount = await getUnreadCount(accessToken);
    const { notifications } = await getNotifications(accessToken, {
      perPage: 15,
      markRead,
    });

    return {
      success: true,
      data: {
        connected: true,
        unreadCount: markRead ? 0 : unreadCount,
        notifications,
      },
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to load AniList notifications",
    };
  }
}
