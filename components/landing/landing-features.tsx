import {
  BellRing,
  CalendarClock,
  Compass,
  Download,
  Library,
  RefreshCw,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  LandingSection,
  SectionHeading,
} from "@/components/landing/landing-section";
import { Reveal } from "@/components/landing/reveal";

const FEATURES: {
  icon: LucideIcon;
  title: string;
  description: string;
}[] = [
  {
    icon: Library,
    title: "One library, both halves",
    description:
      "Anime and manga side by side, with watching, rewatching, completed, paused, dropped and planned. Track progress, a rating, rewatch count, and your own notes.",
  },
  {
    icon: RefreshCw,
    title: "AniList, kept in step",
    description:
      "Link your account once and every edit flows back to AniList in the background. Already have a list? Import yours — or any public one — in a single pass.",
  },
  {
    icon: CalendarClock,
    title: "Never miss an episode",
    description:
      "The airing calendar shows what drops when, and each entry tells you how many episodes you're behind on the shows you're mid-way through.",
  },
  {
    icon: Compass,
    title: "Somewhere to find the next one",
    description:
      "A discovery home of what's airing soon, trending now, and coming next season, plus an explore hub for seasonal browsing, top charts, and search.",
  },
  {
    icon: BellRing,
    title: "Notifications that matter",
    description:
      "New episodes and changes to the media you follow, pulled from AniList's own feed and waiting in the header — not in your inbox.",
  },
  {
    icon: Download,
    title: "Your data stays yours",
    description:
      "Export the whole library, or your AniList collection, as JSON, CSV, or XML whenever you want. No lock-in, no export tier.",
  },
];

export function LandingFeatures() {
  return (
    <LandingSection id="features">
      <SectionHeading
        eyebrow="What you get"
        title="Everything a tracker should do, and nothing it shouldn't."
        description="No feed, no social graph, no streaks to keep alive. Just a fast, quiet record of what you're watching and reading."
      />

      <div className="mt-10 grid gap-4 sm:mt-14 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((feature, index) => (
          <Reveal
            key={feature.title}
            // Staggered by column, not by index: on a 3-up grid this walks the // delay across each row instead of cascading d...
            delay={(index % 3) * 0.08}
            className="h-full"
          >
            <div className="group h-full rounded-xl border border-border/70 bg-card/50 p-5 shadow-none transition-[background-color,border-color,box-shadow] duration-200 ease-[var(--ease-out-soft)] hover:border-primary/40 hover:bg-card hover:shadow-minimal">
              <div className="flex size-9 items-center justify-center rounded-lg border border-border/70 bg-muted/50 text-primary transition-colors group-hover:border-primary/30">
                <feature.icon className="size-4" />
              </div>
              <h3 className="font-display mt-4 text-base font-semibold">
                {feature.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {feature.description}
              </p>
            </div>
          </Reveal>
        ))}
      </div>
    </LandingSection>
  );
}
