import {
  getMediaPage,
  updateMedia,
  updateMediaProgress,
  deleteMedia,
  type MediaItem,
  type MediaPage,
  type MediaType,
  type MediaStatus,
  type MediaSort,
  type UpdateMediaInput,
} from "@/actions/media";

import { progressStatus, progressTotal } from "@/lib/media-progress";
import { create } from "zustand";
import { mutate } from "swr";

interface MediaStore {
  media: MediaItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  isLoading: boolean;
  hasFetched: boolean;
  isStale: boolean;
  error: string | null;
  activeMediaType: MediaType;
  searchQuery: string;
  activeFilter: "All" | MediaStatus;
  activeSort: MediaSort;

  setActiveMediaType: (type: MediaType) => void;
  setSearchQuery: (query: string) => void;
  setActiveFilter: (filter: "All" | MediaStatus) => void;
  setActiveSort: (sort: MediaSort) => void;
  setPage: (page: number) => void;

  hydrateInitialPage: (initialPage: MediaPage) => void;
  markStale: () => void;
  fetchMedia: (options?: {
    type?: MediaType;
    page?: number;
    background?: boolean;
  }) => Promise<void>;
  editMedia: (input: UpdateMediaInput) => Promise<{ success: boolean; error?: string }>;
  ratingQueue: MediaItem[];
  enqueueRating: (item: MediaItem) => void;
  dismissRating: (item: MediaItem) => void;
  updateProgress: (
    entry: string | MediaItem,
    delta: number,
    episodes?: number,
  ) => Promise<ProgressResult>;
  waitForProgress: () => Promise<void>;
  removeMedia: (id: string) => Promise<{ success: boolean; error?: string; warning?: string }>;
}

type ProgressResult = Awaited<ReturnType<typeof updateMediaProgress>>;
type Target = { item: MediaItem; episodes?: number };

export function isDefaultLibrary(state: Pick<
  MediaStore, "activeMediaType" | "activeFilter" | "searchQuery" | "page" | "activeSort"
>) {
  return state.activeMediaType === "anime" && state.activeFilter === "All" &&
    state.searchQuery === "" && state.page === 1 && state.activeSort === "updatedAt";
}

export const useMediaStore = create<MediaStore>((set, get) => {
  let latestFetchId = 0;
  const pending = new Map<string, {
    initialStatus: MediaStatus;
    target: Target;
    finished: Promise<ProgressResult>;
  }>();

  // Start the first write immediately. While it is in flight, coalesce clicks
  // into one absolute target per entry. Only the latest response may replace it.
  const saveProgress = async (confirmed: MediaItem, target: Target): Promise<ProgressResult> => {
    const { id } = confirmed;
    let previous: ProgressResult["progressWrite"];
    while (true) {
      const result: ProgressResult = await updateMediaProgress(
        id, target.item.progress, target.episodes, previous,
      ).catch(() => ({ success: false, error: "Could not save progress. Please try again." }));

      if (result.success && result.data) confirmed = result.data;
      const latest = pending.get(id)?.target;
      if (result.success && latest && (latest.item.progress !== target.item.progress || latest.episodes !== target.episodes)) {
        previous = result.progressWrite;
        target = latest;
        continue;
      }

      pending.delete(id);
      set((state) => ({
        media: state.media.map((item) => item.id === id ? confirmed : item),
      }));
      if (result.success && result.promptForRating) get().enqueueRating(confirmed);
      void mutate("user-media-statuses");
      if (get().hasFetched) void get().fetchMedia({ background: true });
      else get().markStale();
      return result;
    }
  };

  return {
    media: [],
    ratingQueue: [],
    enqueueRating: (item) =>
      set((state) =>
        state.ratingQueue.some((queued) => queued.id === item.id)
          ? state
          : { ratingQueue: [...state.ratingQueue, item] },
      ),
    // A delayed save may close a dismissed dialog, even after another rewatch.
    dismissRating: (item) =>
      set((state) =>
        state.ratingQueue[0] === item
          ? { ratingQueue: state.ratingQueue.slice(1) }
          : state,
      ),
    waitForProgress: async () => {
      while (pending.size) {
        await Promise.all(Array.from(pending.values(), (write) => write.finished));
      }
    },
    total: 0,
    page: 1,
    pageSize: 24,
    totalPages: 1,
    isLoading: false,
    hasFetched: false,
    isStale: false,
    error: null,
    activeMediaType: "anime",
    searchQuery: "",
    activeFilter: "All",
    activeSort: "updatedAt" as MediaSort,

    hydrateInitialPage: (initialPage) => {
      set({
        media: initialPage.items,
        total: initialPage.total,
        page: initialPage.page,
        pageSize: initialPage.pageSize,
        totalPages: initialPage.totalPages,
        isLoading: false,
        hasFetched: true,
        isStale: false,
        error: null,
      });
    },

    markStale: () => set({ isStale: true }),

    setActiveMediaType: (type) => {
      set({ activeMediaType: type, page: 1 });
      void get().fetchMedia({ type, page: 1 });
    },

    setSearchQuery: (query) => {
      set({ searchQuery: query, page: 1 });
      void get().fetchMedia({ page: 1 });
    },

    setActiveFilter: (filter) => {
      set({ activeFilter: filter, page: 1 });
      void get().fetchMedia({ page: 1 });
    },

    setActiveSort: (sort) => {
      set({ activeSort: sort, page: 1 });
      void get().fetchMedia({ page: 1 });
    },

    setPage: (page) => {
      const nextPage = Math.min(Math.max(1, page), get().totalPages);
      set({ page: nextPage });
      void get().fetchMedia({ page: nextPage });
    },

    fetchMedia: async (options) => {
      const requestId = ++latestFetchId;
      const state = get();
      const showSpinner = !(options?.background && state.media.length > 0);
      if (showSpinner) {
        set({ isLoading: true, error: null });
      } else {
        set({ error: null });
      }

      await get().waitForProgress();
      if (requestId !== latestFetchId) return;

      const result: Awaited<ReturnType<typeof getMediaPage>> = await getMediaPage({
        type: options?.type ?? state.activeMediaType,
        status: state.activeFilter,
        search: state.searchQuery,
        sort: state.activeSort,
        page: options?.page ?? state.page,
        pageSize: state.pageSize,
      }).catch(() => ({ success: false, error: "Failed to fetch media" }));

      // Ignore stale responses superseded by a newer fetch.
      if (requestId !== latestFetchId) return;

      if (result.success && result.data) {
        set({
          media: result.data.items.map((row) => pending.get(row.id)?.target.item ?? row),
          total: result.data.total,
          page: result.data.page,
          pageSize: result.data.pageSize,
          totalPages: result.data.totalPages,
          isLoading: false,
          hasFetched: true,
          isStale: false,
        });
      } else if (!showSpinner) {
        // A failed background read must not discard an open editor.
        set({ isStale: true, isLoading: false });
      } else {
        set({ error: result.error || "Failed to fetch media", isLoading: false });
      }
    },

    editMedia: async (input) => {
      await pending.get(input.id)?.finished;
      const result: Awaited<ReturnType<typeof updateMedia>> = await updateMedia(input)
        .catch(() => ({ success: false, error: "Failed to update media" }));

      if (!result.success || !result.data) {
        return { success: false, error: result.error || "Failed to update media" };
      }

      const saved = result.data;
      set((state) => ({
        media: state.media.map((item) => item.id === input.id ? saved : item),
      }));
      if (result.promptForRating) get().enqueueRating(saved);
      void mutate("user-media-statuses");
      await get().fetchMedia({ background: true });
      return { success: true };
    },

    updateProgress: async (entry, delta, episodes) => {
      // Home can update a row outside the loaded library page.
      const source = typeof entry === "string" ? get().media.find((m) => m.id === entry) : entry;
      if (!source) return { success: false, error: "Media not found" };
      const { id } = source;
      const write = pending.get(id);
      const item = write?.target.item ?? source;
      const progress = Math.max(0, item.progress + delta);
      const total = progressTotal(item, episodes);
      if (total !== null && progress > total) {
        return { success: false, error: "Progress cannot exceed total" };
      }

      const initialStatus = write?.initialStatus ?? item.status;
      const next = { ...item, progress, status: progressStatus({ status: initialStatus }, progress, total) };
      const target = { item: next, episodes };
      set((state) => ({
        media: state.media.map((m) => m.id === id ? next : m),
      }));

      if (write) {
        write.target = target;
        return write.finished;
      }
      const finished = saveProgress(item, target);
      pending.set(id, { initialStatus, target, finished });
      return finished;
    },

    removeMedia: async (id) => {
      await pending.get(id)?.finished;
      const result: Awaited<ReturnType<typeof deleteMedia>> = await deleteMedia(id)
        .catch(() => ({ success: false, error: "Failed to delete media" }));
      if (!result.success) return result;

      set((state) => ({ ratingQueue: state.ratingQueue.filter((item) => item.id !== id) }));
      set((state) => ({ media: state.media.filter((item) => item.id !== id) }));
      await get().fetchMedia({ background: true });
      void mutate("user-media-statuses");
      return result;
    },
  };
});

export const statusDisplayMap: Record<MediaStatus, string> = {
  watching: "Watching",
  rewatching: "Rewatching",
  completed: "Completed",
  paused: "Paused",
  dropped: "Dropped",
  plan: "Plan to Watch",
};
