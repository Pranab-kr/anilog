import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative block size-8 shrink-0 transition-transform duration-300 ease-[var(--ease-out-soft)] hover:rotate-12 hover:scale-105 motion-reduce:transition-none",
        className,
      )}
    >
      <span className="absolute inset-0 rounded-full border border-primary/20 bg-primary/5" />
      <span className="absolute inset-[3px] rounded-full border-[3px] border-primary border-r-transparent" />
      <span className="absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />
    </span>
  );
}
