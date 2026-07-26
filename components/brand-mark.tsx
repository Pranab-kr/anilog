"use client";

import { motion, useReducedMotion } from "motion/react";
import { SPRING_GENTLE } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.span
      aria-hidden="true"
      initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.86, rotate: -18 }}
      animate={{ opacity: 1, scale: 1, rotate: 0 }}
      whileHover={shouldReduceMotion ? undefined : { rotate: 14, scale: 1.04 }}
      transition={SPRING_GENTLE}
      className={cn("relative block size-8 shrink-0", className)}
    >
      <span className="absolute inset-0 rounded-full border border-primary/20 bg-primary/5" />
      <span className="absolute inset-[3px] rounded-full border-[3px] border-primary border-r-transparent" />
      <span className="absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />
    </motion.span>
  );
}
