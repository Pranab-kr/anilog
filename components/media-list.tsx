"use client";

import {
	ArrowUpDown,
	Check,
	Library,
	Search,
	SearchX,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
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
import { Kbd } from "@/components/ui/kbd";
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

	const pageItems = getFilteredMedia();
	const { airingInfo } = useMediaAiringInfo(
		pageItems.flatMap((item) =>
			item.type === "anime" && item.anilistMediaId !== null
				? [item.anilistMediaId]
				: [],
		),
	);

	const getFilterLabel = (filter: FilterStatus): string => {
		if (filter === "All") return "All";
		return statusDisplayMap[filter];
	};

	if (error) {
		return (
			<div className="flex justify-center p-12">
				<div className="text-center">
					<p className="text-destructive mb-2">{error}</p>
					<Button onClick={() => fetchMedia()} variant="outline">
						Try Again
					</Button>
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			<div className="mx-auto flex w-full max-w-4xl items-end justify-between gap-4 border-b border-border/60 pb-4">
				<div className="min-w-0">
					<p className="font-mono text-[10px] uppercase text-muted-foreground">
						Your library
					</p>
					<h2 className="font-display truncate text-2xl font-semibold">
						{activeMediaType === "anime" ? "Anime" : "Manga"}
					</h2>
				</div>
				<div className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
					<Library className="size-3.5" />
					<AnimatePresence mode="popLayout" initial={false}>
						<motion.span
							key={total}
							initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
							animate={{ opacity: 1, y: 0 }}
							exit={shouldReduceMotion ? undefined : { opacity: 0, y: 4 }}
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
			<div className="flex flex-col sm:flex-row gap-4 items-center justify-between max-w-4xl mx-auto w-full">
				<div className="relative flex-1 w-full max-w-md">
					<Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
					<Input
						id="media-list-search"
						data-shortcut-search="true"
						placeholder="Search your list..."
						className="pl-10 pr-12 rounded-full bg-secondary/30"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
					/>
					<Kbd className="absolute right-3 top-1/2 hidden -translate-y-1/2 sm:inline-flex">
						/
					</Kbd>
				</div>
				<div className="flex items-center gap-2">
					<SyncButton />
					{/* Sort dropdown */}
					<DropdownMenu>
						<DropdownMenuTrigger>
							<Button variant="outline" size="sm" className="gap-1.5">
								<ArrowUpDown className="size-3.5" />
								{sortOptions.find((o) => o.value === activeSort)?.label ??
									"Sort"}
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end" className="w-44">
							{sortOptions.map((opt) => (
								<DropdownMenuItem
									key={opt.value}
									onClick={() => setActiveSort(opt.value)}
									className={cn(
										"flex items-center justify-between cursor-pointer",
										activeSort === opt.value && "text-primary font-medium",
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

			{/* ── Filter buttons ── */}
			<div className="flex overflow-x-auto pb-1.5 sm:pb-0 sm:flex-wrap justify-start sm:justify-center gap-1.5 sm:gap-2 max-w-4xl mx-auto w-full no-scrollbar -mx-3 px-3 sm:mx-auto sm:px-0 scroll-smooth select-none">
				{filterOptions.map((filter) => (
					<Button
						key={filter}
						variant="ghost"
						size="sm"
						onClick={() => setActiveFilter(filter)}
						aria-pressed={activeFilter === filter}
						className={cn(
							"shrink-0 rounded-full border px-4 transition-none sm:shrink",
							activeFilter === filter
								? "border-primary bg-primary text-primary-foreground hover:bg-primary hover:text-secondary-foreground"
								: "border-transparent bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground",
						)}
					>
						{getFilterLabel(filter)}
					</Button>
				))}
			</div>

			{isLoading ? (
				<motion.div
					initial={shouldReduceMotion ? false : { opacity: 0 }}
					animate={{ opacity: 1 }}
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
					<div className="max-w-4xl mx-auto">
						<PaginationStrip
							page={page}
							totalPages={totalPages}
							onPageChange={setPage}
						/>
					</div>

					{/* ── Grid ── */}
					<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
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
							initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
							animate={{ opacity: 1, y: 0 }}
							className="flex flex-col items-center py-12 text-center text-muted-foreground"
						>
							<div className="mb-3 flex size-10 items-center justify-center rounded-full bg-muted">
								<SearchX className="size-5" />
							</div>
							<p className="text-sm">
								{searchQuery
									? `No matches found for "${searchQuery}"`
									: "No entries in this category"}
							</p>
							{searchQuery && (
								<Button
									variant="ghost"
									size="sm"
									className="mt-2"
									onClick={() => setSearchQuery("")}
								>
									Clear search
								</Button>
							)}
						</motion.div>
					)}

					{/* ── BOTTOM pagination ── */}
					<div className="max-w-4xl mx-auto">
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
