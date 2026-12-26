import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-app-canvas px-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-hairline bg-card p-6 text-center shadow-rest">
        <p className="eyebrow font-mono text-muted-foreground">404</p>
        <div className="space-y-1.5">
          <h1 className="font-display text-title">Page not found</h1>
          <p className="text-meta text-muted-foreground">
            The page you&apos;re looking for doesn&apos;t exist or was moved.
          </p>
        </div>
        <div className="pt-2">
          <Link href="/" className={buttonVariants({ variant: "default" })}>
            Back to AniLog
          </Link>
        </div>
      </div>
    </div>
  );
}
