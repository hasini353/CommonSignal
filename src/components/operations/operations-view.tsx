"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, MessageSquareText, ShieldAlert, XCircle } from "lucide-react";
import { useSignalStore } from "@/stores/signal-store";
import type { IncidentStatus } from "@/domain/types";
import { formatDateTime } from "@/lib/utils";
import { MatchDecisionBadge, SeverityBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

const STATUS_OPTIONS: IncidentStatus[] = [
  "Open",
  "Awaiting Facilities Review",
  "Investigating",
  "Escalated",
  "In Progress",
  "Resolved",
];

export function OperationsView() {
  const { dataset, updateIncidentStatus, assignIncident, linkReport, setMatchDecision } = useSignalStore();
  const { pushToast } = useToast();

  const activeQueue = useMemo(
    () =>
      dataset.incidents
        .filter((i) => i.status !== "Resolved")
        .sort((a, b) => {
          if (a.escalationFlag !== b.escalationFlag) return a.escalationFlag ? -1 : 1;
          return new Date(b.lastUpdatedAt).getTime() - new Date(a.lastUpdatedAt).getTime();
        }),
    [dataset.incidents]
  );

  const pendingDecisions = useMemo(
    () =>
      dataset.reports.filter(
        (r) =>
          r.linkedIncidentId === null &&
          r.candidateIncidentId !== null &&
          (r.reviewState === "needs_review" || r.reviewState === "suggested")
      ),
    [dataset.reports]
  );

  const escalatedRecords = useMemo(() => dataset.incidents.filter((i) => i.escalationFlag), [dataset.incidents]);

  const recentActivity = useMemo(
    () =>
      [...dataset.timeline]
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 7),
    [dataset.timeline]
  );

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div>
        <h1 className="text-[28px] font-semibold tracking-[-0.028em] text-[var(--cs-text)]">
          Review &amp; Assignments
        </h1>
        <p className="mt-1 text-[14.5px] text-[var(--cs-text-secondary)]">
          Assign teams, update statuses, and decide whether uncertain caller reports belong to existing incidents.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.45fr_1fr]">
        {/* Active Incident Queue */}
        <Panel>
          <PanelHeader
            title={`Active incidents (${activeQueue.length})`}
            description="Changes update every screen immediately."
          />
          <div className="divide-y divide-[var(--cs-border)]">
            {activeQueue.map((inc) => (
              <div key={inc.id} className="space-y-3.5 px-5 py-4.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={inc.severity} />
                      <StatusBadge status={inc.status} />
                      <span className="font-mono text-[11px] text-[var(--cs-text-muted)]">{inc.id}</span>
                    </div>
                    <h3 className="mt-1.5 text-[15px] font-semibold text-[var(--cs-text)]">{inc.title}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-[12px] text-[var(--cs-text-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        <MessageSquareText className="h-3.5 w-3.5 text-[var(--cs-primary)]" />
                        {inc.reportIds.length} {inc.reportIds.length === 1 ? "report" : "reports"}
                      </span>
                      <span>Updated {formatDateTime(inc.lastUpdatedAt)}</span>
                    </div>
                  </div>
                  <Link
                    href={`/incidents/${inc.id}`}
                    className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] px-3 text-[12.5px] font-medium text-[var(--cs-text)] transition hover:border-[var(--cs-primary-border)]"
                  >
                    Open <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <Select
                    value={inc.status}
                    aria-label={`Status for ${inc.id}`}
                    className="h-9 w-full text-[12.5px]"
                    onChange={(e) => {
                      const next = e.target.value as IncidentStatus;
                      updateIncidentStatus(inc.id, next);
                      pushToast({ kind: "success", title: `${inc.id} marked as ${next}` });
                    }}
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </Select>
                  <Select
                    value={inc.assignedOperatorId ?? "unassigned"}
                    aria-label={`Owner for ${inc.id}`}
                    className="h-9 w-full text-[12.5px]"
                    onChange={(e) => {
                      const val = e.target.value === "unassigned" ? null : e.target.value;
                      assignIncident(inc.id, val);
                      const op = dataset.operators.find((o) => o.id === val);
                      pushToast({
                        kind: "info",
                        title: op ? `Assigned to ${op.name}` : `Cleared owner for ${inc.id}`,
                      });
                    }}
                  >
                    <option value="unassigned">Assign a team...</option>
                    {dataset.operators.map((op) => (
                      <option key={op.id} value={op.id}>
                        {op.name} ({op.team})
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        {/* Right Side */}
        <div className="space-y-5">
          {/* Pending Decisions */}
          <Panel>
            <PanelHeader
              title={`Pending report decisions (${pendingDecisions.length})`}
              description="Help confirm whether these calls belong to an existing issue."
            />
            <PanelBody className="space-y-3">
              {pendingDecisions.length === 0 ? (
                <p className="py-5 text-center text-[13px] text-[var(--cs-text-secondary)]">
                  All caught up — no pending report decisions.
                </p>
              ) : (
                pendingDecisions.map((rep) => {
                  const candidate = dataset.incidents.find((i) => i.id === rep.candidateIncidentId);
                  return (
                    <div key={rep.id} className="rounded-xl border border-[var(--cs-warning-border)] bg-[var(--cs-warning-soft)]/50 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-[var(--cs-text)]">{rep.callerReference}</span>
                        <MatchDecisionBadge decision={rep.reviewState} />
                      </div>
                      <p className="mt-1.5 text-[13px] text-[var(--cs-text)]">&ldquo;{rep.rawExcerpt}&rdquo;</p>
                      <p className="mt-1.5 text-[12px] text-[var(--cs-text-secondary)]">
                        {rep.extracted.locationText} · Possible match: <strong>{candidate?.id ?? rep.candidateIncidentId}</strong>
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          variant="success"
                          size="xs"
                          onClick={() => {
                            if (rep.candidateIncidentId) {
                              linkReport(rep.id, rep.candidateIncidentId);
                              pushToast({ kind: "success", title: `Added to ${rep.candidateIncidentId}` });
                            }
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Add to incident
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setMatchDecision(rep.id, "rejected");
                            pushToast({ kind: "info", title: "Kept as separate report" });
                          }}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Keep separate
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </PanelBody>
          </Panel>

          {/* Escalations */}
          <Panel>
            <PanelHeader title={`Escalated issues (${escalatedRecords.length})`} />
            <PanelBody className="space-y-2.5">
              {escalatedRecords.length === 0 ? (
                <p className="py-3 text-center text-[13px] text-[var(--cs-text-muted)]">No active escalations.</p>
              ) : (
                escalatedRecords.map((inc) => (
                  <Link
                    key={inc.id}
                    href={`/incidents/${inc.id}`}
                    className="block rounded-xl border border-[var(--cs-critical-border)] bg-[var(--cs-critical-soft)]/50 p-3.5 transition hover:opacity-90"
                  >
                    <div className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-[var(--cs-critical)]" />
                      <span className="truncate text-[13.5px] font-semibold text-[var(--cs-text)]">{inc.title}</span>
                    </div>
                    {inc.escalationReason ? (
                      <p className="mt-1.5 text-[12px] text-[var(--cs-critical-text)]">{inc.escalationReason}</p>
                    ) : null}
                  </Link>
                ))
              )}
            </PanelBody>
          </Panel>

          {/* Recent Activity */}
          <Panel>
            <PanelHeader title="Recent team activity" />
            <div className="divide-y divide-[var(--cs-border)]">
              {recentActivity.map((ev) => (
                <div key={ev.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-2 text-[12.5px]">
                    <span className="font-medium text-[var(--cs-text)]">{ev.title}</span>
                    <span className="font-mono text-[10.5px] text-[var(--cs-text-muted)]">{formatDateTime(ev.timestamp)}</span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[12px] text-[var(--cs-text-secondary)]">{ev.description}</p>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
