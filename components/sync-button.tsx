"use client";

import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAniList } from "@/hooks/use-anilist";
import { useAniListSync } from "@/hooks/use-anilist-import-job";

export function SyncButton() {
	const { connection, loading: anilistLoading } = useAniList();
	const { syncing, syncFromAniListToLibrary } = useAniListSync();

	if (anilistLoading || !connection?.connected) {
		return null;
	}

	return (
		<Button
			variant="outline"
			className="gap-1.5"
			onClick={syncFromAniListToLibrary}
			disabled={syncing}
		>
			{syncing ? (
				<Loader2 className="size-3.5 animate-spin" />
			) : (
				<RefreshCw className="size-3.5" />
			)}
			<span>Sync</span>
		</Button>
	);
}
