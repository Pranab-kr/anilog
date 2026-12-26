import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { PageFrame } from "@/components/page-frame";
import { SettingsForm } from "@/components/settings-form";
import { getOptionalUser } from "@/lib/auth-session";
import { AppShell } from "@/components/app-shell";

export const metadata = {
	title: "Settings – AniLog",
	description:
		"Configure your AniList integration, import tools, and local library settings.",
};

export default async function SettingsPage() {
	const user = await getOptionalUser();

	if (!user) {
		redirect("/login");
	}

	return (
		<AppShell>
			<AppHeader userName={user.name} title="Settings" />
			<PageFrame>
				<SettingsForm />
			</PageFrame>
		</AppShell>
	);
}
