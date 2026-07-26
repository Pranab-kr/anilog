"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { BrandMark } from "@/components/brand-mark";

const HIGHLIGHTS: { title: string; body: string }[] = [
  {
    title: "Two-way AniList sync",
    body: "Track it here and it lands on AniList — and import the list you already have in one pass.",
  },
  {
    title: "Know what's airing",
    body: "A calendar of what drops when, and how many episodes you're behind on each show.",
  },
  {
    title: "Yours to take",
    body: "Export the whole library as JSON, CSV, or XML whenever you want.",
  },
];

/**
 * Two-panel auth layout: pitch on the left, form on the right.
 *
 * The previous version centred a card on an otherwise empty page and ran a
 * full-height hairline down `left-[12%]`. That rule was positioned against the
 * viewport while the brand lock-up sat in an absolutely-positioned header at the
 * same height, so at most widths it struck straight through the "AniLog"
 * wordmark. Here the rule *is* the divider between the two panels and the
 * wordmark lives inside the left one, so they cannot collide at any width — and
 * below `lg` there is no divider to collide with.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  const shouldReduceMotion = useReducedMotion();

  const brand = (
    <>
      <BrandMark className="size-7" />
      <span className="font-display text-lg font-semibold tracking-tight">
        AniLog
      </span>
    </>
  );

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[1.1fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-32 top-0 size-[36rem] rounded-full bg-primary/10 blur-[120px]"
        />

        {/* The divider, and the travelling dash that rides it. */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-px overflow-hidden bg-border/70"
        >
          <motion.span
            className="absolute left-0 block h-24 w-px bg-primary"
            initial={shouldReduceMotion ? { y: "44vh" } : { y: "-6rem" }}
            animate={shouldReduceMotion ? undefined : { y: ["-6rem", "110vh"] }}
            transition={{
              duration: 5.5,
              ease: "linear",
              repeat: Number.POSITIVE_INFINITY,
              repeatDelay: 1.4,
            }}
          />
        </div>

        <Link
          href="/"
          className="relative flex w-fit items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="AniLog home"
        >
          {brand}
        </Link>

        <div className="relative max-w-md">
          <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight text-balance xl:text-4xl">
            A relaxing place to track everything you watch and read.
          </h2>

          <ul className="mt-8 space-y-5">
            {HIGHLIGHTS.map((item) => (
              <li key={item.title} className="flex gap-3">
                <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-primary/30 bg-primary/10 text-primary">
                  <Check className="size-3" />
                </span>
                <div>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-muted-foreground">
          Catalog data from AniList. Free, and no ads.
        </p>
      </aside>

      <main className="flex min-h-screen flex-col px-5 py-8 sm:px-8 lg:min-h-0 lg:justify-center">
        {/* The left panel carries the brand from `lg` up; below it, this does. */}
        <Link
          href="/"
          className="flex w-fit items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
          aria-label="AniLog home"
        >
          {brand}
        </Link>

        <div className="flex flex-1 items-center justify-center py-10 lg:flex-none lg:py-0">
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.36 }}
            className="w-full max-w-sm"
          >
            {children}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
