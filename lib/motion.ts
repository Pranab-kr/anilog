import type { Transition } from "motion/react";

/** The app's motion vocabulary. */

/** Hover lifts, card entrances, anything that should feel weighted. */
export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 300,
  damping: 30,
  mass: 0.9,
};

/** Shared layout markers   the pill that slides between nav items, the active indicator in the mobile bar. */
export const SPRING_MARKER: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 38,
  mass: 0.8,
};

/** Press feedback. Fast enough to land inside the tap itself. */
export const SPRING_PRESS: Transition = {
  type: "spring",
  stiffness: 620,
  damping: 34,
};

/** Numbers that tick — progress counters, entry totals. */
export const SPRING_COUNTER: Transition = {
  type: "spring",
  stiffness: 500,
  damping: 40,
  mass: 0.6,
};

/** Cubic-béziers as Motion tuples. */
export const EASE_SOFT = [0.22, 1, 0.36, 1] as [number, number, number, number];
export const EASE_SNAP = [0.16, 1, 0.3, 1] as [number, number, number, number];
export const EASE_IN_OUT = [0.65, 0, 0.35, 1] as [
  number,
  number,
  number,
  number,
];

export const DURATION = {
  /** Swaps that shouldn't be perceived as motion at all. */
  fast: 0.16,
  /** The default for hovers, tints and small transitions. */
  base: 0.24,
  /** Content entering or leaving its own section. */
  slow: 0.36,
  /** A whole page or view arriving. */
  page: 0.5,
} as const;

/** The standard "rise into place" entrance, honouring reduced-motion. */
export function rise(shouldReduceMotion: boolean | null, delay = 0) {
  return {
    initial: shouldReduceMotion ? false : { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: shouldReduceMotion ? 0 : DURATION.slow,
      ease: EASE_SOFT,
      delay: shouldReduceMotion ? 0 : delay,
    },
  } as const;
}

/** Card hover/press. */
export function cardInteraction(shouldReduceMotion: boolean | null) {
  return {
    whileHover: shouldReduceMotion ? undefined : { y: -3 },
    whileTap: shouldReduceMotion ? undefined : { scale: 0.985 },
    transition: SPRING_GENTLE,
  } as const;
}
