"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Pencil, Play, Plus, Star } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ExploreMediaItem } from "@/actions/explore";
import type { MediaStatus } from "@/actions/media";
import { AddMediaModal } from "@/components/add-media-modal";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { useUserMediaStatuses } from "@/hooks/use-user-media-statuses";
import { DURATION, EASE_SOFT } from "@/lib/motion";
import { statusDisplayMap } from "@/store/media-store";
import { cn } from "@/lib/utils";

/** Dwell per title. Also drives the indicator fill — see `--spotlight-interval`. */
const ADVANCE_INTERVAL = "7s";

function titleOf(item: ExploreMediaItem) {
  return item.title.english ?? item.title.romaji ?? "Untitled";
}

/**
 * The one thing on the home page that isn't a poster in a row.
 *
 * `/home` opened with eight horizontally-scrolling rails of identically-sized
 * covers. That's a good way to browse and a bad way to *arrive* — there was no
 * entry point, nothing establishing what the page was about before you started
 * scanning. This gives the page a first beat: one title, large, with the
 * details you'd actually want before deciding.
 *
 * It cycles through several trending titles rather than pinning the top one.
 * A hero showing the same show every visit stops being read after the second
 * visit; the whole value of the slot is that it's where new things surface.
 *
 * The banner is decoration, so it never blocks the content: if AniList has no
 * `bannerImage` for a pick, the cover is blown up and blurred behind instead,
 * and the layout is identical either way.
 */
export function Spotlight({ items }: { items: ExploreMediaItem[] }) {
  const shouldReduceMotion = useReducedMotion();
  const { statuses, isLoading: statusesLoading } = useUserMediaStatuses();
  const [index, setIndex] = useState(0);
  const [interacting, setInteracting] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const advance = useCallback(() => {
    setIndex((current) => (current + 1) % items.length);
  }, [items.length]);

  /*
   * Rotation stops while the dialog is open. Without it the hero would advance
   * underneath an open "Add to list", so the form would describe one show while
   * the panel behind it showed another — and the submit would apply to
   * whichever the modal captured first. This is the one that matters.
   */
  const paused = interacting || addOpen;

  /*
   * Hover-pause is scoped to the interactive clusters — the actions row and the
   * pips — rather than put on the whole section.
   *
   * A hero is a 1280×320 target sitting at the top of the page, so a cursor
   * left anywhere over it while reading or scrolling would hold the carousel
   * still indefinitely, which is indistinguishable from the thing not rotating
   * at all. Pausing where the user is actually aiming keeps the protection that
   * matters (nothing moves out from under a click) without that.
   *
   * The actions row remounts on every slide, which would normally risk
   * `interacting` sticking true — a React unmount fires no `mouseleave`. It
   * can't here: the row only remounts while unpaused, and it can only be
   * unpaused when the pointer is off it.
   */
  const hoverPause = {
    onMouseEnter: () => setInteracting(true),
    onMouseLeave: () => setInteracting(false),
  };

  if (items.length === 0) return null;

  const item = items[Math.min(index, items.length - 1)];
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

  return (
    <>
      <motion.section
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: shouldReduceMotion ? 0 : DURATION.page,
          ease: EASE_SOFT,
        }}
        /*
         * A static `aria-label`, not `aria-labelledby` pointing at the title.
         *
         * Two reasons. The panels overlap during a cross-fade, so an `id` on
         * the heading would be duplicated in the DOM for the length of every
         * transition — and a landmark whose accessible name changes every seven
         * seconds is a worse way to find this region than one that's always
         * called the same thing.
         */
        aria-label="Trending spotlight"
        aria-roledescription="carousel"
        onFocusCapture={() => setInteracting(true)}
        onBlurCapture={(event) => {
          // Only release when focus actually leaves the hero — moving between
          // two controls inside it fires a blur on the way past.
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setInteracting(false);
          }
        }}
        className="relative isolate overflow-hidden rounded-2xl shadow-rest"
      >
        {/*
         * Every backdrop is mounted and cross-faded by opacity, rather than
         * mounted on demand. With one image per slide the next banner would
         * start downloading at the moment it was needed, so the first advance
         * faded to an empty box and popped. Keeping them stacked means the
         * browser has the whole 7s dwell to fetch the next one. Bounded at four
         * slides upstream so this stays four requests, not twenty.
         */}
        <div aria-hidden="true" className="absolute inset-0 -z-10">
          {items.map((entry, i) => {
            const backdrop =
              entry.bannerImage ??
              entry.coverImage.extraLarge ??
              entry.coverImage.large;
            if (!backdrop) return null;

            return (
              <motion.div
                key={entry.id}
                className="absolute inset-0"
                initial={false}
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
                  sizes="(max-width: 1280px) 100vw, 1280px"
                  unoptimized
                  /*
                   * `scale-110` with a blur when we're falling back to the
                   * cover: a 2:3 poster stretched across a 16:5 box would
                   * otherwise show its own edges. Blurring past the frame hides
                   * them and turns the artwork into colour rather than a
                   * stretched image.
                   */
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

        {/*
         * Two scrims, not one, and static — they sit above the cross-fading
         * images rather than inside each one. Fading a scrim in against another
         * scrim fading out doesn't sum to a constant, so the panel would dip
         * darker halfway through every transition.
         *
         * The vertical one seats the panel on the page; the horizontal one
         * clears a legible field on the left for the text, whatever the artwork
         * happens to be doing there. Both are built from `--background`, so the
         * fade lands on the current theme's page colour rather than on a
         * hardcoded black that would band on the light theme.
         */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/75 to-background/25"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-gradient-to-r from-background via-background/70 to-transparent"
        />

        {/*
         * `grid` with every slide in the same cell, so the outgoing and
         * incoming panels overlap instead of one collapsing the box before the
         * other arrives. `popLayout` takes the exiting one out of flow so it
         * can't stretch the grid to the height of two panels mid-transition.
         */}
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
              /* `pb-14` on phones keeps the actions clear of the pips pinned to
                 the bottom-right; there's width for both from `sm` up. */
              className="col-start-1 row-start-1 flex items-end gap-6 p-5 pb-14 sm:p-7"
            >
              {/* The poster is the depth cue — it's the only element that casts
                  a shadow onto the artwork behind it. Hidden on phones, where
                  the column is too narrow to give both it and the text room. */}
              {cover && (
                <div className="relative hidden aspect-[2/3] w-[8.5rem] shrink-0 overflow-hidden rounded-xl shadow-raised sm:block">
                  <Image
                    src={cover}
                    alt=""
                    aria-hidden="true"
                    fill
                    sizes="136px"
                    unoptimized
                    className="object-cover"
                  />
                </div>
              )}

              <div className="min-w-0 max-w-2xl">
                <p className="eyebrow text-primary">Trending now</p>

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
                  {/*
                   * Rendered only once the statuses have actually loaded, so
                   * this appears rather than swapping in from a wrong value.
                   */}
                  {!statusesLoading && userStatus && (
                    <Badge variant="status" data-status={userStatus}>
                      In library · {statusDisplayMap[userStatus]}
                    </Badge>
                  )}
                </div>

                <div
                  {...hoverPause}
                  className="mt-6 flex flex-wrap items-center gap-2.5"
                >
                  {/*
                   * One dialog serves both states — `AddMediaModal` looks the
                   * entry up by `prefillAnilistId` and switches itself to edit
                   * mode — so this only has to say which one you're about to
                   * get. Offering "Add to list" for something already tracked
                   * was the misleading part, not the destination.
                   */}
                  <Button size="lg" onClick={() => setAddOpen(true)}>
                    {inLibrary ? <Pencil /> : <Plus />}
                    {inLibrary ? "Edit entry" : "Add to list"}
                  </Button>
                  {/* `buttonVariants` on a `Link` rather than `<Button render>`:
                      Base UI's Button renders a native `<button>` unless told
                      otherwise, and this is a navigation, not an action. Same
                      pattern as the header. */}
                  <Link
                    href="/explore?section=anime-popular"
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

        {/*
         * Indicators, and the clock. Outside the `AnimatePresence` so the strip
         * itself doesn't remount on every slide — only the fill does, which is
         * what restarts the countdown.
         */}
        {items.length > 1 && (
          <div
            {...hoverPause}
            className="absolute bottom-5 right-5 z-20 flex items-center gap-1.5 sm:bottom-6 sm:right-6"
            style={
              { "--spotlight-interval": ADVANCE_INTERVAL } as React.CSSProperties
            }
          >
            {items.map((entry, i) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show ${titleOf(entry)}`}
                aria-current={i === index ? "true" : undefined}
                /* The hit area is the padded button; the visible pip is the
                   6px-tall span inside it, which on its own would be well under
                   any reasonable touch target. */
                className="focus-ring group/pip rounded-sm px-0.5 py-2.5"
              >
                <span
                  className={cn(
                    "block h-1 overflow-hidden rounded-full transition-[width,background-color] duration-300 ease-[var(--ease-out-soft)]",
                    i === index
                      ? "w-8 bg-foreground/20"
                      : "w-4 bg-foreground/20 group-hover/pip:bg-foreground/35",
                  )}
                >
                  {i === index && (
                    <span
                      key={index}
                      data-paused={paused}
                      onAnimationEnd={advance}
                      className="spotlight-tick block h-full w-full rounded-full bg-primary"
                    />
                  )}
                </span>
              </button>
            ))}
          </div>
        )}
      </motion.section>

      <AddMediaModal
        open={addOpen}
        onOpenChange={setAddOpen}
        defaultType={item.type === "MANGA" ? "manga" : "anime"}
        prefillAnilistId={item.id}
        prefillTitle={title}
        prefillCover={cover ?? undefined}
        prefillEpisodes={item.episodes ?? item.chapters ?? undefined}
      />
    </>
  );
}
