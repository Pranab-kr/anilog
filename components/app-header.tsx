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

/**
 * Reports whether the page has scrolled past the very top.
 *
 * An `IntersectionObserver` on a zero-cost sentinel rather than a scroll
 * listener: the browser tells us once when the state flips instead of us asking
 * on every frame, and it stays correct under Lenis — which animates the real
 * window scroll, so the sentinel crosses the viewport edge exactly as it would
 * natively. That matters because Lenis is disabled under `prefers-reduced-
 * motion`, and a Lenis-subscription version of this would go dead there.
 */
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
      {/*
       * The sentinel. `-mb-px` cancels its own height, so it measures the top
       * of the scroll container without occupying any of it.
       */}
      <div ref={sentinelRef} aria-hidden="true" className="h-px w-full -mb-px" />

      <header
        className={cn(
          "sticky top-0 z-50 w-full border-b bg-app-shell/80 backdrop-blur-xl",
          /*
           * The chrome is earned, not permanent.
           *
           * At rest the header is part of the page — no rule, no shadow, just
           * the same surface continuing upward. The hairline and the shadow
           * under it appear only once content is actually passing beneath, at
           * which point they're doing a job: separating two things that overlap.
           * A border that's always drawn is a border that means nothing.
           */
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
