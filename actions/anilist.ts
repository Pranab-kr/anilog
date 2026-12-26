"use server";

import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { anilistAccount } from "@/schema/media-schema";
import { getCurrentUser } from "@/lib/auth-session";
import { getViewer } from "@/lib/anilist/client";
import {
  buildAuthorizationUrl,
  exchangeCodeForToken,
  isAnilistConfigured,
} from "@/lib/anilist/oauth";
import { encryptAniListToken } from "@/lib/anilist/token-crypto";
import type { AniListViewer } from "@/lib/anilist/types";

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

/** Check whether AniList credentials are configured in env. */
export async function checkAniListConfigured(): Promise<boolean> {
  return isAnilistConfigured();
}

/** Get the current user's AniList connection status. */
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
    await getCurrentUser();
    if (!isAnilistConfigured()) {
      return { success: false, error: "AniList is not configured" };
    }

    const state = randomBytes(32).toString("hex");
    const cookieStore = await cookies();
    cookieStore.set(OAUTH_STATE_COOKIE, state, {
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

/** Handle the OAuth callback. */
export async function handleAniListCallback(code: string): Promise<{
  success: boolean;
  viewer?: AniListViewer;
  error?: string;
}> {
  try {
    const user = await getCurrentUser();

    // 1. Exchange code -> access token
    const { accessToken } = await exchangeCodeForToken(code);

    // 2. Fetch the AniList user identity
    const viewer = await getViewer(accessToken);

    // 3. Encrypt token at rest and upsert into anilist_account
    const storedToken = encryptAniListToken(accessToken);

    const [existing] = await db
      .select({ id: anilistAccount.id })
      .from(anilistAccount)
      .where(eq(anilistAccount.userId, user.id));

    if (existing) {
      await db
        .update(anilistAccount)
        .set({
          anilistUserId: viewer.id,
          anilistUsername: viewer.name,
          accessToken: storedToken,
          updatedAt: new Date(),
        })
        .where(eq(anilistAccount.id, existing.id));
    } else {
      await db.insert(anilistAccount).values({
        userId: user.id,
        anilistUserId: viewer.id,
        anilistUsername: viewer.name,
        accessToken: storedToken,
      });
    }

    return { success: true, viewer };
  } catch (error) {
    console.error("AniList callback error:", error);
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to connect AniList",
    };
  }
}

/** Disconnect the current user's AniList account. */
export async function disconnectAniList(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const { user, row } = await getAnilistAccountRow();
    if (!row) {
      return { success: true };
    }

    await db
      .delete(anilistAccount)
      .where(
        and(
          eq(anilistAccount.userId, user.id),
          eq(anilistAccount.id, row.id),
        ),
      );

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to disconnect AniList",
    };
  }
}
