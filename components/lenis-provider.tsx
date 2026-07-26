"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Lenis from "lenis";

const LenisContext = createContext<Lenis | null>(null);

export const useLenis = () => useContext(LenisContext);

/**
 * Smooth vertical scrolling.
 *
 * Held in state rather than a ref so consumers actually re-render once the
 * instance exists — a ref would leave `useLenis()` returning null forever,
 * since assigning to `ref.current` doesn't trigger a render.
 *
 * Disabled entirely under `prefers-reduced-motion`: hijacking the scroll and
 * animating it is exactly what that setting asks us not to do, and smooth
 * scrolling is a known motion-sickness trigger.
 */
export function LenisProvider({ children }: { children: React.ReactNode }) {
  const [lenis, setLenis] = useState<Lenis | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const instance = new Lenis({
      duration: 0.8,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      touchMultiplier: 2,
      // Native touch scrolling on mobile. Lenis-driven touch fights the
      // browser's own momentum and makes the app feel laggy on phones.
      syncTouch: false,
    });

    let frame = requestAnimationFrame(function raf(time: number) {
      instance.raf(time);
      frame = requestAnimationFrame(raf);
    });

    setLenis(instance);

    return () => {
      // Cancel the loop before destroying — otherwise the next queued frame
      // calls raf() on a destroyed instance.
      cancelAnimationFrame(frame);
      instance.destroy();
      setLenis(null);
    };
  }, []);

  return (
    <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>
  );
}
