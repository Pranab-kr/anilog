"use client";

import { Star } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { MediaItem } from "@/actions/media";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useMediaStore } from "@/store/media-store";

interface RateCompletionModalProps {
  item: MediaItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function RatingForm({
  item,
  onOpenChange,
}: Omit<RateCompletionModalProps, "open">) {
  const [rating, setRating] = useState(item.rating ?? 8);
  const [isSaving, setIsSaving] = useState(false);
  const editMedia = useMediaStore((state) => state.editMedia);

  const handleSave = async () => {
    setIsSaving(true);
    const result = await editMedia({
      id: item.id,
      rating: Math.min(10, Math.max(0, rating)),
    });
    setIsSaving(false);

    if (result.success) {
      toast.success(`Rated "${item.title}" ${rating.toFixed(1)}/10`);
      onOpenChange(false);
    } else {
      toast.error(result.error ?? "Failed to save rating");
    }
  };

  return (
    <DialogContent className="sm:max-w-[420px]">
      <DialogHeader className="min-w-0 pr-8">
        <div className="mb-2 flex size-9 items-center justify-center rounded-lg bg-status-paused/15 text-status-paused">
          <Star className="size-4 fill-current" />
        </div>
        <DialogTitle className="overflow-hidden line-clamp-2 [overflow-wrap:anywhere]">
          Rate {item.title}
        </DialogTitle>
        <DialogDescription>
          You completed this anime. Add a score from 0 to 10.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-5 py-2">
        <div className="flex items-end justify-between">
          <span className="text-xs font-medium text-muted-foreground">Your score</span>
          <span className="text-3xl font-semibold tabular-nums">
            {rating.toFixed(1)}
            <span className="ml-1 text-sm font-normal text-muted-foreground">/10</span>
          </span>
        </div>

        <input
          aria-label="Rating"
          type="range"
          min={0}
          max={10}
          step={0.5}
          value={rating}
          onChange={(event) => setRating(Number(event.target.value))}
          className="h-2 w-full cursor-pointer accent-primary"
          disabled={isSaving}
        />

        <div className="flex items-center gap-2">
          <Input
            type="number"
            aria-label="Numeric rating"
            min={0}
            max={10}
            step={0.5}
            value={rating}
            onChange={(event) =>
              setRating(Math.min(10, Math.max(0, Number(event.target.value))))
            }
            className="w-24"
            disabled={isSaving}
          />
          <span className="text-xs text-muted-foreground">
            Half-point scores are supported.
          </span>
        </div>
      </div>

      <DialogFooter className="grid grid-cols-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={isSaving}
        >
          Not now
        </Button>
        <Button type="button" onClick={handleSave} disabled={isSaving}>
          {isSaving ? "Saving..." : "Save rating"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

export function RateCompletionModal({
  item,
  open,
  onOpenChange,
}: RateCompletionModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? <RatingForm item={item} onOpenChange={onOpenChange} /> : null}
    </Dialog>
  );
}
