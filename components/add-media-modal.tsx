"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  Loader2,
  Plus,
  Search,
  Star,
  Tv,
  X,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { mutate } from "swr";
import { searchAniList } from "@/actions/anilist-search";
import type { AniListSearchResult } from "@/lib/anilist/types";
import { pickCover, pickTitle } from "@/lib/anilist/mapping";
import { createMedia, getMediaByAnilistId } from "@/actions/media";
import type { CreateMediaInput, MediaItem, MediaStatus, MediaType } from "@/actions/media";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useMediaAiringInfo } from "@/hooks/use-media-airing-info";
import { useUserMediaStatuses } from "@/hooks/use-user-media-statuses";
import { statusDisplayMap, useMediaStore } from "@/store/media-store";

// ─── Types ────────────────────────────────────────────────────────────────────
interface AddMediaModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultType?: MediaType;
  /** Pre-populate from Explore card */
  prefillAnilistId?: number;
  prefillTitle?: string;
  prefillCover?: string | null;
  prefillEpisodes?: number;
}

type TabType = "ANIME" | "MANGA";

const STATUS_OPTIONS: MediaStatus[] = [
  "plan", "watching", "completed", "paused", "dropped", "rewatching",
];

function pickTotal(r: AniListSearchResult) {
  if (r.type === "ANIME") return r.episodes;
  return r.chapters;
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function ResultCard({
  result,
  addingId,
  added,
  status,
  onAdd,
}: {
  result: AniListSearchResult;
  addingId: number | null;
  added: boolean;
  status?: MediaStatus;
  onAdd: (result: AniListSearchResult) => void;
}) {
  const title = pickTitle(result);
  const cover = pickCover(result);
  const total = pickTotal(result);
  const year = result.seasonYear ?? result.startDate?.year;
  const format = result.format?.replace(/_/g, " ") ?? result.type;
  const isInList = added || status !== undefined;

  return (
    <button
      type="button"
      className={cn(
        "group grid w-full min-w-0 grid-cols-[3.5rem_minmax(0,1fr)_2rem] items-center gap-3 rounded-lg border p-3 text-left transition-all duration-200",
        "cursor-pointer hover:border-primary/40 hover:bg-primary/5",
        addingId !== null && addingId !== result.id && "cursor-wait opacity-50",
        isInList && "border-status-completed/40 bg-status-completed/5",
      )}
      disabled={addingId !== null || isInList}
      onClick={() => onAdd(result)}
      aria-label={isInList ? `${title} is in your list` : `Add ${title}`}
    >
      <div className="relative size-14 shrink-0 overflow-hidden rounded-lg border bg-muted">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt={title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            {result.type === "ANIME" ? (
              <Tv className="size-5" />
            ) : (
              <BookOpen className="size-5" />
            )}
          </div>
        )}
      </div>

      <div className="min-w-0 overflow-hidden">
        <div className="flex min-w-0 items-start gap-1.5">
          {status && (
            <span
              data-status={status}
              className="status-dot mt-1.5 size-2 shrink-0 rounded-full"
              title={statusDisplayMap[status]}
            />
          )}
          <p className="line-clamp-2 min-w-0 overflow-hidden text-sm font-medium leading-tight [overflow-wrap:anywhere]">
            {title}
          </p>
        </div>
        {result.title.romaji && result.title.romaji !== title && (
          <p className="truncate text-xs text-muted-foreground">
            {result.title.romaji}
          </p>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {format && (
            <span className="rounded-md bg-muted px-1.5 py-0.5">
              {format}
            </span>
          )}
          {year && <span className="tabular-nums">{year}</span>}
          {total && <span>{total} {result.type === "ANIME" ? "eps" : "ch"}</span>}
          {result.averageScore && (
            <span className="flex items-center gap-0.5">
              <Star className="size-3 fill-status-paused text-status-paused" />
              {(result.averageScore / 10).toFixed(1)}
            </span>
          )}
        </div>
      </div>

      <div className="size-8 justify-self-end">
        {isInList ? (
          <div className="flex size-8 items-center justify-center rounded-full bg-status-completed/20 text-status-completed">
            <Check className="size-4" />
          </div>
        ) : addingId === result.id ? (
          <div className="flex size-8 items-center justify-center">
            <Loader2 className="size-4 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="flex size-8 items-center justify-center rounded-full border border-dashed border-muted-foreground/40 text-muted-foreground opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
            <Plus className="size-4" />
          </div>
        )}
      </div>
    </button>
  );
}

function SearchResultSkeleton() {
  return (
    <div className="grid grid-cols-[3.5rem_minmax(0,1fr)_2rem] items-center gap-3 rounded-lg border p-3">
      <Skeleton className="size-14 rounded-lg" />
      <div className="min-w-0 space-y-2">
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="h-3 w-2/5" />
        <Skeleton className="h-4 w-3/5" />
      </div>
      <Skeleton className="size-8 rounded-full" />
    </div>
  );
}

// ─── Inner content ─────────────────────
function ModalContent({
  defaultType,
  onClose,
  prefillAnilistId,
  prefillTitle,
  prefillCover,
  prefillEpisodes,
}: {
  defaultType: MediaType;
  onClose: () => void;
  prefillAnilistId?: number;
  prefillTitle?: string;
  prefillCover?: string | null;
  prefillEpisodes?: number;
}) {
  const fetchMedia = useMediaStore((state) => state.fetchMedia);
  const { statuses } = useUserMediaStatuses();

  // Search mode state
  const [tab, setTab] = useState<TabType>(defaultType === "manga" ? "MANGA" : "ANIME");
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [results, setResults] = useState<AniListSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [addedIds, setAddedIds] = useState<Set<number>>(new Set());

  // Direct add/edit mode state
  const [existingItem, setExistingItem] = useState<MediaItem | null | undefined>(undefined);
  const [status, setStatus] = useState<MediaStatus>("plan");
  const [progress, setProgress] = useState(0);
  const [rewatchCount, setRewatchCount] = useState(0);
  const [rating, setRating] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [lookupFailed, setLookupFailed] = useState(false);
  const [lookupAttempt, setLookupAttempt] = useState(0);
  useEffect(() => {
    if (prefillAnilistId === undefined) return;
    let cancelled = false;
    const loadExisting = async () => {
      await useMediaStore.getState().waitForProgress();
      const res = await getMediaByAnilistId(prefillAnilistId);
      if (cancelled) return;
      if (!res.success) {
        setLookupFailed(true);
        return;
      }
      setExistingItem(res.data ?? null);
      if (res.data) {
        setStatus(res.data.status);
        setProgress(res.data.progress);
        setRewatchCount(res.data.rewatchCount);
        setRating(res.data.rating != null ? String(res.data.rating) : "");
        setNotes(res.data.notes || "");
      }
    };
    void loadExisting().catch(() => {
      if (!cancelled) setLookupFailed(true);
    });
    return () => { cancelled = true; };
  }, [prefillAnilistId, lookupAttempt]);

  const requestIdRef = useRef(0);

  // Auto-focus input via ref callback — no useEffect needed
  const inputRef = useCallback((node: HTMLInputElement | null) => {
    if (node) {
      const timer = setTimeout(() => node.focus(), 80);
      return () => clearTimeout(timer);
    }
  }, []);

  const runSearch = useCallback(async (term: string, type: TabType) => {
    const requestId = ++requestIdRef.current;
    setSearching(true);
    setSearchError(null);
    setResults([]);
    const res: Awaited<ReturnType<typeof searchAniList>> = await searchAniList(term, type, 12)
      .catch(() => ({ success: false, error: "Search failed. Please try again." }));
    if (requestId !== requestIdRef.current) return;
    setSearching(false);
    if (res.success && res.data) {
      setResults(res.data);
    } else {
      setSearchError(res.error ?? "Search failed");
    }
  }, []);

  const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2 || searching) return;
    setSubmittedQuery(trimmed);
    void runSearch(trimmed, tab);
  };

  const handleTabChange = (newTab: TabType) => {
    setTab(newTab);
    if (submittedQuery) {
      void runSearch(submittedQuery, newTab);
    }
  };

  const handleClear = () => {
    setQuery("");
    setSubmittedQuery("");
    setResults([]);
    setSearchError(null);
    requestIdRef.current++;
    setSearching(false);
  };

  const lookupId = existingItem?.type === "anime" && !existingItem.total && !prefillEpisodes
    ? existingItem.anilistMediaId
    : null;
  const { airingInfo, isLoading: loadingTotal } = useMediaAiringInfo(lookupId ? [lookupId] : []);
  const total = existingItem?.total || prefillEpisodes || (lookupId && airingInfo[lookupId]?.episodes) || null;
  const handleDirectStatusChange = (nextStatus: MediaStatus) => {
    if (nextStatus === "completed" && total != null) {
      setProgress(total);
    } else if (nextStatus === "rewatching" && status !== "rewatching") {
      setProgress(0);
    }
    setStatus(nextStatus);
  };

  const addEntry = async (input: CreateMediaInput) => {
    const res: Awaited<ReturnType<typeof createMedia>> = await createMedia(input).catch(() => ({
      success: false,
      error: "Could not confirm the entry was saved. Check your library and retry.",
    }));
    if (!res.success) {
      toast.error(res.error ?? "Failed to add entry");
      return false;
    }
    if (res.promptForRating && res.data) useMediaStore.getState().enqueueRating(res.data);
    toast.success(`Added "${input.title}" to your list`);
    void fetchMedia({ background: true });
    void mutate("user-media-statuses");
    return true;
  };

  const handleAddFromResult = async (result: AniListSearchResult) => {
    if (addingId !== null || addedIds.has(result.id)) return;
    const title = pickTitle(result);

    setAddingId(result.id);
    const added = await addEntry({
      title,
      type: result.type === "ANIME" ? "anime" : "manga",
      status: "plan",
      coverImage: pickCover(result),
      total: pickTotal(result),
      anilistMediaId: result.id,
    });
    setAddingId(null);

    if (added) setAddedIds((prev) => new Set(prev).add(result.id));
  };

  const handleSaveDirect = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const parsedRating =
      rating.trim() === ""
        ? null
        : Math.min(10, Math.max(0, parseFloat(rating)));
    if (rating.trim() !== "" && isNaN(parsedRating!)) {
      toast.error("Rating must be a number between 0 and 10");
      setIsSubmitting(false);
      return;
    }

    if (existingItem) {
      const { editMedia } = useMediaStore.getState();
      const res = await editMedia({
        id: existingItem.id,
        title: existingItem.title,
        type: existingItem.type,
        status,
        progress,
        rewatchCount:
          rewatchCount === existingItem.rewatchCount ? undefined : rewatchCount,
        total,
        rating: parsedRating,
        coverImage: existingItem.coverImage,
        notes: notes.trim() || null,
      });
      setIsSubmitting(false);
      if (res.success) {
        toast.success(`Updated "${existingItem.title}" successfully`);
        onClose();
      } else {
        toast.error(res.error || "Failed to update entry");
      }
    } else {
      const title = prefillTitle ?? "Unknown";
      const added = await addEntry({
        title,
        type: defaultType,
        status,
        progress,
        total,
        rating: parsedRating,
        coverImage: prefillCover,
        notes: notes.trim() || null,
        anilistMediaId: prefillAnilistId,
      });
      setIsSubmitting(false);
      if (added) onClose();
    }
  };

  const handleDeleteDirect = async () => {
    if (existingItem && window.confirm(`Are you sure you want to delete "${existingItem.title}"?`)) {
      setIsSubmitting(true);
      const { removeMedia } = useMediaStore.getState();
      const res = await removeMedia(existingItem.id);
      setIsSubmitting(false);
      if (res.success) {
        if (res.warning) toast.warning(res.warning);
        else toast.success(`Deleted "${existingItem.title}" successfully`);
        onClose();
      } else {
        toast.error(res.error || "Failed to delete entry");
      }
    }
  };

  // ─── Render Direct Add/Edit Mode ───
  if (typeof prefillAnilistId === "number") {
    if (lookupFailed) {
      return (
        <div className="grid justify-items-center gap-3 p-8">
          <DialogTitle>Could not load your library entry</DialogTitle>
          <Button onClick={() => {
            setLookupFailed(false);
            setLookupAttempt((attempt) => attempt + 1);
          }}>Try again</Button>
        </div>
      );
    }
    if (existingItem === undefined || loadingTotal) {
      return (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2">
          <Loader2 className="size-6 animate-spin text-primary" />
          <p className="text-sm">Loading entry details...</p>
        </div>
      );
    }

    const progressLabel = defaultType === "anime" ? "Episodes" : "Chapters";

    return (
      <form
        onSubmit={handleSaveDirect}
        className="flex max-h-[calc(100dvh-1rem)] flex-col gap-0 overflow-y-auto"
      >
        <DialogHeader className="min-w-0 border-b px-4 pb-4 pt-5 pr-12 sm:px-5 sm:pr-12">
          <DialogTitle className="flex min-w-0 items-center gap-2 text-base">
            <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
              {defaultType === "manga" ? <BookOpen className="size-4 text-primary" /> : <Tv className="size-4 text-primary" />}
            </div>
            <span className="min-w-0 overflow-hidden line-clamp-2 [overflow-wrap:anywhere]">
              {existingItem ? `Edit ${prefillTitle}` : `Add ${prefillTitle}`}
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* Cover Image & Info Display */}
        {prefillCover && (
          <div className="mx-4 mt-4 flex min-w-0 items-start gap-3 rounded-lg border bg-muted/20 p-3 sm:mx-5 sm:gap-4">
            <div className="relative aspect-[2/3] w-16 overflow-hidden rounded-md border shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={prefillCover}
                alt={prefillTitle}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {defaultType} Details
              </div>
              <div className="overflow-hidden text-sm font-semibold line-clamp-3 [overflow-wrap:anywhere]">
                {prefillTitle}
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 grid gap-4 px-4 sm:px-5">
          <div className="space-y-2">
            <Label htmlFor="add-status">Status</Label>
            <select
              id="add-status"
              value={status}
              onChange={(e) =>
                handleDirectStatusChange(e.target.value as MediaStatus)
              }
              disabled={isSubmitting}
              className="w-full rounded-md border bg-background px-3 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary"
            >
              {STATUS_OPTIONS.map((value) => (
                <option key={value} value={value}>{statusDisplayMap[value]}</option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="add-progress">{progressLabel}</Label>
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <Input
                id="add-progress"
                type="number"
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                min={0}
                max={total ?? undefined}
                className="flex-1 text-xs"
                disabled={isSubmitting}
              />
              <span className="text-muted-foreground text-xs">/</span>
              <Input
                id="add-total"
                aria-label={`Total ${progressLabel.toLowerCase()}`}
                type="number"
                value={total ?? ""}
                disabled
                placeholder="?"
                className="flex-1 text-xs bg-muted/50"
              />
            </div>
          </div>

          {existingItem && (
            <div className="space-y-2">
              <Label htmlFor="add-rewatch-count">
                {defaultType === "anime" ? "Rewatch count" : "Reread count"}
              </Label>
              <Input
                id="add-rewatch-count"
                type="number"
                value={rewatchCount}
                onChange={(event) =>
                  setRewatchCount(Math.max(0, Number(event.target.value)))
                }
                min={0}
                className="text-xs"
                disabled={isSubmitting}
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="add-rating" className="flex items-center gap-1.5">
              <Star className="size-3.5 text-status-paused fill-status-paused" />
              Rating (0 – 10)
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="add-rating"
                type="number"
                value={rating}
                onChange={(e) => setRating(e.target.value)}
                min={0}
                max={10}
                step={0.1}
                placeholder="e.g. 8.5"
                className="flex-1 text-xs"
                disabled={isSubmitting}
              />
              <span className="text-sm text-muted-foreground whitespace-nowrap text-xs">
                / 10
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="add-notes">Notes</Label>
            <Textarea
              id="add-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full text-xs"
              placeholder="Add personal notes (optional)"
              rows={3}
              disabled={isSubmitting}
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 border-t border-hairline bg-foreground/[0.03] px-4 py-3 sm:flex sm:items-center sm:justify-between sm:px-5">
          {existingItem ? (
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteDirect}
              disabled={isSubmitting}
              className="col-span-2 w-full gap-1.5 text-xs sm:col-span-1 sm:mr-auto sm:w-auto"
            >
              <Trash2 className="size-3.5" />
              Delete
            </Button>
          ) : (
            <div />
          )}
          <div className="col-span-2 grid grid-cols-2 gap-2 sm:col-span-1 sm:ml-auto sm:flex sm:items-center">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
              className="text-xs"
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={isSubmitting} className="text-xs">
              {isSubmitting ? "Saving..." : existingItem ? "Save Changes" : "Add to List"}
            </Button>
          </div>
        </div>
      </form>
    );
  }

  // ─── Render Normal Search & Add Mode ───
  const hasResults = results.length > 0;
  const showEmpty =
    !searching && submittedQuery.length >= 2 && !hasResults && !searchError;

  return (
    <div className="flex flex-col gap-0">
      <DialogHeader className="border-b px-4 pb-4 pt-5 pr-12 sm:px-5 sm:pr-12">
        <DialogTitle className="flex items-center gap-2 text-base min-w-0">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Search className="size-4 text-primary" />
          </div>
          <span className="truncate">Search & Add</span>
        </DialogTitle>
      </DialogHeader>

      {/* Tabs */}
      <div className="flex items-center gap-1 px-4 pb-2 pt-4 sm:px-5">
        {(["ANIME", "MANGA"] as TabType[]).map((t) => (
          <button
            key={t}
            onClick={() => handleTabChange(t)}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-all",
              tab === t
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-muted",
            )}
          >
            {t === "ANIME" ? <Tv className="size-3.5" /> : <BookOpen className="size-3.5" />}
            {t === "ANIME" ? "Anime" : "Manga"}
          </button>
        ))}
      </div>

      <form className="px-4 pb-3 sm:px-5" onSubmit={handleSearch}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            placeholder={`Search ${tab === "ANIME" ? "anime" : "manga"} on AniList…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="rounded-xl border-muted-foreground/20 bg-muted/50 pl-10 pr-20 focus-visible:ring-primary/30"
          />
          {query && (
            <button
              type="button"
              onClick={handleClear}
              className="focus-ring absolute right-10 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="size-3.5" />
            </button>
          )}
          <button
            type="submit"
            disabled={query.trim().length < 2 || searching}
            className="focus-ring absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-45"
            aria-label="Search AniList"
          >
            {searching ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Search className="size-4" />
            )}
          </button>
        </div>
      </form>

      {/* Results */}
      <div
        className="min-h-[220px] max-h-[min(400px,55dvh)] overflow-y-auto px-4 pb-5 sm:px-5"
      >
        {searching && (
          <div className="flex flex-col gap-2" aria-label="Searching AniList">
            {Array.from({ length: 4 }).map((_, index) => (
              <SearchResultSkeleton key={index} />
            ))}
          </div>
        )}

        {!searching && searchError && (
          <div className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {searchError}
          </div>
        )}

        {!searching && !searchError && !submittedQuery && (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted">
              {tab === "ANIME" ? <Tv className="size-6" /> : <BookOpen className="size-6" />}
            </div>
            <p className="text-sm text-center">
              Type at least 2 characters to search {tab === "ANIME" ? "anime" : "manga"}
            </p>
          </div>
        )}

        {showEmpty && (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2">
            <Search className="size-6 opacity-40" />
            <p className="text-sm">No results for &ldquo;{submittedQuery}&rdquo;</p>
          </div>
        )}

        {!searching && hasResults && (
          <div className="flex flex-col gap-2">
            {results.map((result) => (
              <ResultCard
                key={result.id}
                result={result}
                addingId={addingId}
                added={addedIds.has(result.id)}
                status={statuses[result.id]}
                onAdd={handleAddFromResult}
              />
            ))}
          </div>
        )}
      </div>

      {/* Footer */}
      {addedIds.size > 0 && (
        <div className="flex items-center justify-between gap-3 border-t border-hairline bg-foreground/[0.03] px-4 py-3 sm:px-5">
          <p className="text-xs text-muted-foreground">
            <span className="text-status-completed font-medium">{addedIds.size}</span>{" "}
            {addedIds.size === 1 ? "entry" : "entries"} added to your list
          </p>
          <Button size="sm" variant="ghost" onClick={onClose}>
            Done
          </Button>
        </div>
      )}
    </div>
  );
}

// ─── Shell component (owns Dialog open state, remounts content each open) ─────
export function AddMediaModal({
  open,
  onOpenChange,
  defaultType = "anime",
  prefillAnilistId,
  prefillTitle,
  prefillCover,
  prefillEpisodes,
}: AddMediaModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-1rem)] gap-0 overflow-hidden p-0 sm:max-w-[540px]">
        <ModalContent
          key={prefillAnilistId}
          defaultType={defaultType}
          onClose={() => onOpenChange(false)}
          prefillAnilistId={prefillAnilistId}
          prefillTitle={prefillTitle}
          prefillCover={prefillCover}
          prefillEpisodes={prefillEpisodes}
        />
      </DialogContent>
    </Dialog>
  );
}
