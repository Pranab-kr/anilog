"use client";

import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

/**
 * Scroll-triggered entrance for a landing section.
 *
 * A client wrapper rather than a `motion` element per section, so the sections
 * themselves stay server components — only this shell ships to the browser and
 * the marketing copy inside it is rendered on the server.
 *
 * `once: true` matters here: re-animating on every pass turns a long marketing
 * page into a flickering one when the user scrolls back up.
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.div
      className={cn(className)}
      initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      // `amount: 0.2` fires once a fifth of the block is visible. Waiting for
      // more means tall sections start animating only after they've been read.
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration: shouldReduceMotion ? 0 : 0.5,
        delay: shouldReduceMotion ? 0 : delay,
      }}
    >
      {children}
    </motion.div>
  );
}
