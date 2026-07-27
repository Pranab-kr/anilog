import { cn } from "@/lib/utils"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      /*
       * `bg-foreground/[0.07]` rather than `bg-muted`: most of the themes here
       * set `--muted` equal to `--card`, so skeletons rendered inside a card —
       * which is most of them — were invisible and the loading state looked
       * like an empty box. See the same note on the progress track.
       */
      className={cn(
        "skeleton-shimmer rounded-md bg-foreground/[0.07]",
        className
      )}
      {...props}
    />
  )
}

export { Skeleton }
