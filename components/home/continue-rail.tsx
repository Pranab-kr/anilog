"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { mutate } from "swr";
import { updateMediaProgress, type MediaItem } from "@/actions/media";
import { RailScroller } from "@/components/home/rail-scroller";
import { SectionHeader } from "@/components/section-header";
import { useMediaStore } from "@/store/media-store";
import { useMediaAiringInfo } from "@/hooks/use-media-airing-info";
import { progressTotal } from "@/lib/media-progress";
import { cn } from "@/lib/utils";

/** The user's own in-progress entries. */
export function ContinueRail({ items: initialItems }: { items: MediaItem[] }) {
  const [items, setItems] = useState<MediaItem[]>(initialItems);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const { airingInfo } = useMediaAiringInfo(
    items.flatMap((item) =>
      !item.total && item.anilistMediaId ? [item.anilistMediaId] : [],
    ),
  );

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  if (items.length === 0) return null;

  const handleIncrement = async (item: MediaItem, total: number | null) => {
    if (pendingId) return;
    const nextProgress = item.progress === total ? total : item.progress + 1;
    if (total !== null && nextProgress > total) return;

    const previousItems = items;
    setPendingId(item.id);
    setItems((current) =>
      current.map((entry) =>
        entry.id === item.id ? { ...entry, progress: nextProgress } : entry,
      ),
    );

    const result = await updateMediaProgress(item.id, nextProgress, total ?? undefined);
    setPendingId(null);

    if (!result.success) {
      setItems(previousItems);
      if (result.error) toast.error(result.error);
      return;
    }

    const saved = result.data;
    if (saved) {
      setItems((current) =>
        saved.status === "completed"
          ? current.filter((entry) => entry.id !== item.id)
          : current.map((entry) => (entry.id === item.id ? saved : entry)),
      );
      if (result.promptForRating) useMediaStore.getState().setRatingItem(saved);
    }
    useMediaStore.getState().markStale();
    void mutate("user-media-statuses");
  };

  return (
    <section className="cv-auto-rail space-y-4">
      <SectionHeader
        eyebrow="Your library"
        title="Continue watching"
        meta={`${items.length} in progress`}
      />

      <RailScroller label="Continue watching">
        {items.map((item) => {
          const total = progressTotal(
            item,
            item.anilistMediaId ? airingInfo[item.anilistMediaId]?.episodes : null,
          );
          const pct = total ? Math.min(100, (item.progress / total) * 100) : 0;
          const atEnd = item.progress === total;
          const isPending = pendingId === item.id;

          return (
            <div
              key={item.id}
              className="group/item w-[136px] shrink-0 snap-start space-y-2 sm:w-[168px]"
            >
              <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-muted shadow-rest transition-shadow duration-200 ease-[var(--ease-out-soft)] group-hover/item:shadow-lift group-focus-within/item:shadow-lift">
                {item.coverImage ? (
                  <Image
                    src={item.coverImage}
                    alt={item.title}
                    fill
                    sizes="168px"
                    decoding="async"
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
                        / {total ?? "?"}
                      </span>
                    </span>
                  </div>

                  {/* White-on-scrim progress track over artwork. */}
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/25">
                    <div
                      className="h-full w-full origin-left bg-primary shadow-[0_0_6px_-1px_var(--primary)] transition-transform duration-200 ease-[var(--ease-out-soft)] motion-reduce:transition-none"
                      style={{ transform: `scaleX(${pct / 100})` }}
                    />
                  </div>
                </div>

                {/* Log an episode without leaving home. */}
                <button
                  type="button"
                  aria-label={atEnd ? `Mark ${item.title} completed` : `Add one to ${item.title}`}
                  title={atEnd ? "Mark completed" : "Add one to progress"}
                  disabled={isPending || (total !== null && item.progress > total)}
                  onClick={() => handleIncrement(item, total)}
                  className={cn(
                    "focus-ring-inset absolute right-2 top-2 flex size-8 items-center justify-center rounded-full bg-black/70 text-white shadow-md transition-[opacity,scale,background-color] duration-200 ease-[var(--ease-out-soft)]",
                    "hover:bg-black/85 active:scale-90 disabled:opacity-0",
                    "md:opacity-0 md:group-hover/item:opacity-100 md:focus-visible:opacity-100",
                    isPending && "animate-pulse",
                  )}
                >
                  {atEnd ? <Check className="size-4" /> : <Plus className="size-4" />}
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
