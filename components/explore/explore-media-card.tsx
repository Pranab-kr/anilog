"use client";

import { useState } from "react";
import Image from "next/image";
import { motion, useReducedMotion } from "motion/react";
import { Star, Play, BookOpen, Clock, Check, Calendar, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { mutate } from "swr";
import { cn } from "@/lib/utils";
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

  const [isActionLoading, setIsActionLoading] = useState(false);

  const fetchMedia = useMediaStore((state) => state.fetchMedia);

  const statusColor: Record<string, string> = {
    watching: "bg-blue-500",
    completed: "bg-green-500",
    plan: "bg-yellow-500",
    dropped: "bg-red-500",
    paused: "bg-orange-500",
    rewatching: "bg-purple-500",
  };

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
        "group relative overflow-hidden rounded-lg cursor-pointer",
        "bg-card border border-border/50 shadow-none",
        "transition-[border-color,box-shadow] duration-300 hover:shadow-minimal hover:border-primary/40",
        "hover:z-10",
        className,
      )}
      whileHover={shouldReduceMotion ? undefined : { y: -2 }}
      whileTap={shouldReduceMotion ? undefined : { scale: 0.99 }}
      transition={{ type: "spring", stiffness: 400, damping: 30 }}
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
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            unoptimized
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-muted">
            {isAnime ? (
              <Play className="h-8 w-8 text-muted-foreground" />
            ) : (
              <BookOpen className="h-8 w-8 text-muted-foreground" />
            )}
          </div>
        )}

        {/* Dark gradient overlay on hover */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/0 to-black/0 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/*
         * Score and airing chips deliberately avoid `backdrop-blur`.
         *
         * These two are always visible, so with ~30 cards on screen every
         * scrolled frame had to re-snapshot and blur the backdrop behind 60+
         * elements. Measured on the home rails, that alone took frames from
         * 16.7ms to ~28ms whenever the pointer sat over a card — the page
         * scrolled at roughly half rate. The chips already sit on 80% black,
         * which is opaque enough to carry the text on its own.
         */}
        {score !== null && (
          <div className="absolute top-1.5 left-1.5 flex items-center gap-0.5 bg-black/80 text-yellow-400 text-xs font-semibold rounded-full px-1.5 py-0.5">
            <Star className="h-3 w-3 fill-yellow-400" />
            <span>{score}%</span>
          </div>
        )}

        {/* Next airing badge */}
        {item.nextAiringEpisode && (
          <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center gap-1 bg-black/85 text-white text-[10px] rounded px-1.5 py-0.5">
            <Clock className="h-2.5 w-2.5 shrink-0 text-blue-400" />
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
          className="absolute right-1.5 top-1.5 z-20 flex size-9 items-center justify-center rounded-full bg-black/80 text-white shadow-md sm:size-8 md:hidden"
          onClick={(event) => {
            event.stopPropagation();
            onAddToList?.(item);
          }}
        >
          {userStatus ? <Pencil className="size-3.5" /> : <Plus className="size-4" />}
        </button>

        {/* Hover: Quick Actions Column (Play, Check, Calendar, Pencil) */}
        <div className="absolute right-2 bottom-3 z-20 hidden flex-col gap-1.5 opacity-0 transition-all duration-300 group-hover:opacity-100 md:flex">
          <div className="relative flex items-center justify-end group/btn">
            <span className="absolute right-full mr-2 px-2.5 py-1 bg-black/85 backdrop-blur-sm text-white text-[11px] font-semibold rounded pointer-events-none opacity-0 group-hover/btn:opacity-100 transition-opacity duration-200 whitespace-nowrap shadow-lg select-none">
              Set to Watching
            </span>
            <button
              aria-label={`Set ${title} to Watching`}
              className={cn(
                "size-9 sm:size-8 rounded-full bg-black/75 text-white flex items-center justify-center transition-all cursor-pointer shadow-md hover:scale-110 duration-200",
                userStatus === "watching" && "ring-2 ring-blue-400 bg-blue-500/80"
              )}
              disabled={isActionLoading}
              onClick={(e) => {
                e.stopPropagation();
                handleQuickAction("watching");
              }}
            >
              <Play className="size-3.5 fill-white text-white" />
            </button>
          </div>

          <div className="relative flex items-center justify-end group/btn">
            <span className="absolute right-full mr-2 px-2.5 py-1 bg-black/85 backdrop-blur-sm text-white text-[11px] font-semibold rounded pointer-events-none opacity-0 group-hover/btn:opacity-100 transition-opacity duration-200 whitespace-nowrap shadow-lg select-none">
              Set to Completed
            </span>
            <button
              aria-label={`Set ${title} to Completed`}
              className={cn(
                "size-9 sm:size-8 rounded-full bg-black/75 text-white flex items-center justify-center transition-all cursor-pointer shadow-md hover:scale-110 duration-200",
                userStatus === "completed" && "ring-2 ring-green-400 bg-green-500/80"
              )}
              disabled={isActionLoading}
              onClick={(e) => {
                e.stopPropagation();
                handleQuickAction("completed");
              }}
            >
              <Check className="size-3.5 text-white" />
            </button>
          </div>

          <div className="relative flex items-center justify-end group/btn">
            <span className="absolute right-full mr-2 px-2.5 py-1 bg-black/85 backdrop-blur-sm text-white text-[11px] font-semibold rounded pointer-events-none opacity-0 group-hover/btn:opacity-100 transition-opacity duration-200 whitespace-nowrap shadow-lg select-none">
              Plan to Watch
            </span>
            <button
              aria-label={`Set ${title} to Plan to Watch`}
              className={cn(
                "size-9 sm:size-8 rounded-full bg-black/75 text-white flex items-center justify-center transition-all cursor-pointer shadow-md hover:scale-110 duration-200",
                userStatus === "plan" && "ring-2 ring-yellow-400 bg-yellow-500/80"
              )}
              disabled={isActionLoading}
              onClick={(e) => {
                e.stopPropagation();
                handleQuickAction("plan");
              }}
            >
              <Calendar className="size-3.5 text-white" />
            </button>
          </div>

          <div className="relative flex items-center justify-end group/btn">
            <span className="absolute right-full mr-2 px-2.5 py-1 bg-black/85 backdrop-blur-sm text-white text-[11px] font-semibold rounded pointer-events-none opacity-0 group-hover/btn:opacity-100 transition-opacity duration-200 whitespace-nowrap shadow-lg select-none">
              Edit Entry
            </span>
            <button
              aria-label={`Edit ${title}`}
              className="size-9 sm:size-8 rounded-full bg-black/75 text-white flex items-center justify-center transition-all cursor-pointer shadow-md hover:scale-110 duration-200"
              disabled={isActionLoading}
              onClick={(e) => {
                e.stopPropagation();
                onAddToList?.(item);
              }}
            >
              <Pencil className="size-3.5 text-white" />
            </button>
          </div>
        </div>
      </div>

      {/* Info */}
      <div className="p-2 min-h-[52px] flex flex-col justify-start">
        <div className="flex min-w-0 items-start gap-1.5">
          {userStatus && (
            <span
              className={cn(
                "size-2 rounded-full mt-1.5 shrink-0",
                statusColor[userStatus] ?? "bg-gray-400"
              )}
              title={statusDisplayMap[userStatus as MediaStatus] || "In List"}
            />
          )}
          <p className="min-w-0 flex-1 overflow-hidden text-xs font-medium leading-snug text-foreground line-clamp-2 [overflow-wrap:anywhere]">
            {title}
          </p>
        </div>
        {item.format && (
          <Badge variant="secondary" className="mt-1 text-[10px] h-4 px-1.5 w-fit">
            {item.format.replace(/_/g, " ")}
          </Badge>
        )}
      </div>
    </motion.div>
  );
}
