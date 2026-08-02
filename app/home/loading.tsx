import { AppShell } from "@/components/app-shell";
import { HomeSkeleton } from "@/components/skeletons";

/** Shown while the home route's server work starts   mainly the session lookup in page.tsx, which runs before any rail. */
export default function HomeLoading() {
  return (
    <AppShell>
      <HomeSkeleton />
    </AppShell>
  );
}
