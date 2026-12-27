"use client";

import {
	ArrowUpDown,
	Check,
	Library,
	Loader2,
	Search,
	SearchX,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import type { MediaSort, MediaStatus } from "@/actions/media";
import { MediaCard } from "@/components/media-card";
import { MediaListGridSkeleton } from "@/components/skeletons";
import { SyncButton } from "@/components/sync-button";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
	Pagination,
	PaginationContent,
	PaginationItem,
	PaginationLink,
	PaginationNext,
	PaginationPrevious,
} from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { useMediaAiringInfo } from "@/hooks/use-media-airing-info";
import { cn } from "@/lib/utils";
import { isDefaultLibrary, statusDisplayMap, useMediaStore } from "@/store/media-store";

type FilterStatus = "All" | MediaStatus;

const filterOptions: FilterStatus[] = [
	"All",
	"watching",
	"rewatching",
	"completed",
	"paused",
	"dropped",
	"plan",
];

const sortOptions: { value: MediaSort; label: string }[] = [
	{ value: "title", label: "Title" },
	{ value: "score", label: "Score" },
	{ value: "progress", label: "Progress" },
	{ value: "updatedAt", label: "Last Updated" },
	{ value: "createdAt", label: "Last Added" },
];

// ─── Shared pagination strip ──────────────────────────────────────────────────
function PaginationStrip({
	page,
	totalPages,
	onPageChange,
}: {
	page: number;
	totalPages: number;
	onPageChange: (p: number) => void;
}) {
	if (totalPages <= 1) return null;

	const visiblePages = Array.from(
		{ length: totalPages },
		(_, i) => i + 1,
	).filter((n) => n === 1 || n === totalPages || Math.abs(n - page) <= 1);

	return (
		<Pagination>
			<PaginationContent>
				<PaginationItem>
					<PaginationPrevious
						href="#"
						aria-disabled={page <= 1}
						className={cn(page <= 1 && "pointer-events-none opacity-50")}
						onClick={(e) => {
							e.preventDefault();
							onPageChange(page - 1);
						}}
					/>
				</PaginationItem>
				{visiblePages.map((n, idx) => (
					<PaginationItem key={n}>
						{idx > 0 && n - visiblePages[idx - 1] > 1 ? (
							<span className="px-2 text-muted-foreground">...</span>
						) : null}
						<PaginationLink
							href="#"
							isActive={n === page}
							onClick={(e) => {
								e.preventDefault();
								onPageChange(n);
							}}
						>
							{n}
						</PaginationLink>
					</PaginationItem>
				))}
				<PaginationItem>
					<PaginationNext
						href="#"
						aria-disabled={page >= totalPages}
						className={cn(
							page >= totalPages && "pointer-events-none opacity-50",
						)}
						onClick={(e) => {
							e.preventDefault();
							onPageChange(page + 1);
						}}
					/>
				</PaginationItem>
			</PaginationContent>
		</Pagination>
	);
}

// ─── Main component ───────────────────────────────────────────────────────────
export function MediaList({ initialPage }: { initialPage?: import("@/actions/media").MediaPage } = {}) {
	const {
		isLoading,
		hasFetched,
		error,
		searchQuery,
		setSearchQuery,
		activeFilter,
		setActiveFilter,
		activeSort,
		setActiveSort,
		storeTotal,
		storePage,
		storeTotalPages,
		setPage,
		fetchMedia,
		storeItems,
		activeMediaType,
	} = useMediaStore(
		useShallow((state) => ({
			isLoading: state.isLoading,
			hasFetched: state.hasFetched,
			error: state.error,
			searchQuery: state.searchQuery,
			setSearchQuery: state.setSearchQuery,
			activeFilter: state.activeFilter,
			setActiveFilter: state.setActiveFilter,
			activeSort: state.activeSort,
			setActiveSort: state.setActiveSort,
			storeTotal: state.total,
			storePage: state.page,
			storeTotalPages: state.totalPages,
			setPage: state.setPage,
			fetchMedia: state.fetchMedia,
			storeItems: state.media,
			activeMediaType: state.activeMediaType,
		})),
	);

	const isDefaultView = useMediaStore((state) => !state.isStale && isDefaultLibrary(state));
	const useInitialFallback = !hasFetched && initialPage !== undefined && isDefaultView;

	const pageItems = useInitialFallback ? initialPage.items : storeItems;
	const total = useInitialFallback ? initialPage.total : storeTotal;
	const page = useInitialFallback ? initialPage.page : storePage;
	const totalPages = useInitialFallback ? initialPage.totalPages : storeTotalPages;

	const [draftQuery, setDraftQuery] = useState(searchQuery);
	const animeAnilistIds = useMemo(
		() =>
			pageItems.flatMap((item) =>
				item.type === "anime" && item.anilistMediaId !== null
					? [item.anilistMediaId]
					: [],
			),
		[pageItems],
	);
	const { airingInfo, isLoading: loadingAiringInfo } = useMediaAiringInfo(animeAnilistIds);

	// Workers update the sync state after the server action returns. Stop polling
	// even if a development instance has no active worker.
	const pendingSync = pageItems
		.filter((item) => item.anilistSyncStatus === "pending" || item.anilistSyncStatus === "syncing")
		.map((item) => `${item.id}-${item.updatedAt}`).sort().join(",");
	useEffect(() => {
		if (!pendingSync) return;
		const timers = [4_000, 12_000, 30_000].map((delay) =>
			setTimeout(() => void fetchMedia({ background: true }), delay),
		);
		return () => timers.forEach(clearTimeout);
	}, [pendingSync, fetchMedia]);

	useEffect(() => {
		setDraftQuery(searchQuery);
	}, [searchQuery]);

	const handleSearch = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (isLoading) return;
		setSearchQuery(draftQuery.trim());
	};

	const getFilterLabel = (filter: FilterStatus): string => {
		if (filter === "All") return "All";
		return statusDisplayMap[filter];
	};

	if (error) {
		return (
			<div className="flex justify-center p-12">
				<div className="text-center">
					<p className="mb-3 text-body text-destructive">{error}</p>
					<Button onClick={() => fetchMedia()} variant="outline">
						Try Again
					</Button>
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			<div className="mx-auto flex w-full max-w-4xl items-end justify-between gap-4 border-b border-hairline pb-5">
				<div className="min-w-0">
					<p className="eyebrow text-muted-foreground">Your library</p>
					<h1 className="font-display mt-2 truncate text-page">
						{activeMediaType === "anime" ? "Anime" : "Manga"}
					</h1>
				</div>
				<div className="flex shrink-0 items-center gap-2 pb-1 text-meta text-muted-foreground">
					<Library className="size-3.5" />
					<span className="tabular-nums">
						{total === 0
							? "No entries"
							: `${total} entr${total === 1 ? "y" : "ies"}`}
					</span>
				</div>
			</div>

			{/* ── Search + sort bar ── */}
			<div className="mx-auto flex w-full max-w-4xl flex-col items-center justify-between gap-3 sm:flex-row">
				<form
					className="relative w-full max-w-md flex-1"
					onSubmit={handleSearch}
				>
					<Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
					<Input
						id="media-list-search"
						data-shortcut-search="true"
						placeholder="Search your list…"
						className="rounded-full pl-9.5 pr-12"
						value={draftQuery}
						onChange={(e) => setDraftQuery(e.target.value)}
					/>
					<button
						type="submit"
						disabled={isLoading}
						className="focus-ring absolute right-1 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-45"
						aria-label="Search library"
					>
						{isLoading ? (
							<Loader2 className="size-4 animate-spin" />
						) : (
							<Search className="size-4" />
						)}
					</button>
				</form>
				{/* Both controls sit at the default size so they match the search field's height. */}
				<div className="flex w-full items-center gap-2 sm:w-auto">
					<SyncButton />
					<DropdownMenu>
						<DropdownMenuTrigger
							render={
								<Button variant="outline" className="gap-1.5">
									<ArrowUpDown className="size-3.5" />
									{sortOptions.find((o) => o.value === activeSort)?.label ??
										"Sort"}
								</Button>
							}
						/>
						<DropdownMenuContent align="end" className="w-44">
							{sortOptions.map((opt) => (
								<DropdownMenuItem
									key={opt.value}
									onClick={() => setActiveSort(opt.value)}
									className={cn(
										"flex cursor-pointer items-center justify-between",
										activeSort === opt.value && "font-medium text-primary",
									)}
								>
									{opt.label}
									{activeSort === opt.value && <Check className="size-3.5" />}
								</DropdownMenuItem>
							))}
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			</div>

			{/* ── Filter chips ── */}
			<div className="mx-auto w-full max-w-4xl">
				<div className="no-scrollbar -mx-3 flex select-none justify-start gap-2 overflow-x-auto scroll-smooth px-3 pb-1.5 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0 sm:pb-0">
					{filterOptions.map((filter) => (
						<button
							key={filter}
							type="button"
							onClick={() => setActiveFilter(filter)}
							aria-pressed={activeFilter === filter}
							className={cn(
								"focus-ring inline-flex h-8 shrink-0 items-center rounded-full border px-3.5 text-meta font-medium",
								"transition-[background-color,border-color,color,box-shadow] duration-150 ease-[var(--ease-out-snap)] sm:shrink",
								activeFilter === filter
									? "border-transparent bg-primary text-primary-foreground shadow-[0_1px_2px_-1px_rgb(0_0_0/0.28)]"
									: "border-hairline text-muted-foreground hover:border-hairline-strong hover:bg-foreground/[0.04] hover:text-foreground",
							)}
						>
							{getFilterLabel(filter)}
						</button>
					))}
				</div>
			</div>

			{isLoading ? (
				<div className="animate-page-enter space-y-6">
					{totalPages > 1 && (
						<div className="mx-auto flex h-9 max-w-4xl items-center justify-center">
							<Skeleton className="h-8 w-56 rounded-md" />
						</div>
					)}
					<MediaListGridSkeleton count={12} />
				</div>
			) : (
				<>
					{/* ── TOP pagination ── */}
					<div className="mx-auto max-w-4xl">
						<PaginationStrip
							page={page}
							totalPages={totalPages}
							onPageChange={setPage}
						/>
					</div>

					{/* ── Grid ── */}
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
						{pageItems.map((item) => (
							<MediaCard
								key={item.id}
								item={item}
								loadingTotal={loadingAiringInfo && item.type === "anime" && !item.total && item.anilistMediaId !== null}
								airingInfo={
									item.anilistMediaId === null
										? undefined
										: airingInfo[item.anilistMediaId]
								}
							/>
						))}
					</div>

					{pageItems.length === 0 && (
						<div className="animate-page-enter flex flex-col items-center gap-4 py-16 text-center">
							<div className="flex size-12 items-center justify-center rounded-2xl bg-foreground/[0.05] ring-1 ring-hairline">
								<SearchX className="size-5 text-muted-foreground" />
							</div>
							<div className="space-y-1.5">
								<p className="text-body font-medium">
									{searchQuery ? "No matches" : "Nothing here yet"}
								</p>
								<p className="max-w-xs text-meta text-muted-foreground">
									{searchQuery
										? `Nothing in your library matches “${searchQuery}”.`
										: `No ${activeMediaType} entries with this status. Add one from Explore, or press Ctrl/⌘ K to search.`}
								</p>
							</div>
							{searchQuery && (
								<Button
									variant="outline"
									size="sm"
									onClick={() => {
										setDraftQuery("");
										setSearchQuery("");
									}}
								>
									Clear search
								</Button>
							)}
						</div>
					)}

					{/* ── BOTTOM pagination ── */}
					<div className="mx-auto max-w-4xl">
						<PaginationStrip
							page={page}
							totalPages={totalPages}
							onPageChange={setPage}
						/>
					</div>
				</>
			)}
		</div>
	);
}
