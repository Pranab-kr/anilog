import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMedia, updateMedia, updateMediaProgress, type MediaItem } from "@/actions/media";
import { useMediaStore } from "@/store/media-store";

const { read, write, insert, linkedUserId, enqueue } = vi.hoisted(() => ({
  read: vi.fn(), write: vi.fn(), insert: vi.fn(),
  linkedUserId: vi.fn(), enqueue: vi.fn(),
}));

vi.mock("@/lib/auth-session", () => ({ getCurrentUser: () => ({ id: "user" }) }));
vi.mock("@/lib/db", () => ({
  db: {
    select: () => ({ from: () => ({ where: read }) }),
    update: () => ({ set: write }),
    insert: () => ({ values: insert }),
  },
}));
vi.mock("@/lib/inngest/client", () => ({ sendInngestEvent: enqueue }));
vi.mock("@/lib/anilist/connection", () => ({ linkedUserId }));
vi.mock("@/lib/anilist/client", () => ({ anilistFetch: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const id = "123e4567-e89b-12d3-a456-426614174000";
let entry: MediaItem;

beforeEach(() => {
  vi.clearAllMocks();
  linkedUserId.mockResolvedValue(null);
  enqueue.mockResolvedValue({ ok: true });
  entry = {
    id,
    userId: "user",
    updatedAt: new Date(),
    title: "Test anime",
    type: "anime",
    status: "watching",
    progress: 12,
    total: null,
    anilistMediaId: 42,
    rewatchCount: 0,
    rating: null,
  } as MediaItem;

  // Exercise the store and server actions together with an in-memory row.
  read.mockImplementation(() => [entry]);
  write.mockImplementation((patch: Partial<MediaItem>) => ({
    where: () => ({
      returning: () => {
        entry = { ...entry, ...patch };
        return [entry];
      },
    }),
  }));
  useMediaStore.setState({
    ...useMediaStore.getInitialState(),
    media: [entry],
    fetchMedia: vi.fn().mockResolvedValue(undefined),
  });
});

describe("episode completion", () => {
  it("completes and prompts for a new Watching anime at 13/13", async () => {
    read.mockReturnValueOnce([]);
    insert.mockImplementation((row: Partial<MediaItem>) => ({
      returning: () => [{ ...row, id }],
    }));
    const result = await createMedia({
      title: "New anime", type: "anime", status: "watching", progress: 13, total: 13,
    });
    expect(result).toMatchObject({
      success: true, promptForRating: true, data: { status: "completed", progress: 13 },
    });
  });

  it("preserves progress entered after selecting a rewatch", async () => {
    entry.status = "completed";
    entry.total = 12;
    const result = await updateMedia({ id, status: "rewatching", progress: 3 });
    expect(result).toMatchObject({
      success: true, data: { status: "rewatching", progress: 3, rewatchCount: 0 },
    });
  });

  it("reopens an entry when progress falls below the total", async () => {
    entry.status = "completed";
    entry.total = 12;
    await useMediaStore.getState().updateProgress(id, -1);
    expect(entry).toMatchObject({ status: "watching", progress: 11 });
  });

  it("immediately saves 13/13 and prompts when only AniList knows the total", async () => {
    await useMediaStore.getState().updateProgress(id, 1, 13);
    expect(entry).toMatchObject({ progress: 13, total: 13, status: "completed" });
    expect(useMediaStore.getState().ratingQueue).toEqual([entry]);
  });

  it("keeps overlapping Home and library prompts after the cards leave the page", async () => {
    const { updateProgress, enqueueRating, dismissRating } = useMediaStore.getState();
    const homeItem: MediaItem = {
      ...entry, id: "home", title: "Home anime", status: "completed", progress: 13,
    };
    const saving = updateProgress(id, 1, 13);
    enqueueRating(homeItem);
    useMediaStore.setState({ media: [] });
    await saving;
    expect(useMediaStore.getState().ratingQueue).toEqual([homeItem, entry]);

    dismissRating(homeItem);
    // A late save callback from the first dialog must leave the next one open.
    dismissRating(homeItem);
    expect(useMediaStore.getState().ratingQueue).toEqual([entry]);
    dismissRating(entry);
    expect(useMediaStore.getState().ratingQueue).toEqual([]);
  });

  it("deduplicates prompts and ignores a stale close for an earlier rewatch", () => {
    const { enqueueRating, dismissRating } = useMediaStore.getState();
    const first = { ...entry, status: "completed" as const };
    enqueueRating(first);
    enqueueRating({ ...first });
    expect(useMediaStore.getState().ratingQueue).toEqual([first]);
    dismissRating(first);

    const rewatch = { ...first, rewatchCount: 1 };
    enqueueRating(rewatch);
    dismissRating(first);
    expect(useMediaStore.getState().ratingQueue).toEqual([rewatch]);
  });

  it("saves each acknowledged increment immediately and prefers the saved total", async () => {
    entry.total = 14;
    const { updateProgress } = useMediaStore.getState();
    await updateProgress(id, 1, 13);
    expect(entry).toMatchObject({ progress: 13, total: 14, status: "watching" });
    expect(useMediaStore.getState().ratingQueue).toEqual([]);
    await updateProgress(id, 1, 13);
    expect(write).toHaveBeenCalledTimes(2);
    expect(entry).toMatchObject({ progress: 14, total: 14, status: "completed" });
    expect(useMediaStore.getState().ratingQueue).toEqual([entry]);
  });

  it("can finish a stuck 13/13 rewatch exactly once", async () => {
    entry.progress = 13;
    entry.status = "rewatching";
    await useMediaStore.getState().updateProgress(id, 0, 13);
    expect(useMediaStore.getState().ratingQueue).toEqual([entry]);
    const retry = await updateMediaProgress(id, 13);
    expect(retry.promptForRating).toBe(false);
    expect(entry).toMatchObject({ status: "completed", rewatchCount: 1 });
  });

  it("reverses a pending rewatch finish in storage and queues the corrected version", async () => {
    entry.status = "rewatching";
    entry.rewatchCount = 2;
    linkedUserId.mockResolvedValue(77);
    const { updateProgress } = useMediaStore.getState();
    const completion = updateProgress(id, 1, 13);
    const reversal = updateProgress(id, -1, 13);
    expect(useMediaStore.getState().media[0].status).toBe("rewatching");
    await Promise.all([completion, reversal]);

    expect(write).toHaveBeenCalledTimes(2);
    expect(write.mock.calls[0][0]).toMatchObject({ status: "completed", rewatchCount: 3 });
    expect(entry).toMatchObject({ status: "rewatching", progress: 12, total: 13, rewatchCount: 2 });
    expect(useMediaStore.getState().media[0]).toEqual(entry);
    expect(useMediaStore.getState().ratingQueue).toEqual([]);
    expect(enqueue).toHaveBeenCalledTimes(2);
    expect(enqueue).toHaveBeenLastCalledWith({
      name: "anilist/media.sync.requested",
      data: { userId: "user", mediaId: id, anilistUserId: 77, updatedAt: entry.updatedAt.toISOString() },
    });
    expect(enqueue.mock.calls[0][0].data.updatedAt).not.toBe(entry.updatedAt.toISOString());
  });

  it("does not reverse a rewatch into a different linked account or over a newer edit", async () => {
    entry.status = "rewatching";
    linkedUserId.mockResolvedValue(77);
    const completed = await updateMediaProgress(id, 13, 13);
    linkedUserId.mockResolvedValue(88);
    expect((await updateMediaProgress(id, 12, 13, completed.progressWrite)).success).toBe(false);
    linkedUserId.mockResolvedValue(77);
    entry.updatedAt = new Date(entry.updatedAt.getTime() + 1);
    expect((await updateMediaProgress(id, 12, 13, completed.progressWrite)).success).toBe(false);
    expect(write).toHaveBeenCalledTimes(1);
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(entry).toMatchObject({ status: "completed", rewatchCount: 1 });
  });

  it("leaves historical rewatch counts intact on a separate decrement", async () => {
    entry.status = "completed";
    entry.total = 12;
    entry.rewatchCount = 3;
    await useMediaStore.getState().updateProgress(id, -1);
    expect(entry).toMatchObject({ status: "watching", progress: 11, rewatchCount: 3 });
  });

  it("does not prompt if the progress save fails", async () => {
    read.mockReturnValueOnce([]);
    const result = await useMediaStore.getState().updateProgress(id, 1, 13);
    expect(result.success).toBe(false);
    expect(write).not.toHaveBeenCalled();
    expect(useMediaStore.getState().ratingQueue).toEqual([]);
  });

  it("keeps unknown totals open and ignores episode hints for manga", async () => {
    expect((await updateMediaProgress(id, 13)).success).toBe(true);
    expect(entry).toMatchObject({ progress: 13, status: "watching", total: null });
    entry.type = "manga";
    expect((await updateMediaProgress(id, 14, 14)).success).toBe(true);
    expect(entry).toMatchObject({ progress: 14, status: "watching", total: null });
    entry.total = 15;
    const result = await updateMediaProgress(id, 15);
    expect(entry.status).toBe("completed");
    expect(result.promptForRating).toBe(false);
  });

  it("prompts after editing progress to the final episode and stays closed on rating save", async () => {
    const { editMedia, dismissRating } = useMediaStore.getState();
    await editMedia({ id, progress: 13, total: 13, status: "watching" });
    expect(entry.status).toBe("completed");
    expect(useMediaStore.getState().ratingQueue).toEqual([entry]);
    dismissRating(entry);
    await editMedia({ id, rating: 9.5 });
    expect(useMediaStore.getState().ratingQueue).toEqual([]);
    expect(entry).toMatchObject({ status: "completed", rating: 9.5 });
  });

  it("respects explicit status changes and ratings in the editor", async () => {
    await updateMedia({ id, progress: 13, total: 13, status: "paused" });
    expect(entry.status).toBe("paused");
    await updateMedia({ id, progress: 12, status: "watching" });
    const result = await updateMedia({ id, progress: 13, rating: 8 });
    expect(entry.status).toBe("completed");
    expect(result.promptForRating).toBe(false);
  });
});
