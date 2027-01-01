import { randomUUID } from "node:crypto";
import type {
  Incident,
  IncidentCategory,
  IncidentMatch,
  IncidentSeverity,
  Location,
  Report,
  SignalDataset,
  TimelineEvent,
} from "@/domain/types";
import { createInitialDemoDataset } from "@/services/demo/fixtures";
import { buildCandidateMatch } from "@/services/incidents/matching";

export interface ConversationMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  toolExecutions?: ToolExecutionRecord[];
}

export interface ToolExecutionRecord {
  id: string;
  toolName: string;
  status: "succeeded" | "failed";
  summary: string;
  timestamp: string;
  incidentId?: string;
  reportId?: string;
}

export interface ConversationSession {
  id: string;
  workspaceId: string;
  callerReference: string;
  callerRoleHint: string;
  channel: "browser_playground" | "twilio_voice";
  status: "active" | "completed" | "error";
  createdAt: string;
  updatedAt: string;
  messages: ConversationMessage[];
  linkedReportIds: string[];
  linkedIncidentIds: string[];
  toolHistory: ToolExecutionRecord[];
  lastError: { code: string; message: string; timestamp: string } | null;
}

interface ServerStoreState {
  dataset: SignalDataset;
  conversations: Map<string, ConversationSession>;
  mutationQueue: Promise<void>;
}

const GLOBAL_KEY = "__commonsignal_server_store_v1__";

function getState(): ServerStoreState {
  const g = globalThis as unknown as Record<string, ServerStoreState | undefined>;
  if (!g[GLOBAL_KEY]) {
    g[GLOBAL_KEY] = {
      dataset: createInitialDemoDataset(),
      conversations: new Map<string, ConversationSession>(),
      mutationQueue: Promise.resolve(),
    };
  }
  return g[GLOBAL_KEY]!;
}

/**
 * Serializes atomic mutations across concurrent callers so incident IDs
 * and report counts stay strictly consistent.
 */
export async function withWorkspaceLock<T>(fn: (state: ServerStoreState) => T | Promise<T>): Promise<T> {
  const state = getState();
  let release!: () => void;
  const previous = state.mutationQueue;
  state.mutationQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  try {
    return await fn(state);
  } finally {
    release();
  }
}

export function getWorkspaceSnapshot() {
  const state = getState();
  return {
    organisation: state.dataset.organisation,
    locations: state.dataset.locations,
    incidents: state.dataset.incidents,
    reports: state.dataset.reports,
    matches: state.dataset.matches,
    timeline: state.dataset.timeline,
  };
}

export function createConversationSession(input: {
  callerReference: string;
  callerRoleHint?: string;
  workspaceId?: string;
  channel?: "browser_playground" | "twilio_voice";
}): ConversationSession {
  const state = getState();
  const id = `CONV-${randomUUID().slice(0, 8).toUpperCase()}`;
  const now = new Date().toISOString();
  const session: ConversationSession = {
    id,
    workspaceId: input.workspaceId ?? state.dataset.organisation.id,
    callerReference: input.callerReference,
    callerRoleHint: input.callerRoleHint ?? "Caller",
    channel: input.channel ?? "browser_playground",
    status: "active",
    createdAt: now,
    updatedAt: now,
    messages: [],
    linkedReportIds: [],
    linkedIncidentIds: [],
    toolHistory: [],
    lastError: null,
  };
  state.conversations.set(id, session);
  return session;
}

export function getConversationSession(id: string): ConversationSession | undefined {
  return getState().conversations.get(id);
}

export function listConversationSessions(): ConversationSession[] {
  return Array.from(getState().conversations.values()).sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function resolveBuilding(query: string): Location | undefined {
  const locations = getState().dataset.locations;
  const q = query.trim().toLowerCase();
  if (!q) return undefined;
  return locations.find(
    (loc) =>
      loc.id.toLowerCase() === q ||
      loc.code.toLowerCase() === q ||
      loc.name.toLowerCase() === q ||
      loc.shortName.toLowerCase() === q ||
      loc.name.toLowerCase().includes(q) ||
      (q.includes("building b") && loc.id === "LOC-NRB") ||
      (q.includes("building a") && loc.id === "LOC-NRA") ||
      (q.includes("library") && loc.id === "LOC-CL") ||
      (q.includes("engineering") && loc.id === "LOC-ENG") ||
      (q.includes("admin") && loc.id === "LOC-ADM") ||
      (q.includes("south") && loc.id === "LOC-SR")
  );
}

function nextIncidentId(incidents: Incident[]): string {
  const nums = incidents
    .map((i) => Number(i.id.replace("CS-", "")))
    .filter((n) => Number.isFinite(n));
  const max = nums.length ? Math.max(...nums) : 108;
  return `CS-${max + 1}`;
}

function nextReportId(reports: Report[]): string {
  const nums = reports
    .map((r) => Number(r.id.replace("RPT-", "")))
    .filter((n) => Number.isFinite(n));
  const max = nums.length ? Math.max(...nums) : 311;
  return `RPT-${max + 1}`;
}

// =========================================================================
// SERVER-SIDE ATOMIC TOOL IMPLEMENTATIONS
// =========================================================================

export function toolGetBuildingInformation(query?: string) {
  const locations = getState().dataset.locations;
  if (!query) {
    return {
      buildings: locations.map((l) => ({
        id: l.id,
        name: l.name,
        code: l.code,
        zone: l.zone,
        type: l.type,
        floors: l.floors,
      })),
    };
  }
  const match = resolveBuilding(query);
  if (!match) {
    return {
      found: false,
      message: `No building matched "${query}". Available buildings: ${locations.map((l) => l.name).join(", ")}.`,
    };
  }
  return {
    found: true,
    building: {
      id: match.id,
      name: match.name,
      code: match.code,
      zone: match.zone,
      type: match.type,
      floors: match.floors,
    },
  };
}

export function toolFindActiveIncidents(params: {
  buildingQuery?: string;
  category?: IncidentCategory;
  searchQuery?: string;
}) {
  const { dataset } = getState();
  const resolvedBuilding = params.buildingQuery ? resolveBuilding(params.buildingQuery) : undefined;
  const q = params.searchQuery?.trim().toLowerCase();

  const matches = dataset.incidents
    .filter((inc) => inc.status !== "Resolved")
    .filter((inc) => {
      if (resolvedBuilding && !inc.affectedLocationIds.includes(resolvedBuilding.id) && inc.primaryLocationId !== resolvedBuilding.id) {
        return false;
      }
      if (params.category && inc.category !== params.category) return false;
      if (q) {
        const hay = `${inc.id} ${inc.title} ${inc.description} ${inc.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .map((inc) => {
      const loc = dataset.locations.find((l) => l.id === inc.primaryLocationId);
      return {
        id: inc.id,
        title: inc.title,
        category: inc.category,
        severity: inc.severity,
        status: inc.status,
        building: loc?.name ?? inc.primaryLocationId,
        affectedFloors: inc.affectedFloors,
        reportCount: inc.reportIds.length,
        lastUpdatedAt: inc.lastUpdatedAt,
      };
    });

  return { count: matches.length, incidents: matches };
}

export function toolGetIncidentDetails(incidentId: string) {
  const { dataset } = getState();
  const inc = dataset.incidents.find((i) => i.id.toUpperCase() === incidentId.toUpperCase());
  if (!inc) return { found: false, message: `Incident ${incidentId} was not found.` };
  const loc = dataset.locations.find((l) => l.id === inc.primaryLocationId);
  const reports = dataset.reports
    .filter((r) => inc.reportIds.includes(r.id))
    .map((r) => ({
      id: r.id,
      callerReference: r.callerReference,
      receivedAt: r.receivedAt,
      summary: r.summary,
      locationText: r.extracted.locationText,
      affectedFloors: r.extracted.affectedFloors,
    }));

  return {
    found: true,
    incident: {
      id: inc.id,
      title: inc.title,
      description: inc.description,
      category: inc.category,
      severity: inc.severity,
      status: inc.status,
      building: loc?.name ?? inc.primaryLocationId,
      affectedFloors: inc.affectedFloors,
      firstReportedAt: inc.firstReportedAt,
      lastUpdatedAt: inc.lastUpdatedAt,
      assignedTeam: inc.assignedTeam,
      reportCount: inc.reportIds.length,
      reports,
    },
  };
}

export function toolGetIncidentStatus(params: { incidentId?: string; buildingQuery?: string; category?: IncidentCategory }) {
  if (params.incidentId) {
    const details = toolGetIncidentDetails(params.incidentId);
    if (!details.found) return details;
    return {
      found: true,
      incidentId: details.incident!.id,
      title: details.incident!.title,
      status: details.incident!.status,
      building: details.incident!.building,
      affectedFloors: details.incident!.affectedFloors,
      reportCount: details.incident!.reportCount,
      assignedTeam: details.incident!.assignedTeam,
    };
  }
  const active = toolFindActiveIncidents({
    buildingQuery: params.buildingQuery,
    category: params.category,
  });
  return { found: active.count > 0, matches: active.incidents };
}

export async function toolCreateCallerReport(
  session: ConversationSession,
  params: {
    issue: string;
    summary: string;
    rawExcerpt: string;
    category: IncidentCategory;
    buildingQuery: string;
    affectedFloors: number[];
    startedAround?: string;
    urgencySignal: "normal" | "elevated" | "urgent";
    createNewIncident: boolean;
    incidentTitle?: string;
    severity?: IncidentSeverity;
  }
) {
  return withWorkspaceLock((state) => {
    const building = resolveBuilding(params.buildingQuery);
    const now = new Date().toISOString();
    const reportId = nextReportId(state.dataset.reports);
    const buildingId = building?.id ?? "LOC-NRB";
    const buildingName = building?.name ?? params.buildingQuery;
    const floorsText =
      params.affectedFloors.length > 0
        ? `Floor ${params.affectedFloors.join(", ")}`
        : "Location noted";

    let createdIncident: Incident | undefined;

    if (params.createNewIncident) {
      const incidentId = nextIncidentId(state.dataset.incidents);
      const sev: IncidentSeverity =
        params.severity ?? (params.urgencySignal === "urgent" ? "High" : params.urgencySignal === "elevated" ? "Medium" : "Low");
      createdIncident = {
        id: incidentId,
        title: params.incidentTitle?.trim() || `${params.issue} — ${buildingName}`,
        description: params.summary,
        category: params.category,
        severity: sev,
        status: "Awaiting Facilities Review",
        primaryLocationId: buildingId,
        affectedLocationIds: [buildingId],
        affectedFloors: params.affectedFloors,
        affectedZoneNote: floorsText,
        firstReportedAt: now,
        lastUpdatedAt: now,
        assignedOperatorId: null,
        assignedTeam: "Campus Operations",
        reportIds: [reportId],
        escalationFlag: params.urgencySignal === "urgent",
        notes: [],
        isSynthetic: true,
      };
      state.dataset.incidents = [createdIncident, ...state.dataset.incidents];
      const tl: TimelineEvent = {
        id: `TL-${randomUUID().slice(0, 8)}`,
        incidentId,
        type: "incident_created",
        timestamp: now,
        title: `Incident ${incidentId} opened`,
        description: `Opened from ${session.callerReference} report ${reportId}.`,
        actor: "Voice assistant",
        reportId,
      };
      state.dataset.timeline = [tl, ...state.dataset.timeline];
    }

    const report: Report = {
      id: reportId,
      callerId: session.callerReference,
      callerReference: session.callerReference,
      callSessionId: session.id,
      receivedAt: now,
      source: "Call Lab Simulation",
      processingState: createdIncident ? "matched" : "pending_review",
      summary: params.summary,
      rawExcerpt: params.rawExcerpt,
      extracted: {
        issue: params.issue,
        category: params.category,
        locationText: `${buildingName}, ${floorsText}`,
        buildingId,
        affectedFloors: params.affectedFloors,
        startedAround: params.startedAround,
        urgencySignal: params.urgencySignal,
        keywords: params.issue
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length > 2)
          .slice(0, 6),
      },
      linkedIncidentId: createdIncident ? createdIncident.id : null,
      candidateIncidentId: createdIncident ? createdIncident.id : null,
      matchId: null,
      reviewState: createdIncident ? "confirmed" : "needs_review",
      isDemoSimulation: true,
    };

    state.dataset.reports = [report, ...state.dataset.reports];
    session.linkedReportIds = Array.from(new Set([...session.linkedReportIds, report.id]));
    if (createdIncident) {
      session.linkedIncidentIds = Array.from(new Set([...session.linkedIncidentIds, createdIncident.id]));
    }

    return {
      ok: true,
      reportId: report.id,
      incidentId: createdIncident?.id ?? null,
      incidentTitle: createdIncident?.title ?? null,
      building: buildingName,
      buildingMatched: Boolean(building),
    };
  });
}

export async function toolProposeIncidentMatch(params: { reportId: string; incidentId: string }) {
  return withWorkspaceLock((state) => {
    const report = state.dataset.reports.find((r) => r.id === params.reportId);
    const incident = state.dataset.incidents.find((i) => i.id.toUpperCase() === params.incidentId.toUpperCase());
    if (!report || !incident) {
      return { ok: false, message: "Report or incident could not be found." };
    }
    const now = new Date().toISOString();
    const match: IncidentMatch = buildCandidateMatch(report, incident, state.dataset.locations, now);
    state.dataset.matches = [match, ...state.dataset.matches.filter((m) => m.id !== match.id)];
    report.candidateIncidentId = incident.id;
    report.matchId = match.id;
    report.reviewState = match.confidence >= 0.8 ? "suggested" : "needs_review";
    report.processingState = "pending_review";

    state.dataset.timeline = [
      {
        id: `TL-${randomUUID().slice(0, 8)}`,
        incidentId: incident.id,
        type: "match_suggested",
        timestamp: now,
        title: `Possible match flagged (${report.id})`,
        description: match.rationale,
        actor: "Matching engine",
        reportId: report.id,
      },
      ...state.dataset.timeline,
    ];

    return {
      ok: true,
      matchId: match.id,
      reportId: report.id,
      incidentId: incident.id,
      confidence: match.confidence,
      decision: match.decision,
      rationale: match.rationale,
      factors: match.factors,
    };
  });
}

export async function toolAddReportToIncident(
  session: ConversationSession,
  params: { reportId: string; incidentId: string }
) {
  return withWorkspaceLock((state) => {
    const report = state.dataset.reports.find((r) => r.id === params.reportId);
    const incident = state.dataset.incidents.find((i) => i.id.toUpperCase() === params.incidentId.toUpperCase());
    if (!report || !incident) {
      return { ok: false, message: "Report or incident not found." };
    }
    const now = new Date().toISOString();
    const match = buildCandidateMatch(report, incident, state.dataset.locations, now);

    // Server enforces integrity: never silently merge low-confidence cross-building/cross-category reports!
    if (match.confidence < 0.65) {
      report.candidateIncidentId = incident.id;
      report.matchId = match.id;
      report.reviewState = "needs_review";
      report.processingState = "pending_review";
      state.dataset.matches = [match, ...state.dataset.matches.filter((m) => m.id !== match.id)];
      return {
        ok: false,
        requiresHumanReview: true,
        confidence: match.confidence,
        message: `Match confidence (${Math.round(match.confidence * 100)}%) is too low to link automatically. Flagged ${report.id} for human review instead of merging.`,
      };
    }

    report.linkedIncidentId = incident.id;
    report.candidateIncidentId = incident.id;
    report.matchId = match.id;
    report.reviewState = "confirmed";
    report.processingState = "matched";

    if (!incident.reportIds.includes(report.id)) {
      incident.reportIds = [...incident.reportIds, report.id];
    }
    incident.affectedFloors = Array.from(
      new Set([...incident.affectedFloors, ...report.extracted.affectedFloors])
    ).sort((a, b) => a - b);
    incident.lastUpdatedAt = now;

    match.decision = "confirmed";
    state.dataset.matches = [match, ...state.dataset.matches.filter((m) => m.id !== match.id)];
    state.dataset.timeline = [
      {
        id: `TL-${randomUUID().slice(0, 8)}`,
        incidentId: incident.id,
        type: "report_linked",
        timestamp: now,
        title: `Report ${report.id} linked`,
        description: `${report.callerReference} added to ${incident.id}.`,
        actor: "Voice intake",
        reportId: report.id,
      },
      ...state.dataset.timeline,
    ];

    session.linkedReportIds = Array.from(new Set([...session.linkedReportIds, report.id]));
    session.linkedIncidentIds = Array.from(new Set([...session.linkedIncidentIds, incident.id]));

    return {
      ok: true,
      reportId: report.id,
      incidentId: incident.id,
      reportCount: incident.reportIds.length,
      affectedFloors: incident.affectedFloors,
      confidence: match.confidence,
    };
  });
}

export async function toolEscalateForHumanReview(params: { incidentId: string; reason: string }) {
  return withWorkspaceLock((state) => {
    const incident = state.dataset.incidents.find((i) => i.id.toUpperCase() === params.incidentId.toUpperCase());
    if (!incident) return { ok: false, message: `Incident ${params.incidentId} not found.` };
    const now = new Date().toISOString();
    incident.escalationFlag = true;
    incident.escalationReason = params.reason;
    incident.status = "Escalated";
    incident.lastUpdatedAt = now;
    state.dataset.timeline = [
      {
        id: `TL-${randomUUID().slice(0, 8)}`,
        incidentId: incident.id,
        type: "escalated",
        timestamp: now,
        title: "Escalated for human review",
        description: params.reason,
        actor: "Voice assistant",
      },
      ...state.dataset.timeline,
    ];
    return { ok: true, incidentId: incident.id, status: incident.status };
  });
}
