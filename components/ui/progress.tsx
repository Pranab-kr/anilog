"use client"

import { Progress as ProgressPrimitive } from "@base-ui/react/progress"

import { cn } from "@/lib/utils"

function Progress({
  className,
  children,
  value,
  min = 0,
  max = 100,
  ...props
}: ProgressPrimitive.Root.Props) {
  /* Base UI drives the indicator by writing an inline `width: n%`. Animating
     width is a layout+paint job on every frame; the indicator is instead handed
     the fraction so it can run the same movement on the compositor. Left null
     while indeterminate so the primitive's own styling is untouched. */
  const fraction =
    typeof value === "number" && Number.isFinite(value) && max > min
      ? Math.min(1, Math.max(0, (value - min) / (max - min)))
      : null

  return (
    <ProgressPrimitive.Root
      value={value}
      min={min}
      max={max}
      data-slot="progress"
      className={cn("flex flex-wrap gap-3", className)}
      {...props}
    >
      {children}
      <ProgressTrack>
        <ProgressIndicator fraction={fraction} />
      </ProgressTrack>
    </ProgressPrimitive.Root>
  )
}

function ProgressTrack({ className, ...props }: ProgressPrimitive.Track.Props) {
  return (
    <ProgressPrimitive.Track
      /* bg-foreground/10, not bg-muted. */
      className={cn(
        "relative flex h-1 w-full items-center overflow-x-hidden rounded-full bg-foreground/10",
        className
      )}
      data-slot="progress-track"
      {...props}
    />
  )
}

function ProgressIndicator({
  className,
  fraction,
  style,
  ...props
}: ProgressPrimitive.Indicator.Props & {
  /** 0–1 completion, or null while indeterminate. From `Progress`. */
  fraction?: number | null
}) {
  return (
    <ProgressPrimitive.Indicator
      data-slot="progress-indicator"
      /* scaleX from a left origin, not width: transform stays on the compositor,
         width relays out and repaints the row every frame. The track already
         clips and rounds, so the indicator gives up its own rounded-full and
         borrows the caps   at any scale they stay circular instead of being
         squashed along with the bar.
         200ms, down from 500: this ticks up one episode at a time, several times
         a sitting, and half a second of crawl outlives the click that caused it. */
      className={cn(
        "h-full bg-primary shadow-[0_0_6px_-1px_var(--primary)] transition-transform duration-200 ease-[var(--ease-out-soft)] motion-reduce:transition-none",
        className
      )}
      style={
        fraction == null
          ? style
          : {
              /* Overrides the primitive's inline width   Base UI merges our
                 props last, so this wins. */
              width: "100%",
              transformOrigin: "left center",
              transform: `scaleX(${fraction})`,
              ...style,
            }
      }
      {...props}
    />
  )
}

function ProgressLabel({ className, ...props }: ProgressPrimitive.Label.Props) {
  return (
    <ProgressPrimitive.Label
      className={cn("text-xs/relaxed font-medium", className)}
      data-slot="progress-label"
      {...props}
    />
  )
}

function ProgressValue({ className, ...props }: ProgressPrimitive.Value.Props) {
  return (
    <ProgressPrimitive.Value
      className={cn("text-muted-foreground ml-auto text-xs/relaxed tabular-nums", className)}
      data-slot="progress-value"
      {...props}
    />
  )
}

export {
  Progress,
  ProgressTrack,
  ProgressIndicator,
  ProgressLabel,
  ProgressValue,
}
