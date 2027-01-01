import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type {
  IncidentSeverity,
  IncidentStatus,
  MatchDecisionState,
  ReportProcessingState,
} from "@/domain/types";

export function Badge({
  children,
  variant = "default",
  className,
}: {
  children: ReactNode;
  variant?: "default" | "violet" | "blue" | "success" | "warning" | "critical" | "outline";
  className?: string;
}) {
  const styles: Record<typeof variant, string> = {
    default: "border-[var(--cs-border)] bg-[var(--cs-surface-2)] text-[var(--cs-text-secondary)]",
    violet: "border-[var(--cs-primary-border)] bg-[var(--cs-primary-soft)] text-[var(--cs-primary-text)]",
    blue: "border-[var(--cs-blue-border)] bg-[var(--cs-blue-soft)] text-[var(--cs-blue-text)]",
    success: "border-[var(--cs-success-border)] bg-[var(--cs-success-soft)] text-[var(--cs-success-text)]",
    warning: "border-[var(--cs-warning-border)] bg-[var(--cs-warning-soft)] text-[var(--cs-warning-text)]",
    critical: "border-[var(--cs-critical-border)] bg-[var(--cs-critical-soft)] text-[var(--cs-critical-text)]",
    outline: "border-[var(--cs-border)] bg-transparent text-[var(--cs-text-secondary)]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium leading-4",
        styles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: IncidentSeverity }) {
  const map: Record<IncidentSeverity, { variant: "outline" | "warning" | "critical"; dot: string; label: string }> = {
    Low: { variant: "outline", dot: "bg-[var(--cs-text-muted)]", label: "Low priority" },
    Medium: { variant: "warning", dot: "bg-[var(--cs-warning)]", label: "Medium" },
    High: { variant: "critical", dot: "bg-[var(--cs-critical)]", label: "High priority" },
    Critical: { variant: "critical", dot: "bg-[var(--cs-critical)]", label: "Critical" },
  };
  const cfg = map[severity];
  return (
    <Badge variant={cfg.variant} className={severity === "Critical" ? "font-semibold" : undefined}>
      <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} />
      {cfg.label}
    </Badge>
  );
}

export function StatusBadge({ status }: { status: IncidentStatus }) {
  const map: Record<IncidentStatus, "default" | "violet" | "blue" | "success" | "warning" | "critical"> = {
    Open: "blue",
    "Awaiting Facilities Review": "warning",
    Investigating: "violet",
    Escalated: "critical",
    "In Progress": "blue",
    Resolved: "success",
  };
  return <Badge variant={map[status]}>{status}</Badge>;
}

export function MatchDecisionBadge({ decision }: { decision: MatchDecisionState }) {
  const config: Record<MatchDecisionState, { label: string; variant: "blue" | "success" | "warning" | "outline" }> = {
    suggested: { label: "Suggested match", variant: "blue" },
    confirmed: { label: "Confirmed link", variant: "success" },
    needs_review: { label: "Needs review", variant: "warning" },
    rejected: { label: "Kept separate", variant: "outline" },
  };
  const item = config[decision];
  return <Badge variant={item.variant}>{item.label}</Badge>;
}

export function ProcessingStateBadge({ state }: { state: ReportProcessingState }) {
  const config: Record<ReportProcessingState, { label: string; variant: "default" | "blue" | "violet" | "success" | "warning" | "outline" }> = {
    received: { label: "Received", variant: "default" },
    transcribed: { label: "Transcribed", variant: "blue" },
    extracted: { label: "Summarised", variant: "violet" },
    matched: { label: "Linked", variant: "success" },
    pending_review: { label: "Needs review", variant: "warning" },
    unlinked: { label: "Kept separate", variant: "outline" },
  };
  const item = config[state];
  return <Badge variant={item.variant}>{item.label}</Badge>;
}
