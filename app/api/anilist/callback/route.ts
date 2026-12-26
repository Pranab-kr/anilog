import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { handleAniListCallback } from "@/actions/anilist";
import { auth } from "@/lib/auth";

const OAUTH_STATE_COOKIE = "anilist_oauth_state";

function statesMatch(expected: string | undefined, received: string | null): boolean {
  if (!expected || !received) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(received, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function redirectAndClearState(url: URL): NextResponse {
  const response = NextResponse.redirect(url);
  response.cookies.set(OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/anilist/callback",
    maxAge: 0,
  });
  return response;
}

/** AniList OAuth callback. */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const expectedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (!statesMatch(expectedState, state)) {
    return redirectAndClearState(
      new URL("/settings?anilist=error&reason=invalid_state", request.url),
    );
  }

  if (!code) {
    return redirectAndClearState(
      new URL("/settings?anilist=error&reason=no_code", request.url),
    );
  }

  const session = await auth.api.getSession({
    headers: request.headers,
  });

  if (!session) {
    return redirectAndClearState(
      new URL("/settings?anilist=error&reason=not_logged_in", request.url),
    );
  }

  const result = await handleAniListCallback(code);

  if (result.success && result.viewer) {
    const params = new URLSearchParams({
      anilist: "connected",
      username: result.viewer.name,
    });
    return redirectAndClearState(new URL(`/settings?${params}`, request.url));
  }

  const params = new URLSearchParams({
    anilist: "error",
    reason: result.error ?? "unknown",
  });
  return redirectAndClearState(new URL(`/settings?${params}`, request.url));
}
