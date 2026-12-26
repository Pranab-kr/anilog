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
  const item = useMediaStore((state) => state.ratingItem)
  const setRatingItem = useMediaStore((state) => state.setRatingItem)
  if (!item) return null

  return (
    <LazyRateCompletionModal
      key={item.id}
      item={item}
      open
      onOpenChange={(open) => {
        if (!open) setRatingItem(null)
      }}
    />
  )
}
