import * as React from "react";

import { cn } from "@/lib/utils";

/** Text input. */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "border-input bg-input/20 dark:bg-input/30 flex h-10 w-full min-w-0 rounded-lg border px-3 py-2 text-sm outline-none sm:h-9 md:text-[0.8125rem]",
        /* A hairline of inset shadow along the top edge. */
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
