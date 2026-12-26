"use client";

import { useCallback, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { syncFromAniList } from "@/actions/anilist-import";
import { Button } from "@/components/ui/button";
import { useAniList } from "@/hooks/use-anilist";
import { useAniListJobPoller } from "@/hooks/use-anilist-import-job";
import { useMediaStore } from "@/store/media-store";

export function SyncButton() {
	const { connection, loading: anilistLoading } = useAniList();
	const { fetchMedia } = useMediaStore();
	const { pollJob, isAborted } = useAniListJobPoller();
	const [syncing, setSyncing] = useState(false);

	const syncFromAniListToLibrary = useCallback(async () => {
		if (syncing) return;

		setSyncing(true);
		const result = await syncFromAniList();

		if (result.success && result.data) {
			toast.success("AniList sync queued");
			const outcome = await pollJob(result.data.jobId);
			if (outcome.status === "aborted") return;

			if (outcome.status === "completed" && outcome.job) {
				toast.success(
					`Synced: ${outcome.job.imported} new, ${outcome.job.updated} updated`,
				);
				await fetchMedia();
			} else if (outcome.status === "failed") {
				toast.error(outcome.job?.error ?? "Sync failed");
			} else if (outcome.status === "timeout") {
				toast.warning("Sync is still running in the background");
			}
		} else {
			toast.error(result.error ?? "Sync failed");
		}

		if (!isAborted()) {
			setSyncing(false);
		}
	}, [fetchMedia, isAborted, pollJob, syncing]);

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
