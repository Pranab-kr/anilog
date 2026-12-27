"use client";

import { useEffect } from "react";
import type { MediaPage } from "@/actions/media";
import { MediaList } from "@/components/media-list";
import { isDefaultLibrary, useMediaStore } from "@/store/media-store";

export function MediaTabs({ initialPage }: { initialPage?: MediaPage }) {
	const hydrateInitialPage = useMediaStore((state) => state.hydrateInitialPage);
	const fetchMedia = useMediaStore((state) => state.fetchMedia);

	useEffect(() => {
		const state = useMediaStore.getState();

		if (initialPage && !state.hasFetched && !state.isStale && isDefaultLibrary(state)) {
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
