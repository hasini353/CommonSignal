"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--cs-bg)] px-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--cs-critical-border)] bg-[var(--cs-critical-soft)] text-[var(--cs-critical)]">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h1 className="mt-5 text-xl font-semibold text-[var(--cs-text)]">
        We ran into an unexpected issue
      </h1>
      <p className="mt-2 max-w-md text-sm text-[var(--cs-text-secondary)]">
        {error.message || "Something went wrong while loading this screen."}
      </p>
      <Button className="mt-6" variant="primary" onClick={reset}>
        <RotateCcw className="h-4 w-4" />
        Try again
      </Button>
    </div>
  );
}
