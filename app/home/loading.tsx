import { AppShell } from "@/components/app-shell";
import { HomeSkeleton } from "@/components/skeletons";

/**
 * Shown while the home route's server work starts — mainly the session lookup
 * in `page.tsx`, which runs before any rail streams. Once the shell flushes,
 * the per-rail `<Suspense>` fallbacks take over.
 *
 * Wrapped in AppShell so the contained layout is present from the first frame;
 * without it the sheet would pop in once the real page rendered.
 */
export default function HomeLoading() {
  return (
    <AppShell>
      <HomeSkeleton />
    </AppShell>
  );
}
