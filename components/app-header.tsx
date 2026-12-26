"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "@/components/brand-mark";
import { HeaderActions } from "@/components/header-actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AppHeaderProps {
  userName: string;
  title?: string;
}

/** Reports whether the page has scrolled past the very top. */
function useScrolledPast() {
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => setScrolled(!entry.isIntersecting),
      { threshold: 1 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { sentinelRef, scrolled };
}

export function AppHeader({ userName, title }: AppHeaderProps) {
  const { sentinelRef, scrolled } = useScrolledPast();

  return (
    <>
      {/* The sentinel. */}
      <div ref={sentinelRef} aria-hidden="true" className="h-px w-full -mb-px" />

      <header
        className={cn(
          "sticky top-0 z-50 w-full border-b bg-app-shell/98 md:bg-app-shell/92 md:backdrop-blur-md",
          /* The chrome is earned, not permanent. */
          "transition-[border-color,box-shadow] duration-200 ease-[var(--ease-out-soft)]",
          scrolled
            ? "border-hairline shadow-[0_6px_20px_-16px_rgb(0_0_0/0.6)]"
            : "border-transparent shadow-none",
        )}
      >
        <div className="container mx-auto flex h-14 items-center justify-between px-3 sm:px-4">
          {title ? (
            <div className="flex min-w-0 shrink-0 items-center gap-2">
              <Link
                href="/"
                aria-label="Back to library"
                title="Back to library"
                className={cn(
                  buttonVariants({ variant: "ghost", size: "icon" }),
                  "size-9 sm:size-8",
                )}
              >
                <ArrowLeft className="size-4" />
              </Link>
              <h1 className="font-display truncate text-title">{title}</h1>
            </div>
          ) : (
            <Link
              href="/"
              className="focus-ring flex shrink-0 items-center gap-2 rounded-md"
              aria-label="Go to library"
            >
              <BrandMark className="size-7 sm:size-8" />
              <span className="font-display text-[1.0625rem] font-semibold tracking-[-0.022em] sm:text-lg">
                AniLog
              </span>
            </Link>
          )}

          <div className="flex min-w-0 items-center gap-1 sm:gap-2">
            <HeaderActions />
            <div
              className="hidden max-w-[120px] truncate text-meta text-muted-foreground xl:block"
              title={userName}
            >
              {userName}
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
