"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-app-canvas px-4">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-hairline bg-card p-6 text-center shadow-rest">
        <div className="mx-auto flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="size-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-title">Something went wrong</h1>
          <p className="text-meta text-muted-foreground">
            An unexpected error occurred while loading this page.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button onClick={reset} variant="default" className="gap-1.5">
            <RotateCcw className="size-3.5" />
            Try again
          </Button>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
