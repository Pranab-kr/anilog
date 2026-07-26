import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { AppHeader } from "@/components/app-header";
import { LandingPage } from "@/components/landing/landing-page";
import { MediaTabs } from "@/components/media-tabs";
import { PageFrame } from "@/components/page-frame";
import { AppShell } from "@/components/app-shell";

/**
 * `/` serves two audiences off one session check.
 *
 * Signed in, it's the library. Signed out, it's the marketing landing page —
 * rendered here rather than redirected to, so a first-time visitor lands on
 * something that explains the app instead of a bare login form, and the URL they
 * were given is the URL they stay on.
 *
 * The other authenticated routes (/home, /explore, /settings) still redirect to
 * /login: those are destinations you reach from inside the app, so a logged-out
 * hit on them is a session that expired, and a login form is the right answer.
 */
export default async function mainPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return <LandingPage />;
  }

  return (
    <AppShell>
      <AppHeader userName={session.user.name} />
      <PageFrame>
        <MediaTabs />
      </PageFrame>
    </AppShell>
  );
}
