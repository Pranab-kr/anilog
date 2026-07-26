import { HomeSkeleton } from "@/components/skeletons";

/**
 * Shown while the home route's server work starts — mainly the session lookup
 * in `page.tsx`, which runs before any rail streams. Once the shell flushes,
 * the per-rail `<Suspense>` fallbacks take over.
 */
export default function HomeLoading() {
  return <HomeSkeleton />;
}
