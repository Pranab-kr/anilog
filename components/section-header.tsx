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

/** The header above every section and rail. */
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
            /* A labelled link rather than the bare arrow-in-a-circle this replaced. */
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
