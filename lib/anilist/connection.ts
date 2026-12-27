import "server-only";

import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { getViewer } from "./client";
import { exchangeCodeForToken } from "./oauth";
import { encryptAniListToken } from "./token-crypto";
import { anilistAccount, anilistImportJob, media } from "@/schema/media-schema";

export async function linkedUserId(userId: string) {
  const [account] = await db
    .select({ anilistUserId: anilistAccount.anilistUserId })
    .from(anilistAccount)
    .where(eq(anilistAccount.userId, userId));
  return account?.anilistUserId ?? null;
}

export function activeImports(userId: string) {
  return db
    .select({ id: anilistImportJob.id })
    .from(anilistImportJob)
    .where(and(
      eq(anilistImportJob.userId, userId),
      inArray(anilistImportJob.status, ["queued", "running"]),
    ))
    .limit(1);
}

// List-entry IDs belong to an AniList user. Catalog IDs and local edits survive relinking.
export function clearAniListLinks(userId: string) {
  return db.update(media).set({
    anilistListEntryId: null,
    anilistSyncedAt: null,
    anilistSyncStatus: "idle",
    anilistSyncError: null,
  }).where(eq(media.userId, userId));
}

// Only the callback route, after verifying state and session, may exchange codes.
export async function connectAniList(userId: string, code: string) {
  const { accessToken } = await exchangeCodeForToken(code);
  const viewer = await getViewer(accessToken);
  const account = {
    anilistUserId: viewer.id,
    anilistUsername: viewer.name,
    accessToken: encryptAniListToken(accessToken),
    connectedAt: new Date(),
  };
  const save = db.insert(anilistAccount).values({ userId, ...account })
    .onConflictDoUpdate({ target: anilistAccount.userId, set: account });

  if (await linkedUserId(userId) === viewer.id) {
    await save;
  } else {
    if ((await activeImports(userId)).length) return { error: "import_active" };
    await db.batch([save, clearAniListLinks(userId)]);
  }
  return { viewer };
}
