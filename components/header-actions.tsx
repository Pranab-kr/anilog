"use client";

import { BookOpen, Compass, Plus, Settings, Tv } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import type { MediaType } from "@/actions/media";
import { AddMediaModal } from "@/components/add-media-modal";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ThemeSelector } from "@/components/theme-selector";
import { useMediaStore } from "@/store/media-store";

export function HeaderActions() {
  const pathname = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const activeMediaType = useMediaStore((state) => state.activeMediaType);
  const setActiveMediaType = useMediaStore((state) => state.setActiveMediaType);

  const navigateToList = (type: MediaType) => {
    setActiveMediaType(type);
    if (pathname !== "/") {
      router.push("/");
    }
  };

  const navItemClass = (active: boolean) =>
    cn(
      buttonVariants({ variant: "ghost" }),
      "h-8 min-w-8 gap-1.5 px-2 text-muted-foreground hover:text-foreground",
      active && "bg-muted text-foreground",
    );

  return (
    <>
      <div className="flex min-w-0 items-center gap-0.5">
        <nav className="flex items-center gap-0.5" aria-label="Primary navigation">
          <button
            type="button"
            className={navItemClass(pathname === "/" && activeMediaType === "anime")}
            onClick={() => navigateToList("anime")}
            title="Anime list"
          >
            <Tv className="size-4" />
            <span className="hidden xl:inline">Anime</span>
          </button>
          <button
            type="button"
            className={navItemClass(pathname === "/" && activeMediaType === "manga")}
            onClick={() => navigateToList("manga")}
            title="Manga list"
          >
            <BookOpen className="size-4" />
            <span className="hidden xl:inline">Manga</span>
          </button>
          <Link
            href="/explore"
            className={navItemClass(pathname === "/explore")}
            title="Explore"
          >
            <Compass className="size-4" />
            <span className="hidden xl:inline">Explore</span>
          </Link>
          <button
            type="button"
            className={navItemClass(false)}
            onClick={() => setSearchOpen(true)}
            title="Search and add"
          >
            <Plus className="size-4" />
            <span className="hidden xl:inline">Add</span>
          </button>
        </nav>

        <div className="mx-0.5 hidden h-5 w-px bg-border sm:block" />
        <ThemeSelector />
        <Link
          href="/settings"
          className={cn(
            buttonVariants({ variant: "ghost", size: "icon" }),
            "size-8 text-muted-foreground hover:text-foreground",
            pathname === "/settings" && "bg-muted text-foreground",
          )}
          title="Settings"
        >
          <Settings className="size-4" />
        </Link>
      </div>

      <AddMediaModal
        open={searchOpen}
        onOpenChange={setSearchOpen}
        defaultType={activeMediaType}
      />
    </>
  );
}
