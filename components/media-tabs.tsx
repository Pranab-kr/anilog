"use client";

import { useEffect } from "react";
import type { MediaPage } from "@/actions/media";
import { MediaList } from "@/components/media-list";
import { useMediaStore } from "@/store/media-store";

export function MediaTabs({ initialPage }: { initialPage?: MediaPage }) {
	const hydrateInitialPage = useMediaStore((state) => state.hydrateInitialPage);
	const fetchMedia = useMediaStore((state) => state.fetchMedia);

	useEffect(() => {
		const state = useMediaStore.getState();
		const isDefaultView =
			state.activeMediaType === "anime" &&
			state.activeFilter === "All" &&
			state.searchQuery === "" &&
			state.page === 1 &&
			state.activeSort === "updatedAt";

		if (initialPage && !state.hasFetched && isDefaultView) {
			hydrateInitialPage(initialPage);
			return;
		}

		if (!state.hasFetched || state.isStale) {
			void fetchMedia({
				type: state.activeMediaType,
				background: state.media.length > 0,
			});
		}
	}, [fetchMedia, hydrateInitialPage, initialPage]);

	return (
		<div className="w-full">
			<MediaList initialPage={initialPage} />
		</div>
	);
}
