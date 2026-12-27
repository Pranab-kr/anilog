"use client";

import dynamic from "next/dynamic";

export const LazyAddMediaModal = dynamic(
  () => import("@/components/add-media-modal").then((m) => m.AddMediaModal),
  { ssr: false },
);
