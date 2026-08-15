import { Gauge, Keyboard, Smartphone } from "lucide-react";
import {
  LandingSection,
  SectionHeading,
} from "@/components/landing/landing-section";
import { Reveal } from "@/components/landing/reveal";
import { Kbd, KbdGroup } from "@/components/ui/kbd";

/** Mirrors `components/keyboard-shortcuts-dialog.tsx` — the in-app reference. */
const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["⌘", "K"], label: "Search and add media" },
  { keys: ["/"], label: "Focus the page search" },
  { keys: ["G", "H"], label: "Go to home" },
  { keys: ["G", "A"], label: "Go to anime" },
  { keys: ["G", "M"], label: "Go to manga" },
  { keys: ["G", "E"], label: "Go to explore" },
  { keys: ["G", "S"], label: "Go to settings" },
  { keys: ["?"], label: "Show every shortcut" },
];

const TRAITS: { icon: typeof Keyboard; title: string; body: string }[] = [
  {
    icon: Gauge,
    title: "Quick to load",
    body: "Rails stream in as they resolve, so the page is usable before the slowest one arrives.",
  },
  {
    icon: Smartphone,
    title: "Real on mobile",
    body: "A thumb-reach bottom bar and touch targets that were sized for fingers, not cursors.",
  },
];

export function LandingShortcuts() {
  return (
    <LandingSection id="keyboard">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-start lg:gap-16">
        <div>
          <SectionHeading
            eyebrow="Built to get out of the way"
            title="Logging an episode should take a second, not a page load."
            description="Updating progress is a single click on the card. Everything else is a keystroke away — and if you'd rather not learn any of them, nothing here needs a keyboard."
          />

          <div className="mt-8 space-y-5">
            {TRAITS.map((trait, index) => (
              <Reveal key={trait.title} delay={index * 0.08}>
                <div className="flex gap-3">
                  <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/50 text-primary">
                    <trait.icon className="size-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">{trait.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {trait.body}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>

        <Reveal delay={0.1}>
          <div className="rounded-xl border border-border/70 bg-card/50 p-2 shadow-none transition-shadow duration-200 ease-[var(--ease-out-soft)] hover:shadow-minimal">
            <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
              <Keyboard className="size-3.5 text-primary" />
              Shortcuts
            </div>
            <ul className="divide-y divide-border/60">
              {SHORTCUTS.map((shortcut) => (
                <li
                  key={shortcut.label}
                  className="flex items-center justify-between gap-4 px-3 py-2.5"
                >
                  <span className="text-sm text-muted-foreground">
                    {shortcut.label}
                  </span>
                  <KbdGroup>
                    {shortcut.keys.map((key) => (
                      <Kbd key={key}>{key}</Kbd>
                    ))}
                  </KbdGroup>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </div>
    </LandingSection>
  );
}
