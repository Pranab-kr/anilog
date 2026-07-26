import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { PageFrame } from "@/components/page-frame";
import { ContinueRail } from "@/components/home/continue-rail";
import {
  AiringSoonRail,
  NewAnimeRail,
  NewMangaRail,
  NextSeasonRail,
  SpotlightSection,
  ThisSeasonRail,
  TrendingAnimeRail,
  TrendingMangaRail,
  nextSeasonOf,
  seasonOf,
} from "@/components/home/rails";
import { MediaRailSkeleton, SpotlightSkeleton } from "@/components/skeletons";
import { auth } from "@/lib/auth";
import { getMediaPage } from "@/actions/media";
import { AppShell } from "@/components/app-shell";

export const metadata = {
  title: "Home – AniLog",
  description:
    "What's airing soon, trending now, and coming next season — plus your own in-progress list.",
};

/** The user's own in-progress entries — local DB, so fast, but still streamed. */
async function ContinueSection() {
  const watching = await getMediaPage({
    type: "anime",
    status: "watching",
    sort: "updatedAt",
    pageSize: 20,
  });
  return <ContinueRail items={watching.data?.items ?? []} />;
}

export default async function HomePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const now = new Date();
  const currentSeason = seasonOf(now);
  const currentYear = now.getFullYear();
  const next = nextSeasonOf(now);

  // Each rail is its own Suspense boundary so Next streams them independently:
  // the header and page frame paint at once, and rails fill in as their AniList
  // calls resolve rather than all eight blocking on the slowest.
  return (
    <AppShell>
      <AppHeader userName={session.user.name} />
      <PageFrame>
        {/*
         * Three movements, not one list.
         *
         * The page used to be eight `space-y-8` rails in a row, which gave a
         * returning user no way to tell "what I'm watching" from "what exists"
         * without reading every heading. Now: the spotlight opens, the user's
         * own shelf follows, and a single rule hands off to the catalog. The
         * rule is the only one on the page — it means something precisely
         * because it isn't repeated between every rail.
         */}
        <div className="space-y-10 sm:space-y-12">
          <Suspense fallback={<SpotlightSkeleton />}>
            <SpotlightSection />
          </Suspense>

          <Suspense fallback={<MediaRailSkeleton />}>
            <ContinueSection />
          </Suspense>

          <hr className="border-hairline" />

          <div className="space-y-10 sm:space-y-12">
            <Suspense fallback={<MediaRailSkeleton />}>
              <AiringSoonRail />
            </Suspense>

            <Suspense fallback={<MediaRailSkeleton />}>
              <ThisSeasonRail season={currentSeason} year={currentYear} />
            </Suspense>

            <Suspense fallback={<MediaRailSkeleton />}>
              <TrendingAnimeRail />
            </Suspense>

            <Suspense fallback={<MediaRailSkeleton />}>
              <NextSeasonRail season={next.season} year={next.year} />
            </Suspense>

            <Suspense fallback={<MediaRailSkeleton />}>
              <TrendingMangaRail />
            </Suspense>

            <Suspense fallback={<MediaRailSkeleton />}>
              <NewAnimeRail />
            </Suspense>

            <Suspense fallback={<MediaRailSkeleton />}>
              <NewMangaRail />
            </Suspense>
          </div>
        </div>
      </PageFrame>
    </AppShell>
  );
}
