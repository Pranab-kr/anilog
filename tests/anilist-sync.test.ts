import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { expireStaleImports } from "@/lib/anilist/connection";
import { importForAniListUser } from "@/lib/anilist/importer";
import { deleteMediaFromAniList, runAniListImport, syncMediaToAniList } from "@/lib/inngest/functions";
import { anilistAccount, anilistImportJob, media } from "@/schema/media-schema";
import { db, userId } from "./mocks/postgres";

vi.mock("@/lib/db", () => import("./mocks/postgres"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/inngest/client", () => ({
  inngest: { createFunction: (_options: unknown, handler: unknown) => handler },
}));

function runWorker(handler: unknown, data: Record<string, unknown>) {
  const context = {
    event: { data, ts: Date.now() },
    step: { run: (_name: string, task: () => unknown) => task() },
  };
  return (handler as (ctx: typeof context) => Promise<unknown>)(context);
}

const provider = vi.fn<typeof fetch>();
const linked = { userId, anilistUserId: 33 };
const anime = { userId, title: "Example", type: "anime", anilistMediaId: 52 } as const;
const saved = { id: 452, updatedAt: 1780000000 };
const response = (data: unknown) => Response.json({ data });

beforeEach(async () => {
  vi.stubGlobal("fetch", provider.mockReset());
  await db.insert(anilistAccount).values({
    ...linked, anilistUsername: "Alice", accessToken: "alice-token",
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function queueEntry(overrides: Partial<typeof media.$inferInsert> = {}) {
  const updatedAt = new Date("2026-03-30T15:10:00.001Z");
  const [row] = await db.insert(media).values({
    ...anime, updatedAt, anilistSyncStatus: "pending", rating: 9.5, progress: 13,
    status: "completed", ...overrides,
  }).returning();
  return { ...linked, mediaId: row.id, updatedAt: updatedAt.toISOString() };
}

describe("outbound AniList jobs", () => {
  it("sends a preference-independent rating and saves the provider's ID and timestamp", async () => {
    const event = await queueEntry();
    provider.mockResolvedValueOnce(response({ SaveMediaListEntry: saved }));
    await runWorker(syncMediaToAniList, event);
    const request = provider.mock.calls[0][1]!;
    expect(request.headers).toMatchObject({ Authorization: "Bearer alice-token" });
    const { query, variables } = JSON.parse(String(request.body));
    expect(query).toContain("scoreRaw: $scoreRaw");
    expect(variables).toMatchObject({ mediaId: 52, status: "COMPLETED", progress: 13, scoreRaw: 95 });
    expect(await db.select().from(media)).toMatchObject([{
      anilistSyncStatus: "synced", anilistListEntryId: saved.id,
      anilistUpdatedAt: new Date(saved.updatedAt * 1000),
    }]);
  });

  it("ignores an old event and never marks a newer edit synced on a late reply", async () => {
    const event = await queueEntry();
    await runWorker(syncMediaToAniList, { ...event, updatedAt: "2025-01-01T00:00:00Z" });
    expect(provider).not.toHaveBeenCalled();
    provider.mockImplementationOnce(async () => {
      await db.update(media).set({ progress: 12, updatedAt: new Date(), anilistSyncStatus: "pending" });
      return response({ SaveMediaListEntry: saved });
    });
    expect(await runWorker(syncMediaToAniList, event)).toEqual({ skipped: true });
    expect(await db.select().from(media)).toMatchObject([{ progress: 12, anilistSyncStatus: "pending" }]);
  });

  it("does not write, delete or import with a replacement account's credentials", async () => {
    const event = await queueEntry();
    const [job] = await db.insert(anilistImportJob).values({ ...linked, source: "connected" }).returning();
    await db.update(anilistAccount).set({ anilistUserId: 99, accessToken: "another-token" });
    await runWorker(syncMediaToAniList, event);
    await runWorker(deleteMediaFromAniList, { ...event, anilistListEntryId: 253 });
    await expect(runWorker(runAniListImport, { userId, jobId: job.id })).rejects.toThrow(/account changed/);
    expect(provider).not.toHaveBeenCalled();
    expect(await db.select().from(media)).toMatchObject([{ anilistSyncStatus: "idle" }]);
    expect(await db.select().from(anilistImportJob)).toMatchObject([{ status: "failed" }]);
  });

  it("never sends legacy jobs to an unverified account or marks a newer edit failed", async () => {
    const { mediaId } = await queueEntry();
    const legacy = { userId, mediaId };
    expect(await runWorker(syncMediaToAniList, legacy)).toEqual({ skipped: true });
    expect(await db.select().from(media)).toMatchObject([{
      anilistSyncStatus: "failed", anilistSyncError: expect.stringMatching(/Save the entry again/),
    }]);
    await db.update(media).set({
      updatedAt: new Date(Date.now() + 60_000), anilistSyncStatus: "pending", anilistSyncError: null,
    });
    await runWorker(syncMediaToAniList, legacy);
    expect(await db.select().from(media)).toMatchObject([{ anilistSyncStatus: "pending" }]);
    await expect(runWorker(deleteMediaFromAniList, { ...legacy, anilistListEntryId: 452 }))
      .rejects.toThrow(/verify the account/);
    expect(provider).not.toHaveBeenCalled();
  });

  it("surfaces unconfirmed deletion and expired authorization", async () => {
    const event = await queueEntry();
    provider.mockResolvedValueOnce(response({ DeleteMediaListEntry: { deleted: false } }));
    await expect(runWorker(deleteMediaFromAniList, { ...event, anilistListEntryId: 452 }))
      .rejects.toThrow(/confirm deletion/);
    provider.mockResolvedValueOnce(new Response(null, { status: 401 }));
    await expect(runWorker(syncMediaToAniList, event)).rejects.toThrow(/Reconnect/);
    expect(await db.select().from(media)).toMatchObject([{
      anilistSyncStatus: "failed", anilistSyncError: expect.stringMatching(/Reconnect/),
    }]);
  });

  it.each([{ notes: "a".repeat(6001) }, { rewatchCount: 1001 }])(
    "keeps local data beyond provider limits (case %#)", async (input) => {
      const event = await queueEntry(input);
      await expect(runWorker(syncMediaToAniList, event)).rejects.toThrow(/to sync/);
      expect(provider).not.toHaveBeenCalled();
      expect(await db.select().from(media)).toMatchObject([{ ...input, anilistSyncStatus: "failed" }]);
    },
  );
});

function remote(mediaId: number, title: string) {
  return {
    id: 400 + mediaId, mediaId, status: "CURRENT", progress: 2, score: 9.5,
    updatedAt: saved.updatedAt,
    media: { id: mediaId, type: "ANIME", title: { english: title }, episodes: 13, coverImage: {} },
  };
}

function collection(...entries: ReturnType<typeof remote>[]) {
  return response({ MediaListCollection: { lists: [{ entries }] } });
}

describe("AniList imports", () => {
  it("refreshes legacy public entries for users with no linked account", async () => {
    await db.delete(anilistAccount);
    await db.insert(media).values({
      ...anime, anilistListEntryId: 452, anilistSyncStatus: "synced",
      anilistSyncedAt: new Date(0), updatedAt: new Date(0),
    });
    provider.mockResolvedValueOnce(collection(remote(52, "Refreshed")))
      .mockResolvedValueOnce(collection());
    const result = await importForAniListUser(userId, 88, undefined);
    expect(result).toMatchObject({ success: true, data: { updated: 1, imported: 0, errors: [] } });
    expect(await db.select().from(media)).toMatchObject([{
      title: "Refreshed", progress: 2, anilistListEntryId: null,
      anilistSyncedAt: null, anilistSyncStatus: "idle",
    }]);
  });

  it("resumes an interrupted claim and ignores a duplicate after completion", async () => {
    const [job] = await db.insert(anilistImportJob).values({
      ...linked, source: "connected", status: "running",
    }).returning();
    const event = { userId, jobId: job.id };
    provider.mockResolvedValueOnce(collection(remote(52, "Recovered")))
      .mockResolvedValueOnce(collection());
    expect(await runWorker(runAniListImport, event)).toEqual({ imported: 1, updated: 0 });
    expect(await runWorker(runAniListImport, event)).toEqual({ skipped: true });
    expect(provider).toHaveBeenCalledTimes(2);
    expect(await db.select().from(anilistImportJob)).toMatchObject([{ status: "completed" }]);
    expect(await db.select().from(media)).toMatchObject([{ title: "Recovered", anilistListEntryId: 452 }]);
  });

  it("rejects a late provider response after the job expired, including updates and inserts", async () => {
    const [job] = await db.insert(anilistImportJob).values({ ...linked, source: "connected" }).returning();
    await db.insert(media).values({ ...anime, updatedAt: new Date(0) });
    provider.mockImplementationOnce(async () => {
      await db.update(anilistImportJob).set({ updatedAt: new Date(0) });
      await expireStaleImports(userId);
      return collection(remote(52, "Late update"));
    }).mockResolvedValueOnce(collection(remote(53, "Late insert")));
    const event = { userId, jobId: job.id };
    await expect(runWorker(runAniListImport, event)).rejects.toThrow(/no longer active/);
    expect(await runWorker(runAniListImport, event)).toEqual({ skipped: true });
    expect(await db.select().from(media)).toMatchObject([{ title: "Example" }]);
    expect(await db.select().from(anilistImportJob)).toMatchObject([{
      status: "failed", error: expect.stringMatching(/stopped responding/),
    }]);
  });

  it("protects dirty, newer and concurrently saved entries and counts manual matches as updates", async () => {
    const clean = { ...anime, anilistSyncStatus: "synced", progress: 12, anilistListEntryId: 452 } as const;
    await db.insert(media).values([
      { ...clean, anilistSyncStatus: "pending" },
      { ...clean, anilistMediaId: 53, anilistSyncStatus: "failed" },
      { ...clean, anilistMediaId: 54, anilistUpdatedAt: new Date((saved.updatedAt + 1) * 1000) },
      { ...clean, anilistMediaId: 55 },
      { ...anime, title: "Manual", anilistMediaId: null },
    ]);
    provider.mockImplementationOnce(async () => {
      await db.update(media).set({ anilistSyncedAt: new Date(Date.now() + 1) })
        .where(eq(media.anilistMediaId, 55));
      return collection(...[52, 53, 54, 55].map(id => remote(id, "Old")), remote(56, "Manual"));
    }).mockResolvedValueOnce(new Response(null, { status: 403 }));
    const result = await importForAniListUser(userId, linked.anilistUserId, "alice-token");
    expect(result).toMatchObject({ success: true, data: { updated: 1, imported: 0 } });
    expect(result.data!.errors).toContainEqual(expect.stringMatching(/MANGA/));
    expect(String(provider.mock.calls[0][1]?.body)).toContain("POINT_10_DECIMAL");
    const rows = await db.select().from(media).orderBy(media.anilistMediaId);
    expect(rows.map(row => row.progress)).toEqual([12, 12, 12, 12, 2]);
    expect(rows[4]).toMatchObject({ anilistListEntryId: 456, rating: 9.5 });
  });

  it("keeps another user's list entry IDs out of the local library", async () => {
    await db.insert(media).values({ ...anime, anilistListEntryId: 999, anilistSyncStatus: "synced" });
    provider.mockResolvedValueOnce(collection(remote(52, "Another"), remote(53, "New")))
      .mockResolvedValueOnce(collection());
    const result = await importForAniListUser(userId, 88, undefined);
    expect(result.data).toMatchObject({ imported: 1, updated: 0 });
    expect(await db.select().from(media).orderBy(media.anilistMediaId)).toMatchObject([
      { title: "Example", anilistListEntryId: 999, anilistSyncStatus: "synced" },
      { title: "New", anilistListEntryId: null, anilistSyncStatus: "idle" },
    ]);
  });
});
