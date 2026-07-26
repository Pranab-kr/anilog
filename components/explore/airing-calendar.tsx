"use client";

import { useState, useEffect, useCallback } from "react";
import { ChevronLeft, ChevronRight, Loader2, AlertCircle, Clock, ListPlus } from "lucide-react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { getAiringSchedule } from "@/actions/explore";
import type { AiringScheduleItem } from "@/actions/explore";
import { format, startOfWeek, addDays, addWeeks } from "date-fns";
import { Button } from "@/components/ui/button";
import { AddMediaModal } from "@/components/add-media-modal";
import { SectionHeader } from "@/components/section-header";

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
  const [weekOffset, setWeekOffset] = useState(0);
  // selectedDay is 0=Sun … 6=Sat matching Date.prototype.getDay()
  const [selectedDay, setSelectedDay] = useState(() => new Date().getDay());
  const [schedule, setSchedule] = useState<AiringScheduleItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<AiringScheduleItem | null>(null);

  // Always anchor on Sunday (weekStartsOn: 0) so DAYS[i] matches getDay() === i
  const weekStart = addWeeks(
    startOfWeek(new Date(), { weekStartsOn: 0 }),
    weekOffset,
  );
  const days = DAYS.map((_, i) => addDays(weekStart, i));

  const fetchWeek = useCallback(() => {
    // Add small buffer (1 h) around the week boundaries to avoid TZ edge cases
    const start = Math.floor(weekStart.getTime() / 1000) - 3600;
    const end = Math.floor(addDays(weekStart, 7).getTime() / 1000) + 3600;

    setIsLoading(true);
    setSchedule([]);
    setError(null);

    getAiringSchedule(start, end).then((res) => {
      setIsLoading(false);
      if (res.success && res.data) {
        setSchedule(res.data);
      } else {
        setError(res.error ?? "Failed to load schedule");
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weekOffset]);

  useEffect(() => {
    fetchWeek();
  }, [fetchWeek]);

  const dayItems = schedule
    .filter((item) => new Date(item.airingAt * 1000).getDay() === selectedDay)
    .sort((a, b) => a.airingAt - b.airingAt);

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
          const isToday =
            weekOffset === 0 && date.toDateString() === new Date().toDateString();
          return (
            <button
              key={day}
              onClick={() => setSelectedDay(i)}
              aria-pressed={selectedDay === i}
              className={cn(
                "focus-ring flex flex-1 flex-col items-center rounded-xl py-2 text-meta font-medium",
                "transition-[background-color,color,box-shadow] duration-150 ease-[var(--ease-out-snap)]",
                selectedDay === i
                  ? "bg-primary text-primary-foreground shadow-[0_1px_2px_-1px_rgb(0_0_0/0.28)]"
                  : "text-muted-foreground hover:bg-foreground/[0.05] hover:text-foreground",
                /* Today, when it isn't the selected day, keeps a primary ring
                   so the week still has an anchor after you navigate away. */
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
          <Button variant="outline" size="sm" onClick={fetchWeek}>Retry</Button>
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
            return (
              <div
                key={item.id}
                onClick={() => setSelectedItem(item)}
                /* `transition-[transform,box-shadow]`, not `transition-all` —
                   with 40+ cards in a day view, animating every property on
                   hover meant the browser checked each one per frame. */
                className="group relative cursor-pointer overflow-hidden rounded-xl bg-card shadow-rest transition-[transform,box-shadow] duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-0.5 hover:shadow-raised"
              >
                <div className="relative aspect-[2/3] w-full overflow-hidden bg-muted">
                  {item.media.coverImage.large ? (
                    <Image
                      src={item.media.coverImage.large}
                      alt={title}
                      fill
                      sizes="15vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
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
                    aria-label={`Add or edit ${title}`}
                    title="Add or edit list entry"
                    className="absolute right-1.5 top-1.5 z-10 flex size-9 items-center justify-center rounded-full bg-black/75 text-white shadow-md backdrop-blur-sm sm:size-8 md:hidden"
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelectedItem(item);
                    }}
                  >
                    <ListPlus className="size-4" />
                  </button>
                  <div className="absolute bottom-1.5 left-1.5 right-1.5 text-white">
                    <p className="text-[10px] font-semibold">Ep {item.episode}</p>
                    <p className="text-[10px] opacity-80">{formatTime(item.airingAt)}</p>
                  </div>
                </div>
                <div className="min-w-0 p-1.5">
                  <p className="min-w-0 overflow-hidden text-[11px] font-medium leading-tight line-clamp-2 [overflow-wrap:anywhere]">
                    {title}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">{formatTimeUntil(item.timeUntilAiring)}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick-add from calendar */}
      {selectedItem && (
        <AddMediaModal
          open={!!selectedItem}
          onOpenChange={(open) => { if (!open) setSelectedItem(null); }}
          defaultType="anime"
          prefillAnilistId={selectedItem.media.id}
          prefillTitle={selectedItem.media.title.english ?? selectedItem.media.title.romaji ?? ""}
          prefillCover={selectedItem.media.coverImage.large ?? undefined}
        />
      )}
    </div>
  );
}
