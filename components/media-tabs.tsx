"use client";

import { useEffect } from "react";
import { MediaList } from "@/components/media-list";
import { useMediaStore } from "@/store/media-store";

export function MediaTabs() {
	const { activeMediaType, fetchMedia } = useMediaStore();

	// Fetch media on initial mount
	useEffect(() => {
		fetchMedia({ type: activeMediaType });
	}, []); // eslint-disable-line react-hooks/exhaustive-deps

	return (
		<div className="w-full">
			{/* Single MediaList that reacts to activeMediaType changes */}
			<MediaList />
		</div>
	);
}
