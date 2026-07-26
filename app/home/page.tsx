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
  ThisSeasonRail,
  TrendingAnimeRail,
  TrendingMangaRail,
  nextSeasonOf,
  seasonOf,
} from "@/components/home/rails";
import { MediaRailSkeleton } from "@/components/skeletons";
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
        <div className="space-y-8">
          <Suspense fallback={<MediaRailSkeleton />}>
            <ContinueSection />
          </Suspense>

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
      </PageFrame>
    </AppShell>
  );
}
