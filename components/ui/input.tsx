import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Text input.
 *
 * This was previously a demo component that wrapped the field in a `motion.div`
 * and painted a hardcoded `#3b82f6` radial gradient that tracked the cursor. Two
 * problems with that: the blue was fixed, so it clashed with all ten themes
 * (none of which are blue-primary except by coincidence), and the wrapper broke
 * every consumer that styles `Input` as a bare field — `InputGroupInput` passes
 * `border-0 bg-transparent ring-0` to flatten the input into a group, which the
 * wrapper div ignored, so the command palette and combobox drew a glowing pill
 * inside their own borders.
 *
 * Now a plain input carrying the same tokens as `Textarea`, so the two agree in
 * every theme and the only state change is a border/ring on focus.
 */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "border-input bg-input/20 dark:bg-input/30 flex h-10 w-full min-w-0 rounded-lg border px-3 py-2 text-sm outline-none sm:h-9 md:text-[0.8125rem]",
        /*
         * A hairline of inset shadow along the top edge. It's the difference
         * between a field that looks drawn on the surface and one that looks
         * cut into it — the same reason the dark elevation ramp lights its top
         * edge, run in reverse. Two pixels, and it costs nothing to paint.
         */
        "shadow-[inset_0_1px_2px_rgb(0_0_0/0.05)] dark:shadow-[inset_0_1px_2px_rgb(0_0_0/0.22)]",
        "transition-[border-color,box-shadow,background-color] duration-150 ease-[var(--ease-out-snap)]",
        "hover:border-hairline-strong",
        "focus-visible:border-ring focus-visible:ring-ring/40 focus-visible:ring-[3px] focus-visible:shadow-none",
        "aria-invalid:ring-destructive/25 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 aria-invalid:ring-[3px]",
        "placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground",
        "file:text-foreground file:inline-flex file:border-0 file:bg-transparent file:text-sm file:font-medium",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
