"use client";

import {
	BookOpen,
	Compass,
	Home,
	Keyboard,
	Plus,
	Settings,
	Tv,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { MediaType } from "@/actions/media";
import { AddMediaModal } from "@/components/add-media-modal";
import { KeyboardShortcutsDialog } from "@/components/keyboard-shortcuts-dialog";
import { NotificationBell } from "@/components/notification-bell";
import { ThemeSelector } from "@/components/theme-selector";
import { buttonVariants } from "@/components/ui/button";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { SPRING_MARKER } from "@/lib/motion";
import { useMobileBreakpoint } from "@/hooks/use-mobile";
import { useMediaStore } from "@/store/media-store";

const GO_SEQUENCE_TIMEOUT = 900;

function isEditableTarget(target: EventTarget | null) {
	if (!(target instanceof HTMLElement)) return false;

	return (
		target.isContentEditable ||
		target instanceof HTMLInputElement ||
		target instanceof HTMLTextAreaElement ||
		target instanceof HTMLSelectElement
	);
}

function hasOpenDialog() {
	return document.querySelector('[data-slot="dialog-content"]') !== null;
}

export function HeaderActions() {
	const pathname = usePathname();
	const router = useRouter();
	const [searchOpen, setSearchOpen] = useState(false);
	const [shortcutsOpen, setShortcutsOpen] = useState(false);
	const goSequenceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const isMobile = useMobileBreakpoint();
	const activeMediaType = useMediaStore((state) => state.activeMediaType);
	const setActiveMediaType = useMediaStore((state) => state.setActiveMediaType);

	const navigateToList = useCallback(
		(type: MediaType) => {
			setActiveMediaType(type);
			if (pathname !== "/") {
				router.push("/");
			}
		},
		[pathname, router, setActiveMediaType],
	);

	const focusPageSearch = useCallback(() => {
		const focusSearchInput = () => {
			const input = document.querySelector<HTMLInputElement>(
				'[data-shortcut-search="true"]',
			);
			input?.focus();
		};

		if (pathname === "/explore") {
			document.getElementById("explore-nav-search")?.click();
			requestAnimationFrame(() => requestAnimationFrame(focusSearchInput));
			return;
		}

		focusSearchInput();
	}, [pathname]);

	useEffect(() => {
		const clearGoSequence = () => {
			if (goSequenceRef.current) {
				clearTimeout(goSequenceRef.current);
				goSequenceRef.current = null;
			}
		};

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.defaultPrevented || event.repeat) return;

			const key = event.key.toLowerCase();
			const modifierPressed = event.metaKey || event.ctrlKey;

			if (
				modifierPressed &&
				!event.altKey &&
				!event.shiftKey &&
				key === "k" &&
				!hasOpenDialog()
			) {
				event.preventDefault();
				clearGoSequence();
				setSearchOpen(true);
				return;
			}

			if (isEditableTarget(event.target) || hasOpenDialog()) {
				clearGoSequence();
				return;
			}

			if (event.key === "/") {
				clearGoSequence();
				if (pathname === "/" || pathname === "/explore") {
					event.preventDefault();
					focusPageSearch();
				}
				return;
			}

			if (event.key === "?") {
				event.preventDefault();
				clearGoSequence();
				setShortcutsOpen(true);
				return;
			}

			if (goSequenceRef.current) {
				clearGoSequence();

				const destinations: Record<string, () => void> = {
					h: () => router.push("/home"),
					a: () => navigateToList("anime"),
					m: () => navigateToList("manga"),
					e: () => router.push("/explore"),
					s: () => router.push("/settings"),
				};
				const navigate = destinations[key];

				if (navigate) {
					event.preventDefault();
					navigate();
				}
				return;
			}

			if (key === "g" && !event.metaKey && !event.ctrlKey && !event.altKey) {
				goSequenceRef.current = setTimeout(() => {
					goSequenceRef.current = null;
				}, GO_SEQUENCE_TIMEOUT);
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => {
			window.removeEventListener("keydown", handleKeyDown);
			clearGoSequence();
		};
	}, [focusPageSearch, navigateToList, pathname, router]);

	// Destination tabs live in the header from `sm` up only — on phones they
	// move to `MobileNav`'s bottom bar, so this ramp no longer has to squeeze
	// five items into a 320px row.
	const navItemClass = (active: boolean) =>
		cn(
			buttonVariants({ variant: "ghost" }),
			"relative isolate h-8 min-w-8 gap-1.5 overflow-hidden px-2.5 text-muted-foreground hover:bg-transparent hover:text-foreground",
			active && "text-foreground",
		);

	/*
	 * `bg-foreground/[0.06]` with a hairline, not `bg-muted`.
	 *
	 * Most of the themes set `--muted` equal to `--card`, and the header paints
	 * `--app-shell` (which follows `--background`) — so the active pill was a
	 * different amount of visible on every theme, and on a few it was a solid
	 * block that fought the label sitting on it. An alpha on the foreground is
	 * the same weight everywhere, and the ring gives the pill an edge so it
	 * reads as a raised token rather than a smudge.
	 */
	const activeNavMarker = (
		<motion.span
			layoutId="primary-navigation-active"
			className="absolute inset-0 -z-10 rounded-md bg-foreground/[0.06] ring-1 ring-hairline"
			transition={SPRING_MARKER}
		/>
	);

	return (
		<>
			<div className="flex min-w-0 items-center gap-0.5">
				{/*
				 * Unmounted below `sm`, not CSS-hidden: `MobileNav` carries these
				 * same five destinations there, and a hidden nav still contributes
				 * a duplicate "Primary navigation" landmark and five duplicate tab
				 * stops to the accessibility tree.
				 */}
				{isMobile === false && (
					<nav
						className="flex items-center gap-0.5"
						aria-label="Primary navigation"
					>
					<Link
						href="/home"
						className={navItemClass(pathname === "/home")}
						title="Home"
						aria-current={pathname === "/home" ? "page" : undefined}
					>
						{pathname === "/home" && activeNavMarker}
						<Home className="size-4" />
						<span className="hidden xl:inline">Home</span>
					</Link>
					<button
						type="button"
						className={navItemClass(
							pathname === "/" && activeMediaType === "anime",
						)}
						onClick={() => navigateToList("anime")}
						title="Anime list"
						aria-pressed={pathname === "/" && activeMediaType === "anime"}
					>
						{pathname === "/" && activeMediaType === "anime" && activeNavMarker}
						<Tv className="size-4" />
						<span className="hidden xl:inline">Anime</span>
					</button>
					<button
						type="button"
						className={navItemClass(
							pathname === "/" && activeMediaType === "manga",
						)}
						onClick={() => navigateToList("manga")}
						title="Manga list"
						aria-pressed={pathname === "/" && activeMediaType === "manga"}
					>
						{pathname === "/" && activeMediaType === "manga" && activeNavMarker}
						<BookOpen className="size-4" />
						<span className="hidden xl:inline">Manga</span>
					</button>
					<Link
						href="/explore"
						className={navItemClass(pathname === "/explore")}
						title="Explore"
						aria-current={pathname === "/explore" ? "page" : undefined}
					>
						{pathname === "/explore" && activeNavMarker}
						<Compass className="size-4" />
						<span className="hidden xl:inline">Explore</span>
					</Link>
					<button
						type="button"
						className={navItemClass(false)}
						onClick={() => setSearchOpen(true)}
						title="Search and add (Ctrl/Command + K)"
					>
						<Plus className="size-4" />
						<span className="hidden xl:inline">Add</span>
					</button>
					</nav>
				)}

				<div className="mx-1 hidden h-5 w-px bg-hairline-strong sm:block" />
				<NotificationBell />
				<ThemeSelector />
				<div className="hidden sm:block">
					<Tooltip>
						<TooltipTrigger
							render={
								<button
									type="button"
									className={cn(
										buttonVariants({ variant: "ghost", size: "icon" }),
										"size-9 text-muted-foreground hover:text-foreground sm:size-8",
									)}
									onClick={() => setShortcutsOpen(true)}
									aria-label="Keyboard shortcuts"
								/>
							}
						>
							<Keyboard className="size-4" />
						</TooltipTrigger>
						<TooltipContent>
							<span className="flex items-center gap-2">
								Keyboard shortcuts
								<KbdGroup>
									<Kbd>?</Kbd>
								</KbdGroup>
							</span>
						</TooltipContent>
					</Tooltip>
				</div>
				<Link
					href="/settings"
					className={cn(
						buttonVariants({ variant: "ghost", size: "icon" }),
						"size-9 text-muted-foreground hover:text-foreground sm:size-8",
						pathname === "/settings" &&
							"relative isolate overflow-hidden text-foreground",
					)}
					title="Settings"
					aria-current={pathname === "/settings" ? "page" : undefined}
				>
					{pathname === "/settings" && activeNavMarker}
					<Settings className="size-4" />
				</Link>
			</div>

			<AddMediaModal
				open={searchOpen}
				onOpenChange={setSearchOpen}
				defaultType={activeMediaType}
			/>
			<KeyboardShortcutsDialog
				open={shortcutsOpen}
				onOpenChange={setShortcutsOpen}
			/>
		</>
	);
}
