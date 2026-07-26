import { Reveal } from "@/components/landing/reveal";
import { cn } from "@/lib/utils";

/**
 * Shared bounds for every landing section.
 *
 * Wider than `AppShell`'s 80rem sheet on purpose — the app column is sized for
 * 6–7 column media grids, whereas these sections are reading-width blocks that
 * look cramped and off-center if they inherit the app's grid constraint.
 */
export function LandingSection({
  children,
  className,
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cn(
        "mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  className,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <Reveal className={cn("max-w-2xl space-y-3", className)}>
      <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
        {eyebrow}
      </p>
      <h2 className="font-display text-2xl font-semibold tracking-tight text-balance sm:text-4xl">
        {title}
      </h2>
      {description && (
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {description}
        </p>
      )}
    </Reveal>
  );
}
