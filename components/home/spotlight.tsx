"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Pencil, Play, Plus, Star } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ExploreMediaItem } from "@/actions/explore";
import type { MediaStatus } from "@/actions/media";
import { LazyAddMediaModal } from "@/components/lazy-add-media-modal";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { useMobileBreakpoint } from "@/hooks/use-mobile";
import { useUserMediaStatuses } from "@/hooks/use-user-media-statuses";
import { DURATION, EASE_SOFT } from "@/lib/motion";
import { statusDisplayMap } from "@/store/media-store";
import { cn } from "@/lib/utils";

/** Dwell per title, in one place. */
const ADVANCE_MS = 7000;

function titleOf(item: ExploreMediaItem) {
  return item.title.english ?? item.title.romaji ?? "Untitled";
}

/** The one thing on the home page that isn't a poster in a row. */
export function Spotlight({ items }: { items: ExploreMediaItem[] }) {
  const shouldReduceMotion = useReducedMotion();
  const isMobile = useMobileBreakpoint();
  const { statuses, isLoading: statusesLoading } = useUserMediaStatuses();
  const [index, setIndex] = useState(0);
  const [interacting, setInteracting] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const remainingMs = useRef(ADVANCE_MS);
  const startedAt = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const count = items.length;

  useEffect(() => {
    const onVisibilityChange = () => setTabHidden(document.hidden);
    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  /* Rotation stops while hovered/focused, modal is open, or tab is hidden. */
  const paused = interacting || addOpen || tabHidden;

  /* Pause and resume from the elapsed dwell time. */
  useEffect(() => {
    if (paused || count < 2) return;

    startedAt.current = performance.now();
    timer.current = setTimeout(() => {
      timer.current = null;
      startedAt.current = null;
      remainingMs.current = ADVANCE_MS;
      setIndex((current) => (current + 1) % count);
    }, remainingMs.current);

    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      if (startedAt.current !== null) {
        const elapsed = performance.now() - startedAt.current;
        remainingMs.current = Math.max(0, remainingMs.current - elapsed);
        startedAt.current = null;
      }
    };
  }, [index, paused, count]);

  const release = () => setInteracting(false);

  const showSlide = (nextIndex: number) => {
    if (nextIndex === index) return;
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    startedAt.current = null;
    remainingMs.current = ADVANCE_MS;
    setIndex(nextIndex);
  };

  if (count === 0) return null;

  const item = items[Math.min(index, count - 1)];
  const title = titleOf(item);
  const cover = item.coverImage.extraLarge ?? item.coverImage.large;
  const score = item.averageScore ? Math.round(item.averageScore) : null;

  const userStatus = statuses[item.id] as MediaStatus | undefined;
  const inLibrary = Boolean(userStatus);

  /* Only the facts that survive being read at a glance. */
  const facts = [
    item.format?.replace(/_/g, " "),
    item.episodes ? `${item.episodes} eps` : null,
    item.seasonYear ? String(item.seasonYear) : null,
  ].filter(Boolean) as string[];

  /* Keep backdrop downloads lean: on mobile only mount active + next slide. */
  const isMounted = (i: number) =>
    isMobile === true
      ? i === index || i === (index + 1) % count
      : i === index || i === (index + 1) % count || i === (index - 1 + count) % count;

  return (
    <>
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: shouldReduceMotion ? 0 : DURATION.page,
          ease: EASE_SOFT,
        }}
        /* A static aria-label, not aria-labelledby pointing at the title. */
        aria-label="Trending spotlight"
        aria-roledescription="carousel"
        onMouseEnter={() => setInteracting(true)}
        onMouseLeave={release}
        onFocusCapture={(event) => {
          /* Keyboard focus pauses; a mouse click doesn't. */
          const target = event.target as HTMLElement | null;
          if (target?.matches?.(":focus-visible")) setInteracting(true);
        }}
        onBlurCapture={(event) => {
          // Only release when focus actually leaves the hero — moving between
          // two controls inside it fires a blur on the way past.
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            release();
          }
        }}
        className="relative isolate overflow-hidden rounded-2xl shadow-rest"
      >
        <div aria-hidden="true" className="absolute inset-0 -z-10">
          {items.map((entry, i) => {
            if (!isMounted(i)) return null;

            const backdrop =
              entry.bannerImage ??
              entry.coverImage.large ??
              entry.coverImage.extraLarge;
            if (!backdrop) return null;

            return (
              <motion.div
                key={entry.id}
                className="absolute inset-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: i === index ? 1 : 0 }}
                transition={{
                  duration: shouldReduceMotion ? 0 : 0.7,
                  ease: EASE_SOFT,
                }}
              >
                <Image
                  src={backdrop}
                  alt=""
                  fill
                  priority={i === 0}
                  decoding={i === 0 ? "sync" : "async"}
                  sizes="(max-width: 1280px) 100vw, 1280px"
                  unoptimized
                  /* scale-110 with a blur when we're falling back to the cover: a 2:3 poster stretched across a 16:5 box would otherwis. */
                  className={
                    entry.bannerImage
                      ? "object-cover object-center"
                      : "scale-110 object-cover object-center blur-2xl"
                  }
                />
              </motion.div>
            );
          })}
        </div>

        {/* Two scrims, not one, and static   they sit above the cross-fading images rather than inside each one. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/75 to-background/25"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-background via-background/70 to-transparent"
        />

        {/* grid with every slide in the same cell, so the outgoing and incoming panels overlap instead of one collapsing the b. */}
        <div className="relative grid min-h-[17rem] items-end sm:min-h-[20rem]">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={item.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{
                duration: shouldReduceMotion ? 0 : DURATION.slow,
                ease: EASE_SOFT,
              }}
/* `pb-14` on phones keeps the actions clear of the pips pinned to the bottom-right; there's width for both from `sm` up. */
              className="col-start-1 row-start-1 flex items-end gap-6 p-5 pb-14 sm:p-7"
            >
              {/* The poster is the depth cue — it's the only element that casts a shadow onto the artwork behind it. Mounted only on desktop so mobile browsers never download this hidden poster. */}
              {cover && isMobile === false && (
                <div className="relative hidden aspect-[2/3] w-[8.5rem] shrink-0 overflow-hidden rounded-xl shadow-raised sm:block">
                  <Image
                    src={cover}
                    alt=""
                    aria-hidden="true"
                    fill
                    sizes="136px"
                    decoding="async"
                    unoptimized
                    className="object-cover"
                  />
                </div>
              )}

              <div className="min-w-0 max-w-2xl">
                <p className="eyebrow text-primary">
                  Trending now
                  {count > 1 && (
                    <span className="ml-2 text-muted-foreground">
                      {index + 1}/{count}
                    </span>
                  )}
                </p>

                <h2 className="font-display mt-3 text-balance text-page sm:text-hero">
                  {title}
                </h2>

                <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-meta text-muted-foreground">
                  {score !== null && (
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <Star className="size-3.5 fill-status-paused text-status-paused" />
                      {score}%
                    </span>
                  )}
                  {facts.map((fact) => (
                    <span key={fact} className="capitalize">
                      {fact}
                    </span>
                  ))}
                  {item.genres.slice(0, 2).map((genre) => (
                    <span
                      key={genre}
                      className="rounded-full bg-foreground/[0.06] px-2 py-0.5 ring-1 ring-hairline"
                    >
                      {genre}
                    </span>
                  ))}
                  {/* Rendered only once the statuses have actually loaded, so this appears rather than swapping in from a wrong value. */}
                  {!statusesLoading && userStatus && (
                    <Badge variant="status" data-status={userStatus}>
                      In library · {statusDisplayMap[userStatus]}
                    </Badge>
                  )}
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-2.5">
                  {/* One dialog serves both states   AddMediaModal looks the entry up by prefillAnilistId and switches itself to edit mo. */}
                  <Button size="lg" onClick={() => setAddOpen(true)}>
                    {inLibrary ? <Pencil /> : <Plus />}
                    {inLibrary ? "Edit entry" : "Add to list"}
                  </Button>
                  {/* buttonVariants on a Link rather than <Button render>: Base UI's Button renders a native <button> unless told otherw. */}
                  <Link
                    href="/explore?section=anime-popular&sort=TRENDING_DESC"
                    className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
                  >
                    <Play />
                    Browse trending
                  </Link>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Indicators. */}
        {count > 1 && (
          <div className="absolute bottom-5 right-5 z-20 flex items-center gap-1 sm:bottom-6 sm:right-6">
            {items.map((entry, i) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => showSlide(i)}
                aria-label={`Show ${titleOf(entry)}`}
                aria-current={i === index ? "true" : undefined}
                /* The hit area is the padded button; the visible pip is the 4px-tall span inside it, which on its own would be well under any reasonable touch target. */
                className="focus-ring group/pip rounded-sm px-0.5 py-2.5"
              >
                <span
                  className={cn(
                    "block h-1 overflow-hidden rounded-full bg-foreground/20 transition-[width,background-color] duration-300 ease-[var(--ease-out-soft)]",
                    i === index
                      ? "w-7"
                      : "w-3 group-hover/pip:bg-foreground/40",
                  )}
                >
                  {i === index && (
                    <span
                      key={index}
                      data-paused={paused}
                      style={{ animationDuration: `${ADVANCE_MS}ms` }}
                      className="spotlight-tick block h-full w-full rounded-full bg-primary"
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
        )}
      </motion.section>

      {addOpen && (
        <LazyAddMediaModal
          open={addOpen}
          onOpenChange={setAddOpen}
          defaultType={item.type === "MANGA" ? "manga" : "anime"}
          prefillAnilistId={item.id}
          prefillTitle={title}
          prefillCover={cover ?? undefined}
          prefillEpisodes={item.episodes ?? item.chapters ?? undefined}
        />
      )}
    </>
  );
}
