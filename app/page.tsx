import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { AppHeader } from "@/components/app-header";
import { MediaTabs } from "@/components/media-tabs";
import { PageFrame } from "@/components/page-frame";
import { AppShell } from "@/components/app-shell";

export default async function mainPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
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
