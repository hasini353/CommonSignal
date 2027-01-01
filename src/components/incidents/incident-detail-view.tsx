"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Layers,
  Link2,
  MessageSquarePlus,
  MessageSquareText,
  ShieldAlert,
  Sparkles,
  Unlink,
  UserCheck,
  XCircle,
} from "lucide-react";
import { useSignalStore } from "@/stores/signal-store";
import { escalationSchema, internalNoteSchema } from "@/domain/schemas";
import type { IncidentStatus } from "@/domain/types";
import { cn, formatDateTime, formatPercent, formatTime } from "@/lib/utils";
import { Badge, MatchDecisionBadge, SeverityBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Select, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

const STATUS_OPTIONS: IncidentStatus[] = [
  "Open",
  "Awaiting Facilities Review",
  "Investigating",
  "Escalated",
  "In Progress",
  "Resolved",
];

export function IncidentDetailView({ incidentId }: { incidentId: string }) {
  const {
    dataset,
    updateIncidentStatus,
    assignIncident,
    escalateIncident,
    addInternalNote,
    linkReport,
    unlinkReport,
    setMatchDecision,
  } = useSignalStore();
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<"reports" | "history" | "notes">("reports");
  const [showTechMatch, setShowTechMatch] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [escalateOpen, setEscalateOpen] = useState(false);
  const [escalationReason, setEscalationReason] = useState("");
  const [escalationError, setEscalationError] = useState<string | null>(null);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [selectedReportToLink, setSelectedReportToLink] = useState<string>("");
  const [unlinkTargetId, setUnlinkTargetId] = useState<string | null>(null);

  const incident = dataset.incidents.find((i) => i.id === incidentId);

  const location = useMemo(
    () => (incident ? dataset.locations.find((l) => l.id === incident.primaryLocationId) : undefined),
    [dataset.locations, incident]
  );

  const linkedReports = useMemo(() => {
    if (!incident) return [];
    return dataset.reports
      .filter((r) => incident.reportIds.includes(r.id))
      .sort((a, b) => new Date(a.receivedAt).getTime() - new Date(b.receivedAt).getTime());
  }, [dataset.reports, incident]);

  const candidateMatches = useMemo(() => {
    if (!incident) return [];
    return dataset.matches.filter((m) => m.incidentId === incident.id);
  }, [dataset.matches, incident]);

  const pendingCandidates = useMemo(() => {
    if (!incident) return [];
    return candidateMatches.filter((m) => {
      const rep = dataset.reports.find((r) => r.id === m.reportId);
      return rep && rep.linkedIncidentId !== incident.id;
    });
  }, [candidateMatches, dataset.reports, incident]);

  const unlinkedReports = useMemo(
    () => dataset.reports.filter((r) => r.linkedIncidentId !== incidentId),
    [dataset.reports, incidentId]
  );

  const historyEvents = useMemo(() => {
    if (!incident) return [];
    return dataset.timeline
      .filter((t) => t.incidentId === incident.id)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [dataset.timeline, incident]);

  const assignedOperator = useMemo(
    () =>
      incident?.assignedOperatorId
        ? dataset.operators.find((o) => o.id === incident.assignedOperatorId)
        : undefined,
    [dataset.operators, incident]
  );

  if (!incident) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--cs-primary-soft)] text-[var(--cs-primary)]">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-[var(--cs-text)]">Incident {incidentId} not found</h1>
        <p className="mt-1.5 text-sm text-[var(--cs-text-secondary)]">
          This record may have been cleared when the demo data was reset.
        </p>
        <Link
          href="/incidents"
          className="mt-6 inline-flex h-10 items-center gap-1.5 rounded-xl bg-[var(--cs-primary)] px-4 text-sm font-medium text-white hover:bg-[var(--cs-primary-hover)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Incidents
        </Link>
      </div>
    );
  }

  const handleStatusChange = (status: IncidentStatus) => {
    updateIncidentStatus(incident.id, status);
    pushToast({ kind: "success", title: `Status updated to ${status}`, description: `${incident.id} updated across the workspace.` });
  };

  const handleAssign = (operatorId: string) => {
    assignIncident(incident.id, operatorId === "unassigned" ? null : operatorId);
    const op = dataset.operators.find((o) => o.id === operatorId);
    pushToast({ kind: "info", title: op ? `Assigned to ${op.name}` : "Team cleared", description: `${incident.id} ownership updated.` });
  };

  const handleEscalateSubmit = () => {
    const parsed = escalationSchema.safeParse({ reason: escalationReason });
    if (!parsed.success) {
      setEscalationError(parsed.error.issues[0]?.message ?? "Please add a short reason.");
      return;
    }
    escalateIncident(incident.id, parsed.data.reason);
    setEscalateOpen(false);
    setEscalationReason("");
    setEscalationError(null);
    pushToast({ kind: "warning", title: `${incident.id} escalated`, description: "Added to the priority review queue." });
  };

  const handleAddNote = () => {
    const parsed = internalNoteSchema.safeParse({ content: noteText });
    if (!parsed.success) {
      setNoteError(parsed.error.issues[0]?.message ?? "Please enter a note.");
      return;
    }
    addInternalNote(incident.id, parsed.data.content);
    setNoteText("");
    setNoteError(null);
    pushToast({ kind: "success", title: "Note added", description: `Saved to ${incident.id}.` });
  };

  const handleConfirmLink = () => {
    if (!selectedReportToLink) return;
    linkReport(selectedReportToLink, incident.id);
    setLinkModalOpen(false);
    setSelectedReportToLink("");
    pushToast({ kind: "success", title: "Report added to incident", description: `${selectedReportToLink} is now grouped under ${incident.id}.` });
  };

  const handleConfirmUnlink = () => {
    if (!unlinkTargetId) return;
    unlinkReport(unlinkTargetId);
    pushToast({ kind: "info", title: "Report separated", description: `${unlinkTargetId} moved back to Reports for review.` });
    setUnlinkTargetId(null);
  };

  const totalFloors = location?.floors ?? 5;

  // Friendly summary sentence for ordinary users
  const friendlyMatchSummary =
    linkedReports.length >= 2
      ? `These ${linkedReports.length} callers appear to be reporting the same ${incident.category.toLowerCase()} issue — same building, similar timing, and matching descriptions.`
      : `This incident currently has ${linkedReports.length} linked caller report. As more calls arrive about ${location?.name ?? "this building"}, potential matches will appear here for review.`;

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/incidents"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--cs-text-secondary)] transition hover:text-[var(--cs-text)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Incidents
        </Link>
      </div>

      {/* 1. What happened? (Clean Story Header) */}
      <Panel className="overflow-hidden">
        <div className="bg-signal-radial px-5 py-6 sm:px-7 sm:py-7">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <SeverityBadge severity={incident.severity} />
                <StatusBadge status={incident.status} />
                <Badge variant="outline">{incident.category}</Badge>
                <span className="font-mono text-[11.5px] text-[var(--cs-text-muted)]">{incident.id}</span>
              </div>
              <h1 className="mt-3.5 text-[24px] font-semibold tracking-[-0.025em] text-[var(--cs-text)] sm:text-[28px]">
                {incident.title}
              </h1>
              <p className="mt-2.5 max-w-3xl text-[14.5px] leading-6.5 text-[var(--cs-text-secondary)]">
                {incident.description}
              </p>
              {incident.escalationFlag && incident.escalationReason ? (
                <div className="mt-4 rounded-xl border border-[var(--cs-critical-border)] bg-[var(--cs-critical-soft)] px-4 py-3 text-[13px] text-[var(--cs-critical-text)]">
                  <strong className="font-semibold">Why this needs urgent attention: </strong>
                  {incident.escalationReason}
                </div>
              ) : null}
            </div>

            {/* 6. What action is required? */}
            <div className="flex shrink-0 flex-col gap-3 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] p-4 lg:w-[290px]">
              <div className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--cs-text-muted)]">
                Manage this incident
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--cs-text-secondary)]">Status</label>
                <Select
                  value={incident.status}
                  onChange={(e) => handleStatusChange(e.target.value as IncidentStatus)}
                  className="w-full"
                  aria-label="Change incident status"
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-[12px] font-medium text-[var(--cs-text-secondary)]">Assigned team</label>
                <Select
                  value={incident.assignedOperatorId ?? "unassigned"}
                  onChange={(e) => handleAssign(e.target.value)}
                  className="w-full"
                  aria-label="Assign team or operator"
                >
                  <option value="unassigned">Unassigned</option>
                  {dataset.operators.map((op) => (
                    <option key={op.id} value={op.id}>
                      {op.name} ({op.team})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex gap-2 pt-1">
                <Button variant="secondary" size="sm" className="flex-1" onClick={() => setLinkModalOpen(true)}>
                  <Link2 className="h-3.5 w-3.5" />
                  Link report
                </Button>
                <Button variant="danger" size="sm" className="flex-1" onClick={() => setEscalateOpen(true)}>
                  <ShieldAlert className="h-3.5 w-3.5" />
                  Escalate
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* 2 & 3. Where + How many people */}
        <div className="grid grid-cols-2 divide-x divide-y divide-[var(--cs-border)] border-t border-[var(--cs-border)] bg-[var(--cs-surface)] text-[13px] sm:grid-cols-4 sm:divide-y-0">
          <div className="px-5 py-4">
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--cs-text-muted)]">
              <Building2 className="h-3.5 w-3.5" /> Where
            </span>
            <p className="mt-1 font-semibold text-[var(--cs-text)]">{location?.name ?? incident.primaryLocationId}</p>
          </div>
          <div className="px-5 py-4">
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--cs-text-muted)]">
              <MessageSquareText className="h-3.5 w-3.5" /> People reported
            </span>
            <p className="mt-1 font-semibold text-[var(--cs-primary-text)]">
              {linkedReports.length} {linkedReports.length === 1 ? "report" : "reports"}
              {pendingCandidates.length > 0 ? ` (+${pendingCandidates.length} to review)` : ""}
            </p>
          </div>
          <div className="px-5 py-4">
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--cs-text-muted)]">
              <Clock className="h-3.5 w-3.5" /> First reported
            </span>
            <p className="mt-1 font-mono text-[12.5px] text-[var(--cs-text)]">{formatDateTime(incident.firstReportedAt)}</p>
          </div>
          <div className="px-5 py-4">
            <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--cs-text-muted)]">
              <UserCheck className="h-3.5 w-3.5" /> Owner
            </span>
            <p className="mt-1 font-semibold text-[var(--cs-text)]">
              {assignedOperator ? assignedOperator.name : "Needs assignment"}
            </p>
          </div>
        </div>
      </Panel>

      {/* Main Story Columns */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
        {/* Left: Affected Areas + Reports from people */}
        <div className="space-y-6">
          {/* Affected floors */}
          <Panel>
            <PanelHeader
              title="Affected areas"
              description={incident.affectedZoneNote}
              action={
                <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--cs-text-secondary)]">
                  <Layers className="h-4 w-4 text-[var(--cs-primary)]" />
                  {incident.affectedFloors.length > 0 ? `Floor ${incident.affectedFloors.join(", ")}` : "Ground / Exterior"}
                </span>
              }
            />
            <PanelBody>
              <div className="flex flex-wrap gap-2.5">
                {Array.from({ length: totalFloors }, (_, idx) => idx + 1).map((floor) => {
                  const affected = incident.affectedFloors.includes(floor);
                  return (
                    <div
                      key={floor}
                      className={cn(
                        "flex min-w-[88px] flex-col rounded-xl border px-3.5 py-2.5 text-center transition",
                        affected
                          ? "border-[var(--cs-primary-border)] bg-[var(--cs-primary-soft)] text-[var(--cs-primary-text)]"
                          : "border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] text-[var(--cs-text-muted)]"
                      )}
                    >
                      <span className="text-[11px] font-semibold">Floor {floor}</span>
                      <span className="mt-0.5 text-[11.5px]">{affected ? "Affected" : "Normal"}</span>
                    </div>
                  );
                })}
                {incident.affectedFloors.includes(0) ? (
                  <div className="flex min-w-[88px] flex-col rounded-xl border border-[var(--cs-warning-border)] bg-[var(--cs-warning-soft)] px-3.5 py-2.5 text-center text-[var(--cs-warning-text)]">
                    <span className="text-[11px] font-semibold">Ground</span>
                    <span className="mt-0.5 text-[11.5px]">Affected</span>
                  </div>
                ) : null}
              </div>
            </PanelBody>
          </Panel>

          {/* 4. Reports from people (with History & Notes tabs) */}
          <Panel>
            <div className="flex flex-wrap items-center gap-1 border-b border-[var(--cs-border)] px-5 pt-3.5">
              {[
                { id: "reports", label: `Reports from people (${linkedReports.length})`, icon: MessageSquareText },
                { id: "history", label: `Activity history (${historyEvents.length})`, icon: History },
                { id: "notes", label: `Team notes (${incident.notes.length})`, icon: MessageSquarePlus },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as typeof activeTab)}
                    className={cn(
                      "inline-flex items-center gap-2 border-b-2 px-3 pb-3.5 pt-1 text-[13px] font-medium transition cursor-pointer",
                      active
                        ? "border-[var(--cs-primary)] text-[var(--cs-primary-text)]"
                        : "border-transparent text-[var(--cs-text-secondary)] hover:text-[var(--cs-text)]"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <PanelBody>
              {activeTab === "reports" ? (
                linkedReports.length === 0 ? (
                  <p className="py-10 text-center text-[13.5px] text-[var(--cs-text-secondary)]">
                    No caller reports are linked yet. Use &ldquo;Link report&rdquo; to attach one.
                  </p>
                ) : (
                  <div className="relative space-y-4 pl-7">
                    <span
                      className="absolute bottom-4 left-[10px] top-4 w-[2px] rounded-full bg-[var(--cs-primary-border)]"
                      aria-hidden="true"
                    />
                    {linkedReports.map((rep) => (
                      <div key={rep.id} className="relative">
                        <span
                          className="absolute -left-[22px] top-5 h-3 w-3 rounded-full border-2 border-[var(--cs-surface)] bg-[var(--cs-primary)]"
                          aria-hidden="true"
                        />
                        <div className="rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] p-4.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[13.5px] font-semibold text-[var(--cs-text)]">
                                {rep.callerReference}
                              </span>
                              <span className="font-mono text-[11px] text-[var(--cs-text-muted)]">{rep.id}</span>
                              <Badge variant="outline">{rep.extracted.locationText}</Badge>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono text-[11.5px] text-[var(--cs-text-muted)]">
                                {formatTime(rep.receivedAt)}
                              </span>
                              <button
                                type="button"
                                onClick={() => setUnlinkTargetId(rep.id)}
                                className="inline-flex h-7 items-center gap-1 rounded-lg border border-[var(--cs-border)] bg-[var(--cs-surface)] px-2.5 text-[11.5px] font-medium text-[var(--cs-text-secondary)] transition hover:border-[var(--cs-critical-border)] hover:text-[var(--cs-critical-text)] cursor-pointer"
                              >
                                <Unlink className="h-3 w-3" />
                                Separate
                              </button>
                            </div>
                          </div>

                          <blockquote className="mt-3 rounded-lg border-l-3 border-[var(--cs-primary)] bg-[var(--cs-surface)] px-3.5 py-2.5 text-[13.5px] leading-5.5 text-[var(--cs-text)]">
                            &ldquo;{rep.rawExcerpt}&rdquo;
                          </blockquote>

                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[var(--cs-text-secondary)]">
                            <span>Summary: {rep.summary}</span>
                            <Link href="/calls" className="font-medium text-[var(--cs-primary-text)] hover:underline">
                              View conversation →
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : null}

              {activeTab === "history" ? (
                <div className="space-y-3">
                  {historyEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-start justify-between gap-4 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] px-4 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold text-[var(--cs-text)]">{ev.title}</div>
                        <p className="mt-0.5 text-[12.5px] text-[var(--cs-text-secondary)]">{ev.description}</p>
                        <p className="mt-1 text-[11.5px] text-[var(--cs-text-muted)]">{ev.actor}</p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-[var(--cs-text-muted)]">
                        {formatDateTime(ev.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}

              {activeTab === "notes" ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Textarea
                      value={noteText}
                      onChange={(e) => {
                        setNoteText(e.target.value);
                        if (noteError) setNoteError(null);
                      }}
                      placeholder="Write a helpful update for your team..."
                    />
                    {noteError ? <p className="text-[12px] text-[var(--cs-critical-text)]">{noteError}</p> : null}
                    <div className="flex justify-end">
                      <Button variant="primary" size="sm" onClick={handleAddNote}>
                        <MessageSquarePlus className="h-4 w-4" />
                        Add note
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-3 border-t border-[var(--cs-border)] pt-4">
                    {incident.notes.length === 0 ? (
                      <p className="text-center text-[13px] text-[var(--cs-text-muted)]">No team notes yet.</p>
                    ) : (
                      incident.notes.map((note) => (
                        <div key={note.id} className="rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] p-4">
                          <div className="flex items-center justify-between text-[12px]">
                            <span className="font-semibold text-[var(--cs-text)]">{note.authorName}</span>
                            <span className="font-mono text-[11px] text-[var(--cs-text-muted)]">
                              {formatDateTime(note.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-[13.5px] leading-5.5 text-[var(--cs-text-secondary)]">{note.content}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : null}
            </PanelBody>
          </Panel>
        </div>

        {/* 5. Why are the reports connected? (Plain language first + expandable technical breakdown) */}
        <div className="space-y-5">
          {pendingCandidates.length > 0 ? (
            <Panel className="border-[var(--cs-warning-border)]">
              <PanelHeader
                title="Reports to review"
                description="These calls may belong to this incident, but haven't been added yet."
              />
              <PanelBody className="space-y-3">
                {pendingCandidates.map((match) => {
                  const rep = dataset.reports.find((r) => r.id === match.reportId);
                  if (!rep) return null;
                  return (
                    <div key={match.id} className="rounded-xl border border-[var(--cs-warning-border)] bg-[var(--cs-warning-soft)]/50 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-[var(--cs-text)]">{rep.callerReference}</span>
                        <MatchDecisionBadge decision={match.decision} />
                      </div>
                      <p className="mt-1.5 text-[13px] text-[var(--cs-text)]">&ldquo;{rep.rawExcerpt}&rdquo;</p>
                      <p className="mt-1.5 text-[12px] text-[var(--cs-text-secondary)]">{rep.extracted.locationText}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          variant="success"
                          size="xs"
                          onClick={() => {
                            linkReport(rep.id, incident.id);
                            pushToast({ kind: "success", title: "Report added", description: `${rep.callerReference} linked to ${incident.id}.` });
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Add to this incident
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setMatchDecision(rep.id, "rejected");
                            pushToast({ kind: "info", title: "Kept separate", description: `${rep.id} stays independent.` });
                          }}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Keep separate
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </PanelBody>
            </Panel>
          ) : null}

          <Panel>
            <PanelHeader
              title={
                <span className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[var(--cs-primary)]" />
                  Why these reports are connected
                </span>
              }
            />
            <PanelBody className="space-y-4">
              <p className="rounded-xl bg-[var(--cs-primary-soft)]/70 p-4 text-[13.5px] leading-6 text-[var(--cs-text)]">
                {friendlyMatchSummary}
              </p>
              <p className="text-[12.5px] leading-5 text-[var(--cs-text-secondary)]">
                CommonSignal never merges uncertain calls silently — your team always has the final say.
              </p>

              {/* Progressive Disclosure Accordion */}
              <button
                type="button"
                onClick={() => setShowTechMatch((s) => !s)}
                aria-expanded={showTechMatch}
                className="flex w-full items-center justify-between rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] px-4 py-3 text-[13px] font-medium text-[var(--cs-text)] transition hover:border-[var(--cs-primary-border)] cursor-pointer"
              >
                <span>Why we matched these reports</span>
                {showTechMatch ? <ChevronUp className="h-4 w-4 text-[var(--cs-text-muted)]" /> : <ChevronDown className="h-4 w-4 text-[var(--cs-text-muted)]" />}
              </button>

              {showTechMatch ? (
                <div className="space-y-3.5 pt-1">
                  {candidateMatches.map((match) => {
                    const rep = dataset.reports.find((r) => r.id === match.reportId);
                    if (!rep) return null;
                    return (
                      <div key={match.id} className="rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[12px] font-semibold text-[var(--cs-text)]">{rep.id}</span>
                            <MatchDecisionBadge decision={match.decision} />
                          </div>
                          <span className="font-mono text-[13px] font-semibold tabular-nums text-[var(--cs-primary-text)]">
                            {formatPercent(match.confidence)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[12px] text-[var(--cs-text-secondary)]">{match.rationale}</p>
                        <div className="mt-3 space-y-2.5">
                          {match.factors.map((factor) => (
                            <div key={factor.key}>
                              <div className="flex items-center justify-between text-[11.5px]">
                                <span className="text-[var(--cs-text)]">{factor.label}</span>
                                <span className="font-mono tabular-nums text-[var(--cs-text-secondary)]">
                                  {formatPercent(factor.score)}
                                </span>
                              </div>
                              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[var(--cs-border)]">
                                <div
                                  className={cn(
                                    "h-full rounded-full",
                                    factor.score >= 0.8
                                      ? "bg-[var(--cs-success)]"
                                      : factor.score >= 0.55
                                        ? "bg-[var(--cs-blue)]"
                                        : "bg-[var(--cs-warning)]"
                                  )}
                                  style={{ width: `${Math.round(factor.score * 100)}%` }}
                                />
                              </div>
                              <p className="mt-0.5 text-[11px] text-[var(--cs-text-muted)]">{factor.explanation}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </PanelBody>
          </Panel>
        </div>
      </div>

      {/* Escalate Dialog */}
      <Dialog
        open={escalateOpen}
        onClose={() => setEscalateOpen(false)}
        title={`Escalate ${incident.id}`}
        description="This marks the incident as Escalated so the duty lead sees it right away."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setEscalateOpen(false)}>Cancel</Button>
            <Button variant="danger" size="sm" onClick={handleEscalateSubmit}>Confirm escalation</Button>
          </>
        }
      >
        <div className="space-y-2">
          <label className="text-[13px] font-medium text-[var(--cs-text)]">Why does this need urgent attention?</label>
          <Textarea
            value={escalationReason}
            onChange={(e) => {
              setEscalationReason(e.target.value);
              if (escalationError) setEscalationError(null);
            }}
            placeholder="Share what's at risk or who needs to sign off..."
          />
          {escalationError ? <p className="text-[12px] text-[var(--cs-critical-text)]">{escalationError}</p> : null}
        </div>
      </Dialog>

      {/* Link Report Dialog */}
      <Dialog
        open={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        title="Add a caller report to this incident"
        description="Choose a report to group under this shared incident."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setLinkModalOpen(false)}>Cancel</Button>
            <Button variant="primary" size="sm" disabled={!selectedReportToLink} onClick={handleConfirmLink}>
              Add report
            </Button>
          </>
        }
      >
        {unlinkedReports.length === 0 ? (
          <p className="text-[13.5px] text-[var(--cs-text-secondary)]">All current reports are already part of this incident.</p>
        ) : (
          <div className="space-y-2.5">
            {unlinkedReports.map((rep) => (
              <label
                key={rep.id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition",
                  selectedReportToLink === rep.id
                    ? "border-[var(--cs-primary)] bg-[var(--cs-primary-soft)]/50"
                    : "border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] hover:border-[var(--cs-border-strong)]"
                )}
              >
                <input
                  type="radio"
                  name="report-to-link"
                  value={rep.id}
                  checked={selectedReportToLink === rep.id}
                  onChange={(e) => setSelectedReportToLink(e.target.value)}
                  className="mt-1 accent-[var(--cs-primary)]"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[var(--cs-text)]">{rep.callerReference}</span>
                    <span className="font-mono text-[11px] text-[var(--cs-text-muted)]">{rep.id}</span>
                    {rep.linkedIncidentId ? <Badge variant="outline">Currently {rep.linkedIncidentId}</Badge> : <Badge variant="warning">Unlinked</Badge>}
                  </div>
                  <p className="mt-1 text-[12.5px] text-[var(--cs-text-secondary)]">{rep.summary}</p>
                </div>
              </label>
            ))}
          </div>
        )}
      </Dialog>

      {/* Separate Confirmation Dialog */}
      <Dialog
        open={unlinkTargetId !== null}
        onClose={() => setUnlinkTargetId(null)}
        title="Separate this report?"
        description="Nothing gets deleted. The caller's report simply returns to Reports for fresh review."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setUnlinkTargetId(null)}>Cancel</Button>
            <Button variant="danger" size="sm" onClick={handleConfirmUnlink}>Separate report</Button>
          </>
        }
      >
        <p className="text-[13.5px] leading-6 text-[var(--cs-text-secondary)]">
          CommonSignal keeps every caller&apos;s observation independent so you can reassign or review{" "}
          <span className="font-mono font-medium text-[var(--cs-text)]">{unlinkTargetId}</span> anytime.
        </p>
      </Dialog>
    </div>
  );
}
