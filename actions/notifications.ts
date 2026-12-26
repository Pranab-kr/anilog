"use server";

import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { getOptionalUser } from "@/lib/auth-session";
import { anilistAccount } from "@/schema/media-schema";
import { decryptAniListToken } from "@/lib/anilist/token-crypto";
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
  const user = await getOptionalUser();
  if (!user) return null;
  const [row] = await db
    .select({ accessToken: anilistAccount.accessToken })
    .from(anilistAccount)
    .where(eq(anilistAccount.userId, user.id));
  return row ? decryptAniListToken(row.accessToken) : null;
}

/** Fetch the notification feed. */
export async function getAniListNotifications(
  markRead = false,
): Promise<{ success: boolean; data?: NotificationFeed; error?: string }> {
  try {
    const accessToken = await getAccessToken();
    if (!accessToken) return { success: true, data: DISCONNECTED };

    // Read the unread count before resetting only when we're not clearing it.
    const unreadCount = markRead ? 0 : await getUnreadCount(accessToken);
    const { notifications } = await getNotifications(accessToken, {
      perPage: 15,
      markRead,
    });

    return {
      success: true,
      data: {
        connected: true,
        unreadCount,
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
