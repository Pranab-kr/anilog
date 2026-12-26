"use client";

import { memo, useState } from "react";
import Image from "next/image";
import { Star, Play, BookOpen, Clock, Check, Calendar, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { mutate } from "swr";
import { cn } from "@/lib/utils";
import type { ExploreMediaItem } from "@/actions/explore";
import { Badge } from "@/components/ui/badge";
import { statusDisplayMap, useMediaStore } from "@/store/media-store";
import type { MediaStatus } from "@/actions/media";

interface ExploreMediaCardProps {
  item: ExploreMediaItem;
  /** Passed down from the parent rail/grid so one SWR subscription serves all cards. */
  userStatus?: MediaStatus;
  /** Passed down from parent breakpoint hook to avoid mounting hidden hover/touch controls. */
  isMobile?: boolean;
  onAddToList?: (item: ExploreMediaItem) => void;
  className?: string;
}

function formatAiringTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  return `${hours}h`;
}

/** One button in the hover action bar. */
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
        /* `scale`, not `transform` — Tailwind v4 emits scale-* as the `scale` property. */
        "bg-white/15 transition-[background-color,color,scale] duration-150 ease-[var(--ease-out-snap)]",
        "hover:bg-white/28 active:scale-90 disabled:opacity-50",
        active && activeClassName,
      )}
    >
      {children}
    </button>
  );
}

export const ExploreMediaCard = memo(function ExploreMediaCard({
  item,
  userStatus,
  isMobile,
  onAddToList,
  className,
}: ExploreMediaCardProps) {
  const title = item.title.english ?? item.title.romaji ?? "Unknown";
  const score = item.averageScore ? Math.round(item.averageScore) : null;
  const cover = item.coverImage.extraLarge ?? item.coverImage.large;
  /* Grid posters paint at ~180px; using `large` avoids decoding 4x larger textures. */
  const thumb = item.coverImage.large ?? item.coverImage.extraLarge;
  const isAnime = item.type === "ANIME";
  const airedYear = item.seasonYear ?? item.startDate?.year;

  const [isActionLoading, setIsActionLoading] = useState(false);

  const handleQuickAction = async (statusToSet: MediaStatus) => {
    if (isActionLoading) return;
    if (userStatus === statusToSet) {
      toast.info(`"${title}" is already marked as ${statusDisplayMap[statusToSet]}`);
      return;
    }

    setIsActionLoading(true);
    const { getMediaByAnilistId, createMedia, updateMedia } = await import("@/actions/media");

    // Optimistically update UI status indicator dot instantly
    void mutate(
      "user-media-statuses",
      (curr: Record<number, MediaStatus> | undefined) => ({
        ...curr,
        [item.id]: statusToSet,
      }),
      false,
    );

    try {
      const res = await getMediaByAnilistId(item.id);
      if (res.success && res.data) {
        const editRes = await updateMedia({
          id: res.data.id,
          status: statusToSet,
        });
        if (editRes.success) {
          toast.success(`Updated "${title}" to ${statusDisplayMap[statusToSet]}`);
          useMediaStore.getState().markStale();
        } else {
          toast.error(editRes.error || "Failed to update entry");
        }
      } else {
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
          useMediaStore.getState().markStale();
        } else {
          toast.error(createRes.error || "Failed to add entry");
        }
      }

      void mutate("user-media-statuses");
    } catch (err) {
      console.error("Quick action error:", err);
      toast.error("An error occurred during quick action");
      void mutate("user-media-statuses");
    } finally {
      setIsActionLoading(false);
    }
  };

  return (
    <div
      className={cn(
        "focus-ring-inset group relative cursor-pointer overflow-hidden rounded-xl bg-card",
        "shadow-rest transition-[box-shadow,scale] duration-200 ease-[var(--ease-out-soft)] hover:z-10 hover:shadow-lift focus-visible:shadow-lift focus-within:shadow-lift active:scale-[0.985] motion-reduce:active:scale-100",
        className,
      )}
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
        {thumb ? (
          <Image
            src={thumb}
            alt={title}
            fill
            sizes="(max-width: 640px) 33vw, (max-width: 1024px) 20vw, 15vw"
            decoding="async"
            className="object-cover transition-transform duration-[400ms] ease-[var(--ease-out-soft)] group-hover:scale-[1.03] group-hover:transform-gpu"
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

        {/* Score chip. */}
        {score !== null && (
          <div className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-1.5 py-0.5 text-micro font-semibold tabular-nums text-white">
            <Star className="size-2.5 fill-status-paused text-status-paused" />
            {score}
          </div>
        )}

        {/* Next airing. Steps aside for the action bar on hover. */}
        {item.nextAiringEpisode && (
          <div className="absolute inset-x-1.5 bottom-1.5 flex items-center gap-1 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] text-white transition-opacity duration-200 ease-[var(--ease-out-soft)] md:group-hover:opacity-0">
            <Clock className="size-2.5 shrink-0 text-status-watching" />
            <span className="truncate">
              Ep {item.nextAiringEpisode.episode} in{" "}
              {formatAiringTime(item.nextAiringEpisode.timeUntilAiring)}
            </span>
          </div>
        )}

        {/* Touch devices get one clear add/edit affordance; omitted once desktop is confirmed. */}
        {isMobile !== false && (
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
        )}

        {/* Desktop hover actions; omitted on touch devices to cut ~1,100+ unused DOM nodes on /home. */}
        {isMobile !== true && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-black/90 via-black/25 to-transparent opacity-0 transition-opacity duration-200 ease-[var(--ease-out-soft)] group-hover:opacity-100 md:block"
            />
            <div className="absolute inset-x-0 bottom-0 z-20 hidden translate-y-1 gap-1 p-1.5 opacity-0 transition-[opacity,translate] duration-200 ease-[var(--ease-out-soft)] group-hover:translate-y-0 group-hover:opacity-100 group-hover:transform-gpu md:flex">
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
          </>
        )}
      </div>

      {/* Info */}
      <div className="flex h-[76px] flex-col justify-start p-2.5">
        <div className="flex min-w-0 items-start gap-1.5">
          {userStatus && (
            <span
              data-status={userStatus}
              className="status-dot mt-1.5 size-2 shrink-0 rounded-full"
              title={statusDisplayMap[userStatus] || "In List"}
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
    </div>
  );
});
