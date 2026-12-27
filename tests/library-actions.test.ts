import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAniListImportJob, syncFromAniList } from "@/actions/anilist-import";
import { disconnectAniList } from "@/actions/anilist";
import { exportLocalLibrary } from "@/actions/export";
import {
  deleteAllMedia, deleteMedia, getMediaPage, updateMedia, updateMediaProgress,
} from "@/actions/media";
import { anilistAccount, anilistImportJob, media } from "@/schema/media-schema";
import { db, userId } from "./mocks/postgres";

const enqueue = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", async () => {
  const { db } = await import("./mocks/postgres");
  // PGlite has no Neon HTTP batch method. Execute each statement in order.
  return { db: Object.assign(db, {
    async batch(statements: PromiseLike<unknown>[]) {
      for (const statement of statements) await statement;
    },
  }) };
});
vi.mock("@/lib/auth-session", () => ({ getCurrentUser: () => ({ id: userId }) }));
vi.mock("@/lib/inngest/client", () => ({ sendInngestEvent: enqueue }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const linked = { userId, anilistUserId: 11, anilistUsername: "tester", accessToken: "fixture" };
const anime = {
  userId, type: "anime", title: "Example", anilistMediaId: 9,
  progress: 12, total: 13, status: "watching",
} as const;

beforeEach(() => {
  enqueue.mockReset().mockResolvedValue({ ok: true });
});

describe("library and sync actions", () => {
  it("only queues progress for a connected account, including the exact saved version", async () => {
    const [row] = await db.insert(media).values(anime).returning();
    const final = await updateMediaProgress(row.id, 13);
    expect(final).toMatchObject({
      success: true, promptForRating: true, data: { status: "completed", anilistSyncStatus: "idle" },
    });
    expect(enqueue).not.toHaveBeenCalled();

    await db.insert(anilistAccount).values(linked);
    const undo = await updateMediaProgress(row.id, 12);
    expect(undo.data).toMatchObject({ status: "watching", anilistSyncStatus: "pending" });
    expect(enqueue).toHaveBeenCalledWith({
      name: "anilist/media.sync.requested",
      data: { userId, mediaId: row.id, anilistUserId: 11, updatedAt: undo.data!.updatedAt.toISOString() },
    });
    enqueue.mockResolvedValueOnce({ ok: false, error: "offline" });
    const edit = await updateMedia({ id: row.id, notes: "test" });
    expect(edit.data).toMatchObject({
      progress: 12, status: "watching", anilistSyncStatus: "failed", anilistSyncError: "offline",
    });
  });

  it("persists a reversed rewatch and rejects replay of the earlier completion", async () => {
    await db.insert(anilistAccount).values(linked);
    const [row] = await db.insert(media).values({
      ...anime, status: "rewatching", rewatchCount: 2,
    }).returning();
    const finish = await updateMediaProgress(row.id, 13);
    expect(finish.data?.rewatchCount).toBe(3);
    const undo = await updateMediaProgress(row.id, 12, undefined, finish.progressWrite);
    expect(undo.success).toBe(true);
    expect((await updateMediaProgress(row.id, 11, undefined, finish.progressWrite)).success).toBe(false);
    expect(await db.select().from(media)).toMatchObject([{
      status: "rewatching", progress: 12, rewatchCount: 2, anilistSyncStatus: "pending",
    }]);
    expect(enqueue).toHaveBeenCalledTimes(2);
  });

  it("protects an in-flight sync and reports a failed remote delete enqueue", async () => {
    await db.insert(anilistAccount).values(linked);
    const [row] = await db.insert(media).values({ ...anime, anilistSyncStatus: "syncing" }).returning();
    expect((await deleteMedia(row.id)).success).toBe(false);
    await updateMediaProgress(row.id, 13);
    expect((await deleteMedia(row.id)).success).toBe(false);
    await db.update(media).set({ anilistSyncStatus: "synced", anilistListEntryId: 123 });
    enqueue.mockResolvedValueOnce({ ok: false });
    expect(await deleteMedia(row.id)).toMatchObject({ success: true, warning: expect.stringMatching(/locally/) });
    expect(enqueue).toHaveBeenCalledWith({
      name: "anilist/media.delete.requested",
      data: { userId, mediaId: row.id, anilistUserId: 11, anilistListEntryId: 123 },
    });
    expect(await db.select().from(media)).toHaveLength(0);
  });

  it("blocks clear and disconnect during import, then removes only account-specific metadata", async () => {
    await db.insert(anilistAccount).values(linked);
    await db.insert(media).values({ ...anime, anilistListEntryId: 123, anilistSyncStatus: "synced" });
    const queued = await syncFromAniList();
    expect(queued.data?.job).toMatchObject({ source: "connected", anilistUserId: 11, status: "queued" });
    expect(queued.data?.job).not.toHaveProperty("userId");
    expect((await getAniListImportJob(queued.data!.jobId)).data).toEqual(queued.data?.job);
    expect((await deleteAllMedia()).success).toBe(false);
    expect((await disconnectAniList()).success).toBe(false);
    await db.update(anilistImportJob).set({ status: "completed" });
    expect(await disconnectAniList()).toEqual({ success: true });
    expect(await db.select().from(anilistAccount)).toHaveLength(0);
    expect(await db.select().from(media)).toMatchObject([{
      ...anime, anilistListEntryId: null, anilistSyncStatus: "idle",
    }]);
    expect(await deleteAllMedia()).toEqual({ success: true, deleted: 1 });
  });

  it("releases abandoned import locks before disconnecting or clearing", async () => {
    await db.insert(anilistAccount).values(linked);
    await db.insert(media).values(anime);
    await db.insert(anilistImportJob).values({
      userId, source: "connected", status: "running", updatedAt: new Date(0),
    });
    expect(await disconnectAniList()).toEqual({ success: true });
    await db.insert(anilistImportJob).values({
      userId, source: "public", status: "queued", updatedAt: new Date(0),
    });
    expect(await deleteAllMedia()).toEqual({ success: true, deleted: 1 });
    expect(await db.select().from(anilistImportJob)).toMatchObject([
      { status: "failed" }, { status: "failed" },
    ]);
  });

  it("orders ties deterministically and clamps a page after the last item disappears", async () => {
    const rows = await db.insert(media).values(
      Array.from({ length: 5 }, (_, i) => ({ ...anime, anilistMediaId: i + 1 })),
    ).returning();
    const ids = rows.map(row => row.id).sort();
    for (const page of [1, 2, 3]) {
      const result = await getMediaPage({ page, pageSize: 2 });
      expect(result.data?.items.map(row => row.id)).toEqual(ids.slice(2 * page - 2, 2 * page));
    }
    await db.delete(media).where(eq(media.id, ids[4]));
    expect((await getMediaPage({ page: 3, pageSize: 2 })).data).toMatchObject({ page: 2, total: 4 });
  });

  it("keeps the finish date unknown in a local export after a later edit", async () => {
    const [row] = await db.insert(media).values({ ...anime, progress: 13, status: "completed" }).returning();
    await updateMedia({ id: row.id, notes: "edited" });
    const result = await exportLocalLibrary("json");
    expect(JSON.parse(result.data!.content).entries).toMatchObject([{ notes: "edited", completedAt: null }]);
  });
});
