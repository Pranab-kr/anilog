import Link from "next/link";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * Landing-page call to action.
 *
 * Deliberately *not* `buttonVariants`. The app's button scale is tuned for a
 * dense tracking UI — `size="lg"` is a 32px control above `sm:` — which reads
 * as a toolbar affordance, not the primary action on a marketing page. The
 * colors are the same theme tokens, so this stays in step with all ten themes;
 * only the scale differs.
 */
const ctaVariants = cva(
  "inline-flex h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
  {
    variants: {
      variant: {
        primary:
          "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90 active:scale-[0.98]",
        outline:
          "border border-border bg-background/40 text-foreground hover:border-primary/50 hover:bg-muted active:scale-[0.98]",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

export function CtaLink({
  href,
  children,
  variant,
  className,
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
} & VariantProps<typeof ctaVariants>) {
  return (
    <Link href={href} className={cn(ctaVariants({ variant }), className)}>
      {children}
    </Link>
  );
}
