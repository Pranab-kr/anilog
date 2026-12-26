import { getOptionalUser } from "@/lib/auth-session";
import { getMediaPage } from "@/actions/media";
import { AppHeader } from "@/components/app-header";
import { LandingPage } from "@/components/landing/landing-page";
import { MediaTabs } from "@/components/media-tabs";
import { PageFrame } from "@/components/page-frame";
import { AppShell } from "@/components/app-shell";

/** / serves two audiences off one memoized session check. */
export default async function mainPage() {
  const user = await getOptionalUser();

  if (!user) {
    return <LandingPage />;
  }

  const initialResult = await getMediaPage({
    type: "anime",
    page: 1,
    pageSize: 24,
    sort: "updatedAt",
  });

  return (
    <AppShell>
      <AppHeader userName={user.name} />
      <PageFrame>
        <MediaTabs initialPage={initialResult.success ? initialResult.data : undefined} />
      </PageFrame>
    </AppShell>
  );
}
