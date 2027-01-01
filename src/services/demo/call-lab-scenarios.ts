import type { CallLabScenario } from "@/domain/types";

/**
 * Three signature simulated scenarios for "Experience CommonSignal".
 * These scenarios run entirely locally and do not place or receive live phone calls.
 */
export const CALL_LAB_SCENARIOS: CallLabScenario[] = [
  {
    id: "scenario-1",
    index: 1,
    title: "First report",
    subtitle: "A resident calls about a water outage and a new incident is opened.",
    badge: "New incident",
    callerReference: "Caller #4141",
    summary:
      "A resident reports no water in North Residence Building B. CommonSignal asks which floors are affected and creates one shared incident record.",
    expectedOutcome: "Creates a new incident record for North Residence Building B with the first caller report attached.",
    steps: [
      {
        id: "s1-1",
        title: "Call connected",
        detail: "Simulated voice session opened locally.",
        stage: "call_received",
        delayMs: 650,
        sideEffect: "create_call",
        transcriptEntry: {
          speaker: "system",
          text: "Simulated scenario started — no live telephone call is placed.",
        },
      },
      {
        id: "s1-2",
        title: "Caller reports outage",
        detail: "Initial issue shared by the caller.",
        stage: "conversation_established",
        delayMs: 1050,
        transcriptEntry: {
          speaker: "caller",
          text: "There is no water in North Residence Building B.",
        },
      },
      {
        id: "s1-3",
        title: "Clarifying floors and timing",
        detail: "Assistant asks for the affected floors and start time.",
        stage: "speech_recognised",
        delayMs: 950,
        transcriptEntry: {
          speaker: "ai",
          text: "Thank you for calling Northbridge University Operations. Which floors in North Residence Building B are affected, and when did it start?",
        },
      },
      {
        id: "s1-4",
        title: "Caller confirms details",
        detail: "Second and third floors affected since around 07:00.",
        stage: "ai_processing",
        delayMs: 1100,
        transcriptEntry: {
          speaker: "caller",
          text: "The second and third floors. It started around seven this morning.",
        },
      },
      {
        id: "s1-5",
        title: "Shared incident created",
        detail: "Report recorded and new incident added to the workspace.",
        stage: "tool_execution",
        delayMs: 1050,
        sideEffect: "create_report_and_incident",
        transcriptEntry: {
          speaker: "extraction",
          text: "Recorded: Water Supply · North Residence B · Floors 2 & 3 · Started around 07:00",
          metadata: { action: "create_report_and_incident" },
        },
      },
      {
        id: "s1-6",
        title: "Caller confirmed",
        detail: "Caller receives confirmation that facilities will review.",
        stage: "report_created",
        delayMs: 850,
        transcriptEntry: {
          speaker: "ai",
          text: "I have logged your report and opened a shared incident for North Residence Building B floors 2 and 3. Our facilities team will review it shortly.",
        },
      },
      {
        id: "s1-7",
        title: "Workspace updated",
        detail: "The new incident is now visible across Overview, Incidents, and Reports.",
        stage: "incident_updated",
        delayMs: 600,
        sideEffect: "complete_call",
        transcriptEntry: {
          speaker: "system",
          text: "Scenario complete. Shared incident updated across the workspace.",
        },
      },
    ],
  },
  {
    id: "scenario-2",
    index: 2,
    title: "Additional evidence",
    subtitle: "A second caller describes the same outage and joins the existing incident.",
    badge: "Joins incident",
    callerReference: "Caller #4142",
    summary:
      "Another resident reports no water on their second floor without naming the building. CommonSignal asks which building they are in and attaches their report to the shared incident.",
    expectedOutcome: "Adds a second independent caller report to the existing incident without creating a duplicate.",
    steps: [
      {
        id: "s2-1",
        title: "Second call connected",
        detail: "New simulated caller connects independently.",
        stage: "call_received",
        delayMs: 650,
        sideEffect: "create_call",
        transcriptEntry: {
          speaker: "system",
          text: "Simulated second caller connected — no live telephone call is placed.",
        },
      },
      {
        id: "s2-2",
        title: "Caller mentions floor",
        detail: "Building not named yet, so assistant clarifies first.",
        stage: "conversation_established",
        delayMs: 1050,
        transcriptEntry: {
          speaker: "caller",
          text: "Water has also stopped on our second floor.",
        },
      },
      {
        id: "s2-3",
        title: "Confirming building",
        detail: "Avoids linking reports from the wrong location.",
        stage: "speech_recognised",
        delayMs: 950,
        transcriptEntry: {
          speaker: "ai",
          text: "I can check for an active issue right away. Which building are you calling from?",
        },
      },
      {
        id: "s2-4",
        title: "Caller confirms Building B",
        detail: "Matches North Residence Building B.",
        stage: "ai_processing",
        delayMs: 950,
        transcriptEntry: {
          speaker: "caller",
          text: "Building B — North Residence Building B.",
        },
      },
      {
        id: "s2-5",
        title: "Report linked to shared incident",
        detail: "Caller B is preserved as an independent report on the same incident.",
        stage: "tool_execution",
        delayMs: 1100,
        sideEffect: "match_and_link_report",
        transcriptEntry: {
          speaker: "extraction",
          text: "Matched to the active North Residence B water outage — added as a second independent report.",
          metadata: { action: "match_and_link_report" },
        },
      },
      {
        id: "s2-6",
        title: "Caller informed",
        detail: "Confirms their report was added to the active record.",
        stage: "report_created",
        delayMs: 900,
        transcriptEntry: {
          speaker: "ai",
          text: "Thank you. I have added your report to the active North Residence Building B water outage so our team sees every affected floor.",
        },
      },
      {
        id: "s2-7",
        title: "Shared incident updated",
        detail: "Report count and timeline updated without duplicating the issue.",
        stage: "incident_updated",
        delayMs: 600,
        sideEffect: "complete_call",
        transcriptEntry: {
          speaker: "system",
          text: "Scenario complete. Shared incident now includes this additional report.",
        },
      },
    ],
  },
  {
    id: "scenario-3",
    index: 3,
    title: "Status inquiry",
    subtitle: "A third caller checks if the issue has already been reported.",
    badge: "Status check",
    callerReference: "Caller #4143",
    summary:
      "A resident calls to ask whether someone has already reported the water outage. CommonSignal looks up the shared incident and replies with the current status instead of opening a duplicate.",
    expectedOutcome: "Retrieves the live incident status and records the inquiry without inflating report counts.",
    steps: [
      {
        id: "s3-1",
        title: "Inquiry connected",
        detail: "Simulated caller connects to check status.",
        stage: "call_received",
        delayMs: 650,
        sideEffect: "create_call",
        transcriptEntry: {
          speaker: "system",
          text: "Simulated status inquiry connected — no live telephone call is placed.",
        },
      },
      {
        id: "s3-2",
        title: "Caller asks for an update",
        detail: "Asks whether the water issue is already logged.",
        stage: "conversation_established",
        delayMs: 1050,
        transcriptEntry: {
          speaker: "caller",
          text: "Has the water issue already been reported?",
        },
      },
      {
        id: "s3-3",
        title: "Checking shared incident",
        detail: "Reads current status, affected floors, and linked report count.",
        stage: "tool_execution",
        delayMs: 950,
        sideEffect: "respond_status_inquiry",
        transcriptEntry: {
          speaker: "extraction",
          text: "Retrieved active North Residence B water outage — no duplicate incident created.",
          metadata: { action: "respond_status_inquiry" },
        },
      },
      {
        id: "s3-4",
        title: "Caller receives live status",
        detail: "Responds using the shared operational picture.",
        stage: "ai_processing",
        delayMs: 1050,
        transcriptEntry: {
          speaker: "ai",
          text: "Yes — the water outage in North Residence Building B is already logged. It affects floors 2 and 3 and is currently awaiting facilities review.",
        },
      },
      {
        id: "s3-5",
        title: "Inquiry recorded",
        detail: "Logged cleanly on the timeline with zero duplicate tickets.",
        stage: "incident_updated",
        delayMs: 600,
        sideEffect: "complete_call",
        transcriptEntry: {
          speaker: "system",
          text: "Scenario complete. Existing incident answered without duplication.",
        },
      },
    ],
  },
];
