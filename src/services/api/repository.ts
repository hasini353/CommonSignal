import type {
  CallSession,
  Incident,
  IncidentStatus,
  MatchDecisionState,
  Operator,
  Report,
  TimelineEvent,
  WorkspaceSettings,
} from "@/domain/types";

/**
 * Typed service abstraction isolating the UI from the underlying data source.
 * Currently fulfilled by the local in-memory/localStorage demo store; ready to be
 * swapped for a REST / PostgreSQL / WebSocket implementation without UI rewrites.
 */
export interface CommonSignalRepository {
  getIncidents(): Promise<Incident[]>;
  getIncidentById(id: string): Promise<Incident | undefined>;
  getReports(): Promise<Report[]>;
  getCalls(): Promise<CallSession[]>;
  getOperators(): Promise<Operator[]>;
  getIncidentTimeline(id: string): Promise<TimelineEvent[]>;
  updateIncidentStatus(id: string, status: IncidentStatus): Promise<void>;
  assignIncident(id: string, operatorId: string | null): Promise<void>;
  escalateIncident(id: string, reason: string): Promise<void>;
  addInternalNote(id: string, content: string): Promise<void>;
  linkReport(reportId: string, incidentId: string): Promise<void>;
  unlinkReport(reportId: string): Promise<void>;
  setMatchDecision(reportId: string, decision: MatchDecisionState): Promise<void>;
  updateSettings(patch: Partial<WorkspaceSettings>): Promise<void>;
  startDemoScenario(scenarioId: "scenario-1" | "scenario-2" | "scenario-3"): Promise<void>;
  resetDemoScenario(): Promise<void>;
}
