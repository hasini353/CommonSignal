"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Search,
  Sparkles,
  Unlink,
  XCircle,
} from "lucide-react";
import { useSignalStore } from "@/stores/signal-store";
import { cn, formatDateTime, formatPercent, formatTime } from "@/lib/utils";
import { Badge, MatchDecisionBadge, ProcessingStateBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/ui/card";
import { Drawer } from "@/components/ui/drawer";
import { Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

type ReportTab = "review" | "linked" | "separate" | "all";

export function ReportsView() {
  const { dataset, linkReport, unlinkReport, setMatchDecision } = useSignalStore();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<ReportTab>("review");
  const [search, setSearch] = useState("");
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [showTechDetails, setShowTechDetails] = useState(false);
  const [manualTargetIncident, setManualTargetIncident] = useState<string>("");

  const counts = useMemo(
    () => ({
      review: dataset.reports.filter(
        (r) => r.linkedIncidentId === null && r.reviewState !== "rejected"
      ).length,
      linked: dataset.reports.filter((r) => r.linkedIncidentId !== null).length,
      separate: dataset.reports.filter(
        (r) => r.linkedIncidentId === null && r.reviewState === "rejected"
      ).length,
      all: dataset.reports.length,
    }),
    [dataset.reports]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...dataset.reports]
      .sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime())
      .filter((r) => {
        if (tab === "review" && !(r.linkedIncidentId === null && r.reviewState !== "rejected")) return false;
        if (tab === "linked" && r.linkedIncidentId === null) return false;
        if (tab === "separate" && !(r.linkedIncidentId === null && r.reviewState === "rejected")) return false;
        if (q) {
          const hay = `${r.id} ${r.callerReference} ${r.rawExcerpt} ${r.summary} ${r.extracted.locationText}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [dataset.reports, tab, search]);

  const selectedReport = useMemo(
    () => (selectedReportId ? dataset.reports.find((r) => r.id === selectedReportId) : undefined),
    [dataset.reports, selectedReportId]
  );

  const selectedMatch = useMemo(() => {
    if (!selectedReport) return undefined;
    return dataset.matches.find((m) => m.reportId === selectedReport.id);
  }, [dataset.matches, selectedReport]);

  const openDrawer = (reportId: string) => {
    setSelectedReportId(reportId);
    setShowTechDetails(false);
    const rep = dataset.reports.find((r) => r.id === reportId);
    setManualTargetIncident(rep?.candidateIncidentId ?? dataset.incidents[0]?.id ?? "");
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.028em] text-[var(--cs-text)]">
            Reports
          </h1>
          <p className="mt-1 text-[14.5px] text-[var(--cs-text-secondary)]">
            Every caller report stays separate until you confirm it belongs to an existing incident.
          </p>
        </div>
      </div>

      {/* Clear Human Tabs + Search */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-1">
          {[
            { id: "review", label: `Needs review (${counts.review})` },
            { id: "linked", label: `Linked reports (${counts.linked})` },
            { id: "separate", label: `Kept separate (${counts.separate})` },
            { id: "all", label: `All (${counts.all})` },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as ReportTab)}
              className={cn(
                "rounded-lg px-3.5 py-2 text-[12.5px] font-medium transition cursor-pointer",
                tab === item.id
                  ? "bg-[var(--cs-primary-soft)] text-[var(--cs-primary-text)]"
                  : "text-[var(--cs-text-secondary)] hover:text-[var(--cs-text)]"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cs-text-muted)]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search what callers said..."
            className="pl-9"
          />
        </div>
      </div>

      {/* Friendly Review Cards */}
      {filtered.length === 0 ? (
        <Panel className="px-6 py-16 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-[var(--cs-success)]" />
          <h2 className="mt-3 text-[16px] font-semibold text-[var(--cs-text)]">
            {tab === "review" ? "All caught up!" : "No reports in this view"}
          </h2>
          <p className="mt-1 text-[13.5px] text-[var(--cs-text-secondary)]">
            {tab === "review"
              ? "There are no uncertain caller reports waiting for your review right now."
              : "Switch tabs or clear your search to see other caller reports."}
          </p>
        </Panel>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((rep) => {
            const match = dataset.matches.find((m) => m.reportId === rep.id);
            const candidateInc = rep.candidateIncidentId
              ? dataset.incidents.find((i) => i.id === rep.candidateIncidentId)
              : undefined;
            const linkedInc = rep.linkedIncidentId
              ? dataset.incidents.find((i) => i.id === rep.linkedIncidentId)
              : undefined;
            const needsDecision = rep.linkedIncidentId === null && rep.candidateIncidentId !== null && rep.reviewState !== "rejected";

            return (
              <Panel
                key={rep.id}
                className={cn(
                  "flex flex-col p-5 transition",
                  needsDecision && "border-[var(--cs-warning-border)]"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[14px] font-semibold text-[var(--cs-text)]">{rep.callerReference}</span>
                    <span className="font-mono text-[11px] text-[var(--cs-text-muted)]">{rep.id}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MatchDecisionBadge decision={rep.reviewState} />
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--cs-text-muted)]">
                      <Clock className="h-3 w-3" /> {formatTime(rep.receivedAt)}
                    </span>
                  </div>
                </div>

                {/* What the caller said */}
                <blockquote className="mt-3.5 rounded-xl border-l-3 border-[var(--cs-primary)] bg-[var(--cs-surface-sunken)] px-4 py-3 text-[13.5px] leading-5.5 text-[var(--cs-text)]">
                  &ldquo;{rep.rawExcerpt}&rdquo;
                </blockquote>

                {/* Where they are */}
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px] text-[var(--cs-text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-[var(--cs-text-muted)]" />
                    {rep.extracted.locationText}
                  </span>
                  <Badge variant="outline">{rep.extracted.category}</Badge>
                </div>

                {/* Plain-language match suggestion */}
                {linkedInc ? (
                  <div className="mt-3.5 rounded-xl border border-[var(--cs-success-border)] bg-[var(--cs-success-soft)]/50 px-3.5 py-2.5 text-[12.5px] text-[var(--cs-text)]">
                    Part of{" "}
                    <Link href={`/incidents/${linkedInc.id}`} className="font-semibold text-[var(--cs-success-text)] hover:underline">
                      {linkedInc.title} ({linkedInc.id})
                    </Link>
                  </div>
                ) : candidateInc ? (
                  <div className="mt-3.5 rounded-xl border border-[var(--cs-primary-border)] bg-[var(--cs-primary-soft)]/55 px-3.5 py-3 text-[12.5px]">
                    <div className="flex items-center gap-1.5 font-semibold text-[var(--cs-primary-text)]">
                      <Sparkles className="h-3.5 w-3.5" />
                      May be related to {candidateInc.title} ({candidateInc.id})
                    </div>
                    {match ? (
                      <p className="mt-1 text-[12px] text-[var(--cs-text-secondary)]">{match.rationale}</p>
                    ) : null}
                  </div>
                ) : null}

                {/* Clear Actions */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--cs-border)] pt-4">
                  {needsDecision && candidateInc ? (
                    <>
                      <Button
                        variant="success"
                        size="sm"
                        onClick={() => {
                          linkReport(rep.id, candidateInc.id);
                          pushToast({
                            kind: "success",
                            title: "Added to incident",
                            description: `${rep.callerReference} is now grouped under ${candidateInc.id}.`,
                          });
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Add to this incident
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setMatchDecision(rep.id, "rejected");
                          pushToast({
                            kind: "info",
                            title: "Kept as separate report",
                            description: `${rep.id} will not be grouped with ${candidateInc.id}.`,
                          });
                        }}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Keep as separate report
                      </Button>
                    </>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-auto"
                    onClick={() => openDrawer(rep.id)}
                  >
                    Review details
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Panel>
            );
          })}
        </div>
      )}

      {/* Report Detail Slide-over Drawer (Preserves full technical matching detail!) */}
      <Drawer
        open={Boolean(selectedReport)}
        onClose={() => setSelectedReportId(null)}
        title={selectedReport ? `${selectedReport.callerReference} (${selectedReport.id})` : ""}
        subtitle={
          selectedReport ? (
            <div className="flex flex-wrap items-center gap-2">
              <ProcessingStateBadge state={selectedReport.processingState} />
              <MatchDecisionBadge decision={selectedReport.reviewState} />
              <span className="font-mono text-[11px]">{formatDateTime(selectedReport.receivedAt)}</span>
            </div>
          ) : null
        }
        footer={
          selectedReport ? (
            selectedReport.linkedIncidentId ? (
              <>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    unlinkReport(selectedReport.id);
                    pushToast({ kind: "info", title: "Report separated", description: `${selectedReport.id} returned to review.` });
                  }}
                >
                  <Unlink className="h-3.5 w-3.5" />
                  Separate from {selectedReport.linkedIncidentId}
                </Button>
                <Link
                  href={`/incidents/${selectedReport.linkedIncidentId}`}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-[var(--cs-primary)] px-3.5 text-[12.5px] font-medium text-white hover:bg-[var(--cs-primary-hover)]"
                >
                  Open incident
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setMatchDecision(selectedReport.id, "rejected");
                    pushToast({ kind: "info", title: "Kept as separate report" });
                  }}
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Keep separate
                </Button>
                <Button
                  variant="success"
                  size="sm"
                  disabled={!manualTargetIncident}
                  onClick={() => {
                    linkReport(selectedReport.id, manualTargetIncident);
                    pushToast({ kind: "success", title: `Added to ${manualTargetIncident}` });
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Add to this incident
                </Button>
              </>
            )
          ) : null
        }
      >
        {selectedReport ? (
          <div className="space-y-5">
            <div>
              <h4 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--cs-text-muted)]">
                What the caller said
              </h4>
              <blockquote className="mt-2 rounded-xl border-l-3 border-[var(--cs-primary)] bg-[var(--cs-surface-sunken)] p-4 text-[14px] leading-6 text-[var(--cs-text)]">
                &ldquo;{selectedReport.rawExcerpt}&rdquo;
              </blockquote>
              <p className="mt-2.5 text-[13px] text-[var(--cs-text-secondary)]">{selectedReport.summary}</p>
            </div>

            <div className="rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] p-4">
              <h4 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--cs-text-muted)]">
                Key details captured
              </h4>
              <dl className="mt-3 grid grid-cols-2 gap-3.5 text-[13px]">
                <div>
                  <dt className="text-[11.5px] text-[var(--cs-text-muted)]">Problem</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--cs-text)]">{selectedReport.extracted.issue}</dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-[var(--cs-text-muted)]">Category</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--cs-text)]">{selectedReport.extracted.category}</dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-[var(--cs-text-muted)]">Location</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--cs-text)]">{selectedReport.extracted.locationText}</dd>
                </div>
                <div>
                  <dt className="text-[11.5px] text-[var(--cs-text-muted)]">Floor(s)</dt>
                  <dd className="mt-0.5 font-medium text-[var(--cs-text)]">
                    {selectedReport.extracted.affectedFloors.length > 0 ? selectedReport.extracted.affectedFloors.join(", ") : "Ground / Exterior"}
                  </dd>
                </div>
              </dl>
            </div>

            {selectedMatch ? (
              <div className="space-y-3 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] p-4">
                <p className="text-[13px] leading-5.5 text-[var(--cs-text)]">
                  <strong>Suggested connection:</strong> {selectedMatch.rationale}
                </p>
                <button
                  type="button"
                  onClick={() => setShowTechDetails((s) => !s)}
                  className="flex w-full items-center justify-between rounded-lg border border-[var(--cs-border)] bg-[var(--cs-surface)] px-3.5 py-2.5 text-[12.5px] font-medium text-[var(--cs-text)] cursor-pointer"
                >
                  <span>Why we matched these reports ({formatPercent(selectedMatch.confidence)})</span>
                  {showTechDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {showTechDetails ? (
                  <div className="space-y-2.5 pt-1">
                    {selectedMatch.factors.map((f) => (
                      <div key={f.key}>
                        <div className="flex items-center justify-between text-[11.5px]">
                          <span className="text-[var(--cs-text)]">{f.label}</span>
                          <span className="font-mono text-[var(--cs-text-secondary)]">{formatPercent(f.score)}</span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--cs-border)]">
                          <div
                            className={cn(
                              "h-full rounded-full",
                              f.score >= 0.8 ? "bg-[var(--cs-success)]" : f.score >= 0.55 ? "bg-[var(--cs-blue)]" : "bg-[var(--cs-warning)]"
                            )}
                            style={{ width: `${Math.round(f.score * 100)}%` }}
                          />
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--cs-text-muted)]">{f.explanation}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {!selectedReport.linkedIncidentId ? (
              <div className="space-y-1.5">
                <label className="text-[12px] font-medium text-[var(--cs-text-secondary)]">
                  Choose an incident to add this report to
                </label>
                <Select
                  value={manualTargetIncident}
                  onChange={(e) => setManualTargetIncident(e.target.value)}
                  className="w-full"
                >
                  {dataset.incidents.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {inc.title} ({inc.id})
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}
