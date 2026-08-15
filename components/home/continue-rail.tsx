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

/** The user's own in-progress entries. */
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
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-muted shadow-hairline transition-shadow duration-200 ease-[var(--ease-out-soft)] group-hover/item:shadow-minimal group-focus-within/item:shadow-minimal">
                {item.coverImage ? (
                  <Image
                    src={item.coverImage}
                    alt={item.title}
                    fill
                    sizes="168px"
                    unoptimized
                    className="object-cover transition-transform duration-[400ms] ease-[var(--ease-out-soft)] group-hover/item:scale-[1.03] group-hover/item:transform-gpu"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-2xl text-muted-foreground">
                    ?
                  </div>
                )}

                {/* A scrim under the caption rather than a pill around it. */}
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

                  {/* The progress track, drawn here rather than with the shared Progress component: on artwork it needs white-on-scrim v. */}
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/25">
                    {/* scaleX, not width   the +1 button right above lands here,
                        so this runs on the compositor instead of relaying out
                        the card. The rounded track clips the ends, which is
                        where the caps come from now: rounding the bar itself
                        would get squashed by the scale. 200ms, down from 500;
                        the bar should be done by the time the count settles. */}
                    <div
                      className="h-full w-full origin-left bg-primary shadow-[0_0_6px_-1px_var(--primary)] transition-transform duration-200 ease-[var(--ease-out-soft)] motion-reduce:transition-none"
                      style={{ transform: `scaleX(${pct / 100})` }}
                    />
                  </div>
                </div>

                {/* Log an episode without leaving home. */}
                <button
                  type="button"
                  aria-label={`Add one to ${item.title}`}
                  title="Add one to progress"
                  disabled={atEnd || isPending}
                  onClick={() => handleIncrement(item)}
                  className={cn(
                    "focus-ring-inset absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-black/70 text-white shadow-md transition-[opacity,scale,background-color] duration-200 ease-[var(--ease-out-soft)]",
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
