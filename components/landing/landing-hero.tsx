"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { CtaLink } from "@/components/landing/cta-link";

/** The traveling hairline from `AuthShell`, mirrored on both sides of the hero. */
function Scanline({ side }: { side: "left" | "right" }) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="absolute inset-y-0 hidden w-px overflow-hidden bg-border/60 lg:block"
      style={side === "left" ? { left: "10%" } : { right: "10%" }}
    >
      <motion.span
        className="absolute left-0 block h-28 w-px bg-primary"
        initial={shouldReduceMotion ? { y: "40vh" } : { y: "-7rem" }}
        animate={shouldReduceMotion ? undefined : { y: ["-7rem", "110vh"] }}
        transition={{
          duration: 6,
          ease: "linear",
          repeat: Number.POSITIVE_INFINITY,
          repeatDelay: 1.6,
          // The right rail runs offset from the left one; in sync they read as
          // a single sweep across the page rather than two independent details.
          delay: side === "right" ? 3 : 0,
        }}
      />
    </div>
  );
}

export function LandingHero({ children }: { children?: React.ReactNode }) {
  const shouldReduceMotion = useReducedMotion();

  const rise = (delay: number) => ({
    initial: shouldReduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: shouldReduceMotion ? 0 : 0.5, delay },
  });

  return (
    <section className="relative overflow-hidden">
      <Scanline side="left" />
      <Scanline side="right" />

      {/* Soft primary bloom behind the headline — pure decoration, so it sits
          under the content and never intercepts a click. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[32rem] w-[64rem] max-w-[140vw] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--primary)_16%,transparent),transparent)]"
      />

      <div className="mx-auto w-full max-w-6xl px-5 pb-10 pt-16 sm:px-8 sm:pb-14 sm:pt-24">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <motion.span
            {...rise(0)}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground"
          >
            <Sparkles className="size-3.5 text-primary" />
            Two-way AniList sync, built in
          </motion.span>

          <motion.h1
            {...rise(0.06)}
            className="font-display mt-6 text-4xl font-semibold leading-[1.05] tracking-tight text-balance sm:text-6xl"
          >
            A relaxing place to track{" "}
            <span className="text-primary">everything you watch</span> and read.
          </motion.h1>

          <motion.p
            {...rise(0.12)}
            className="mt-5 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg"
          >
            AniLog keeps your anime and manga in one calm library — progress,
            ratings, and notes — and quietly syncs it all back to AniList while
            you get on with the next episode.
          </motion.p>

          <motion.div
            {...rise(0.18)}
            className="mt-8 flex flex-col items-center gap-3 sm:flex-row"
          >
            <CtaLink href="/signup">
              Start your library
              <ArrowRight className="size-4" />
            </CtaLink>
            <CtaLink href="/login" variant="outline">
              I already have an account
            </CtaLink>
          </motion.div>

          <motion.p
            {...rise(0.24)}
            className="mt-6 text-xs text-muted-foreground"
          >
            Free · Import your existing AniList in one click · 10 themes
          </motion.p>
        </div>
      </div>

      {children}
    </section>
  );
}
