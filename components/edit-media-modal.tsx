"use client";

import { RotateCcw, Star, Trash2 } from "lucide-react";
import type React from "react";
import { useState } from "react";
import { toast } from "sonner";
import type { MediaItem, MediaStatus, MediaType } from "@/actions/media";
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
import { Label } from "@/components/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { statusDisplayMap, useMediaStore } from "@/store/media-store";

interface EditMediaModalProps {
	item: MediaItem;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

function EditMediaForm({
	item,
	onOpenChange,
}: Omit<EditMediaModalProps, "open">) {
	const title = item.title;
	const mediaType: MediaType = item.type;
	const [status, setStatus] = useState<MediaStatus>(item.status);
	const [progress, setProgress] = useState(item.progress);
	const [rewatchCount, setRewatchCount] = useState(item.rewatchCount);
	const [total, setTotal] = useState(item.total || 0);
	const [rating, setRating] = useState<string>(
		item.rating != null ? String(item.rating) : "",
	);
	const coverImage = item.coverImage;
	const [notes, setNotes] = useState(item.notes || "");
	const [isSubmitting, setIsSubmitting] = useState(false);

	const { editMedia, removeMedia } = useMediaStore();

	const handleSubmit = async (e: React.FormEvent) => {
		e.preventDefault();
		setIsSubmitting(true);

		// Parse and clamp rating
		const parsedRating =
			rating.trim() === ""
				? null
				: Math.min(10, Math.max(0, parseFloat(rating)));
		if (rating.trim() !== "" && isNaN(parsedRating!)) {
			toast.error("Rating must be a number between 0 and 10");
			setIsSubmitting(false);
			return;
		}

		const result = await editMedia({
			id: item.id,
			title,
			type: mediaType,
			status,
			progress,
			rewatchCount:
				rewatchCount === item.rewatchCount ? undefined : rewatchCount,
			total: total || null,
			rating: parsedRating,
			coverImage: coverImage || null,
			notes: notes.trim() || null,
		});

		setIsSubmitting(false);

		if (result.success) {
			toast.success("Entry updated successfully!");
			onOpenChange(false);
		} else {
			toast.error(result.error || "Failed to update entry");
		}
	};

	const handleDelete = async () => {
		if (window.confirm(`Are you sure you want to delete "${item.title}"?`)) {
			setIsSubmitting(true);
			const result = await removeMedia(item.id);
			if (result.success) {
				toast.success(`Deleted "${item.title}" successfully`);
				onOpenChange(false);
			} else {
				toast.error(result.error || "Failed to delete entry");
				setIsSubmitting(false);
			}
		}
	};

	const progressLabel = mediaType === "anime" ? "Episodes" : "Chapters";
	const repeatLabel = mediaType === "anime" ? "Rewatch count" : "Reread count";
	const handleStatusChange = (nextStatus: MediaStatus) => {
		if (nextStatus === "completed" && total > 0) {
			setProgress(total);
		} else if (nextStatus === "rewatching" && status !== "rewatching") {
			setProgress(0);
		}
		setStatus(nextStatus);
	};

	return (
		<DialogContent
			className="max-h-[calc(100dvh-2rem)] overflow-x-hidden overflow-y-auto sm:max-w-[520px]"
		>
			<form onSubmit={handleSubmit} className="min-w-0">
				<DialogHeader className="min-w-0 pr-8">
					<DialogTitle className="min-w-0 overflow-hidden line-clamp-2 [overflow-wrap:anywhere]">
						Edit {item.title}
					</DialogTitle>
					<DialogDescription>
						Update your status and progress details for this entry.
					</DialogDescription>
				</DialogHeader>

				<div className="grid gap-4 py-4">
						{/* Cover Image & Info Display */}
						{coverImage && (
							<div className="flex min-w-0 gap-3 items-start rounded-lg border bg-muted/20 p-3 sm:gap-4">
								<div className="relative aspect-[2/3] w-16 overflow-hidden rounded-md border shrink-0">
									{/* eslint-disable-next-line @next/next/no-img-element */}
									<img
										src={coverImage}
										alt={title}
										className="h-full w-full object-cover"
									/>
								</div>
								<div className="min-w-0 flex-1 space-y-1">
									<div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
										{mediaType} Details
									</div>
									<div className="overflow-hidden text-sm font-semibold line-clamp-3 [overflow-wrap:anywhere]">
										{title}
									</div>
								</div>
							</div>
						)}

						{/* Status */}
						<div className="space-y-2">
							<Label htmlFor="edit-status">Status</Label>
							<Select
								items={statusDisplayMap}
								value={status}
								onValueChange={(v) => handleStatusChange(v as MediaStatus)}
								disabled={isSubmitting}
							>
								<SelectTrigger id="edit-status" className="w-full">
									<SelectValue>{statusDisplayMap[status]}</SelectValue>
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="watching">
										{statusDisplayMap.watching}
									</SelectItem>
									<SelectItem value="rewatching">
										{statusDisplayMap.rewatching}
									</SelectItem>
									<SelectItem value="completed">
										{statusDisplayMap.completed}
									</SelectItem>
									<SelectItem value="paused">
										{statusDisplayMap.paused}
									</SelectItem>
									<SelectItem value="dropped">
										{statusDisplayMap.dropped}
									</SelectItem>
									<SelectItem value="plan">{statusDisplayMap.plan}</SelectItem>
								</SelectContent>
							</Select>
						</div>

						{/* Progress */}
						<div className="space-y-2">
							<Label>{progressLabel}</Label>
							<div className="flex items-center gap-2">
								<Input
									id="edit-progress"
									type="number"
									value={progress}
									onChange={(e) => setProgress(Number(e.target.value))}
									min={0}
									max={total || undefined}
									className="flex-1"
									disabled={isSubmitting}
								/>
								<span className="text-muted-foreground">/</span>
								<Input
									id="edit-total"
									type="number"
									value={total}
									onChange={(e) => setTotal(Number(e.target.value))}
									min={0}
									placeholder="?"
									className="flex-1"
									disabled={isSubmitting}
								/>
							</div>
							</div>

							{/* Repeat count */}
							<div className="space-y-2">
								<Label
									htmlFor="edit-rewatch-count"
									className="flex items-center gap-1.5"
								>
									<RotateCcw className="size-3.5 text-muted-foreground" />
									{repeatLabel}
								</Label>
								<Input
									id="edit-rewatch-count"
									type="number"
									value={rewatchCount}
									onChange={(event) =>
										setRewatchCount(Math.max(0, Number(event.target.value)))
									}
									min={0}
									disabled={isSubmitting}
								/>
							</div>

							{/* Rating */}
						<div className="space-y-2">
							<Label
								htmlFor="edit-rating"
								className="flex items-center gap-1.5"
							>
								<Star className="size-3.5 text-neutral-500 fill-neutral-500" />
								Rating (0 – 10)
							</Label>
							<div className="flex items-center gap-2">
								<Input
									id="edit-rating"
									type="number"
									value={rating}
									onChange={(e) => setRating(e.target.value)}
									min={0}
									max={10}
									step={0.1}
									placeholder="e.g. 8.5"
									className="flex-1"
									disabled={isSubmitting}
								/>
								<span className="text-sm text-muted-foreground whitespace-nowrap">
									/ 10
								</span>
							</div>
						</div>

						{/* Notes */}
						<div className="space-y-2">
							<Label htmlFor="edit-notes">Notes</Label>
							<Textarea
								id="edit-notes"
								value={notes}
								onChange={(e) => setNotes(e.target.value)}
								className="w-full"
								placeholder="Add personal notes (optional)"
								rows={3}
								disabled={isSubmitting}
							/>
						</div>
				</div>

				<DialogFooter className="grid w-full grid-cols-1 gap-2 min-[420px]:grid-cols-[auto_1fr] min-[420px]:items-center">
						<Button
							type="button"
							variant="destructive"
							onClick={handleDelete}
							disabled={isSubmitting}
							className="w-full gap-1.5 text-xs min-[420px]:w-auto"
						>
							<Trash2 className="size-3.5" />
							Delete
						</Button>
						<div className="grid grid-cols-2 gap-2 min-[420px]:ml-auto">
							<Button
								type="button"
								variant="outline"
								onClick={() => onOpenChange(false)}
								disabled={isSubmitting}
								className="text-xs"
							>
								Cancel
							</Button>
							<Button type="submit" disabled={isSubmitting} className="text-xs">
								{isSubmitting ? "Saving..." : "Save Changes"}
							</Button>
						</div>
				</DialogFooter>
			</form>
		</DialogContent>
	);
}

export function EditMediaModal({
	item,
	open,
	onOpenChange,
}: EditMediaModalProps) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			{open ? (
				<EditMediaForm item={item} onOpenChange={onOpenChange} />
			) : null}
		</Dialog>
	);
}
