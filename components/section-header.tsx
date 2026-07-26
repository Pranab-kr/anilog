import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface SectionHeaderProps {
  /** Mono, uppercase, tracked-out label above the title. */
  eyebrow?: string;
  title: string;
  /** Counts, seasons, "12 airing" — sits on the title's baseline. */
  meta?: string;
  seeAllHref?: string;
  seeAllLabel?: string;
  /** Rail arrows and the like, placed before the see-all link. */
  actions?: React.ReactNode;
  /** `md` for rails, `lg` for the top of a page. */
  size?: "md" | "lg";
  className?: string;
}

/**
 * The header above every section and rail.
 *
 * The home page's eight rails were eight identical `text-lg font-bold` lines,
 * which is why the page read as one undifferentiated wall of posters — nothing
 * told you where one idea stopped and the next began, so you scrolled past all
 * of it at the same speed.
 *
 * Three registers do that work here: a mono eyebrow naming the *kind* of thing,
 * the title itself, and a muted meta note on the same baseline for the detail
 * (season, count, window). Reading down the page you can now find the section
 * you want from the eyebrows alone.
 *
 * Deliberately not a client component — the server-rendered rails in
 * `home/rails.tsx` render it directly, and only the scroll arrows passed in via
 * `actions` need interactivity.
 */
export function SectionHeader({
  eyebrow,
  title,
  meta,
  seeAllHref,
  seeAllLabel = "See all",
  actions,
  size = "md",
  className,
}: SectionHeaderProps) {
  return (
    <div className={cn("flex items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow text-muted-foreground">{eyebrow}</p>}
        <div
          className={cn(
            "flex items-baseline gap-2.5",
            eyebrow && "mt-2",
          )}
        >
          <h2
            className={cn(
              "font-display min-w-0 truncate",
              size === "lg"
                ? "text-page"
                : "text-[1.0625rem] font-semibold tracking-[-0.016em] sm:text-[1.1875rem]",
            )}
          >
            {title}
          </h2>
          {meta && (
            <span className="shrink-0 text-meta tabular-nums text-muted-foreground">
              {meta}
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {actions}
        {seeAllHref && (
          <Link
            href={seeAllHref}
            aria-label={`${seeAllLabel} — ${title}`}
            /*
             * A labelled link rather than the bare arrow-in-a-circle this
             * replaced. The circle gave no indication of where it went, and
             * next to two identical scroll arrows it read as a third scroll
             * control. The label is hidden below `sm` where the row is tight,
             * but the arrow keeps the accessible name from `aria-label`.
             */
            className="focus-ring group ml-1 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-meta font-medium text-muted-foreground transition-colors duration-150 hover:text-foreground"
          >
            <span className="hidden sm:inline">{seeAllLabel}</span>
            <ArrowRight className="size-3.5 transition-transform duration-200 ease-[var(--ease-out-soft)] group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
