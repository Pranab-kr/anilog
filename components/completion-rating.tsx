"use client"

import dynamic from "next/dynamic"
import { useMediaStore } from "@/store/media-store"

const LazyRateCompletionModal = dynamic(
  () =>
    import("@/components/rate-completion-modal").then(
      (m) => m.RateCompletionModal,
    ),
  { ssr: false },
)

// The completed card may disappear from a filtered list or the home rail.
export function CompletionRating() {
  const item = useMediaStore((state) => state.ratingQueue[0])
  const dismissRating = useMediaStore((state) => state.dismissRating)
  if (!item) return null

  return (
    <LazyRateCompletionModal
      key={item.id}
      item={item}
      open
      onOpenChange={(open) => {
        if (!open) dismissRating(item.id)
      }}
    />
  )
}
