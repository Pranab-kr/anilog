import { cn } from "@/lib/utils";

/** Server-rendered page container with a lightweight CSS fade entrance. */
export function PageFrame({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <main
      className={cn(
        "animate-page-enter container mx-auto px-3 py-6 pb-12 sm:px-5 sm:py-9",
        className,
      )}
    >
      {children}
    </main>
  );
}
