"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { BrandMark } from "@/components/brand-mark";

export function AuthShell({ children }: { children: React.ReactNode }) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <header className="absolute inset-x-0 top-0 z-10">
        <div className="container mx-auto flex h-16 items-center px-4">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="AniLog home"
          >
            <BrandMark className="size-7" />
            <span className="font-display text-lg font-semibold">AniLog</span>
          </Link>
        </div>
      </header>

      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-[12%] hidden w-px overflow-hidden bg-border/70 lg:block"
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

      <main className="flex min-h-screen items-center justify-center px-4 pb-8 pt-20">
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: shouldReduceMotion ? 0 : 0.36 }}
          className="w-full max-w-md"
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
