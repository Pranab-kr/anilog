"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  Clock,
  ListPlus,
  Pencil,
} from "lucide-react";
import Image from "next/image";
import useSWR from "swr";
import { cn } from "@/lib/utils";
import { getAiringSchedule } from "@/actions/explore";
import type { AiringScheduleItem } from "@/actions/explore";
import type { MediaStatus } from "@/actions/media";
import { format, startOfWeek, addDays, addWeeks } from "date-fns";
import { Button } from "@/components/ui/button";
import { LazyAddMediaModal } from "@/components/lazy-add-media-modal";
import { SectionHeader } from "@/components/section-header";
import { useUserMediaStatuses } from "@/hooks/use-user-media-statuses";
import { statusDisplayMap } from "@/store/media-store";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatTime(unixSecs: number): string {
  return format(new Date(unixSecs * 1000), "HH:mm");
}

function formatTimeUntil(seconds: number): string {
  if (seconds < 0) return "aired";
  const hours = Math.floor(seconds / 3600);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ${hours % 24}h`;
  return `${hours}h ${Math.floor((seconds % 3600) / 60)}m`;
}

export function AiringCalendar() {
  const [anchorDate] = useState(() => new Date());
  const [weekOffset, setWeekOffset] = useState(0);
  // selectedDay is 0=Sun ... 6=Sat matching Date.prototype.getDay()
  const [selectedDay, setSelectedDay] = useState(() => anchorDate.getDay());
  const [selectedItem, setSelectedItem] = useState<AiringScheduleItem | null>(null);
  const { statuses } = useUserMediaStatuses();

  // Always anchor on Sunday (weekStartsOn: 0) so DAYS[i] matches getDay() === i
  const weekStart = useMemo(
    () => addWeeks(startOfWeek(anchorDate, { weekStartsOn: 0 }), weekOffset),
    [anchorDate, weekOffset],
  );
  const days = useMemo(
    () => DAYS.map((_, i) => addDays(weekStart, i)),
    [weekStart],
  );

  // Add small buffer (1 h) around the week boundaries to avoid TZ edge cases
  const start = Math.floor(weekStart.getTime() / 1000) - 3600;
  const end = Math.floor(addDays(weekStart, 7).getTime() / 1000) + 3600;

  const {
    data: scheduleData,
    error: swrError,
    isLoading,
    mutate,
  } = useSWR(
    ["airing-schedule", start, end] as const,
    async ([, weekStartSec, weekEndSec]) => {
      const res = await getAiringSchedule(weekStartSec, weekEndSec);
      if (!res.success || !res.data) {
        throw new Error(res.error ?? "Failed to load schedule");
      }
      return res.data;
    },
    {
      dedupingInterval: 5 * 60 * 1000,
      revalidateOnFocus: false,
    },
  );

  const schedule = useMemo(() => scheduleData ?? [], [scheduleData]);
  const error = swrError instanceof Error ? swrError.message : null;
  const todayString = anchorDate.toDateString();

  const { dayItems, trackedCountByDay } = useMemo(() => {
    const counts = new Array<number>(7).fill(0);
    const filtered: AiringScheduleItem[] = [];

    for (const item of schedule) {
      const day = new Date(item.airingAt * 1000).getDay();
      if (statuses[item.media.id]) {
        counts[day]++;
      }
      if (day === selectedDay) {
        filtered.push(item);
      }
    }

    filtered.sort((a, b) => a.airingAt - b.airingAt);
    return { dayItems: filtered, trackedCountByDay: counts };
  }, [schedule, selectedDay, statuses]);

  return (
    <div className="space-y-5">
      {/* Header — week navigation */}
      <SectionHeader
        eyebrow="Anime"
        title="Calendar"
        size="lg"
        className="border-b border-hairline pb-4"
        actions={
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setWeekOffset((w) => w - 1)}
              aria-label="Previous week"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="min-w-[9.5rem] text-center text-meta tabular-nums text-muted-foreground">
              {format(weekStart, "MMM d")} – {format(addDays(weekStart, 6), "MMM d, yyyy")}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setWeekOffset((w) => w + 1)}
              aria-label="Next week"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        }
      />

      {/* Day selector tabs */}
      <div className="flex gap-1">
        {DAYS.map((day, i) => {
          const date = days[i];
          const isToday = weekOffset === 0 && date.toDateString() === todayString;
          const trackedCount = trackedCountByDay[i];
          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(i)}
              aria-pressed={selectedDay === i}
              title={
                trackedCount > 0
                  ? `${trackedCount} from your list`
                  : undefined
              }
              className={cn(
                "focus-ring flex flex-1 flex-col items-center rounded-xl py-2 text-meta font-medium",
                "transition-[background-color,color,box-shadow] duration-150 ease-[var(--ease-out-snap)]",
                selectedDay === i
                  ? "bg-primary text-primary-foreground shadow-[0_1px_2px_-1px_rgb(0_0_0/0.28)]"
                  : "text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground",
                /* Today, when it isn't the selected day, keeps a primary ring so the week still has an anchor after you navigate away. */
                isToday && selectedDay !== i && "ring-1 ring-primary/45",
              )}
            >
              <span>{day}</span>
              <span
                className={cn(
                  "mt-0.5 text-[10px] tabular-nums",
                  selectedDay === i ? "opacity-80" : "opacity-60",
                )}
              >
                {format(date, "d")}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "mt-1 size-1 rounded-full transition-opacity",
                  trackedCount > 0
                    ? selectedDay === i
                      ? "bg-primary-foreground opacity-90"
                      : "bg-primary opacity-100"
                    : "opacity-0",
                )}
              />
            </button>
          );
        })}
      </div>

      {/* Schedule */}
      {isLoading ? (
        <div className="flex items-center justify-center h-56">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Loading schedule…</p>
          </div>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center h-48 gap-2 text-muted-foreground">
          <AlertCircle className="h-8 w-8" />
          <p className="text-sm">{error}</p>
          <Button variant="outline" size="sm" onClick={() => void mutate()}>
            Retry
          </Button>
        </div>
      ) : dayItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
          <Clock className="h-8 w-8 mb-2 opacity-40" />
          <p className="text-sm">No airings scheduled for {DAYS[selectedDay]}</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 gap-2 sm:gap-3">
          {dayItems.map((item) => {
            const title = item.media.title.english ?? item.media.title.romaji ?? "Unknown";
            const userStatus = statuses[item.media.id] as MediaStatus | undefined;

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                aria-label={`${userStatus ? "Edit" : "Add"} ${title}`}
                onClick={() => setSelectedItem(item)}
                onKeyDown={(event) => {
                  if (
                    event.target === event.currentTarget &&
                    (event.key === "Enter" || event.key === " ")
                  ) {
                    event.preventDefault();
                    setSelectedItem(item);
                  }
                }}
                className="focus-ring-inset group relative cursor-pointer overflow-hidden rounded-xl bg-card shadow-rest transition-[box-shadow,scale] duration-200 ease-[var(--ease-out-soft)] hover:z-10 hover:shadow-lift focus-visible:shadow-lift focus-within:shadow-lift active:scale-[0.985] motion-reduce:active:scale-100"
              >
                <div className="relative aspect-[2/3] w-full overflow-hidden bg-muted">
                  {item.media.coverImage.large ? (
                    <Image
                      src={item.media.coverImage.large}
                      alt={title}
                      fill
                      sizes="15vw"
                      decoding="async"
                      className="object-cover transition-transform duration-[400ms] ease-[var(--ease-out-soft)] group-hover:scale-[1.03] group-hover:transform-gpu"
                      unoptimized
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Clock className="h-6 w-6 text-muted-foreground" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  <button
                    type="button"
                    aria-label={userStatus ? `Edit ${title}` : `Add ${title} to list`}
                    title={userStatus ? "Edit entry" : "Add to list"}
                    className="focus-ring-inset absolute right-1.5 top-1.5 z-10 flex size-8 items-center justify-center rounded-full bg-black/70 text-white shadow-md active:scale-90 md:hidden"
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelectedItem(item);
                    }}
                  >
                    {userStatus ? (
                      <Pencil className="size-3.5" />
                    ) : (
                      <ListPlus className="size-4" />
                    )}
                  </button>
                  <div className="absolute bottom-1.5 left-1.5 right-1.5 text-white">
                    <p className="text-[10px] font-semibold">Ep {item.episode}</p>
                    <p className="text-[10px] opacity-80">{formatTime(item.airingAt)}</p>
                  </div>
                </div>
                <div className="min-w-0 p-1.5">
                  <div className="flex min-w-0 items-start gap-1.5">
                    {userStatus && (
                      <span
                        data-status={userStatus}
                        className="status-dot mt-1 size-2 shrink-0 rounded-full"
                        title={statusDisplayMap[userStatus] || "In List"}
                      />
                    )}
                    <p className="min-w-0 flex-1 overflow-hidden text-[11px] font-medium leading-tight line-clamp-2 [overflow-wrap:anywhere]">
                      {title}
                    </p>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {formatTimeUntil(item.timeUntilAiring)}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick-add/edit from calendar */}
      {selectedItem && (
        <LazyAddMediaModal
          open={!!selectedItem}
          onOpenChange={(open) => {
            if (!open) setSelectedItem(null);
          }}
          defaultType="anime"
          prefillAnilistId={selectedItem.media.id}
          prefillTitle={selectedItem.media.title.english ?? selectedItem.media.title.romaji ?? ""}
          prefillCover={selectedItem.media.coverImage.large ?? undefined}
        />
      )}
    </div>
  );
}
