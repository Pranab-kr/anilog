"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { HeaderActions } from "@/components/header-actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface AppHeaderProps {
  userName: string;
  title?: string;
}

export function AppHeader({ userName, title }: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/70 bg-app-shell/82 backdrop-blur-xl">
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
            <h1 className="font-display hidden truncate text-base font-semibold sm:block">
              {title}
            </h1>
          </div>
        ) : (
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Go to library"
          >
            <BrandMark className="size-7 sm:size-8" />
            {/*
              Hidden on the narrowest phones: the wordmark plus seven nav items
              overflows a 320px viewport. The mark itself still identifies the
              app and remains the link home.
            */}
            <span className="font-display hidden text-lg font-semibold min-[400px]:inline sm:text-xl">
              AniLog
            </span>
          </Link>
        )}

        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          <HeaderActions />
          <div
            className="hidden max-w-[120px] truncate text-xs text-muted-foreground xl:block"
            title={userName}
          >
            {userName}
          </div>
        </div>
      </div>
    </header>
  );
}
