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
        "border-input bg-input/20 dark:bg-input/30 focus-visible:border-ring focus-visible:ring-ring/30 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive/50 flex h-10 w-full min-w-0 rounded-md border px-3 py-2 text-sm transition-colors outline-none focus-visible:ring-[2px] aria-invalid:ring-[2px] md:text-xs/relaxed",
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
