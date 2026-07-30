"use client";

import { BookOpen, Compass, Home, Plus, Tv } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { motion } from "motion/react";
import type { MediaType } from "@/actions/media";
import { AddMediaModal } from "@/components/add-media-modal";
import { useMobileBreakpoint } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { SPRING_MARKER } from "@/lib/motion";
import { useMediaStore } from "@/store/media-store";

/**
 * Primary navigation for phones, as a bottom tab bar.
 *
 * The header used to carry all five destinations plus four utility buttons in
 * one row. At phone widths that left every target a ~32px square packed edge to
 * edge with no labels — under the 44px touch minimum and unreadable as a set.
 * Moving the destinations down here gives each one a full tab with a label, and
 * puts them in the thumb's reach instead of at the top of the screen.
 *
 * Hidden from `sm` up, where the header has room for the same items inline.
 */
export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const isMobile = useMobileBreakpoint();
  const activeMediaType = useMediaStore((state) => state.activeMediaType);
  const setActiveMediaType = useMediaStore((state) => state.setActiveMediaType);

  const navigateToList = useCallback(
    (type: MediaType) => {
      setActiveMediaType(type);
      if (pathname !== "/") router.push("/");
    },
    [pathname, router, setActiveMediaType],
  );

  const isListActive = (type: MediaType) =>
    pathname === "/" && activeMediaType === type;

  const tabClass = (active: boolean) =>
    cn(
      "focus-ring-inset relative isolate flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-micro font-medium transition-colors duration-150 ease-[var(--ease-out-snap)]",
      active ? "text-primary" : "text-muted-foreground active:text-foreground",
    );

  const activeMarker = (
    <motion.span
      layoutId="mobile-navigation-active"
      className="absolute inset-x-1 inset-y-0 -z-10 rounded-xl bg-primary/10 ring-1 ring-primary/20"
      transition={SPRING_MARKER}
    />
  );

  /*
   * Unmounted rather than CSS-hidden above the breakpoint.
   *
   * The header carries the same five destinations from `sm` up. Hiding this
   * with `sm:hidden` would leave a second "Primary navigation" landmark and
   * five duplicate tab stops in the accessibility tree at desktop widths —
   * CSS visibility doesn't remove either. Rendering nothing until the
   * breakpoint resolves costs one frame and keeps exactly one nav live.
   */
  if (isMobile !== true) return null;

  return (
    <>
      <nav
        aria-label="Primary navigation"
        /*
         * The inner row owns all safe-area padding so its measured height and
         * the page's bottom clearance stay in sync. Side insets matter in
         * landscape, where the device cutout can otherwise crowd an edge tab.
         */
        /*
         * The upward shadow is what makes the bar read as floating over the
         * content rather than being the bottom edge of it — the same trick the
         * header uses on scroll, mirrored. A border alone leaves the bar
         * sitting in the page's own plane.
         */
        className="fixed inset-x-0 bottom-0 z-50 border-t border-hairline bg-app-shell/95 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] shadow-[0_-8px_24px_-16px_rgb(0_0_0/0.7)] backdrop-blur-xl"
      >
        <div className="mx-auto flex max-w-lg items-stretch gap-0.5 px-3 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
          <Link
            href="/home"
            className={tabClass(pathname === "/home")}
            aria-current={pathname === "/home" ? "page" : undefined}
          >
            {pathname === "/home" && activeMarker}
            <Home className="size-5" />
            Home
          </Link>
          <button
            type="button"
            className={tabClass(isListActive("anime"))}
            onClick={() => navigateToList("anime")}
            aria-pressed={isListActive("anime")}
          >
            {isListActive("anime") && activeMarker}
            <Tv className="size-5" />
            Anime
          </button>
          <button
            type="button"
            className={tabClass(isListActive("manga"))}
            onClick={() => navigateToList("manga")}
            aria-pressed={isListActive("manga")}
          >
            {isListActive("manga") && activeMarker}
            <BookOpen className="size-5" />
            Manga
          </button>
          <Link
            href="/explore"
            className={tabClass(pathname === "/explore")}
            aria-current={pathname === "/explore" ? "page" : undefined}
          >
            {pathname === "/explore" && activeMarker}
            <Compass className="size-5" />
            Explore
          </Link>
          <button
            type="button"
            className={tabClass(false)}
            onClick={() => setSearchOpen(true)}
            aria-label="Search and add"
          >
            <Plus className="size-5" />
            Add
          </button>
        </div>
      </nav>

      <AddMediaModal
        open={searchOpen}
        onOpenChange={setSearchOpen}
        defaultType={activeMediaType}
      />
    </>
  );
}
