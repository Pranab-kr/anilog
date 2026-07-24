import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { HeaderActions } from "@/components/header-actions";
import { ExploreHub } from "@/components/explore/explore-hub";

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
      {/* Shared header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md">
        <div className="container mx-auto flex h-14 items-center justify-between px-3 sm:px-4">
          {/* Logo */}
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Go to home"
          >
            <div className="size-7 sm:size-8 rounded-full bg-primary" />
            <span className="text-lg sm:text-xl font-bold tracking-tight">AniLog</span>
          </Link>

          {/* Right actions */}
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            <HeaderActions />
            <div className="hidden xl:block text-sm text-muted-foreground truncate max-w-[120px]">
              {session.user.name}
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-3 py-6 pb-10 sm:px-4 sm:py-8">
        <ExploreHub />
      </main>
    </div>
  );
}
