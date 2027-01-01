import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--cs-bg)] px-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-primary-soft)] text-[var(--cs-primary)]">
        <Compass className="h-5 w-5" />
      </div>
      <p className="mt-5 font-mono text-xs uppercase tracking-[0.2em] text-[var(--cs-text-muted)]">404</p>
      <h1 className="mt-1 text-xl font-semibold text-[var(--cs-text)]">Page not found</h1>
      <p className="mt-2 max-w-sm text-sm text-[var(--cs-text-secondary)]">
        We couldn&apos;t find this page or incident record in your workspace.
      </p>
      <Link
        href="/overview"
        className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-[var(--cs-primary)] px-5 text-sm font-medium text-white transition hover:bg-[var(--cs-primary-hover)]"
      >
        Back to Overview
      </Link>
    </div>
  );
}
