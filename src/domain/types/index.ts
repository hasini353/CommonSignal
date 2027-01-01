export type IncidentCategory =
  | "Water Supply"
  | "Electrical"
  | "Lift / Vertical Transit"
  | "Cooling / HVAC"
  | "Infrastructure"
  | "Network & Access"
  | "Safety & Lighting";

export type IncidentSeverity = "Low" | "Medium" | "High" | "Critical";

export type IncidentStatus =
  | "Open"
  | "Awaiting Facilities Review"
  | "Investigating"
  | "Escalated"
  | "In Progress"
  | "Resolved";

export type MatchDecisionState =
  | "suggested"
  | "confirmed"
  | "needs_review"
  | "rejected";

export type ReportProcessingState =
  | "received"
  | "transcribed"
  | "extracted"
  | "matched"
  | "pending_review"
  | "unlinked";

export type CallStatus = "active" | "completed" | "dropped" | "simulated";

export type VoiceLifecycleStage =
  | "call_received"
  | "conversation_established"
  | "speech_recognised"
  | "ai_processing"
  | "tool_execution"
  | "report_created"
  | "incident_updated";

export interface Organisation {
  id: string;
  name: string;
  shortName: string;
  campusName: string;
  timezone: string;
  environment: "DEMO" | "STAGING" | "PRODUCTION";
  hotlineDisplay: string;
  activeSince: string;
}

export interface Location {
  id: string;
  code: string;
  name: string;
  shortName: string;
  zone: "North Campus" | "Central Core" | "South Campus" | "East Quadrant";
  type: "Residence" | "Academic" | "Library" | "Administration";
  floors: number;
  occupantsEstimate: number;
  coordinates: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface Operator {
  id: string;
  name: string;
  role: string;
  team: string;
  initials: string;
  status: "on_duty" | "available" | "off_duty";
  email: string;
}

export interface Caller {
  id: string;
  reference: string;
  roleHint: "Student Resident" | "Floor Representative" | "Faculty Member" | "Staff" | "Anonymous Caller";
  buildingHint?: string;
  channel: "Voice Hotline (Demo)" | "Simulated Call Lab";
}

export interface MatchFactor {
  key: "location" | "category" | "time_overlap" | "symptom";
  label: string;
  score: number; // 0..1
  explanation: string;
}

export interface IncidentMatch {
  id: string;
  reportId: string;
  incidentId: string;
  confidence: number; // 0..1
  decision: MatchDecisionState;
  rationale: string;
  factors: MatchFactor[];
  evaluatedAt: string;
  reviewedBy?: string;
}

export interface ExtractedFacts {
  issue: string;
  category: IncidentCategory;
  locationText: string;
  buildingId: string;
  affectedFloors: number[];
  startedAround?: string;
  urgencySignal: "normal" | "elevated" | "urgent";
  keywords: string[];
}

export interface Report {
  id: string;
  callerId: string;
  callerReference: string;
  callSessionId: string;
  receivedAt: string;
  source: "Voice Hotline (Demo)" | "Call Lab Simulation" | "Operator Intake";
  processingState: ReportProcessingState;
  summary: string;
  rawExcerpt: string;
  extracted: ExtractedFacts;
  linkedIncidentId: string | null;
  candidateIncidentId: string | null;
  matchId: string | null;
  reviewState: MatchDecisionState;
  isDemoSimulation?: boolean;
}

export interface Evidence {
  id: string;
  reportId: string;
  incidentId: string;
  type: "caller_report" | "status_inquiry" | "operator_note" | "tool_extraction";
  excerpt: string;
  recordedAt: string;
  confidence?: number;
}

export interface TranscriptEntry {
  id: string;
  speaker: "caller" | "ai" | "system" | "extraction";
  timestamp: string;
  text: string;
  metadata?: Record<string, string>;
}

export interface CallSession {
  id: string;
  reference: string;
  callerId: string;
  callerReference: string;
  startedAt: string;
  durationSeconds: number;
  status: CallStatus;
  processingStage: VoiceLifecycleStage;
  completedStages: VoiceLifecycleStage[];
  reportId: string | null;
  incidentId: string | null;
  scenarioTag?: string;
  intent: "incident_report" | "follow_up_report" | "status_inquiry";
  transcript: TranscriptEntry[];
  isSimulated: true;
}

export interface InternalNote {
  id: string;
  incidentId: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  content: string;
}

export interface TimelineEvent {
  id: string;
  incidentId: string;
  type:
    | "incident_created"
    | "report_linked"
    | "report_unlinked"
    | "match_suggested"
    | "match_confirmed"
    | "match_rejected"
    | "status_changed"
    | "assigned"
    | "escalated"
    | "note_added"
    | "status_inquiry";
  timestamp: string;
  title: string;
  description: string;
  actor: string;
  reportId?: string;
  metadata?: Record<string, string>;
}

export interface Incident {
  id: string;
  title: string;
  description: string;
  category: IncidentCategory;
  severity: IncidentSeverity;
  status: IncidentStatus;
  primaryLocationId: string;
  affectedLocationIds: string[];
  affectedFloors: number[];
  affectedZoneNote: string;
  firstReportedAt: string;
  lastUpdatedAt: string;
  assignedOperatorId: string | null;
  assignedTeam: string;
  reportIds: string[];
  escalationFlag: boolean;
  escalationReason?: string;
  notes: InternalNote[];
  isSynthetic: true;
}

export interface AppNotification {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  kind: "signal" | "match" | "status" | "escalation" | "system";
  href?: string;
}

export interface WorkspaceSettings {
  organisationName: string;
  campusName: string;
  hotlineLabel: string;
  autoFlagReviewThreshold: number; // 0.5 - 0.95
  notifyOnEscalation: boolean;
  notifyOnLowConfidenceMatch: boolean;
  notifyOnNewIncident: boolean;
  digestFrequency: "realtime" | "hourly" | "shift";
  enabledCategories: IncidentCategory[];
  modelProviderStatus: "unconfigured" | "mock_local";
  twilioStatus: "unconfigured";
  realtimeTransportStatus: "local_demo_state";
}

/**
 * Application-level realtime event contracts for future WebSocket / SSE
 * and Twilio Conversation Relay backend integration.
 */
export type CommonSignalEvent =
  | { type: "call.started"; payload: { callSessionId: string; callerReference: string; startedAt: string } }
  | { type: "call.transcript.updated"; payload: { callSessionId: string; entry: TranscriptEntry } }
  | { type: "call.completed"; payload: { callSessionId: string; durationSeconds: number; stage: VoiceLifecycleStage } }
  | { type: "report.created"; payload: { report: Report } }
  | { type: "report.matched"; payload: { match: IncidentMatch } }
  | { type: "incident.created"; payload: { incident: Incident } }
  | { type: "incident.updated"; payload: { incidentId: string; patch: Partial<Incident>; event: TimelineEvent } }
  | { type: "incident.escalated"; payload: { incidentId: string; reason: string; actor: string; timestamp: string } };

export interface CallLabStep {
  id: string;
  title: string;
  detail: string;
  stage: VoiceLifecycleStage;
  delayMs: number;
  transcriptEntry?: Omit<TranscriptEntry, "id" | "timestamp">;
  sideEffect?:
    | "create_call"
    | "create_report_and_incident"
    | "match_and_link_report"
    | "respond_status_inquiry"
    | "complete_call";
}

export interface CallLabScenario {
  id: "scenario-1" | "scenario-2" | "scenario-3";
  index: number;
  title: string;
  subtitle: string;
  badge: string;
  callerReference: string;
  summary: string;
  expectedOutcome: string;
  requiresScenarioId?: "scenario-1";
  steps: CallLabStep[];
}

export interface CallLabState {
  activeScenarioId: CallLabScenario["id"] | null;
  status: "idle" | "playing" | "paused" | "completed";
  currentStepIndex: number;
  completedScenarios: CallLabScenario["id"][];
  liveTranscript: TranscriptEntry[];
  liveEvents: Array<{ id: string; timestamp: string; eventType: CommonSignalEvent["type"]; message: string }>;
  activeCallId: string | null;
  activeReportId: string | null;
  activeIncidentId: string | null;
  playbackSpeedMs: number;
}

export interface SignalDataset {
  organisation: Organisation;
  locations: Location[];
  operators: Operator[];
  callers: Caller[];
  incidents: Incident[];
  reports: Report[];
  matches: IncidentMatch[];
  calls: CallSession[];
  evidence: Evidence[];
  timeline: TimelineEvent[];
  notifications: AppNotification[];
  settings: WorkspaceSettings;
  referenceTimeIso: string;
}
