import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  [
    "group/button relative inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap",
    "rounded-md border border-transparent bg-clip-padding font-medium outline-none",
    /*
     * An explicit property list, not `transition-all`.
     *
     * `all` includes width, height and the `translate` the press state sets, so
     * a button that reflows for any reason — a label swapping to a spinner, an
     * icon appearing — animated its own geometry on the way. Naming the
     * properties keeps the transition on paint and composite only.
     */
    "transition-[background-color,border-color,color,box-shadow,opacity,translate] duration-150 ease-[var(--ease-out-snap)]",
    /*
     * The press. One pixel of downward travel is the whole trick: it costs
     * nothing, it can't overshoot, and it makes the control feel like a
     * physical thing being pushed rather than a rectangle changing colour.
     * Every button in the app gets it for free from here.
     */
    "active:translate-y-px",
    "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[2px]",
    "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 aria-invalid:ring-[2px]",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  ],
  {
    variants: {
      variant: {
        /*
         * The contact shadow is what separates the primary action from a filled
         * rectangle — it reads as sitting *on* the page rather than being part
         * of it. It's a single tight shadow rather than the card ramp: a
         * control this small doesn't need ambient spread, and at 30 buttons a
         * page the cheaper shadow matters.
         */
        default:
          "bg-primary text-primary-foreground shadow-[0_1px_2px_-1px_rgb(0_0_0/0.28)] hover:bg-primary/90 active:shadow-none",
        outline:
          "border-hairline-strong hover:bg-muted/60 hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:bg-input/25",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80 aria-expanded:bg-secondary aria-expanded:text-secondary-foreground",
        ghost:
          "hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground",
        destructive:
          "bg-destructive/10 hover:bg-destructive/20 focus-visible:ring-destructive/30 dark:focus-visible:ring-destructive/40 dark:bg-destructive/20 text-destructive focus-visible:border-destructive/40 dark:hover:bg-destructive/30",
        link: "text-primary underline-offset-4 hover:underline active:translate-y-0",
      },
      /*
       * Each size is bumped below the `sm:` breakpoint and steps back down
       * above it, so phones clear the ~44px touch-target guidance while
       * desktop stays dense enough for the toolbars this app runs.
       *
       * The desktop rung is one step taller than it was (default 28px → 32px,
       * and the rest in proportion). 28px is small enough that a button reads
       * as a piece of chrome rather than something to press, and it left the
       * label crowded against the border at every size. 32px is the height
       * that dense product UIs settle on, and the extra 4px is the single
       * cheapest change to how considered the toolbars feel.
       */
      size: {
        default:
          "h-9 sm:h-8 gap-1.5 px-3 sm:px-2.5 text-[0.8125rem] has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        xs: "h-7 sm:h-6 gap-1 rounded-sm px-2 text-[0.6875rem] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-2.5",
        sm: "h-8 sm:h-7 gap-1 px-2.5 sm:px-2 text-xs/relaxed has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        lg: "h-10 sm:h-9 gap-1.5 px-4 sm:px-3 text-[0.8125rem] has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-4",
        icon: "size-9 sm:size-8 [&_svg:not([class*='size-'])]:size-4",
        "icon-xs": "size-7 sm:size-6 rounded-sm [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8 sm:size-7 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-lg": "size-10 sm:size-9 [&_svg:not([class*='size-'])]:size-4",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
