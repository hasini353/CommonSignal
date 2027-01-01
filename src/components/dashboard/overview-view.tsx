"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Clock,
  Inbox,
  MessageSquareText,
} from "lucide-react";
import { useSignalStore } from "@/stores/signal-store";
import { cn, formatTime } from "@/lib/utils";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/card";
import { SeverityBadge, StatusBadge } from "@/components/ui/badge";
import { SignalPulseDot } from "@/components/ui/signal-motif";
import { CampusTopology } from "@/components/campus/campus-topology";

const SEVERITY_WEIGHT = { Critical: 4, High: 3, Medium: 2, Low: 1 } as const;

export function OverviewView() {
  const { dataset } = useSignalStore();
  const [selectedLocId, setSelectedLocId] = useState<string | null>("LOC-NRB");

  const stats = useMemo(() => {
    const activeIncidents = dataset.incidents.filter((i) => i.status !== "Resolved");
    const affectedBuildingIds = new Set<string>();
    for (const inc of activeIncidents) {
      inc.affectedLocationIds.forEach((id) => affectedBuildingIds.add(id));
    }
    const pendingReviewReports = dataset.reports.filter(
      (r) =>
        r.linkedIncidentId === null &&
        (r.processingState === "pending_review" || r.processingState === "unlinked") &&
        r.reviewState !== "rejected"
    );
    const awaitingIncidents = activeIncidents.filter(
      (i) => i.status === "Awaiting Facilities Review" || i.status === "Escalated"
    );
    return {
      activeCount: activeIncidents.length,
      totalReports: dataset.reports.length,
      affectedLocations: affectedBuildingIds.size,
      totalLocations: dataset.locations.length,
      pendingReportsCount: pendingReviewReports.length,
      needsAttention: pendingReviewReports.length + awaitingIncidents.length,
      activeIncidents,
    };
  }, [dataset]);

  // Top 3 priority incidents (never duplicated in Current incidents below)
  const priorityIncidents = useMemo(() => {
    return [...stats.activeIncidents]
      .sort((a, b) => {
        if (a.escalationFlag !== b.escalationFlag) return a.escalationFlag ? -1 : 1;
        const sevDiff = SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity];
        if (sevDiff !== 0) return sevDiff;
        return new Date(b.lastUpdatedAt).getTime() - new Date(a.lastUpdatedAt).getTime();
      })
      .slice(0, 3);
  }, [stats.activeIncidents]);

  const priorityIds = useMemo(() => new Set(priorityIncidents.map((i) => i.id)), [priorityIncidents]);

  // Remaining active incidents (concise, no duplication with priority section)
  const currentIncidents = useMemo(
    () => stats.activeIncidents.filter((i) => !priorityIds.has(i.id)),
    [stats.activeIncidents, priorityIds]
  );

  // 4 recent meaningful events in plain language
  const recentActivity = useMemo(() => {
    return [...dataset.timeline]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 4)
      .map((ev) => {
        let sentence = ev.title;
        let tone: "violet" | "blue" | "warning" | "success" = "violet";
        if (ev.type === "report_linked") {
          sentence = `New caller report added to ${ev.incidentId}.`;
          tone = "blue";
        } else if (ev.type === "match_suggested") {
          sentence = `A report may relate to ${ev.incidentId} and is awaiting review.`;
          tone = "warning";
        } else if (ev.type === "escalated") {
          sentence = `${ev.incidentId} was escalated for urgent review.`;
          tone = "warning";
        } else if (ev.type === "assigned") {
          sentence = `${ev.title} (${ev.incidentId}).`;
          tone = "success";
        } else if (ev.type === "status_inquiry") {
          sentence = `A caller received the current update on ${ev.incidentId}.`;
          tone = "success";
        } else if (ev.type === "incident_created") {
          sentence = `New incident ${ev.incidentId} opened from a caller report.`;
          tone = "violet";
        }
        return { id: ev.id, time: ev.timestamp, sentence, href: `/incidents/${ev.incidentId}`, tone };
      });
  }, [dataset.timeline]);

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* 1. Welcome & Organisation Context */}
      <div>
        <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--cs-text)] sm:text-[30px]">
          Good afternoon, Maya.
        </h1>
        <p className="mt-1 text-[14.5px] text-[var(--cs-text-secondary)]">
          Current incident activity across <span className="font-medium text-[var(--cs-text)]">{dataset.organisation.name}</span>.
        </p>
      </div>

      {/* 2. Four Summary Metrics */}
      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        <div className="cs-card-shadow rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[var(--cs-text-secondary)]">Active incidents</span>
            <SignalPulseDot color="violet" pulse />
          </div>
          <div className="mt-2.5 font-mono text-[32px] font-semibold leading-none tabular-nums text-[var(--cs-text)]">
            {stats.activeCount}
          </div>
        </div>

        <div className="cs-card-shadow rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[var(--cs-text-secondary)]">New reports</span>
            <Inbox className="h-4 w-4 text-[var(--cs-blue)]" />
          </div>
          <div className="mt-2.5 font-mono text-[32px] font-semibold leading-none tabular-nums text-[var(--cs-text)]">
            {stats.totalReports}
          </div>
        </div>

        <div className="cs-card-shadow rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[var(--cs-text-secondary)]">Affected locations</span>
            <Building2 className="h-4 w-4 text-[var(--cs-success)]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-[32px] font-semibold leading-none tabular-nums text-[var(--cs-text)]">
              {stats.affectedLocations}
            </span>
            <span className="text-[12.5px] text-[var(--cs-text-muted)]">of {stats.totalLocations}</span>
          </div>
        </div>

        <div className="cs-card-shadow rounded-2xl border border-[var(--cs-warning-border)] bg-[var(--cs-warning-soft)]/50 p-5">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-[var(--cs-warning-text)]">Needs attention</span>
            <AlertCircle className="h-4 w-4 text-[var(--cs-warning)]" />
          </div>
          <div className="mt-2.5 font-mono text-[32px] font-semibold leading-none tabular-nums text-[var(--cs-text)]">
            {stats.needsAttention}
          </div>
        </div>
      </div>

      {/* 3. One Prominent Reports Requiring Attention Section */}
      {stats.pendingReportsCount > 0 ? (
        <section className="cs-card-shadow flex flex-col justify-between gap-4 rounded-2xl border border-[var(--cs-primary-border)] bg-[var(--cs-primary-soft)]/60 p-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-[16.5px] font-semibold text-[var(--cs-text)]">
              {stats.pendingReportsCount === 1
                ? "1 report needs your attention."
                : `${stats.pendingReportsCount} reports need your attention.`}
            </h2>
            <p className="mt-1 text-[13.5px] text-[var(--cs-text-secondary)]">
              Possible connections to existing incidents are waiting for review.
            </p>
          </div>
          <Link
            href="/reports"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--cs-primary)] px-4.5 text-[13px] font-medium text-white transition hover:bg-[var(--cs-primary-hover)]"
          >
            Review reports
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      ) : null}

      {/* 4. Priority Incidents (max 3) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[var(--cs-text)]">
            Priority incidents
          </h2>
          <Link
            href="/incidents"
            className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--cs-primary-text)] hover:underline"
          >
            View all incidents
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {priorityIncidents.map((inc) => {
            const loc = dataset.locations.find((l) => l.id === inc.primaryLocationId);
            return (
              <Link
                key={inc.id}
                href={`/incidents/${inc.id}`}
                className="cs-card-shadow group flex flex-col rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-5 transition hover:-translate-y-0.5 hover:border-[var(--cs-primary-border)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <SeverityBadge severity={inc.severity} />
                  <span className="font-mono text-[11px] text-[var(--cs-text-muted)]">{inc.id}</span>
                </div>
                <h3 className="mt-3 text-[15.5px] font-semibold leading-5.5 text-[var(--cs-text)] group-hover:text-[var(--cs-primary-text)]">
                  {inc.title}
                </h3>
                <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-[var(--cs-text-secondary)]">
                  <Building2 className="h-3.5 w-3.5 text-[var(--cs-text-muted)]" />
                  {loc?.name ?? inc.primaryLocationId}
                </p>
                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                  <StatusBadge status={inc.status} />
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[var(--cs-border)] pt-3.5 text-[12.5px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--cs-text)]">
                    <MessageSquareText className="h-3.5 w-3.5 text-[var(--cs-primary)]" />
                    {inc.reportIds.length} {inc.reportIds.length === 1 ? "report" : "reports"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--cs-text-muted)]">
                    <Clock className="h-3.5 w-3.5" />
                    {formatTime(inc.lastUpdatedAt)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 5 & 6. Current Incidents (non-priority) + Recent Activity (~4 events) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.35fr_1fr]">
        <section className="space-y-3">
          <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[var(--cs-text)]">
            Other active incidents
          </h2>
          {currentIncidents.length === 0 ? (
            <Panel className="p-6 text-center text-[13px] text-[var(--cs-text-secondary)]">
              All active incidents are shown in Priority incidents above.
            </Panel>
          ) : (
            <div className="space-y-3">
              {currentIncidents.map((inc) => {
                const loc = dataset.locations.find((l) => l.id === inc.primaryLocationId);
                return (
                  <Link
                    key={inc.id}
                    href={`/incidents/${inc.id}`}
                    className="cs-card-shadow flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] px-5 py-4 transition hover:border-[var(--cs-primary-border)]"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[14.5px] text-[var(--cs-text)]">{inc.title}</span>
                        <StatusBadge status={inc.status} />
                      </div>
                      <p className="mt-1 text-[12.5px] text-[var(--cs-text-secondary)]">
                        {loc?.name ?? inc.primaryLocationId} · {inc.reportIds.length} {inc.reportIds.length === 1 ? "report" : "reports"} · Updated {formatTime(inc.lastUpdatedAt)}
                      </p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--cs-text-muted)]" />
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <Panel className="h-fit">
          <PanelHeader title="Recent activity" />
          <div className="divide-y divide-[var(--cs-border)]">
            {recentActivity.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="flex items-start gap-3 px-5 py-3.5 transition hover:bg-[var(--cs-surface-hover)]"
              >
                <span
                  className={cn(
                    "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                    item.tone === "blue" && "bg-[var(--cs-blue)]",
                    item.tone === "warning" && "bg-[var(--cs-warning)]",
                    item.tone === "success" && "bg-[var(--cs-success)]",
                    item.tone === "violet" && "bg-[var(--cs-primary)]"
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium leading-4.5 text-[var(--cs-text)]">
                    {item.sentence}
                  </p>
                  <span className="mt-0.5 block font-mono text-[10.5px] text-[var(--cs-text-muted)]">
                    {formatTime(item.time)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </Panel>
      </div>

      {/* 7. Compact Interactive Campus Layout */}
      <Panel>
        <PanelHeader
          title="Campus layout"
          description="Select a building to view active issues and affected floors."
        />
        <PanelBody>
          <CampusTopology
            locations={dataset.locations}
            incidents={dataset.incidents}
            selectedLocationId={selectedLocId}
            onSelectLocation={setSelectedLocId}
          />
        </PanelBody>
      </Panel>
    </div>
  );
}
