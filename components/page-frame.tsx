"use client";

import { motion, useReducedMotion } from "motion/react";
import { DURATION, EASE_SOFT } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function PageFrame({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.main
      /* Every route change pays this, and the keyboard shortcuts (g h, g a, g m,
         g e, g s) make route changes a tens-of-times-a-day move   so it has to
         be short enough to disappear. Half a second with a 10px rise was long
         enough to sit and watch, and the rise moved the whole page under a
         cursor that was already aiming at something.
         Fade only, at the fast tier: it still covers the swap without asking to
         be noticed. */
      initial={shouldReduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{
        duration: shouldReduceMotion ? 0 : DURATION.fast,
        ease: EASE_SOFT,
      }}
      className={cn(
        "container mx-auto px-3 py-6 pb-12 sm:px-5 sm:py-9",
        className,
      )}
    >
      {children}
    </motion.main>
  );
}
