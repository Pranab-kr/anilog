"use client";

import dynamic from "next/dynamic";

/** Code-split wrapper so the 769-line AddMediaModal is only loaded when opened. */
export const LazyAddMediaModal = dynamic(
  () => import("@/components/add-media-modal").then((m) => m.AddMediaModal),
  { ssr: false },
);
