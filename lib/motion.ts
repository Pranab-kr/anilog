import type { Transition } from "motion/react";

/** Shared motion tokens used by nav markers and Spotlight transitions. */

/** Shared layout markers — the pill that slides between nav items. */
export const SPRING_MARKER: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 38,
  mass: 0.8,
};

/** Cubic-bézier as a Motion tuple. */
export const EASE_SOFT = [0.22, 1, 0.36, 1] as [number, number, number, number];

export const DURATION = {
  /** Content entering or leaving its own section. */
  slow: 0.36,
  /** A whole page or view arriving. */
  page: 0.5,
} as const;
