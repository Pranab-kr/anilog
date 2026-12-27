import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteMedia, getMediaPage, updateMedia, updateMediaProgress, type MediaItem,
} from "@/actions/media";
import { useMediaStore } from "@/store/media-store";

vi.mock("@/actions/media", () => ({
  deleteMedia: vi.fn(),
  getMediaPage: vi.fn(),
  updateMedia: vi.fn(),
  updateMediaProgress: vi.fn(),
}));

const first = { id: "first", type: "anime", progress: 3, status: "watching", total: 6 } as MediaItem;
const second = { ...first, id: "second" };
const store = useMediaStore.getState;

beforeEach(() => {
  vi.resetAllMocks();
  useMediaStore.setState({ ...useMediaStore.getInitialState(), media: [first, second] });
});

describe("library writes", () => {
  it("starts immediately, coalesces later clicks and does not lose a click on a slow response", async () => {
    const firstWrite = Promise.withResolvers<Awaited<ReturnType<typeof updateMediaProgress>>>();
    const lastWrite = Promise.withResolvers<Awaited<ReturnType<typeof updateMediaProgress>>>();
    vi.mocked(updateMediaProgress)
      .mockReturnValueOnce(firstWrite.promise)
      .mockReturnValueOnce(lastWrite.promise);
    const { updateProgress, waitForProgress } = store();
    const saving = updateProgress(first.id, 1);
    expect(updateMediaProgress).toHaveBeenCalledWith(first.id, 4, undefined, undefined);
    void updateProgress(first.id, 1);
    void updateProgress(first.id, 1);
    const drained = waitForProgress();
    expect(updateMediaProgress).toHaveBeenCalledTimes(1);
    firstWrite.resolve({ success: true, data: { ...first, progress: 4 } });
    await vi.waitFor(() => expect(updateMediaProgress).toHaveBeenCalledTimes(2));
    expect(updateMediaProgress).toHaveBeenLastCalledWith(first.id, 6, undefined, undefined);
    expect(store().media[0]).toMatchObject({ progress: 6, status: "completed" });
    expect(store().ratingQueue).toEqual([]);
    lastWrite.resolve({ success: true, data: { ...first, progress: 6, status: "completed" }, promptForRating: true });
    await drained;
    expect(store().ratingQueue[0].id).toBe(first.id);
    expect((await saving).success).toBe(true);
  });

  it("keeps both rating prompts when two completed entries leave the filtered page", async () => {
    useMediaStore.setState({ activeFilter: "watching", hasFetched: true });
    vi.mocked(getMediaPage).mockResolvedValue({
      success: true, data: { total: 0, page: 1, pageSize: 24, totalPages: 1, items: [] },
    });
    vi.mocked(updateMediaProgress).mockImplementation(async (id, progress) => ({
      success: true,
      data: { ...first, id, progress, status: "completed" },
      promptForRating: true,
    }));
    await Promise.all([store().updateProgress(first.id, 3), store().updateProgress(second, 3)]);
    await vi.waitFor(() => expect(store().media).toHaveLength(0));
    expect(getMediaPage).toHaveBeenCalledWith(expect.objectContaining({ status: "watching" }));
    expect(store().ratingQueue.map((item) => item.id)).toEqual(["first", "second"]);
    store().dismissRating(store().ratingQueue[0]);
    expect(store().ratingQueue.map((item) => item.id)).toEqual(["second"]);
  });

  it("rolls back only the failed row and lets a retry save", async () => {
    vi.mocked(updateMediaProgress)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ success: true, data: { ...second, progress: 4 } })
      .mockResolvedValueOnce({ success: true, data: { ...first, progress: 4 } });
    const failed = store().updateProgress(first.id, 1);
    await store().updateProgress(second.id, 1);
    expect(await failed).toMatchObject({ success: false });
    expect(store().media.map((row) => row.progress)).toEqual([3, 4]);
    await store().updateProgress(first.id, 1);
    expect(store().media.map((row) => row.progress)).toEqual([4, 4]);
  });

  it("waits for a pending write before deleting and keeps the saved row on failure", async () => {
    vi.mocked(updateMediaProgress).mockResolvedValue({ success: true, data: { ...first, progress: 4 } });
    vi.mocked(deleteMedia).mockResolvedValue({ success: false, error: "busy" });
    void store().updateProgress(first.id, 1);
    const deletion = store().removeMedia(first.id);
    expect(deleteMedia).not.toHaveBeenCalled();
    expect(await deletion).toMatchObject({ success: false, error: "busy" });
    expect(store().media[0].progress).toBe(4);
  });

  it("keeps the grid and editor mounted on a failed edit", async () => {
    vi.mocked(updateMedia).mockRejectedValue(new Error("offline"));
    const saving = store().editMedia({ id: first.id, notes: "draft" });
    expect(store().isLoading).toBe(false);
    expect(await saving).toMatchObject({ success: false });
    expect(store()).toMatchObject({ isLoading: false, error: null, media: [first, second] });
  });
});
