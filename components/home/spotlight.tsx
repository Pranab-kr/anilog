"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Play, Plus, Star } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import type { ExploreMediaItem } from "@/actions/explore";
import { AddMediaModal } from "@/components/add-media-modal";
import { Button, buttonVariants } from "@/components/ui/button";
import { DURATION, EASE_SOFT } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * The one thing on the home page that isn't a poster in a row.
 *
 * `/home` opened with eight horizontally-scrolling rails of identically-sized
 * covers. That's a good way to browse and a bad way to *arrive* — there was no
 * entry point, nothing establishing what the page was about before you started
 * scanning. This gives the page a first beat: one title, large, with the
 * details you'd actually want before deciding.
 *
 * The banner is decoration, so it never blocks the content: if AniList has no
 * `bannerImage` for the pick, the cover is blown up and blurred behind instead,
 * and the layout is identical either way.
 */
export function Spotlight({ item }: { item: ExploreMediaItem }) {
  const shouldReduceMotion = useReducedMotion();
  const [addOpen, setAddOpen] = useState(false);

  const title = item.title.english ?? item.title.romaji ?? "Untitled";
  const cover = item.coverImage.extraLarge ?? item.coverImage.large;
  const backdrop = item.bannerImage ?? cover;
  const score = item.averageScore ? Math.round(item.averageScore) : null;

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
        aria-labelledby="spotlight-title"
        className="relative isolate overflow-hidden rounded-2xl shadow-rest"
      >
        {backdrop && (
          <Image
            src={backdrop}
            alt=""
            aria-hidden="true"
            fill
            priority
            sizes="(max-width: 1280px) 100vw, 1280px"
            unoptimized
            /*
             * `scale-110` with a blur when we're falling back to the cover: a
             * 2:3 poster stretched across a 16:5 box would otherwise show its
             * own edges. Blurring past the frame hides them and turns the
             * artwork into colour rather than a stretched image.
             */
            className={
              item.bannerImage
                ? "object-cover object-center"
                : "scale-110 object-cover object-center blur-2xl"
            }
          />
        )}

        {/*
         * Two scrims, not one. The vertical one seats the panel on the page;
         * the horizontal one clears a legible field on the left for the text,
         * whatever the artwork happens to be doing there. Both are built from
         * `--background`, so the fade lands on the current theme's page colour
         * rather than on a hardcoded black that would band on the light theme.
         */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-background via-background/75 to-background/25"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-background via-background/70 to-transparent"
        />

        <div className="relative flex min-h-[17rem] items-end gap-6 p-5 sm:min-h-[20rem] sm:p-7">
          {/* The poster is the depth cue — it's the only element that casts a
              shadow onto the artwork behind it. Hidden on phones, where the
              column is too narrow to give both it and the text room. */}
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

            <h2
              id="spotlight-title"
              className="font-display mt-3 text-balance text-page sm:text-hero"
            >
              {title}
            </h2>

            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-meta text-muted-foreground">
              {score !== null && (
                <span className="inline-flex items-center gap-1 font-medium text-foreground">
                  <Star className="size-3.5 fill-current text-status-paused" />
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
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <Button size="lg" onClick={() => setAddOpen(true)}>
                <Plus />
                Add to list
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
        </div>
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
