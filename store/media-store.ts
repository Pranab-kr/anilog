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

import { progressTotal } from "@/lib/media-progress";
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
    id: string,
    delta: number,
    episodes?: number,
  ) => Promise<{ success: boolean; error?: string }>;
  removeMedia: (id: string) => Promise<{ success: boolean; error?: string }>;
}

interface PendingProgressCommit {
  timer: ReturnType<typeof setTimeout>;
  progress: number;
}

const pendingProgressCommits = new Map<string, PendingProgressCommit>();
const PROGRESS_COMMIT_DELAY_MS = 700;
let latestFetchId = 0;

function cancelPendingProgress(id: string) {
  const pending = pendingProgressCommits.get(id);
  if (pending) {
    clearTimeout(pending.timer);
    pendingProgressCommits.delete(id);
  }
  return pending;
}

export const useMediaStore = create<MediaStore>((set, get) => {
  const commitProgressNow = async (id: string, targetProgress: number, episodes?: number) => {
    const result = await updateMediaProgress(id, targetProgress, episodes);
    if (!result.success) {
      set({ error: result.error || "Failed to update progress" });
      await get().fetchMedia();
      return { success: false, error: result.error };
    }

    const saved = result.data;
    if (saved) {
      set((state) => ({
        media: state.media.map((item) => item.id === id ? saved : item),
      }));
      if (result.promptForRating) get().enqueueRating(saved);
    }
    void mutate("user-media-statuses");
    return { success: true };
  };

  const flushPendingProgressCommits = () => {
    for (const [id, pending] of pendingProgressCommits.entries()) {
      clearTimeout(pending.timer);
      pendingProgressCommits.delete(id);
      void commitProgressNow(id, pending.progress);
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
      const state = get();
      if (
        state.activeMediaType !== "anime" ||
        state.activeFilter !== "All" ||
        state.searchQuery !== "" ||
        state.page !== 1 ||
        state.activeSort !== "updatedAt"
      ) {
        return;
      }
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
      flushPendingProgressCommits();
      set({ activeMediaType: type, page: 1 });
      void get().fetchMedia({ type, page: 1 });
    },

    setSearchQuery: (query) => {
      flushPendingProgressCommits();
      set({ searchQuery: query, page: 1 });
      void get().fetchMedia({ page: 1 });
    },

    setActiveFilter: (filter) => {
      flushPendingProgressCommits();
      set({ activeFilter: filter, page: 1 });
      void get().fetchMedia({ page: 1 });
    },

    setActiveSort: (sort) => {
      flushPendingProgressCommits();
      set({ activeSort: sort, page: 1 });
      void get().fetchMedia({ page: 1 });
    },

    setPage: (page) => {
      flushPendingProgressCommits();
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

      const result = await getMediaPage({
        type: options?.type ?? state.activeMediaType,
        status: state.activeFilter,
        search: state.searchQuery,
        sort: state.activeSort,
        page: options?.page ?? state.page,
        pageSize: state.pageSize,
      });

      // Ignore stale responses superseded by a newer fetch.
      if (requestId !== latestFetchId) return;

      if (result.success && result.data) {
        set({
          media: result.data.items,
          total: result.data.total,
          page: result.data.page,
          pageSize: result.data.pageSize,
          totalPages: result.data.totalPages,
          isLoading: false,
          hasFetched: true,
          isStale: false,
        });
      } else {
        set({ error: result.error || "Failed to fetch media", isLoading: false });
      }
    },

    editMedia: async (input) => {
      set({ isLoading: true, error: null });

      // An older debounced +1 must not overwrite progress saved in the editor.
      const pending = input.progress !== undefined ? cancelPendingProgress(input.id) : undefined;

      const result = await updateMedia(input);

      if (result.success && result.data) {
        await get().fetchMedia({ background: true });
        if (result.promptForRating) get().enqueueRating(result.data);
        void mutate("user-media-statuses");
        return { success: true };
      } else {
        if (pending) void commitProgressNow(input.id, pending.progress);
        set({ error: result.error || "Failed to update media", isLoading: false });
        return { success: false, error: result.error };
      }
    },

    // Update progress with delta (+1 or -1)
    updateProgress: async (id, delta, episodes) => {
      const item = get().media.find((m) => m.id === id);
      if (!item) return { success: false, error: "Media not found" };

      const newProgress = Math.max(0, item.progress + delta);
      const total = progressTotal(item, episodes);
      if (total !== null && newProgress > total) {
        return { success: false, error: "Progress cannot exceed total" };
      }

      set((state) => ({
        media: state.media.map((m) =>
          m.id === id
            ? {
                ...m,
                progress: newProgress,
                status:
                  newProgress === 0 && m.status !== "rewatching"
                    ? "plan"
                    : newProgress === total
                    ? "completed"
                    : m.status === "plan"
                    ? "watching"
                    : m.status,
              }
            : m,
        ),
      }));

      cancelPendingProgress(id);

      if (newProgress === total) {
        return commitProgressNow(id, newProgress, episodes);
      }

      const timer = setTimeout(() => {
        pendingProgressCommits.delete(id);
        void commitProgressNow(id, newProgress);
      }, PROGRESS_COMMIT_DELAY_MS);

      pendingProgressCommits.set(id, { timer, progress: newProgress });
      return { success: true };
    },

    removeMedia: async (id) => {
      cancelPendingProgress(id);

      const previousMedia = get().media;

      // Optimistic delete
      set((state) => ({
        media: state.media.filter((item) => item.id !== id),
      }));

      const result = await deleteMedia(id);

      if (!result.success) {
        set({ media: previousMedia });
        return { success: false, error: result.error };
      }

      const { page, total, pageSize } = get();
      const totalAfterDelete = Math.max(0, total - 1);
      const maxPage = Math.max(1, Math.ceil(totalAfterDelete / pageSize));
      await get().fetchMedia({ page: Math.min(page, maxPage), background: true });
      void mutate("user-media-statuses");

      return { success: true };
    },
  };
});

// Status display mapping
export const statusDisplayMap: Record<MediaStatus, string> = {
  watching: "Watching",
  rewatching: "Rewatching",
  completed: "Completed",
  paused: "Paused",
  dropped: "Dropped",
  plan: "Plan to Watch",
};
