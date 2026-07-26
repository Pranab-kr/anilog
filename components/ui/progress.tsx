"use client"

import { Progress as ProgressPrimitive } from "@base-ui/react/progress"

import { cn } from "@/lib/utils"

function Progress({
  className,
  children,
  value,
  ...props
}: ProgressPrimitive.Root.Props) {
  return (
    <ProgressPrimitive.Root
      value={value}
      data-slot="progress"
      className={cn("flex flex-wrap gap-3", className)}
      {...props}
    >
      {children}
      <ProgressTrack>
        <ProgressIndicator />
      </ProgressTrack>
    </ProgressPrimitive.Root>
  )
}

function ProgressTrack({ className, ...props }: ProgressPrimitive.Track.Props) {
  return (
    <ProgressPrimitive.Track
      /*
       * `bg-foreground/10`, not `bg-muted`.
       *
       * Seven of the ten themes define `--muted` and `--card` as the same
       * value (catppuccin, tokyo-night, dracula, nord, kanagawa, rose-pine,
       * everforest and gruvbox all do), so a muted track sitting on a card was
       * literally invisible — the bar appeared to have no unfilled portion and
       * a 2/24 entry looked identical to a 22/24 one. An alpha on the
       * foreground is guaranteed to contrast with whatever it's laid on.
       */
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
  ...props
}: ProgressPrimitive.Indicator.Props) {
  return (
    <ProgressPrimitive.Indicator
      data-slot="progress-indicator"
      /*
       * `transition-[width]`, not `transition-all` — the indicator's width is
       * the only thing that changes, and `all` was also animating the colour
       * on every theme switch.
       *
       * The soft glow is the premium tell on a bar this thin: 4px of the
       * primary bleeding past the fill makes it read as lit rather than
       * painted, and at 1px tall that's most of what the eye has to go on.
       */
      className={cn(
        "h-full rounded-full bg-primary shadow-[0_0_6px_-1px_var(--primary)] transition-[width] duration-500 ease-[var(--ease-out-soft)]",
        className
      )}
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
