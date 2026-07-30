"use client";

import {
	ArrowUpDown,
	Check,
	Library,
	Loader2,
	Search,
	SearchX,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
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
import { DURATION, EASE_SOFT, SPRING_COUNTER } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { statusDisplayMap, useMediaStore } from "@/store/media-store";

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
export function MediaList() {
	const shouldReduceMotion = useReducedMotion();
	const {
		isLoading,
		error,
		searchQuery,
		setSearchQuery,
		activeFilter,
		setActiveFilter,
		activeSort,
		setActiveSort,
		total,
		page,
		totalPages,
		setPage,
		fetchMedia,
		getFilteredMedia,
		activeMediaType,
	} = useMediaStore();
	const [draftQuery, setDraftQuery] = useState(searchQuery);

	const pageItems = getFilteredMedia();
	const { airingInfo } = useMediaAiringInfo(
		pageItems.flatMap((item) =>
			item.type === "anime" && item.anilistMediaId !== null
				? [item.anilistMediaId]
				: [],
		),
	);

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
					<AnimatePresence mode="popLayout" initial={false}>
						<motion.span
							key={total}
							initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
							animate={{ opacity: 1, y: 0 }}
							exit={shouldReduceMotion ? undefined : { opacity: 0, y: 4 }}
							transition={shouldReduceMotion ? { duration: 0 } : SPRING_COUNTER}
							className="tabular-nums"
						>
							{total === 0
								? "No entries"
								: `${total} entr${total === 1 ? "y" : "ies"}`}
						</motion.span>
					</AnimatePresence>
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
				{/*
				 * Both controls sit at the default size so they match the search
				 * field's height. They were `size="sm"`, which put two 24px buttons
				 * next to a 40px input — the row read as three unrelated things
				 * rather than one toolbar.
				 */}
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
			{/* The negative margin lives on the scroller, not on the centred
			    wrapper — the two `mx` rules cancel each other otherwise, and the
			    row loses its edge-to-edge bleed on phones. */}
			<div className="mx-auto w-full max-w-4xl">
				<div className="no-scrollbar -mx-3 flex select-none justify-start gap-2 overflow-x-auto scroll-smooth px-3 pb-1.5 sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0 sm:pb-0">
				{filterOptions.map((filter) => (
					<button
						key={filter}
						type="button"
						onClick={() => setActiveFilter(filter)}
						aria-pressed={activeFilter === filter}
						/*
						 * Plain buttons rather than `Button variant="ghost"`. A chip
						 * group wants one shape with two states; layering an override
						 * on top of a variant meant the active chip inherited the
						 * ghost hover (`hover:bg-primary hover:text-secondary-foreground`
						 * — a foreground token from a different scale) and flickered
						 * to an unrelated colour when you moused over the selected one.
						 */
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
				<motion.div
					initial={shouldReduceMotion ? false : { opacity: 0 }}
					animate={{ opacity: 1 }}
					transition={{ duration: shouldReduceMotion ? 0 : DURATION.base }}
					className="space-y-6"
				>
					{/*
					 * Only reserve the pagination strip when a previous fetch already
					 * proved the list spans multiple pages — on a first load we don't
					 * know, and a placeholder for a strip that never renders shifts the
					 * grid up just as badly as a missing one shifts it down.
					 */}
					{totalPages > 1 && (
						<div className="mx-auto flex h-9 max-w-4xl items-center justify-center">
							<Skeleton className="h-8 w-56 rounded-md" />
						</div>
					)}
					{/* Shape and column ramp must match the real grid below. */}
					<MediaListGridSkeleton count={12} />
				</motion.div>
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
								airingInfo={
									item.anilistMediaId === null
										? undefined
										: airingInfo[item.anilistMediaId]
								}
							/>
						))}
					</div>

					{pageItems.length === 0 && (
						<motion.div
							initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
							animate={{ opacity: 1, y: 0 }}
							transition={{
								duration: shouldReduceMotion ? 0 : DURATION.slow,
								ease: EASE_SOFT,
							}}
							className="flex flex-col items-center gap-4 py-16 text-center"
						>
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
						</motion.div>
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
