import { ArrowRight, Check } from "lucide-react";
import {
  LandingSection,
  SectionHeading,
} from "@/components/landing/landing-section";
import { Reveal } from "@/components/landing/reveal";

const STEPS: { step: string; title: string; body: string }[] = [
  {
    step: "01",
    title: "Link AniList",
    body: "One OAuth hop from settings. AniList stays a linked account, not a login — you still sign in with email or Google.",
  },
  {
    step: "02",
    title: "Bring your list over",
    body: "Import your collection, or any public list, in one go. It runs as a background job, so you can close the tab.",
  },
  {
    step: "03",
    title: "Track here, it lands there",
    body: "Progress bumps, status changes and deletions sync back automatically — batched and rate-limit aware, so nothing is dropped.",
  },
];

export function LandingSync() {
  return (
    <LandingSection id="sync">
      <SectionHeading
        eyebrow="AniList sync"
        title="Keep the list you already have."
        description="Switching trackers usually means abandoning years of history. Here it means pointing AniLog at it."
      />

      <ol className="mt-10 grid gap-4 sm:mt-14 sm:grid-cols-3">
        {STEPS.map((entry, index) => (
          <Reveal key={entry.step} delay={index * 0.08} className="h-full">
            <li className="relative h-full rounded-xl border border-border/70 bg-card/50 p-5 shadow-none transition-shadow duration-200 ease-[var(--ease-out-soft)] hover:shadow-minimal">
              <span className="font-mono text-xs tracking-[0.2em] text-primary">
                {entry.step}
              </span>
              <h3 className="font-display mt-3 text-base font-semibold">
                {entry.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {entry.body}
              </p>
              {/* Connector between steps — desktop only, where they sit in a row. */}
              {index < STEPS.length - 1 && (
                <ArrowRight
                  aria-hidden="true"
                  className="absolute -right-3 top-1/2 hidden size-4 -translate-y-1/2 text-border sm:block"
                />
              )}
            </li>
          </Reveal>
        ))}
      </ol>

      <Reveal delay={0.24}>
        <p className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          {[
            "Two-way, not one-time",
            "Disconnect any time",
            "Export as JSON, CSV or XML",
          ].map((claim) => (
            <span key={claim} className="inline-flex items-center gap-1.5">
              <Check className="size-3.5 text-primary" />
              {claim}
            </span>
          ))}
        </p>
      </Reveal>
    </LandingSection>
  );
}
