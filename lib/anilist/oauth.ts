import "server-only";

/** AniList OAuth2 (Authorization Code Grant) helpers. */

const AUTHORIZE_URL = "https://anilist.co/api/v2/oauth/authorize";
const TOKEN_URL = "https://anilist.co/api/v2/oauth/token";

export function getAnilistRedirectUri(): string {
  if (process.env.ANILIST_REDIRECT_URI) return process.env.ANILIST_REDIRECT_URI;
  const appUrl = process.env.BETTER_AUTH_URL || "http://localhost:3000";
  return `${appUrl.replace(/\/$/, "")}/api/anilist/callback`;
}

export function isAnilistConfigured(): boolean {
  return Boolean(
    process.env.ANILIST_CLIENT_ID && process.env.ANILIST_CLIENT_SECRET,
  );
}

export function buildAuthorizationUrl(state: string): string {
  const clientId = process.env.ANILIST_CLIENT_ID;
  if (!clientId) throw new Error("ANILIST_CLIENT_ID is not set");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getAnilistRedirectUri(),
    response_type: "code",
    state,
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
}

export async function exchangeCodeForToken(code: string): Promise<{
  accessToken: string;
}> {
  const clientId = process.env.ANILIST_CLIENT_ID;
  const clientSecret = process.env.ANILIST_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("AniList client credentials are not configured");
  }

  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      grant_type: "authorization_code",
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: getAnilistRedirectUri(),
      code,
    }),
  });

  if (!res.ok) {
    throw new Error(`AniList token exchange failed (HTTP ${res.status})`);
  }

  const body = await res.json();
  if (!body?.access_token || typeof body.access_token !== "string") {
    throw new Error("AniList did not return an access token");
  }
  return { accessToken: body.access_token };
}
