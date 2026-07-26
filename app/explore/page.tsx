import { redirect } from "next/navigation";
import { Suspense } from "react";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { AppHeader } from "@/components/app-header";
import { ExploreHub } from "@/components/explore/explore-hub";
import { PageFrame } from "@/components/page-frame";

export const metadata = {
  title: "Explore – AniLog",
  description:
    "Discover new anime and manga. Browse top charts, seasonal releases, airing schedules, and more.",
};

export default async function ExplorePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  return (
    <div className="min-h-screen bg-background">
      <AppHeader userName={session.user.name} />
      <PageFrame>
        <Suspense>
          <ExploreHub />
        </Suspense>
      </PageFrame>
    </div>
  );
}
