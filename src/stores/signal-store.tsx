"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  CallLabScenario,
  CallLabState,
  CallSession,
  CommonSignalEvent,
  Incident,
  IncidentStatus,
  MatchDecisionState,
  Report,
  SignalDataset,
  TranscriptEntry,
  WorkspaceSettings,
} from "@/domain/types";
import { createInitialDemoDataset } from "@/services/demo/fixtures";
import { CALL_LAB_SCENARIOS } from "@/services/demo/call-lab-scenarios";
import { buildCandidateMatch } from "@/services/incidents/matching";
import { LocalDemoRealtimeAdapter } from "@/services/api/realtime-adapter";
import type { CommonSignalRepository } from "@/services/api/repository";

const STORAGE_KEY = "commonsignal_preview_state_v2";

function nowIso(): string {
  return new Date().toISOString();
}

function createInitialCallLabState(): CallLabState {
  return {
    activeScenarioId: "scenario-1",
    status: "idle",
    currentStepIndex: -1,
    completedScenarios: [],
    liveTranscript: [],
    liveEvents: [],
    activeCallId: null,
    activeReportId: null,
    activeIncidentId: null,
    playbackSpeedMs: 1,
  };
}

interface SignalStoreValue {
  dataset: SignalDataset;
  hydrated: boolean;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (value: boolean) => void;
  toggleSidebar: () => void;
  callLab: CallLabState;
  lastRealtimeEvent: CommonSignalEvent | null;
  repository: CommonSignalRepository;
  // Direct convenience mutators
  updateIncidentStatus: (id: string, status: IncidentStatus) => void;
  assignIncident: (id: string, operatorId: string | null) => void;
  escalateIncident: (id: string, reason: string) => void;
  addInternalNote: (id: string, content: string) => void;
  linkReport: (reportId: string, incidentId: string) => void;
  unlinkReport: (reportId: string) => void;
  setMatchDecision: (reportId: string, decision: MatchDecisionState) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (patch: Partial<WorkspaceSettings>) => void;
  syncFromServerWorkspace: (snapshot: Partial<Pick<SignalDataset, "incidents" | "reports" | "matches" | "timeline">>) => void;
  resetDemoData: () => void;
  // Call Lab controls
  selectCallLabScenario: (scenarioId: CallLabScenario["id"]) => void;
  startCallLab: (scenarioId?: CallLabScenario["id"]) => void;
  pauseCallLab: () => void;
  continueCallLab: () => void;
  stepCallLab: () => void;
  resetCallLab: () => void;
}

const SignalStoreContext = createContext<SignalStoreValue | null>(null);

export function SignalStoreProvider({ children }: { children: ReactNode }) {
  const [dataset, setDataset] = useState<SignalDataset>(() => createInitialDemoDataset());
  const [callLab, setCallLab] = useState<CallLabState>(() => createInitialCallLabState());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [lastRealtimeEvent, setLastRealtimeEvent] = useState<CommonSignalEvent | null>(null);

  const adapterRef = useRef(new LocalDemoRealtimeAdapter());
  const datasetRef = useRef(dataset);
  const callLabRef = useRef(callLab);

  useEffect(() => {
    datasetRef.current = dataset;
  }, [dataset]);

  useEffect(() => {
    callLabRef.current = callLab;
  }, [callLab]);

  // Subscribe to local demo realtime adapter (mirroring future SSE/WebSocket architecture)
  useEffect(() => {
    const adapter = adapterRef.current;
    const unsubscribe = adapter.subscribe((event) => {
      setLastRealtimeEvent(event);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Hydrate persisted demo session from localStorage
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<SignalDataset>;
        if (parsed && Array.isArray(parsed.incidents) && Array.isArray(parsed.reports)) {
          setDataset(parsed as SignalDataset);
        }
      }
    } catch {
      // Ignore corrupt localStorage entries and keep clean fixtures
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist demo modifications within browser session
  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(dataset));
    } catch {
      // Ignore storage quota errors
    }
  }, [dataset, hydrated]);

  const emitEvent = useCallback((event: CommonSignalEvent) => {
    adapterRef.current.publishLocal(event);
  }, []);

  const updateIncidentStatus = useCallback(
    (id: string, status: IncidentStatus) => {
      const ts = nowIso();
      const tlEvent = {
        id: `TL-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        incidentId: id,
        type: "status_changed" as const,
        timestamp: ts,
        title: `Status changed to ${status}`,
        description: `Operator updated incident ${id} workflow status to "${status}".`,
        actor: "Maya Patel (Demo Operator)",
      };
      setDataset((prev) => ({
        ...prev,
        incidents: prev.incidents.map((inc) =>
          inc.id === id
            ? {
                ...inc,
                status,
                escalationFlag: status === "Escalated" ? true : inc.escalationFlag,
                lastUpdatedAt: ts,
              }
            : inc
        ),
        timeline: [tlEvent, ...prev.timeline],
        notifications: [
          {
            id: `NTF-${Date.now()}`,
            title: `${id} status updated`,
            description: `Moved to ${status}.`,
            timestamp: ts,
            read: false,
            kind: "status",
            href: `/incidents/${id}`,
          },
          ...prev.notifications.slice(0, 19),
        ],
      }));
      emitEvent({ type: "incident.updated", payload: { incidentId: id, patch: { status }, event: tlEvent } });
    },
    [emitEvent]
  );

  const assignIncident = useCallback(
    (id: string, operatorId: string | null) => {
      const ts = nowIso();
      setDataset((prev) => {
        const operator = prev.operators.find((o) => o.id === operatorId);
        const tlEvent = {
          id: `TL-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          incidentId: id,
          type: "assigned" as const,
          timestamp: ts,
          title: operator ? `Assigned to ${operator.name}` : "Incident unassigned",
          description: operator
            ? `${operator.name} (${operator.team}) took operational ownership of ${id}.`
            : `Ownership cleared for ${id}; awaiting reassignment.`,
          actor: "Maya Patel (Demo Operator)",
        };
        return {
          ...prev,
          incidents: prev.incidents.map((inc) =>
            inc.id === id
              ? {
                  ...inc,
                  assignedOperatorId: operatorId,
                  assignedTeam: operator ? operator.team : "Unassigned",
                  lastUpdatedAt: ts,
                }
              : inc
          ),
          timeline: [tlEvent, ...prev.timeline],
        };
      });
    },
    []
  );

  const escalateIncident = useCallback(
    (id: string, reason: string) => {
      const ts = nowIso();
      const tlEvent = {
        id: `TL-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        incidentId: id,
        type: "escalated" as const,
        timestamp: ts,
        title: "Escalated for duty review",
        description: reason,
        actor: "Maya Patel (Demo Operator)",
      };
      setDataset((prev) => ({
        ...prev,
        incidents: prev.incidents.map((inc) =>
          inc.id === id
            ? {
                ...inc,
                status: "Escalated",
                severity: inc.severity === "Low" ? "Medium" : inc.severity === "Medium" ? "High" : inc.severity,
                escalationFlag: true,
                escalationReason: reason,
                lastUpdatedAt: ts,
              }
            : inc
        ),
        timeline: [tlEvent, ...prev.timeline],
        notifications: [
          {
            id: `NTF-${Date.now()}`,
            title: `${id} escalated`,
            description: reason,
            timestamp: ts,
            read: false,
            kind: "escalation",
            href: `/incidents/${id}`,
          },
          ...prev.notifications.slice(0, 19),
        ],
      }));
      emitEvent({
        type: "incident.escalated",
        payload: { incidentId: id, reason, actor: "Maya Patel", timestamp: ts },
      });
    },
    [emitEvent]
  );

  const addInternalNote = useCallback((id: string, content: string) => {
    const ts = nowIso();
    setDataset((prev) => {
      const note = {
        id: `NOTE-${Date.now()}`,
        incidentId: id,
        authorId: "OP-01",
        authorName: "Maya Patel",
        createdAt: ts,
        content,
      };
      const tlEvent = {
        id: `TL-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        incidentId: id,
        type: "note_added" as const,
        timestamp: ts,
        title: "Internal note added",
        description: content,
        actor: "Maya Patel",
      };
      return {
        ...prev,
        incidents: prev.incidents.map((inc) =>
          inc.id === id
            ? { ...inc, notes: [note, ...inc.notes], lastUpdatedAt: ts }
            : inc
        ),
        timeline: [tlEvent, ...prev.timeline],
      };
    });
  }, []);

  const linkReport = useCallback(
    (reportId: string, incidentId: string) => {
      const ts = nowIso();
      setDataset((prev) => {
        const report = prev.reports.find((r) => r.id === reportId);
        const target = prev.incidents.find((i) => i.id === incidentId);
        if (!report || !target) return prev;

        const existingMatch = prev.matches.find(
          (m) => m.reportId === reportId && m.incidentId === incidentId
        );
        const match = existingMatch
          ? { ...existingMatch, decision: "confirmed" as const, reviewedBy: "Maya Patel", evaluatedAt: ts }
          : {
              ...buildCandidateMatch(report, target, prev.locations, ts),
              decision: "confirmed" as const,
              reviewedBy: "Maya Patel",
            };

        const oldIncidentId = report.linkedIncidentId;
        const mergedFloors = Array.from(
          new Set([...target.affectedFloors, ...report.extracted.affectedFloors])
        ).sort((a, b) => a - b);

        const nextIncidents = prev.incidents.map((inc) => {
          if (oldIncidentId && oldIncidentId !== incidentId && inc.id === oldIncidentId) {
            return {
              ...inc,
              reportIds: inc.reportIds.filter((rid) => rid !== reportId),
              lastUpdatedAt: ts,
            };
          }
          if (inc.id === incidentId) {
            return {
              ...inc,
              reportIds: inc.reportIds.includes(reportId) ? inc.reportIds : [...inc.reportIds, reportId],
              affectedFloors: mergedFloors,
              lastUpdatedAt: ts,
            };
          }
          return inc;
        });

        const nextReports = prev.reports.map((r) =>
          r.id === reportId
            ? {
                ...r,
                linkedIncidentId: incidentId,
                candidateIncidentId: incidentId,
                matchId: match.id,
                processingState: "matched" as const,
                reviewState: "confirmed" as const,
              }
            : r
        );

        const nextMatches = existingMatch
          ? prev.matches.map((m) => (m.id === match.id ? match : m))
          : [match, ...prev.matches];

        const nextCalls = prev.calls.map((c) =>
          c.reportId === reportId ? { ...c, incidentId, processingStage: "incident_updated" as const } : c
        );

        const tlEvent = {
          id: `TL-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          incidentId,
          type: "report_linked" as const,
          timestamp: ts,
          title: `Report ${reportId} linked`,
          description: `${report.callerReference} report confirmed and linked to ${incidentId}. Affected floors: ${mergedFloors.join(", ")}.`,
          actor: "Maya Patel (Demo Operator)",
          reportId,
        };

        return {
          ...prev,
          incidents: nextIncidents,
          reports: nextReports,
          matches: nextMatches,
          calls: nextCalls,
          timeline: [tlEvent, ...prev.timeline],
          evidence: [
            {
              id: `EV-${Date.now()}`,
              reportId,
              incidentId,
              type: "caller_report",
              excerpt: report.summary,
              recordedAt: ts,
              confidence: match.confidence,
            },
            ...prev.evidence.filter((e) => !(e.reportId === reportId && e.incidentId === incidentId)),
          ],
        };
      });
    },
    []
  );

  const unlinkReport = useCallback((reportId: string) => {
    const ts = nowIso();
    setDataset((prev) => {
      const report = prev.reports.find((r) => r.id === reportId);
      if (!report || !report.linkedIncidentId) return prev;
      const oldIncidentId = report.linkedIncidentId;

      const tlEvent = {
        id: `TL-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        incidentId: oldIncidentId,
        type: "report_unlinked" as const,
        timestamp: ts,
        title: `Report ${reportId} unlinked`,
        description: `Operator separated ${report.callerReference} report from ${oldIncidentId} for independent review.`,
        actor: "Maya Patel (Demo Operator)",
        reportId,
      };

      return {
        ...prev,
        incidents: prev.incidents.map((inc) =>
          inc.id === oldIncidentId
            ? {
                ...inc,
                reportIds: inc.reportIds.filter((rid) => rid !== reportId),
                lastUpdatedAt: ts,
              }
            : inc
        ),
        reports: prev.reports.map((r) =>
          r.id === reportId
            ? {
                ...r,
                linkedIncidentId: null,
                processingState: "unlinked",
                reviewState: "needs_review",
              }
            : r
        ),
        matches: prev.matches.map((m) =>
          m.reportId === reportId && m.incidentId === oldIncidentId
            ? { ...m, decision: "rejected", reviewedBy: "Maya Patel", evaluatedAt: ts }
            : m
        ),
        calls: prev.calls.map((c) => (c.reportId === reportId ? { ...c, incidentId: null } : c)),
        timeline: [tlEvent, ...prev.timeline],
      };
    });
  }, []);

  const setMatchDecision = useCallback(
    (reportId: string, decision: MatchDecisionState) => {
      const ts = nowIso();
      const target = datasetRef.current.reports.find((r) => r.id === reportId);
      if (!target) return;
      if (decision === "confirmed" && target.candidateIncidentId) {
        linkReport(reportId, target.candidateIncidentId);
        return;
      }
      setDataset((prev) => ({
        ...prev,
        reports: prev.reports.map((r) =>
          r.id === reportId
            ? {
                ...r,
                reviewState: decision,
                processingState: decision === "rejected" ? "unlinked" : "pending_review",
              }
            : r
        ),
        matches: prev.matches.map((m) =>
          m.reportId === reportId ? { ...m, decision, reviewedBy: "Maya Patel", evaluatedAt: ts } : m
        ),
      }));
    },
    [linkReport]
  );

  const markNotificationRead = useCallback((id: string) => {
    setDataset((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setDataset((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const updateSettings = useCallback((patch: Partial<WorkspaceSettings>) => {
    setDataset((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
        // Never allow client UI to spoof backend Twilio connectivity
        twilioStatus: "unconfigured",
        realtimeTransportStatus: "local_demo_state",
      },
    }));
  }, []);

  const syncFromServerWorkspace = useCallback(
    (snapshot: Partial<Pick<SignalDataset, "incidents" | "reports" | "matches" | "timeline">>) => {
      setDataset((prev) => ({
        ...prev,
        incidents: snapshot.incidents ?? prev.incidents,
        reports: snapshot.reports ?? prev.reports,
        matches: snapshot.matches ?? prev.matches,
        timeline: snapshot.timeline ?? prev.timeline,
      }));
    },
    []
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialDemoDataset();
    setDataset(fresh);
    setCallLab(createInitialCallLabState());
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  // ---------- CALL LAB SIMULATION ENGINE ----------
  const executeCallLabStep = useCallback(
    (scenario: CallLabScenario, nextIndex: number) => {
      const step = scenario.steps[nextIndex];
      if (!step) return;

      const ts = nowIso();
      const currentLab = callLabRef.current;

      const transcriptEntry: TranscriptEntry | null = step.transcriptEntry
        ? {
            id: `TR-SIM-${Date.now()}-${nextIndex}`,
            timestamp: ts,
            ...step.transcriptEntry,
          }
        : null;

      let eventType: CommonSignalEvent["type"] = "call.transcript.updated";
      let eventMessage = `${step.title} — ${step.detail}`;
      let activeCallId = currentLab.activeCallId;
      let activeReportId = currentLab.activeReportId;
      let activeIncidentId = currentLab.activeIncidentId;

      if (step.sideEffect === "create_call") {
        const nextCallNum = 812 + datasetRef.current.calls.filter((c) => c.id.startsWith("CALL-8") && Number(c.id.replace("CALL-", "")) >= 812).length;
        activeCallId = `CALL-${nextCallNum}`;
        const newCall: CallSession = {
          id: activeCallId,
          reference: `CALL-0${nextCallNum}`,
          callerId: `CLR-414${scenario.index}`,
          callerReference: scenario.callerReference,
          startedAt: ts,
          durationSeconds: 0,
          status: "simulated",
          processingStage: "call_received",
          completedStages: ["call_received"],
          reportId: null,
          incidentId: null,
          scenarioTag: scenario.badge,
          intent:
            scenario.id === "scenario-1"
              ? "incident_report"
              : scenario.id === "scenario-2"
                ? "follow_up_report"
                : "status_inquiry",
          transcript: transcriptEntry ? [transcriptEntry] : [],
          isSimulated: true,
        };
        eventType = "call.started";
        eventMessage = `${scenario.callerReference} connected to simulated voice scenario.`;
        setDataset((prev) => ({
          ...prev,
          calls: [newCall, ...prev.calls],
        }));
        emitEvent({
          type: "call.started",
          payload: { callSessionId: activeCallId, callerReference: scenario.callerReference, startedAt: ts },
        });
      } else if (step.sideEffect === "create_report_and_incident") {
        const nextIncNum =
          109 + datasetRef.current.incidents.filter((i) => /^CS-1(09|[1-9]\d)$/.test(i.id)).length;
        const incId = `CS-${nextIncNum}`;
        const nextRepNum = 312 + datasetRef.current.reports.length - 11;
        const repId = `RPT-${Math.max(312, nextRepNum)}`;
        activeIncidentId = incId;
        activeReportId = repId;

        const newReport: Report = {
          id: repId,
          callerId: "CLR-4141",
          callerReference: scenario.callerReference,
          callSessionId: activeCallId ?? "CALL-812",
          receivedAt: ts,
          source: "Call Lab Simulation",
          processingState: "matched",
          summary: "No water in North Residence Building B, floors 2 and 3, starting around 07:00.",
          rawExcerpt: "There is no water in North Residence Building B. The second and third floors. It started around seven this morning.",
          extracted: {
            issue: "No running water",
            category: "Water Supply",
            locationText: "North Residence B, Floors 2 & 3",
            buildingId: "LOC-NRB",
            affectedFloors: [2, 3],
            startedAround: "07:00",
            urgencySignal: "elevated",
            keywords: ["water", "north residence b", "building b", "second floor", "third floor"],
          },
          linkedIncidentId: incId,
          candidateIncidentId: incId,
          matchId: `MAT-${repId}-${incId}`,
          reviewState: "confirmed",
          isDemoSimulation: true,
        };

        const newIncident: Incident = {
          id: incId,
          title: "Water Outage — North Residence B",
          description:
            "Caller reported no running water on floors 2 and 3 of North Residence Building B starting around 07:00.",
          category: "Water Supply",
          severity: "Medium",
          status: "Awaiting Facilities Review",
          primaryLocationId: "LOC-NRB",
          affectedLocationIds: ["LOC-NRB"],
          affectedFloors: [2, 3],
          affectedZoneNote: "Floors 2–3",
          firstReportedAt: ts,
          lastUpdatedAt: ts,
          assignedOperatorId: "OP-02",
          assignedTeam: "Plumbing & Utilities",
          reportIds: [repId],
          escalationFlag: false,
          notes: [],
          isSynthetic: true,
        };

        eventType = "incident.created";
        eventMessage = `Created ${repId} and opened shared incident ${incId}.`;

        setDataset((prev) => ({
          ...prev,
          incidents: [newIncident, ...prev.incidents],
          reports: [newReport, ...prev.reports],
          matches: [
            {
              id: `MAT-${repId}-${incId}`,
              reportId: repId,
              incidentId: incId,
              confidence: 0.99,
              decision: "confirmed",
              rationale: `Origin report that opened ${incId}.`,
              evaluatedAt: ts,
              reviewedBy: "Initial Intake",
              factors: [
                { key: "location", label: "Location similarity", score: 1, explanation: "Defines primary building North Residence B." },
                { key: "category", label: "Category similarity", score: 1, explanation: "Defines Water Supply category." },
                { key: "time_overlap", label: "Time overlap", score: 1, explanation: "Origin report timestamp." },
                { key: "symptom", label: "Symptom similarity", score: 1, explanation: "Baseline no-water wording." },
              ],
            },
            ...prev.matches,
          ],
          timeline: [
            {
              id: `TL-${Date.now()}`,
              incidentId: incId,
              type: "incident_created",
              timestamp: ts,
              title: `Incident ${incId} opened`,
              description: `Opened from ${scenario.callerReference} report ${repId}.`,
              actor: "Voice intake",
              reportId: repId,
            },
            ...prev.timeline,
          ],
          evidence: [
            {
              id: `EV-${Date.now()}`,
              reportId: repId,
              incidentId: incId,
              type: "caller_report",
              excerpt: newReport.summary,
              recordedAt: ts,
              confidence: 0.99,
            },
            ...prev.evidence,
          ],
          calls: prev.calls.map((c) =>
            c.id === activeCallId
              ? {
                  ...c,
                  reportId: repId,
                  incidentId: incId,
                  processingStage: step.stage,
                  completedStages: Array.from(new Set([...c.completedStages, step.stage])),
                  transcript: transcriptEntry ? [...c.transcript, transcriptEntry] : c.transcript,
                }
              : c
          ),
          notifications: [
            {
              id: `NTF-${Date.now()}`,
              title: `New incident ${incId}`,
              description: "Water Outage — North Residence B opened from a simulated call.",
              timestamp: ts,
              read: false,
              kind: "signal",
              href: `/incidents/${incId}`,
            },
            ...prev.notifications.slice(0, 19),
          ],
        }));
        emitEvent({ type: "incident.created", payload: { incident: newIncident } });
      } else if (step.sideEffect === "match_and_link_report") {
        // Attach to latest scenario incident CS-109+ if present, otherwise CS-104
        const simIncident =
          datasetRef.current.incidents.find((i) => /^CS-1(09|[1-9]\d)$/.test(i.id)) ??
          datasetRef.current.incidents.find((i) => i.id === "CS-104") ??
          datasetRef.current.incidents[0];
        const targetId = simIncident.id;
        const nextRepNum = 312 + datasetRef.current.reports.length - 11;
        const repId = `RPT-${Math.max(312, nextRepNum)}`;
        activeIncidentId = targetId;
        activeReportId = repId;

        const newReport: Report = {
          id: repId,
          callerId: "CLR-4142",
          callerReference: scenario.callerReference,
          callSessionId: activeCallId ?? "CALL-813",
          receivedAt: ts,
          source: "Call Lab Simulation",
          processingState: "matched",
          summary: "Confirmed water outage on floor 2 of North Residence Building B.",
          rawExcerpt: "Water has also stopped on our second floor. Building B — North Residence Building B.",
          extracted: {
            issue: "Water stopped on floor 2",
            category: "Water Supply",
            locationText: "North Residence B, Floor 2",
            buildingId: "LOC-NRB",
            affectedFloors: [2],
            urgencySignal: "elevated",
            keywords: ["water", "stopped", "second floor", "building b", "north residence"],
          },
          linkedIncidentId: targetId,
          candidateIncidentId: targetId,
          matchId: `MAT-${repId}-${targetId}`,
          reviewState: "confirmed",
          isDemoSimulation: true,
        };

        const match = {
          ...buildCandidateMatch(newReport, simIncident, datasetRef.current.locations, ts),
          confidence: 0.93,
          decision: "confirmed" as const,
          reviewedBy: "Matched intake",
          rationale: `Strong alignment with ${targetId} — same building, same problem, and similar report time.`,
        };

        eventType = "report.matched";
        eventMessage = `Matched ${repId} → ${targetId} and preserved separate report record.`;

        setDataset((prev) => ({
          ...prev,
          reports: [newReport, ...prev.reports],
          matches: [match, ...prev.matches],
          incidents: prev.incidents.map((inc) =>
            inc.id === targetId
              ? {
                  ...inc,
                  reportIds: [...inc.reportIds, repId],
                  affectedFloors: Array.from(new Set([...inc.affectedFloors, 2])).sort((a, b) => a - b),
                  lastUpdatedAt: ts,
                }
              : inc
          ),
          timeline: [
            {
              id: `TL-${Date.now()}`,
              incidentId: targetId,
              type: "report_linked",
              timestamp: ts,
              title: `Additional report added (${repId})`,
              description: `${scenario.callerReference} confirmed Building B floor 2. Linked as a separate voice on ${targetId}.`,
              actor: "Voice intake",
              reportId: repId,
            },
            ...prev.timeline,
          ],
          evidence: [
            {
              id: `EV-${Date.now()}`,
              reportId: repId,
              incidentId: targetId,
              type: "caller_report",
              excerpt: newReport.summary,
              recordedAt: ts,
              confidence: 0.93,
            },
            ...prev.evidence,
          ],
          calls: prev.calls.map((c) =>
            c.id === activeCallId
              ? {
                  ...c,
                  reportId: repId,
                  incidentId: targetId,
                  processingStage: step.stage,
                  completedStages: Array.from(new Set([...c.completedStages, step.stage])),
                  transcript: transcriptEntry ? [...c.transcript, transcriptEntry] : c.transcript,
                }
              : c
          ),
          notifications: [
            {
              id: `NTF-${Date.now()}`,
              title: `Report linked to ${targetId}`,
              description: `${scenario.callerReference} added without creating a duplicate incident.`,
              timestamp: ts,
              read: false,
              kind: "match",
              href: `/incidents/${targetId}`,
            },
            ...prev.notifications.slice(0, 19),
          ],
        }));
        emitEvent({ type: "report.matched", payload: { match } });
      } else if (step.sideEffect === "respond_status_inquiry") {
        const simIncident =
          datasetRef.current.incidents.find((i) => /^CS-1(09|[1-9]\d)$/.test(i.id)) ??
          datasetRef.current.incidents.find((i) => i.id === "CS-104") ??
          datasetRef.current.incidents[0];
        activeIncidentId = simIncident.id;
        eventType = "incident.updated";
        eventMessage = `Retrieved ${simIncident.id} (${simIncident.status}, ${simIncident.reportIds.length} reports linked). No duplicate created.`;

        setDataset((prev) => ({
          ...prev,
          timeline: [
            {
              id: `TL-${Date.now()}`,
              incidentId: simIncident.id,
              type: "status_inquiry",
              timestamp: ts,
              title: "Status inquiry answered",
              description: `${scenario.callerReference} asked whether the water issue was already reported. Shared status "${simIncident.status}" was provided.`,
              actor: "Voice assistant",
            },
            ...prev.timeline,
          ],
          calls: prev.calls.map((c) =>
            c.id === activeCallId
              ? {
                  ...c,
                  incidentId: simIncident.id,
                  processingStage: step.stage,
                  completedStages: Array.from(new Set([...c.completedStages, step.stage])),
                  transcript: transcriptEntry ? [...c.transcript, transcriptEntry] : c.transcript,
                }
              : c
          ),
        }));
      } else {
        // Normal transcript progression or completion
        setDataset((prev) => ({
          ...prev,
          calls: prev.calls.map((c) =>
            c.id === activeCallId
              ? {
                  ...c,
                  processingStage: step.stage,
                  durationSeconds:
                    step.sideEffect === "complete_call" ? 48 + scenario.index * 12 : c.durationSeconds + 11,
                  completedStages: Array.from(new Set([...c.completedStages, step.stage])),
                  transcript: transcriptEntry ? [...c.transcript, transcriptEntry] : c.transcript,
                }
              : c
          ),
        }));
        if (step.sideEffect === "complete_call") {
          eventType = "call.completed";
          eventMessage = `Scenario ${scenario.index} completed and synced across workspace.`;
        }
      }

      const isFinalStep = nextIndex >= scenario.steps.length - 1;
      setCallLab((prev) => ({
        ...prev,
        activeScenarioId: scenario.id,
        currentStepIndex: nextIndex,
        status: isFinalStep ? "completed" : prev.status,
        completedScenarios: isFinalStep
          ? Array.from(new Set([...prev.completedScenarios, scenario.id]))
          : prev.completedScenarios,
        activeCallId,
        activeReportId,
        activeIncidentId,
        liveTranscript: transcriptEntry ? [...prev.liveTranscript, transcriptEntry] : prev.liveTranscript,
        liveEvents: [
          { id: `EVL-${Date.now()}-${nextIndex}`, timestamp: ts, eventType, message: eventMessage },
          ...prev.liveEvents,
        ],
      }));
    },
    [emitEvent]
  );

  // Automatic playback timer for Call Lab
  useEffect(() => {
    if (callLab.status !== "playing" || !callLab.activeScenarioId) return;
    const scenario = CALL_LAB_SCENARIOS.find((s) => s.id === callLab.activeScenarioId);
    if (!scenario) return;

    const nextIndex = callLab.currentStepIndex + 1;
    if (nextIndex >= scenario.steps.length) {
      setCallLab((prev) => ({
        ...prev,
        status: "completed",
        completedScenarios: Array.from(new Set([...prev.completedScenarios, scenario.id])),
      }));
      return;
    }

    const delay = callLab.currentStepIndex === -1 ? 220 : Math.round(scenario.steps[nextIndex].delayMs / callLab.playbackSpeedMs);
    const timer = window.setTimeout(() => {
      executeCallLabStep(scenario, nextIndex);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [callLab.status, callLab.activeScenarioId, callLab.currentStepIndex, callLab.playbackSpeedMs, executeCallLabStep]);

  const selectCallLabScenario = useCallback((scenarioId: CallLabScenario["id"]) => {
    setCallLab((prev) => ({
      ...prev,
      activeScenarioId: scenarioId,
      status: "idle",
      currentStepIndex: -1,
      liveTranscript: [],
      activeCallId: null,
      activeReportId: null,
    }));
  }, []);

  const startCallLab = useCallback(
    (scenarioId?: CallLabScenario["id"]) => {
      const targetId = scenarioId ?? callLabRef.current.activeScenarioId ?? "scenario-1";
      setCallLab((prev) => ({
        ...prev,
        activeScenarioId: targetId,
        status: "playing",
        currentStepIndex: -1,
        liveTranscript: [],
        activeCallId: null,
        activeReportId: null,
      }));
    },
    []
  );

  const pauseCallLab = useCallback(() => {
    setCallLab((prev) => (prev.status === "playing" ? { ...prev, status: "paused" } : prev));
  }, []);

  const continueCallLab = useCallback(() => {
    setCallLab((prev) => (prev.status === "paused" ? { ...prev, status: "playing" } : prev));
  }, []);

  const stepCallLab = useCallback(() => {
    const scenarioId = callLabRef.current.activeScenarioId ?? "scenario-1";
    const scenario = CALL_LAB_SCENARIOS.find((s) => s.id === scenarioId);
    if (!scenario) return;
    const nextIndex = callLabRef.current.currentStepIndex + 1;
    if (nextIndex >= scenario.steps.length) return;
    setCallLab((prev) => ({ ...prev, status: "paused" }));
    executeCallLabStep(scenario, nextIndex);
  }, [executeCallLabStep]);

  const resetCallLab = useCallback(() => {
    setCallLab((prev) => ({
      ...createInitialCallLabState(),
      activeScenarioId: prev.activeScenarioId ?? "scenario-1",
    }));
  }, []);

  // Build repository adapter facade matching CommonSignalRepository
  const repository = useMemo<CommonSignalRepository>(
    () => ({
      getIncidents: async () => datasetRef.current.incidents,
      getIncidentById: async (id) => datasetRef.current.incidents.find((i) => i.id === id),
      getReports: async () => datasetRef.current.reports,
      getCalls: async () => datasetRef.current.calls,
      getOperators: async () => datasetRef.current.operators,
      getIncidentTimeline: async (id) => datasetRef.current.timeline.filter((t) => t.incidentId === id),
      updateIncidentStatus: async (id, status) => updateIncidentStatus(id, status),
      assignIncident: async (id, operatorId) => assignIncident(id, operatorId),
      escalateIncident: async (id, reason) => escalateIncident(id, reason),
      addInternalNote: async (id, content) => addInternalNote(id, content),
      linkReport: async (reportId, incidentId) => linkReport(reportId, incidentId),
      unlinkReport: async (reportId) => unlinkReport(reportId),
      setMatchDecision: async (reportId, decision) => setMatchDecision(reportId, decision),
      updateSettings: async (patch) => updateSettings(patch),
      startDemoScenario: async (scenarioId) => startCallLab(scenarioId),
      resetDemoScenario: async () => resetDemoData(),
    }),
    [
      updateIncidentStatus,
      assignIncident,
      escalateIncident,
      addInternalNote,
      linkReport,
      unlinkReport,
      setMatchDecision,
      updateSettings,
      startCallLab,
      resetDemoData,
    ]
  );

  const value = useMemo<SignalStoreValue>(
    () => ({
      dataset,
      hydrated,
      sidebarCollapsed,
      setSidebarCollapsed,
      toggleSidebar: () => setSidebarCollapsed((c) => !c),
      callLab,
      lastRealtimeEvent,
      repository,
      updateIncidentStatus,
      assignIncident,
      escalateIncident,
      addInternalNote,
      linkReport,
      unlinkReport,
      setMatchDecision,
      markNotificationRead,
      markAllNotificationsRead,
      updateSettings,
      syncFromServerWorkspace,
      resetDemoData,
      selectCallLabScenario,
      startCallLab,
      pauseCallLab,
      continueCallLab,
      stepCallLab,
      resetCallLab,
    }),
    [
      dataset,
      hydrated,
      sidebarCollapsed,
      callLab,
      lastRealtimeEvent,
      repository,
      updateIncidentStatus,
      assignIncident,
      escalateIncident,
      addInternalNote,
      linkReport,
      unlinkReport,
      setMatchDecision,
      markNotificationRead,
      markAllNotificationsRead,
      updateSettings,
      syncFromServerWorkspace,
      resetDemoData,
      selectCallLabScenario,
      startCallLab,
      pauseCallLab,
      continueCallLab,
      stepCallLab,
      resetCallLab,
    ]
  );

  return <SignalStoreContext.Provider value={value}>{children}</SignalStoreContext.Provider>;
}

export function useSignalStore() {
  const ctx = useContext(SignalStoreContext);
  if (!ctx) throw new Error("useSignalStore must be used inside SignalStoreProvider");
  return ctx;
}
