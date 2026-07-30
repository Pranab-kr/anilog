"use client";

import { useCallback, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { SPRING_MARKER } from "@/lib/motion";
import { exploreSearch } from "@/actions/explore";
import type { ExploreMediaItem } from "@/actions/explore";
import { ExploreMediaGrid } from "./explore-media-grid";
import { AddMediaModal } from "@/components/add-media-modal";

type MediaFilter = "ALL" | "ANIME" | "MANGA";

export function ExploreSearch() {
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [filter, setFilter] = useState<MediaFilter>("ALL");
  const [results, setResults] = useState<ExploreMediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ExploreMediaItem | null>(null);

  // Guards against an earlier request overwriting a newer submitted search.
  const requestIdRef = useRef(0);

  const runSearch = useCallback(
    async (term: string, f: MediaFilter, newPage: number, append = false) => {
      if (term.trim().length < 2) {
        setResults([]);
        setError(null);
        setHasNextPage(false);
        setPage(1);
        return;
      }
      const requestId = ++requestIdRef.current;
      setIsLoading(true);
      setError(null);
      if (!append) setResults([]);
      const res = await exploreSearch(
        term,
        f === "ALL" ? undefined : f,
        newPage,
        20,
      );
      if (requestId !== requestIdRef.current) return;
      setIsLoading(false);
      if (res.success && res.data) {
        setResults((prev) => (append ? [...prev, ...res.data!] : res.data!));
        setHasNextPage(res.hasNextPage ?? false);
        setPage(newPage);
      } else {
        setError(res.error ?? "Search failed");
        setResults([]);
        setHasNextPage(false);
      }
    },
    [],
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2 || isLoading) return;
    setSubmittedQuery(trimmed);
    void runSearch(trimmed, filter, 1);
  };

  const handleFilter = (f: MediaFilter) => {
    setFilter(f);
    if (submittedQuery) {
      void runSearch(submittedQuery, f, 1);
    }
  };

  const handleClear = () => {
    setQuery("");
    setSubmittedQuery("");
    setResults([]);
    setError(null);
    setHasNextPage(false);
    setPage(1);
    // Invalidate any request still in flight, or its results land in the
    // grid moments after the user cleared the box.
    requestIdRef.current++;
  };

  const isEmpty =
    !isLoading && submittedQuery.length >= 2 && results.length === 0 && !error;

  return (
    <div className="space-y-4">
      {/* Search bar */}
      <form className="relative" onSubmit={handleSubmit}>
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          id="explore-search-input"
          data-shortcut-search="true"
          placeholder="Anime, Manga, and More…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          /* The one field on the page that is the page — sized above the
             shared `Input` default and left at the theme's own input surface
             rather than `bg-muted/60`, which most themes define as the card
             colour and so blended into whatever it sat on. */
          className="h-12 rounded-xl pl-10 pr-20 text-body sm:h-12"
        />
        <AnimatePresence initial={false}>
          {query && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              type="button"
              onClick={handleClear}
              className="focus-ring absolute right-11 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </motion.button>
          )}
        </AnimatePresence>
        <button
          type="submit"
          disabled={query.trim().length < 2 || isLoading}
          className="focus-ring absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-45"
          aria-label="Search"
        >
          {isLoading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Search className="size-4" />
          )}
        </button>
      </form>

      {/* Media type filter pills */}
      <div className="flex gap-2">
        {(["ALL", "ANIME", "MANGA"] as MediaFilter[]).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => handleFilter(f)}
            aria-pressed={filter === f}
            className={cn(
              "focus-ring relative isolate inline-flex h-8 items-center overflow-hidden rounded-full border px-4 text-meta font-medium",
              "transition-[border-color,color,background-color] duration-150 ease-[var(--ease-out-snap)]",
              filter === f
                ? "border-transparent text-primary-foreground"
                : "border-hairline text-muted-foreground hover:border-hairline-strong hover:bg-foreground/[0.04] hover:text-foreground",
            )}
          >
            {filter === f && (
              <motion.span
                layoutId="explore-search-filter-active"
                className="absolute inset-0 -z-10 rounded-full bg-primary"
                transition={SPRING_MARKER}
              />
            )}
            <span className="relative">
              {f === "ALL" ? "All" : f.charAt(0) + f.slice(1).toLowerCase()}
            </span>
          </button>
        ))}
      </div>

      {/* Results */}
      {isLoading && results.length === 0 && (
        <ExploreMediaGrid items={[]} isLoading />
      )}

      {!isLoading && !submittedQuery && results.length === 0 && (
        <div className="flex flex-col items-center justify-center h-48 text-muted-foreground gap-3">
          <div className="p-4 rounded-full bg-muted">
            <Search className="h-8 w-8 opacity-50" />
          </div>
          <p className="text-sm text-center">
            Search for your favourite anime or manga
          </p>
        </div>
      )}

      {isEmpty && (
        <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
          <Search className="h-6 w-6 mb-2 opacity-40" />
          <p className="text-sm">No results for &ldquo;{submittedQuery}&rdquo;</p>
        </div>
      )}

      {!isLoading && error && results.length === 0 && (
        <ExploreMediaGrid items={[]} error={error} />
      )}

      {results.length > 0 && (
        <ExploreMediaGrid
          items={results}
          isLoading={isLoading}
          hasNextPage={hasNextPage}
          page={page}
          onLoadMore={() => runSearch(submittedQuery, filter, page + 1, true)}
          onGoToPage={(p) => runSearch(submittedQuery, filter, p, false)}
          onAddToList={setSelectedItem}
        />
      )}

      {selectedItem && (
        <AddMediaModal
          open={!!selectedItem}
          onOpenChange={(open) => { if (!open) setSelectedItem(null); }}
          defaultType={selectedItem.type === "MANGA" ? "manga" : "anime"}
          prefillAnilistId={selectedItem.id}
          prefillTitle={selectedItem.title.english ?? selectedItem.title.romaji ?? ""}
          prefillCover={selectedItem.coverImage.extraLarge ?? selectedItem.coverImage.large ?? undefined}
          prefillEpisodes={selectedItem.episodes ?? selectedItem.chapters ?? undefined}
        />
      )}
    </div>
  );
}
