"use client";

import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { ThemeSelector } from "@/components/theme-selector";

/** Landing header. */
export function LandingHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/98 md:bg-background/90 md:backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="AniLog home"
        >
          <BrandMark className="size-7" />
          <span className="font-display text-lg font-semibold tracking-tight">
            AniLog
          </span>
        </Link>

        <nav className="flex items-center gap-1 sm:gap-2">
          <ThemeSelector />
          <Link
            href="/login"
            className="rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            Get started
          </Link>
        </nav>
      </div>
    </header>
  );
}
