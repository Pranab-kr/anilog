"use client"

import { memo, useState } from "react"
import dynamic from "next/dynamic"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Check, MoreVertical, Edit2, Trash2, Plus, Minus, Loader2, Star, Radio, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogMedia,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"
import { useMediaStore, statusDisplayMap } from "@/store/media-store"
import { toast } from "sonner"
import type { MediaAiringInfo, MediaItem } from "@/actions/media"
import Image from "next/image"
import { progressTotal } from "@/lib/media-progress"

const LazyEditMediaModal = dynamic(
  () => import("@/components/edit-media-modal").then((m) => m.EditMediaModal),
  { ssr: false },
)

interface MediaCardProps {
  item: MediaItem
  airingInfo?: MediaAiringInfo
  loadingTotal?: boolean
}

export const MediaCard = memo(function MediaCard({ item, airingInfo, loadingTotal }: MediaCardProps) {
  const updateProgress = useMediaStore((state) => state.updateProgress)
  const removeMedia = useMediaStore((state) => state.removeMedia)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const {
    id,
    title,
    status,
    progress,
    rewatchCount,
    coverImage,
    type,
    anilistSyncStatus,
  } = item

  const displayTotal = progressTotal(item, airingInfo?.episodes)
  // Allow a title already stuck at its total to finish without another episode.
  const canFinish =
    type === "anime" &&
    progress === displayTotal &&
    (status === "watching" || status === "rewatching")
  const progressPercentage = displayTotal
    ? Math.min(100, (progress / displayTotal) * 100)
    : 0
  const latestAiredEpisode = airingInfo?.nextEpisode
    ? airingInfo.nextEpisode - 1
    : null
  const episodesBehind =
    airingInfo?.status === "RELEASING" && latestAiredEpisode !== null
      ? Math.max(0, latestAiredEpisode - progress)
      : null

  const handleProgress = async (delta: number) => {
    const result = await updateProgress(id, delta, displayTotal ?? undefined)
    if (!result.success) toast.error(result.error || "Failed to update progress", { id: `progress-${id}` })
  }

  const handleDelete = async () => {
    setIsDeleting(true)
    const result = await removeMedia(id)
    setIsDeleting(false)
    if (result.success) {
      if (result.warning) toast.warning(result.warning)
      else toast.success(`"${title}" deleted`)
      setIsDeleteOpen(false)
    } else {
      toast.error(result.error || "Failed to delete")
    }
  }

  const repeatLabel = type === "anime" ? "rewatched" : "reread"

  return (
    <>
      <article className="h-full transition-[scale] duration-150 ease-[var(--ease-out-soft)] active:scale-[0.99] motion-reduce:active:scale-100">
        <Card className="group h-full min-w-0 gap-0 border-none bg-card/60 py-0 hover:shadow-lift dark:bg-card/30">
          <CardContent className="flex min-h-[168px] p-0 sm:block sm:min-h-0">
            <div className="relative w-28 shrink-0 overflow-hidden bg-muted sm:aspect-[3/4] sm:w-full">
              {coverImage ? (
                <Image
                  src={coverImage}
                  alt={title}
                  fill
                  sizes="(max-width: 639px) 112px, (min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                  decoding="async"
                  unoptimized
                  className="object-cover transition-transform duration-[400ms] ease-[var(--ease-out-soft)] group-hover:scale-[1.03] group-hover:transform-gpu"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                  <span className="text-2xl sm:text-4xl">?</span>
                </div>
              )}
              <div className="absolute top-2 left-2 right-2 flex justify-between items-start">
                <Badge
                  variant="status"
                  data-status={status}
                  className="max-w-[72px] truncate px-1.5 sm:max-w-none sm:px-2"
                >
                  {statusDisplayMap[status]}
                </Badge>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 rounded-full bg-black/50 text-white hover:bg-black/70 sm:size-8"
                        title="Entry actions"
                        aria-label={`Actions for ${title}`}
                      />
                    }
                  >
                    <MoreVertical className="size-4" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem disabled={loadingTotal} onClick={() => setIsEditOpen(true)} className="gap-2">
                      <Edit2 className="size-4" /> Edit Details
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setIsDeleteOpen(true)} className="gap-2 text-destructive">
                      <Trash2 className="size-4" /> Delete Item
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
            <div className="flex min-w-0 flex-1 flex-col p-3 sm:block sm:space-y-3 sm:p-3.5">
              <h3 className="min-w-0 overflow-hidden text-body font-semibold leading-tight line-clamp-2 [overflow-wrap:anywhere] sm:min-h-10">
                {title}
              </h3>

              {episodesBehind !== null && (
                <div className="mt-2 flex items-center gap-1.5 text-micro font-medium text-status-watching">
                  <Radio className="size-3 shrink-0" />
                  <span>
                    {episodesBehind > 0
                      ? `${episodesBehind} ${episodesBehind === 1 ? "episode" : "episodes"} behind`
                      : "Caught up"}
                  </span>
                </div>
              )}

              <div className="mt-auto space-y-2 pt-3 sm:mt-0 sm:space-y-2 sm:pt-0">
                <div className="flex items-end justify-between gap-2 text-meta text-muted-foreground">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-baseline font-semibold tabular-nums text-foreground">
                      <span>{progress}</span>
                      <span className="font-normal text-muted-foreground">
                        &nbsp;/ {displayTotal || "?"}
                      </span>
                    </div>
                    {rewatchCount > 0 && (
                      <div className="flex items-center gap-1 text-[10px]">
                        <RotateCcw className="size-3" />
                        <span>{repeatLabel} {rewatchCount}x</span>
                      </div>
                    )}
                    {anilistSyncStatus === "pending" || anilistSyncStatus === "syncing" ? (
                      <div className="text-[10px] text-muted-foreground">
                        Syncing
                      </div>
                    ) : null}
                    {anilistSyncStatus === "failed" ? (
                      <div className="text-[10px] text-destructive" title={item.anilistSyncError ?? undefined}>
                        Sync failed
                      </div>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1 sm:transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 rounded-full sm:size-7"
                      onClick={() => handleProgress(-1)}
                      disabled={progress <= 0}
                      title="Decrease progress"
                      aria-label={`Decrease progress for ${title}`}
                    >
                      <Minus className="size-3" />
                    </Button>
                    <Button
                      size="sm"
                      className="h-10 min-w-14 rounded-full px-4 text-sm font-semibold active:scale-90 sm:size-7 sm:min-w-0 sm:px-0"
                      onClick={() => handleProgress(canFinish ? 0 : 1)}
                      disabled={loadingTotal || (!canFinish && displayTotal !== null && progress >= displayTotal)}
                      title={canFinish ? "Mark completed" : "Add one to progress"}
                      aria-label={canFinish ? `Mark ${title} completed` : `Add one to progress for ${title}`}
                    >
                      {loadingTotal ? <Loader2 className="size-4 animate-spin" /> : canFinish ? <Check className="size-4" /> : (
                        <>
                          <Plus className="hidden size-3 sm:block" />
                          <span className="sm:hidden">+1</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
                <Progress
                  aria-label={`Progress for ${title}`}
                  aria-valuetext={displayTotal ? `${progress} of ${displayTotal}` : String(progress)}
                  value={progressPercentage}
                  className="h-1.5"
                />
                {item.rating != null && (
                  <div className="flex items-center gap-1 text-meta text-status-paused">
                    <Star className="size-3 fill-current" />
                    <span className="font-medium tabular-nums">{item.rating.toFixed(1)}</span>
                    <span className="text-muted-foreground">/10</span>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </article>

      {isEditOpen && (
        <LazyEditMediaModal
          item={{ ...item, total: displayTotal }}
          open={isEditOpen}
          onOpenChange={setIsEditOpen}
        />
      )}

      {isDeleteOpen && (
        <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogMedia className="bg-destructive/10">
                <Trash2 className="size-4 text-destructive" />
              </AlertDialogMedia>
              <AlertDialogTitle>Delete &quot;{title}&quot;?</AlertDialogTitle>
              <AlertDialogDescription>
                This action cannot be undone. This will permanently delete this entry from your list.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={handleDelete}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="size-4 mr-2 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  "Delete"
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </>
  )
})
