import { Suspense } from "react";
import { getTrendingMedia } from "@/actions/explore";
import {
  CoverWall,
  CoverWallSkeleton,
  toCoverTiles,
} from "@/components/landing/cover-wall";
import { LandingFeatures } from "@/components/landing/landing-features";
import { LandingHeader } from "@/components/landing/landing-header";
import { LandingHero } from "@/components/landing/landing-hero";
import { LandingOutro } from "@/components/landing/landing-outro";
import { LandingShortcuts } from "@/components/landing/landing-shortcuts";
import { LandingSync } from "@/components/landing/landing-sync";
import { LandingThemes } from "@/components/landing/landing-themes";

/**
 * The hero wall, from live AniList trending data.
 *
 * Its own async component behind `Suspense` — same pattern as the home rails —
 * so the headline and both CTAs paint immediately and the covers fill in when
 * AniList answers. The one thing a landing page must never do is make a visitor
 * wait on a third-party API before it can show them a sign-up button.
 *
 * Failure is silent by design: the explore actions return `{success, data}`
 * instead of throwing, and `CoverWall` renders nothing for an empty list, so a
 * rate-limited AniList costs the decoration and nothing else.
 */
async function LiveCoverWall() {
  const [anime, manga] = await Promise.all([
    getTrendingMedia("ANIME", 1, 20),
    getTrendingMedia("MANGA", 1, 20),
  ]);

  return (
    <CoverWall
      topRow={toCoverTiles(anime.data ?? [])}
      bottomRow={toCoverTiles(manga.data ?? [])}
    />
  );
}

export function LandingPage() {
  return (
    /*
     * Full-bleed rather than `AppShell`. That shell clamps to an 80rem sheet and
     * mounts `MobileNav`, whose tabs all point at authenticated routes — every
     * one of them would bounce a logged-out visitor to /login.
     */
    <div className="min-h-screen bg-background text-foreground">
      <LandingHeader />

      <main>
        <LandingHero>
          <Suspense fallback={<CoverWallSkeleton />}>
            <LiveCoverWall />
          </Suspense>
        </LandingHero>

        <LandingFeatures />
        <LandingSync />
        <LandingThemes />
        <LandingShortcuts />
        <LandingOutro />
      </main>
    </div>
  );
}
