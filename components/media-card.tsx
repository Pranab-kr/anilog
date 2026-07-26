"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { MoreVertical, Edit2, Trash2, Plus, Minus, Loader2, Star, Radio, RotateCcw } from "lucide-react"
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
import { EditMediaModal } from "@/components/edit-media-modal"
import { RateCompletionModal } from "@/components/rate-completion-modal"
import { toast } from "sonner"
import type { MediaAiringInfo, MediaItem, MediaStatus } from "@/actions/media"
import Image from "next/image"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

interface MediaCardProps {
  item: MediaItem
  airingInfo?: MediaAiringInfo
}

const statusColors: Record<MediaStatus, string> = {
  watching: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  rewatching: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
  completed: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
  paused: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
  dropped: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
  plan: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
}

export function MediaCard({ item, airingInfo }: MediaCardProps) {
  const shouldReduceMotion = useReducedMotion()
  const updateProgress = useMediaStore((state) => state.updateProgress)
  const removeMedia = useMediaStore((state) => state.removeMedia)
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [isRatingOpen, setIsRatingOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  const {
    id,
    title,
    status,
    progress,
    rewatchCount,
    total,
    coverImage,
    type,
    anilistSyncStatus,
  } = item

  const displayTotal = total ?? airingInfo?.episodes ?? null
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
    const completesAnime =
      delta > 0 &&
      type === "anime" &&
      total !== null &&
      progress < total &&
      progress + delta >= total
    const result = await updateProgress(id, delta)
    if (!result.success && result.error) {
      toast.error(result.error)
      return
    }
    if (completesAnime) {
      setIsRatingOpen(true)
    }
  }

  const handleDelete = async () => {
    setIsDeleting(true)
    const result = await removeMedia(id)
    setIsDeleting(false)
    if (result.success) {
      toast.success(`"${title}" deleted`)
      setIsDeleteOpen(false)
    } else {
      toast.error(result.error || "Failed to delete")
    }
  }

  const repeatLabel = type === "anime" ? "rewatched" : "reread"

  return (
    <>
      <motion.article
        whileHover={shouldReduceMotion ? undefined : { y: -2 }}
        whileTap={shouldReduceMotion ? undefined : { scale: 0.995 }}
        transition={{ type: "spring", stiffness: 420, damping: 30 }}
        className="h-full"
      >
        <Card className="group h-full min-w-0 overflow-hidden border-none bg-card/40 py-0 shadow-none transition-[background-color,box-shadow] duration-300 hover:bg-card/60 hover:shadow-minimal dark:bg-card/20">
          <CardContent className="flex min-h-[168px] p-0 sm:block sm:min-h-0">
          <div className="relative w-28 shrink-0 overflow-hidden bg-muted sm:aspect-[3/4] sm:w-full">
            {coverImage ? (
              <Image
                src={coverImage}
                alt={title}
                fill
                sizes="(max-width: 639px) 112px, (min-width: 1280px) 20vw, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                <span className="text-2xl sm:text-4xl">?</span>
              </div>
            )}
            <div className="absolute top-2 left-2 right-2 flex justify-between items-start">
              <Badge className={`${statusColors[status]} max-w-[68px] truncate px-1.5 text-[9px] sm:max-w-none sm:px-2 sm:text-xs`}>
                {statusDisplayMap[status]}
              </Badge>
              <DropdownMenu>
                <DropdownMenuTrigger>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7 rounded-full bg-black/35 hover:bg-black/55 text-white backdrop-blur-sm sm:size-8"
                    title="Entry actions"
                  >
                    <MoreVertical className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => setIsEditOpen(true)} className="gap-2">
                    <Edit2 className="size-4" /> Edit Details
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setIsDeleteOpen(true)} className="gap-2 text-destructive">
                    <Trash2 className="size-4" /> Delete Item
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col p-3 sm:block sm:space-y-3 sm:p-4">
            <h3 className="min-w-0 overflow-hidden text-sm font-bold leading-tight line-clamp-2 [overflow-wrap:anywhere] sm:min-h-10 sm:text-base">
              {title}
            </h3>

            {episodesBehind !== null && (
              <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-primary">
                <Radio className="size-3 shrink-0" />
                <span>
                  {episodesBehind > 0
                    ? `${episodesBehind} ${episodesBehind === 1 ? "episode" : "episodes"} behind`
                    : "Caught up"}
                </span>
              </div>
            )}

            <div className="mt-auto space-y-2 pt-3 sm:mt-0 sm:space-y-1.5 sm:pt-0">
              <div className="flex items-end justify-between gap-2 text-xs text-muted-foreground">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center text-sm font-semibold tabular-nums text-foreground sm:text-xs sm:font-normal sm:text-muted-foreground">
                    <span className="relative inline-flex h-[1.25em] min-w-[1ch] overflow-hidden">
                      <AnimatePresence mode="popLayout" initial={false}>
                        <motion.span
                          key={progress}
                          initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={shouldReduceMotion ? undefined : { opacity: 0, y: 8 }}
                          transition={{ duration: shouldReduceMotion ? 0 : 0.16 }}
                        >
                          {progress}
                        </motion.span>
                      </AnimatePresence>
                    </span>
                    <span>&nbsp;/ {displayTotal || "?"}</span>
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
                    <div className="text-[10px] text-destructive">
                      Sync failed
                    </div>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1 sm:transition-opacity md:opacity-0 md:group-hover:opacity-100">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-full sm:size-6"
                    onClick={() => handleProgress(-1)}
                    disabled={progress <= 0}
                    title="Decrease progress"
                  >
                    <Minus className="size-3" />
                  </Button>
                  <motion.div whileTap={shouldReduceMotion ? undefined : { scale: 0.9 }}>
                    <Button
                      size="sm"
                      className="h-10 min-w-14 rounded-full px-4 text-sm font-semibold sm:size-6 sm:min-w-0 sm:px-0"
                      onClick={() => handleProgress(1)}
                      disabled={displayTotal ? progress >= displayTotal : false}
                      title="Add one to progress"
                    >
                      <Plus className="hidden size-3 sm:block" />
                      <span className="sm:hidden">+1</span>
                    </Button>
                  </motion.div>
                </div>
              </div>
              <Progress value={progressPercentage} className="h-1.5" />
              {item.rating != null && (
                <div className="flex items-center gap-1 text-xs text-yellow-500">
                  <Star className="size-3 fill-yellow-500" />
                  <span className="font-medium">{item.rating.toFixed(1)}</span>
                  <span className="text-muted-foreground">/10</span>
                </div>
              )}
            </div>
          </div>
          </CardContent>
        </Card>
      </motion.article>

      <EditMediaModal
        item={item}
        open={isEditOpen}
        onOpenChange={setIsEditOpen}
      />

      <RateCompletionModal
        item={item}
        open={isRatingOpen}
        onOpenChange={setIsRatingOpen}
      />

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
    </>
  )
}
