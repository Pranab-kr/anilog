"use client";

import { memo, useState } from "react";
import Image from "next/image";
import { Star, Play, BookOpen, Clock, Check, Calendar, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { mutate } from "swr";
import { cn } from "@/lib/utils";
import type { ExploreMediaItem } from "@/actions/explore";
import { AiringCountdown } from "./airing-countdown";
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

const mangaLabels = {
  ...statusDisplayMap,
  watching: "Reading",
  rewatching: "Rereading",
  plan: "Plan to Read",
};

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
      onClick={onClick}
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
  const isAnime = item.type !== "MANGA";
  const labels = isAnime ? statusDisplayMap : mangaLabels;
  const airedYear = item.seasonYear ?? item.startDate?.year;

  const [isActionLoading, setIsActionLoading] = useState(false);

  const handleQuickAction = async (statusToSet: MediaStatus) => {
    if (isActionLoading) return;
    if (userStatus === statusToSet) {
      toast.info(`"${title}" is already marked as ${labels[statusToSet]}`);
      return;
    }

    setIsActionLoading(true);
    try {
      const { getMediaByAnilistId, createMedia, updateMedia } = await import("@/actions/media");
      const res = await getMediaByAnilistId(item.id);
      if (!res.success) {
        toast.error(res.error || "Failed to check your list");
        return;
      }

      const result = res.data
        ? await updateMedia({ id: res.data.id, status: statusToSet })
        : await createMedia({
            title,
            type: isAnime ? "anime" : "manga",
            status: statusToSet,
            coverImage: cover,
            total: item.episodes ?? item.chapters ?? null,
            anilistMediaId: item.id,
          });
      if (!result.success) {
        toast.error(result.error || "Failed to save entry");
        return;
      }

      toast.success(`${res.data ? "Updated" : "Added"} "${title}" to ${labels[statusToSet]}`);
      useMediaStore.getState().markStale();
      void mutate(
        "user-media-statuses",
        (curr: Record<number, MediaStatus> | undefined) => ({
          ...curr,
          [item.id]: result.data?.status ?? statusToSet,
        }),
      );
    } catch (err) {
      console.error("Quick action error:", err);
      toast.error("An error occurred during quick action");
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
    >
      <button
        type="button"
        aria-label={`${userStatus ? "Edit" : "Add"} ${title}`}
        className="focus-ring-inset absolute inset-0 z-10 rounded-xl"
        onClick={() => onAddToList?.(item)}
      />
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

        {score !== null && (
          <div className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-black/70 px-1.5 py-0.5 text-micro font-semibold tabular-nums text-white">
            <Star className="size-2.5 fill-status-paused text-status-paused" />
            {score}
          </div>
        )}

        {/* Next airing. Steps aside for the action bar on hover. */}
        {item.nextAiringEpisode && (
          <div className="absolute inset-x-1.5 bottom-1.5 flex items-center gap-1 rounded-md bg-black/80 px-1.5 py-0.5 text-[10px] text-white transition-opacity duration-200 ease-[var(--ease-out-soft)] md:group-hover:opacity-0 md:group-focus-within:opacity-0">
            <Clock className="size-2.5 shrink-0 text-status-watching" />
            <span className="truncate">
              Ep {item.nextAiringEpisode.episode}{" "}
              <AiringCountdown airingAt={item.nextAiringEpisode.airingAt} />
            </span>
          </div>
        )}

        {/* Touch devices get one clear add/edit affordance; omitted once desktop is confirmed. */}
        {isMobile !== false && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 flex size-8 items-center justify-center rounded-full bg-black/70 text-white shadow-md md:hidden"
          >
            {userStatus ? <Pencil className="size-3.5" /> : <Plus className="size-4" />}
          </span>
        )}

        {/* Desktop hover actions; omitted on touch devices to cut ~1,100+ unused DOM nodes on /home. */}
        {isMobile !== true && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden bg-gradient-to-t from-black/90 via-black/25 to-transparent opacity-0 transition-opacity duration-200 ease-[var(--ease-out-soft)] group-hover:opacity-100 group-focus-within:opacity-100 md:block"
            />
            <div className="absolute inset-x-0 bottom-0 z-20 hidden translate-y-1 gap-1 p-1.5 opacity-0 transition-[opacity,translate] duration-200 ease-[var(--ease-out-soft)] group-hover:translate-y-0 group-hover:opacity-100 group-hover:transform-gpu group-focus-within:translate-y-0 group-focus-within:opacity-100 md:flex">
              <QuickAction
                label={`Set to ${labels.watching}`}
                active={userStatus === "watching"}
                activeClassName="bg-status-watching text-background hover:bg-status-watching"
                disabled={isActionLoading}
                onClick={() => handleQuickAction("watching")}
              >
                {isAnime ? <Play className="size-3.5 fill-current" /> : <BookOpen className="size-3.5" />}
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
                label={labels.plan}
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

      <div className="flex h-[76px] flex-col justify-start p-2.5">
        <div className="flex min-w-0 items-start gap-1.5">
          {userStatus && (
            <span
              data-status={userStatus}
              className="status-dot mt-1.5 size-2 shrink-0 rounded-full"
              title={labels[userStatus] || "In List"}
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
