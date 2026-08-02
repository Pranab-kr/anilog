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

/** The hero wall, from live AniList trending data. */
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
    /* Full-bleed rather than AppShell. */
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
