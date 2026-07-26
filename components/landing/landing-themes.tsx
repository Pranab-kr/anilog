"use client";

import { useSyncExternalStore } from "react";
import { Check } from "lucide-react";
import { useTheme } from "next-themes";
import {
  LandingSection,
  SectionHeading,
} from "@/components/landing/landing-section";
import { Reveal } from "@/components/landing/reveal";
import { cn } from "@/lib/utils";

/**
 * `id` doubles as the CSS class each theme is defined under in `globals.css`,
 * which is what lets a preview tile paint itself in a theme it isn't running:
 * put the class on a wrapper and every `--background`/`--card`/`--primary`
 * inside resolves to that theme's value. No palette is duplicated in JS, so
 * these can never drift from the stylesheet.
 */
/** Never resubscribes — "have we hydrated" changes exactly once, at hydration. */
const noopSubscribe = () => () => {};

const THEMES: { id: string; name: string }[] = [
  { id: "dark", name: "Dark" },
  { id: "light", name: "Light" },
  { id: "catppuccin", name: "Catppuccin" },
  { id: "tokyo-night", name: "Tokyo Night" },
  { id: "dracula", name: "Dracula" },
  { id: "nord", name: "Nord" },
  { id: "kanagawa", name: "Kanagawa" },
  { id: "rose-pine", name: "Rosé Pine" },
  { id: "everforest", name: "Everforest" },
  { id: "gruvbox", name: "Gruvbox" },
];

/** A miniature of the library UI, painted in one theme's variables. */
function ThemePreview() {
  return (
    <div className="flex h-24 flex-col gap-2 bg-background p-3">
      <div className="flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-primary" />
        <span className="h-1.5 w-10 rounded-full bg-foreground/70" />
        <span className="ml-auto h-1.5 w-5 rounded-full bg-muted-foreground/50" />
      </div>
      <div className="flex flex-1 gap-1.5">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="flex flex-1 flex-col justify-end rounded-sm border border-border bg-card p-1"
          >
            <span className="h-1 w-full rounded-full bg-muted-foreground/40" />
            <span className="mt-1 h-1 rounded-full bg-primary" style={{ width: `${40 + index * 25}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function LandingThemes() {
  const { theme, setTheme } = useTheme();

  /*
   * The active theme is only known on the client — the server has no idea which
   * one this visitor picked, and next-themes reads it from localStorage. Marking
   * a tile before hydration would render the server's guess and then correct
   * itself, so selection is withheld for exactly one paint.
   *
   * `useSyncExternalStore` rather than a `setState` in an effect: it gives the
   * server snapshot (false) and the client snapshot (true) without a second
   * render pass, which is what the "no setState in an effect" rule is asking for.
   */
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

  return (
    <LandingSection id="themes">
      <SectionHeading
        eyebrow="Make it yours"
        title="Ten themes. Try one right now."
        description="Every theme is a full palette, not a hue slider — Catppuccin, Tokyo Night, Gruvbox and the rest, straight from the editor themes you already use. Tap one and the whole page changes with you."
      />

      <div className="mt-10 grid grid-cols-2 gap-3 sm:mt-14 sm:grid-cols-3 lg:grid-cols-5">
        {THEMES.map((entry, index) => {
          const isActive = hydrated && theme === entry.id;

          return (
            <Reveal key={entry.id} delay={(index % 5) * 0.05}>
              <button
                type="button"
                onClick={() => setTheme(entry.id)}
                aria-pressed={isActive}
                className={cn(
                  "group w-full cursor-pointer overflow-hidden rounded-xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                  isActive
                    ? "border-primary ring-1 ring-primary"
                    : "border-border/70 hover:border-primary/40",
                )}
              >
                {/*
                  The theme's own class scopes its variables to this subtree —
                  the tile shows the real palette without switching the page.
                */}
                <div className={entry.id}>
                  <ThemePreview />
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-card/50 px-3 py-2">
                  <span className="truncate text-xs font-medium">
                    {entry.name}
                  </span>
                  {isActive && (
                    <Check className="size-3.5 shrink-0 text-primary" />
                  )}
                </div>
              </button>
            </Reveal>
          );
        })}
      </div>
    </LandingSection>
  );
}
