"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { toast } from "sonner";
import type { MediaItem } from "@/actions/media";
import { RailScroller } from "@/components/home/rail-scroller";
import { SectionHeader } from "@/components/section-header";
import { useMediaStore } from "@/store/media-store";
import { useMediaAiringInfo } from "@/hooks/use-media-airing-info";
import { progressTotal } from "@/lib/media-progress";
import { cn } from "@/lib/utils";

export function ContinueRail({ items: initialItems }: { items: MediaItem[] }) {
  const [items, setItems] = useState<MediaItem[]>(initialItems);
  const [pendingIds, setPendingIds] = useState<string[]>([]);

  const { airingInfo, isLoading: loadingAiringInfo } = useMediaAiringInfo(
    items.flatMap((item) =>
      !item.total && item.anilistMediaId ? [item.anilistMediaId] : [],
    ),
  );

  useEffect(() => {
    setItems(initialItems);
  }, [initialItems]);

  if (items.length === 0) return null;

  const handleIncrement = async (item: MediaItem, total: number | null) => {
    if (pendingIds.includes(item.id)) return;
    setPendingIds((ids) => [...ids, item.id]);
    const delta = item.progress === total ? 0 : 1;
    setItems((current) =>
      current.map((entry) =>
        entry.id === item.id ? { ...entry, progress: item.progress + delta } : entry,
      ),
    );

    const result = await useMediaStore.getState().updateProgress(item, delta, total ?? undefined);
    setPendingIds((ids) => ids.filter((id) => id !== item.id));
    if (!result.success) toast.error(result.error ?? "Failed to update progress");

    const saved = result.data ?? item;
    setItems((current) =>
      saved.status === "completed"
        ? current.filter((entry) => entry.id !== item.id)
        : current.map((entry) => (entry.id === item.id ? saved : entry)),
    );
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
          const isPending = pendingIds.includes(item.id);
          const loadingTotal = loadingAiringInfo && !item.total && item.anilistMediaId !== null;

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

                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/25">
                    <div
                      className="h-full w-full origin-left bg-primary shadow-[0_0_6px_-1px_var(--primary)] transition-transform duration-200 ease-[var(--ease-out-soft)] motion-reduce:transition-none"
                      style={{ transform: `scaleX(${pct / 100})` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  aria-label={atEnd ? `Mark ${item.title} completed` : `Add one to ${item.title}`}
                  title={atEnd ? "Mark completed" : "Add one to progress"}
                  disabled={isPending || loadingTotal || (total !== null && item.progress > total)}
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
