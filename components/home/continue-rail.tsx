"use client";

import Image from "next/image";
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import type { MediaItem } from "@/actions/media";
import { RailScroller } from "@/components/home/rail-scroller";
import { SectionHeader } from "@/components/section-header";
import { useMediaStore } from "@/store/media-store";
import { cn } from "@/lib/utils";

/**
 * The user's own in-progress entries.
 *
 * Distinct from `MediaRail` because these are already in the library — the
 * useful affordance is progress, not add-to-list. So this rail is the one place
 * on `/home` where the cards are bigger, the progress bar is on the artwork
 * rather than under it, and the primary action logs an episode.
 *
 * That last part is new. Home's job for a returning user is "I watched one
 * more" and until now that meant navigating to the library, finding the entry
 * and clicking there. The `+1` is the same `updateProgress` call the library
 * card makes, so the store and AniList sync behave identically.
 */
export function ContinueRail({ items }: { items: MediaItem[] }) {
  const updateProgress = useMediaStore((state) => state.updateProgress);
  const [pendingId, setPendingId] = useState<string | null>(null);

  if (items.length === 0) return null;

  const handleIncrement = async (item: MediaItem) => {
    if (pendingId) return;
    setPendingId(item.id);
    const result = await updateProgress(item.id, 1);
    setPendingId(null);
    if (!result.success && result.error) toast.error(result.error);
  };

  return (
    <section className="space-y-4">
      <SectionHeader
        eyebrow="Your library"
        title="Continue watching"
        meta={`${items.length} in progress`}
      />

      <RailScroller label="Continue watching">
        {items.map((item) => {
          const pct = item.total
            ? Math.min(100, (item.progress / item.total) * 100)
            : 0;
          const atEnd = item.total !== null && item.progress >= item.total;
          const isPending = pendingId === item.id;

          return (
            <div
              key={item.id}
              className="group/item w-[136px] shrink-0 snap-start space-y-2 sm:w-[168px]"
            >
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-muted shadow-rest transition-shadow duration-300 ease-[var(--ease-out-soft)] group-hover/item:shadow-raised">
                {item.coverImage ? (
                  <Image
                    src={item.coverImage}
                    alt={item.title}
                    fill
                    sizes="168px"
                    unoptimized
                    className="object-cover transition-transform duration-500 ease-[var(--ease-out-soft)] group-hover/item:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-2xl text-muted-foreground">
                    ?
                  </div>
                )}

                {/*
                 * A scrim under the caption rather than a pill around it. The
                 * old `bg-black/85` chip floated on the artwork; a gradient
                 * that the poster fades into reads as part of the image, and
                 * it gives the progress bar below something to sit on at any
                 * cover brightness.
                 *
                 * No `backdrop-blur` — always visible, so it would be
                 * re-blurred on every scrolled frame for no gain over an
                 * opaque gradient. See the note in `explore-media-card.tsx`.
                 */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 via-black/45 to-transparent"
                />

                <div className="absolute inset-x-0 bottom-0 p-2">
                  <div className="mb-1.5 flex items-end justify-between gap-1">
                    <span className="text-micro font-semibold tabular-nums text-white drop-shadow">
                      {item.progress}
                      <span className="text-white/65">
                        {" "}
                        / {item.total ?? "?"}
                      </span>
                    </span>
                  </div>

                  {/*
                   * The progress track, drawn here rather than with the shared
                   * `Progress` component: on artwork it needs white-on-scrim
                   * values, not the theme's foreground alpha.
                   */}
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/25">
                    <div
                      className="h-full rounded-full bg-primary shadow-[0_0_6px_-1px_var(--primary)] transition-[width] duration-500 ease-[var(--ease-out-soft)]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/*
                 * Log an episode without leaving home. Always present on touch
                 * (there is no hover to reveal it) and revealed on pointer
                 * devices, which is the same rule the library card follows.
                 */}
                <button
                  type="button"
                  aria-label={`Add one to ${item.title}`}
                  title="Add one to progress"
                  disabled={atEnd || isPending}
                  onClick={() => handleIncrement(item)}
                  className={cn(
                    "focus-ring-inset absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-black/70 text-white shadow-md transition-[opacity,transform,background-color] duration-200 ease-[var(--ease-out-soft)]",
                    "hover:bg-black/85 active:scale-90 disabled:opacity-0",
                    "md:opacity-0 md:group-hover/item:opacity-100 md:focus-visible:opacity-100",
                    isPending && "animate-pulse",
                  )}
                >
                  <Plus className="size-4" />
                </button>
              </div>

              <p className="line-clamp-2 text-meta font-medium leading-snug [overflow-wrap:anywhere]">
                {item.title}
              </p>
            </div>
          );
        })}
      </RailScroller>
    </section>
  );
}
