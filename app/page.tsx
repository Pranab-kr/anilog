import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { AppHeader } from "@/components/app-header";
import { MediaTabs } from "@/components/media-tabs";
import { PageFrame } from "@/components/page-frame";

export default async function mainPage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader userName={session.user.name} />
      <PageFrame>
        <MediaTabs />
      </PageFrame>
    </div>
  );
}
