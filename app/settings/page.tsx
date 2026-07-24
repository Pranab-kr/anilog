import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { PageFrame } from "@/components/page-frame";
import { SettingsForm } from "@/components/settings-form";
import { auth } from "@/lib/auth";

export const metadata = {
	title: "Settings – AniLog",
	description:
		"Configure your AniList integration, import tools, and local library settings.",
};

export default async function SettingsPage() {
	const session = await auth.api.getSession({
		headers: await headers(),
	});

	if (!session) {
		redirect("/login");
	}

	return (
		<div className="min-h-screen bg-background">
			<AppHeader userName={session.user.name} title="Settings" />
			<PageFrame>
				<SettingsForm />
			</PageFrame>
		</div>
	);
}
