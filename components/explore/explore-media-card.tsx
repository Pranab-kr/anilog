"use client";

import { useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { Star, Play, BookOpen, Clock, Check, Calendar, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { mutate } from "swr";
import { cn } from "@/lib/utils";
import { SPRING_GENTLE } from "@/lib/motion";
import type { ExploreMediaItem } from "@/actions/explore";
import { Badge } from "@/components/ui/badge";
import { useUserMediaStatuses } from "@/hooks/use-user-media-statuses";
import { statusDisplayMap, useMediaStore } from "@/store/media-store";
import type { MediaStatus } from "@/actions/media";

interface ExploreMediaCardProps {
  item: ExploreMediaItem;
  onAddToList?: (item: ExploreMediaItem) => void;
  className?: string;
}

function formatAiringTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  return `${hours}h`;
}

/**
 * One button in the hover action bar.
 *
 * Uses a native `title` rather than a rendered tooltip. The previous version
 * built a positioned `<span>` tooltip per action — four extra elements on every
 * card, so the explore grid carried ~120 of them for text that is only ever
 * read one at a time. The `aria-label` is what actually matters for
 * accessibility here; `title` is the pointer-user convenience on top.
 */
function QuickAction({
  label,
  active,
  activeClassName,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  activeClassName?: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={cn(
        "focus-ring-inset flex h-7 flex-1 items-center justify-center rounded-md text-white",
        "bg-white/15 transition-[background-color,color,transform] duration-150 ease-[var(--ease-out-snap)]",
        "hover:bg-white/28 active:scale-90 disabled:opacity-50",
        active && activeClassName,
      )}
    >
      {children}
    </button>
  );
}

export function ExploreMediaCard({
  item,
  onAddToList,
  className,
}: ExploreMediaCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const { statuses } = useUserMediaStatuses();
  const userStatus = statuses[item.id];
  const title = item.title.english ?? item.title.romaji ?? "Unknown";
  const score = item.averageScore ? Math.round(item.averageScore) : null;
  const cover = item.coverImage.extraLarge ?? item.coverImage.large;
  const isAnime = item.type === "ANIME";
  const airedYear = item.seasonYear ?? item.startDate?.year;

  const [isActionLoading, setIsActionLoading] = useState(false);

  const fetchMedia = useMediaStore((state) => state.fetchMedia);

  const handleQuickAction = async (statusToSet: MediaStatus) => {
    if (isActionLoading) return;
    if (userStatus === statusToSet) {
      toast.info(`"${title}" is already marked as ${statusDisplayMap[statusToSet]}`);
      return;
    }

    setIsActionLoading(true);
    const { getMediaByAnilistId, createMedia } = await import("@/actions/media");
    const { editMedia } = useMediaStore.getState();

    // Optimistically update UI status indicator dot instantly
    void mutate("user-media-statuses", (curr: Record<number, MediaStatus> | undefined) => ({
      ...curr,
      [item.id]: statusToSet
    }), false);

    try {
      // Check if it already exists in the list
      const res = await getMediaByAnilistId(item.id);
      if (res.success && res.data) {
        // Exists: update status via editMedia
        const editRes = await editMedia({
          id: res.data.id,
          status: statusToSet,
        });
        if (editRes.success) {
          toast.success(`Updated "${title}" to ${statusDisplayMap[statusToSet]}`);
        } else {
          toast.error(editRes.error || "Failed to update entry");
          void mutate("user-media-statuses"); // Revert
        }
      } else {
        // Doesn't exist: synchronously create the entry
        const createRes = await createMedia({
          title,
          type: item.type === "MANGA" ? "manga" : "anime",
          status: statusToSet,
          coverImage: cover,
          total: item.episodes ?? item.chapters ?? null,
          anilistMediaId: item.id,
        });
        if (createRes.success) {
          toast.success(`Added "${title}" to ${statusDisplayMap[statusToSet]}`);
        } else {
          toast.error(createRes.error || "Failed to add entry");
          void mutate("user-media-statuses"); // Revert
        }
      }

      // Revalidate store & SWR cache. The mutate above was optimistic, so this
      // is the authoritative refetch — one is enough.
      void mutate("user-media-statuses");
      void fetchMedia();
    } catch (err) {
      console.error("Quick action error:", err);
      toast.error("An error occurred during quick action");
      void mutate("user-media-statuses"); // Revert
    } finally {
      setIsActionLoading(false);
    }
  };

  return (
    <motion.div
      className={cn(
        "focus-ring-inset group relative cursor-pointer overflow-hidden rounded-xl bg-card",
        "shadow-rest transition-shadow duration-300 ease-[var(--ease-out-soft)] hover:z-10 hover:shadow-raised",
        className,
      )}
      whileHover={shouldReduceMotion ? undefined : { y: -3 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
      transition={SPRING_GENTLE}
      onClick={() => onAddToList?.(item)}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          onAddToList?.(item);
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`${userStatus ? "Edit" : "Add"} ${title}`}
    >
      {/* Cover image */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-muted">
        {cover ? (
          <Image
            src={cover}
            alt={title}
            fill
            sizes="(max-width: 640px) 33vw, (max-width: 1024px) 20vw, 15vw"
            className="object-cover transition-transform duration-500 ease-[var(--ease-out-soft)] group-hover:scale-[1.06]"
            unoptimized
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-muted">
            {isAnime ? (
              <Play className="size-7 text-muted-foreground" />
            ) : (
              <BookOpen className="size-7 text-muted-foreground" />
            )}
          </div>
        )}

        {/*
         * Score chip. Deliberately avoids `backdrop-blur`.
         *
         * It's always visible, so with ~30 cards on screen every scrolled frame
         * had to re-snapshot and blur the backdrop behind 60+ elements.
         * Measured on the home rails, that alone took frames from 16.7ms to
         * ~28ms whenever the pointer sat over a card — the page scrolled at
         * roughly half rate. An opaque scrim carries the text on its own.
         *
         * The star takes its colour from `--status-paused`, the theme's own
         * amber, rather than a stock `yellow-400` that belonged to none of them.
         */}
        {score !== null && (
          <div className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-1.5 py-0.5 text-micro font-semibold tabular-nums text-white">
            <Star className="size-2.5 fill-status-paused text-status-paused" />
            {score}
          </div>
        )}

        {/* Next airing. Steps aside for the action bar on hover. */}
        {item.nextAiringEpisode && (
          <div className="absolute inset-x-1.5 bottom-1.5 flex items-center gap-1 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] text-white transition-opacity duration-200 md:group-hover:opacity-0">
            <Clock className="size-2.5 shrink-0 text-status-watching" />
            <span className="truncate">
              Ep {item.nextAiringEpisode.episode} in{" "}
              {formatAiringTime(item.nextAiringEpisode.timeUntilAiring)}
            </span>
          </div>
        )}

        {/* Touch devices get one clear add/edit affordance. */}
        <button
          type="button"
          aria-label={userStatus ? `Edit ${title}` : `Add ${title} to list`}
          title={userStatus ? "Edit entry" : "Add to list"}
          className="focus-ring-inset absolute right-1.5 top-1.5 z-20 flex size-8 items-center justify-center rounded-full bg-black/70 text-white shadow-md active:scale-90 md:hidden"
          onClick={(event) => {
            event.stopPropagation();
            onAddToList?.(item);
          }}
        >
          {userStatus ? <Pencil className="size-3.5" /> : <Plus className="size-4" />}
        </button>

        {/*
         * Hover actions.
         *
         * These were a vertical stack of four black circles pinned to the right
         * edge, each with its own rendered tooltip — a column of floating dots
         * over the artwork that read as clutter and hid a third of the cover.
         * A single bar rising from the bottom edge, on a scrim the poster
         * already fades into, is the same four actions in a shape that belongs
         * to the card.
         *
         * `translate` and `opacity` only, so the whole reveal composites.
         */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-black/90 via-black/25 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100 md:block"
        />
        <div className="absolute inset-x-0 bottom-0 z-20 hidden translate-y-2 gap-1 p-1.5 opacity-0 transition-[opacity,transform] duration-200 ease-[var(--ease-out-soft)] group-hover:translate-y-0 group-hover:opacity-100 md:flex">
          <QuickAction
            label="Set to Watching"
            active={userStatus === "watching"}
            activeClassName="bg-status-watching text-background hover:bg-status-watching"
            disabled={isActionLoading}
            onClick={() => handleQuickAction("watching")}
          >
            <Play className="size-3.5 fill-current" />
          </QuickAction>
          <QuickAction
            label="Set to Completed"
            active={userStatus === "completed"}
            activeClassName="bg-status-completed text-background hover:bg-status-completed"
            disabled={isActionLoading}
            onClick={() => handleQuickAction("completed")}
          >
            <Check className="size-3.5" />
          </QuickAction>
          <QuickAction
            label="Plan to Watch"
            active={userStatus === "plan"}
            activeClassName="bg-status-plan text-background hover:bg-status-plan"
            disabled={isActionLoading}
            onClick={() => handleQuickAction("plan")}
          >
            <Calendar className="size-3.5" />
          </QuickAction>
          <QuickAction
            label="Edit entry"
            disabled={isActionLoading}
            onClick={() => onAddToList?.(item)}
          >
            <Pencil className="size-3.5" />
          </QuickAction>
        </div>
      </div>

      {/* Info */}
      <div className="flex min-h-[54px] flex-col justify-start p-2.5">
        <div className="flex min-w-0 items-start gap-1.5">
          {userStatus && (
            <span
              data-status={userStatus}
              className="status-dot mt-1.5 size-2 shrink-0 rounded-full"
              title={statusDisplayMap[userStatus as MediaStatus] || "In List"}
            />
          )}
          <p className="line-clamp-2 min-w-0 flex-1 overflow-hidden text-meta font-medium leading-snug text-foreground [overflow-wrap:anywhere]">
            {title}
          </p>
        </div>
        {(item.format || airedYear) && (
          <div className="mt-1.5 flex min-w-0 items-center gap-1.5">
            {item.format && (
              <Badge variant="secondary" className="h-4 w-fit px-1.5 text-[10px]">
                {item.format.replace(/_/g, " ")}
              </Badge>
            )}
            {airedYear && (
              <span className="truncate text-[10px] tabular-nums text-muted-foreground">
                {airedYear}
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
}
