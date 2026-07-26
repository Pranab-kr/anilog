"use client";

import { useCallback, useRef, useState } from "react";
import { Search, X, Loader2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { exploreSearch } from "@/actions/explore";
import type { ExploreMediaItem } from "@/actions/explore";
import { ExploreMediaGrid } from "./explore-media-grid";
import { AddMediaModal } from "@/components/add-media-modal";

type MediaFilter = "ALL" | "ANIME" | "MANGA";

export function ExploreSearch() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<MediaFilter>("ALL");
  const [results, setResults] = useState<ExploreMediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ExploreMediaItem | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /*
   * Guards against a slow early request overwriting a newer one's results.
   * Typing "one" fires a request for "on" then "one"; if the first resolves
   * last the grid ends up showing results for a query the user has already
   * moved past.
   */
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

  const handleChange = (value: string) => {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSearch(value, filter, 1), 400);
  };

  const handleFilter = (f: MediaFilter) => {
    setFilter(f);
    if (query.trim().length >= 2) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => runSearch(query, f, 1), 100);
    }
  };

  const handleClear = () => {
    setQuery("");
    setResults([]);
    setError(null);
    setHasNextPage(false);
    setPage(1);
    // Invalidate any request still in flight, or its results land in the
    // grid moments after the user cleared the box.
    requestIdRef.current++;
  };

  const isEmpty = !isLoading && query.trim().length >= 2 && results.length === 0 && !error;

  return (
    <div className="space-y-4">
      {/* Search bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          id="explore-search-input"
          data-shortcut-search="true"
          placeholder="Anime, Manga, and More…"
          value={query}
          onChange={(e) => handleChange(e.target.value)}
          className="pl-10 pr-16 h-11 rounded-xl bg-muted/60 border-border/50 focus-visible:ring-primary/40 text-sm"
        />
        <AnimatePresence initial={false}>
          {query && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              onClick={handleClear}
              className="absolute right-9 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </motion.button>
          )}
        </AnimatePresence>
        <Kbd className="absolute right-3 top-1/2 hidden -translate-y-1/2 sm:inline-flex">
          /
        </Kbd>
      </div>

      {/* Media type filter pills */}
      <div className="flex gap-2">
        {(["ALL", "ANIME", "MANGA"] as MediaFilter[]).map((f) => (
          <button
            key={f}
            onClick={() => handleFilter(f)}
            aria-pressed={filter === f}
            className={cn(
              "relative isolate overflow-hidden rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
              filter === f
                ? "border-primary text-primary-foreground"
                : "border-border text-muted-foreground hover:border-primary/40",
            )}
          >
            {filter === f && (
              <motion.span
                layoutId="explore-search-filter-active"
                className="absolute inset-0 -z-10 rounded-full bg-primary"
                transition={{ type: "spring", stiffness: 460, damping: 34 }}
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
        <div className="flex items-center justify-center h-32">
          <Loader2 className="h-7 w-7 animate-spin text-primary" />
        </div>
      )}

      {!isLoading && query.trim().length < 2 && results.length === 0 && (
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
          <p className="text-sm">No results for &ldquo;{query}&rdquo;</p>
        </div>
      )}

      {results.length > 0 && (
        <ExploreMediaGrid
          items={results}
          isLoading={isLoading}
          hasNextPage={hasNextPage}
          page={page}
          onLoadMore={() => runSearch(query, filter, page + 1, true)}
          onGoToPage={(p) => runSearch(query, filter, p, false)}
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
