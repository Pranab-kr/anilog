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
      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: shouldReduceMotion ? 0 : DURATION.page,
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
