import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getOptionalUser } from "@/lib/auth-session";
import { AppHeader } from "@/components/app-header";
import { ExploreHub } from "@/components/explore/explore-hub";
import { PageFrame } from "@/components/page-frame";
import { AppShell } from "@/components/app-shell";

export const metadata = {
  title: "Explore – AniLog",
  description:
    "Discover new anime and manga. Browse top charts, seasonal releases, airing schedules, and more.",
};

export default async function ExplorePage() {
  const user = await getOptionalUser();
  if (!user) redirect("/login");

  return (
    <AppShell>
      <AppHeader userName={user.name} />
      <PageFrame>
        <Suspense>
          <ExploreHub />
        </Suspense>
      </PageFrame>
    </AppShell>
  );
}
