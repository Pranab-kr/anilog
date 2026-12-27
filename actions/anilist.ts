"use server";

import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { anilistAccount } from "@/schema/media-schema";
import { getCurrentUser } from "@/lib/auth-session";
import { activeImports, clearAniListLinks, expireStaleImports } from "@/lib/anilist/connection";
import {
  buildAuthorizationUrl,
  isAnilistConfigured,
} from "@/lib/anilist/oauth";

const OAUTH_STATE_COOKIE = "anilist_oauth_state";
const OAUTH_STATE_MAX_AGE_SECONDS = 10 * 60;

export interface AniListConnection {
  connected: boolean;
  username: string | null;
  anilistUserId: number | null;
}

/** Get the AniList account row for the current app user (or null). */
async function getAnilistAccountRow() {
  const user = await getCurrentUser();
  const [row] = await db
    .select()
    .from(anilistAccount)
    .where(eq(anilistAccount.userId, user.id));
  return { user, row };
}

export async function checkAniListConfigured(): Promise<boolean> {
  return isAnilistConfigured();
}

export async function getAniListConnection(): Promise<{
  success: boolean;
  data?: AniListConnection;
  error?: string;
}> {
  try {
    const { row } = await getAnilistAccountRow();
    return {
      success: true,
      data: row
        ? {
            connected: true,
            username: row.anilistUsername,
            anilistUserId: row.anilistUserId,
          }
        : { connected: false, username: null, anilistUserId: null },
    };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to get AniList connection",
    };
  }
}

/** Build the AniList OAuth authorization URL with a CSRF state nonce cookie. */
export async function getAniListAuthUrl(): Promise<{
  success: boolean;
  url?: string;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();
    if (!isAnilistConfigured()) {
      return { success: false, error: "AniList is not configured" };
    }

    const state = randomBytes(32).toString("hex");
    const cookieStore = await cookies();
    cookieStore.set(OAUTH_STATE_COOKIE, `${user.id}:${state}`, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/anilist/callback",
      maxAge: OAUTH_STATE_MAX_AGE_SECONDS,
    });

    return { success: true, url: buildAuthorizationUrl(state) };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to build auth URL",
    };
  }
}

export async function disconnectAniList(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const { user, row } = await getAnilistAccountRow();
    if (!row) {
      return { success: true };
    }

    await expireStaleImports(user.id);
    if ((await activeImports(user.id)).length) {
      return { success: false, error: "Wait for the current import or sync before disconnecting." };
    }
    await db.batch([
      db.delete(anilistAccount).where(
        and(eq(anilistAccount.userId, user.id), eq(anilistAccount.id, row.id)),
      ),
      clearAniListLinks(user.id),
    ]);

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to disconnect AniList",
    };
  }
}
