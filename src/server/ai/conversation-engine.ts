import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getServerConfig } from "@/server/env";
import { incidentCategorySchema, incidentSeveritySchema } from "@/domain/schemas";
import {
  toolAddReportToIncident,
  toolCreateCallerReport,
  toolEscalateForHumanReview,
  toolFindActiveIncidents,
  toolGetBuildingInformation,
  toolGetIncidentDetails,
  toolGetIncidentStatus,
  toolProposeIncidentMatch,
  type ConversationMessage,
  type ConversationSession,
  type ToolExecutionRecord,
} from "@/server/data/workspace-store";

export class AiProviderError extends Error {
  constructor(
    public readonly code: "AI_PROVIDER_NOT_CONFIGURED" | "AI_PROVIDER_REQUEST_FAILED" | "AI_PROVIDER_ABORTED",
    message: string,
    public readonly httpStatus: number
  ) {
    super(message);
    this.name = "AiProviderError";
  }
}

const SYSTEM_INSTRUCTION = `You are the CommonSignal campus operations assistant for Northbridge University.

Your role:
- Sound like a calm, capable, helpful human representative from Campus Operations.
- Speak naturally, warmly, and concisely (usually 1–3 short sentences).
- Understand informal descriptions, incomplete sentences, typos, ambiguity, and caller corrections ("Actually I meant Building A, not Building B").
- Never force callers to pick technical categories or IDs. Infer categories yourself when clear.
- Ask at most ONE focused follow-up question at a time when key details (such as building, floor, or what is happening) are missing.
- Never repeat your greeting after the first turn. Remember everything shared earlier in this call.
- Do not invent missing information.
- NEVER claim that a report was created, updated, linked, or escalated until the corresponding backend tool succeeds and returns ok: true.

Operational workflow:
1. When a caller reports an issue and the building or problem is unclear, ask a natural clarifying question first.
2. When you know the building and issue type, call find_active_incidents to check whether this issue is already being tracked.
3. If an existing incident matches closely, call create_caller_report (with createNewIncident: false) and then add_report_to_incident. If add_report_to_incident returns requiresHumanReview: true, explain politely that the report was saved separately for human review.
4. If no active incident matches (or the issue is clearly unrelated, like a lift problem vs a water outage), call create_caller_report (with createNewIncident: true) so a new shared incident is opened.
5. When a caller asks whether something has already been reported or asks for a status update, call get_incident_status or find_active_incidents and answer truthfully from the returned data without creating a duplicate report.
6. If something poses immediate safety or critical operational risk, call escalate_for_human_review.`;

interface OpenAiToolCall {
  id: string;
  type: "function";
  function: { name: string; arguments: string };
}

interface OpenAiMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: OpenAiToolCall[];
  tool_call_id?: string;
}

const TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "get_building_information",
      description: "Look up campus buildings and floor counts at Northbridge University.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Optional building name or short reference (e.g., 'Building B', 'Library')." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "find_active_incidents",
      description: "Search currently active (unresolved) campus incidents by building, category, or keywords.",
      parameters: {
        type: "object",
        properties: {
          buildingQuery: { type: "string" },
          category: {
            type: "string",
            enum: [
              "Water Supply",
              "Electrical",
              "Lift / Vertical Transit",
              "Cooling / HVAC",
              "Infrastructure",
              "Network & Access",
              "Safety & Lighting",
            ],
          },
          searchQuery: { type: "string" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_incident_details",
      description: "Retrieve full details and linked caller reports for a specific incident ID.",
      parameters: {
        type: "object",
        properties: {
          incidentId: { type: "string" },
        },
        required: ["incidentId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_incident_status",
      description: "Check the current live status of an incident by ID or by building/category.",
      parameters: {
        type: "object",
        properties: {
          incidentId: { type: "string" },
          buildingQuery: { type: "string" },
          category: {
            type: "string",
            enum: [
              "Water Supply",
              "Electrical",
              "Lift / Vertical Transit",
              "Cooling / HVAC",
              "Infrastructure",
              "Network & Access",
              "Safety & Lighting",
            ],
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_caller_report",
      description: "Create an independent structured caller report in the database. Optionally open a new incident if none matches.",
      parameters: {
        type: "object",
        properties: {
          issue: { type: "string", description: "Short plain-language summary of the issue." },
          summary: { type: "string", description: "Concise operational summary." },
          rawExcerpt: { type: "string", description: "Closest quote from the caller." },
          category: {
            type: "string",
            enum: [
              "Water Supply",
              "Electrical",
              "Lift / Vertical Transit",
              "Cooling / HVAC",
              "Infrastructure",
              "Network & Access",
              "Safety & Lighting",
            ],
          },
          buildingQuery: { type: "string" },
          affectedFloors: { type: "array", items: { type: "integer" } },
          startedAround: { type: "string" },
          urgencySignal: { type: "string", enum: ["normal", "elevated", "urgent"] },
          createNewIncident: { type: "boolean" },
          incidentTitle: { type: "string" },
          severity: { type: "string", enum: ["Low", "Medium", "High", "Critical"] },
        },
        required: [
          "issue",
          "summary",
          "rawExcerpt",
          "category",
          "buildingQuery",
          "affectedFloors",
          "urgencySignal",
          "createNewIncident",
        ],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_incident_match",
      description: "Evaluate match factors between an unlinked caller report and a candidate incident for human review.",
      parameters: {
        type: "object",
        properties: {
          reportId: { type: "string" },
          incidentId: { type: "string" },
        },
        required: ["reportId", "incidentId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_report_to_incident",
      description: "Link an independent caller report to an existing incident. Backend independently checks match confidence and routes uncertain matches to human review.",
      parameters: {
        type: "object",
        properties: {
          reportId: { type: "string" },
          incidentId: { type: "string" },
        },
        required: ["reportId", "incidentId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "escalate_for_human_review",
      description: "Escalate an incident when safety risk or urgent human review is required.",
      parameters: {
        type: "object",
        properties: {
          incidentId: { type: "string" },
          reason: { type: "string" },
        },
        required: ["incidentId", "reason"],
      },
    },
  },
] as const;

const createReportArgsSchema = z.object({
  issue: z.string().min(1),
  summary: z.string().min(1),
  rawExcerpt: z.string().min(1),
  category: incidentCategorySchema,
  buildingQuery: z.string().min(1),
  affectedFloors: z.array(z.number().int()).default([]),
  startedAround: z.string().optional(),
  urgencySignal: z.enum(["normal", "elevated", "urgent"]).default("normal"),
  createNewIncident: z.boolean(),
  incidentTitle: z.string().optional(),
  severity: incidentSeveritySchema.optional(),
});

async function executeTool(
  session: ConversationSession,
  name: string,
  rawArgs: string
): Promise<{ result: unknown; record: ToolExecutionRecord }> {
  const ts = new Date().toISOString();
  let parsedArgs: Record<string, unknown> = {};
  try {
    parsedArgs = rawArgs ? (JSON.parse(rawArgs) as Record<string, unknown>) : {};
  } catch {
    return {
      result: { ok: false, error: "Invalid JSON arguments provided to tool." },
      record: {
        id: `TOOL-${randomUUID().slice(0, 6)}`,
        toolName: name,
        status: "failed",
        summary: "Invalid tool arguments.",
        timestamp: ts,
      },
    };
  }

  try {
    switch (name) {
      case "get_building_information": {
        const res = toolGetBuildingInformation(
          typeof parsedArgs.query === "string" ? parsedArgs.query : undefined
        );
        return {
          result: res,
          record: {
            id: `TOOL-${randomUUID().slice(0, 6)}`,
            toolName: name,
            status: "succeeded",
            summary: typeof parsedArgs.query === "string" ? `Checked building "${parsedArgs.query}"` : "Loaded campus building directory",
            timestamp: ts,
          },
        };
      }
      case "find_active_incidents": {
        const cat = incidentCategorySchema.safeParse(parsedArgs.category);
        const res = toolFindActiveIncidents({
          buildingQuery: typeof parsedArgs.buildingQuery === "string" ? parsedArgs.buildingQuery : undefined,
          category: cat.success ? cat.data : undefined,
          searchQuery: typeof parsedArgs.searchQuery === "string" ? parsedArgs.searchQuery : undefined,
        });
        return {
          result: res,
          record: {
            id: `TOOL-${randomUUID().slice(0, 6)}`,
            toolName: name,
            status: "succeeded",
            summary: `Found ${res.count} active incident(s)`,
            timestamp: ts,
          },
        };
      }
      case "get_incident_details": {
        const incidentId = String(parsedArgs.incidentId ?? "");
        const res = toolGetIncidentDetails(incidentId);
        return {
          result: res,
          record: {
            id: `TOOL-${randomUUID().slice(0, 6)}`,
            toolName: name,
            status: res.found ? "succeeded" : "failed",
            summary: res.found ? `Loaded details for ${incidentId}` : `Incident ${incidentId} not found`,
            timestamp: ts,
            incidentId: res.found ? incidentId : undefined,
          },
        };
      }
      case "get_incident_status": {
        const cat = incidentCategorySchema.safeParse(parsedArgs.category);
        const res = toolGetIncidentStatus({
          incidentId: typeof parsedArgs.incidentId === "string" ? parsedArgs.incidentId : undefined,
          buildingQuery: typeof parsedArgs.buildingQuery === "string" ? parsedArgs.buildingQuery : undefined,
          category: cat.success ? cat.data : undefined,
        });
        return {
          result: res,
          record: {
            id: `TOOL-${randomUUID().slice(0, 6)}`,
            toolName: name,
            status: "succeeded",
            summary: "Retrieved live incident status",
            timestamp: ts,
            incidentId: typeof parsedArgs.incidentId === "string" ? parsedArgs.incidentId : undefined,
          },
        };
      }
      case "create_caller_report": {
        const validated = createReportArgsSchema.parse(parsedArgs);
        const res = await toolCreateCallerReport(session, validated);
        return {
          result: res,
          record: {
            id: `TOOL-${randomUUID().slice(0, 6)}`,
            toolName: name,
            status: "succeeded",
            summary: res.incidentId
              ? `Created report ${res.reportId} and opened incident ${res.incidentId}`
              : `Created independent report ${res.reportId}`,
            timestamp: ts,
            reportId: res.reportId,
            incidentId: res.incidentId ?? undefined,
          },
        };
      }
      case "propose_incident_match": {
        const reportId = String(parsedArgs.reportId ?? "");
        const incidentId = String(parsedArgs.incidentId ?? "");
        const res = await toolProposeIncidentMatch({ reportId, incidentId });
        return {
          result: res,
          record: {
            id: `TOOL-${randomUUID().slice(0, 6)}`,
            toolName: name,
            status: res.ok ? "succeeded" : "failed",
            summary: res.ok
              ? `Evaluated match ${reportId} → ${incidentId} (${Math.round((res.confidence ?? 0) * 100)}%)`
              : "Could not evaluate match",
            timestamp: ts,
            reportId,
            incidentId,
          },
        };
      }
      case "add_report_to_incident": {
        const reportId = String(parsedArgs.reportId ?? "");
        const incidentId = String(parsedArgs.incidentId ?? "");
        const res = await toolAddReportToIncident(session, { reportId, incidentId });
        return {
          result: res,
          record: {
            id: `TOOL-${randomUUID().slice(0, 6)}`,
            toolName: name,
            status: res.ok ? "succeeded" : "failed",
            summary: res.ok
              ? `Linked ${reportId} to ${incidentId} (${res.reportCount} total)`
              : res.message ?? "Routed to human review",
            timestamp: ts,
            reportId,
            incidentId,
          },
        };
      }
      case "escalate_for_human_review": {
        const incidentId = String(parsedArgs.incidentId ?? "");
        const reason = String(parsedArgs.reason ?? "Urgent review requested by caller.");
        const res = await toolEscalateForHumanReview({ incidentId, reason });
        return {
          result: res,
          record: {
            id: `TOOL-${randomUUID().slice(0, 6)}`,
            toolName: name,
            status: res.ok ? "succeeded" : "failed",
            summary: res.ok ? `Escalated ${incidentId}` : `Failed to escalate ${incidentId}`,
            timestamp: ts,
            incidentId,
          },
        };
      }
      default:
        return {
          result: { ok: false, error: `Unknown tool "${name}"` },
          record: {
            id: `TOOL-${randomUUID().slice(0, 6)}`,
            toolName: name,
            status: "failed",
            summary: `Unknown tool ${name}`,
            timestamp: ts,
          },
        };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tool execution failed.";
    return {
      result: { ok: false, error: message },
      record: {
        id: `TOOL-${randomUUID().slice(0, 6)}`,
        toolName: name,
        status: "failed",
        summary: message,
        timestamp: ts,
      },
    };
  }
}

/**
 * Executes a single runtime conversational turn against the configured OpenAI model.
 * NEVER falls back to canned or scripted assistant replies.
 */
export async function runConversationTurn(
  session: ConversationSession,
  callerMessage: string,
  options?: { signal?: AbortSignal }
): Promise<{
  assistantMessage: ConversationMessage;
  toolExecutions: ToolExecutionRecord[];
}> {
  const config = getServerConfig();
  const userTs = new Date().toISOString();

  // Always preserve the caller's message in session history even if the provider is unavailable
  const userMsg: ConversationMessage = {
    id: `MSG-${randomUUID().slice(0, 8)}`,
    role: "user",
    content: callerMessage.trim(),
    timestamp: userTs,
  };
  session.messages.push(userMsg);
  session.updatedAt = userTs;

  if (!config.openAiConfigured || !config.openAiApiKey) {
    const errorMsg =
      "AI provider is not configured. Add OPENAI_API_KEY (and optional OPENAI_MODEL) to your server environment (.env.local) and restart the server.";
    session.status = "error";
    session.lastError = {
      code: "AI_PROVIDER_NOT_CONFIGURED",
      message: errorMsg,
      timestamp: userTs,
    };
    throw new AiProviderError("AI_PROVIDER_NOT_CONFIGURED", errorMsg, 503);
  }

  const messages: OpenAiMessage[] = [
    { role: "system", content: SYSTEM_INSTRUCTION },
    {
      role: "system",
      content: `Caller session context: reference="${session.callerReference}", role="${session.callerRoleHint}", channel="${session.channel}".`,
    },
    ...session.messages.map((m) => ({
      role: m.role as "user" | "assistant" | "system",
      content: m.content,
    })),
  ];

  const turnToolExecutions: ToolExecutionRecord[] = [];
  let finalReply: string | null = null;

  for (let round = 0; round < 5; round++) {
    let response: Response;
    try {
      response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.openAiApiKey}`,
        },
        body: JSON.stringify({
          model: config.openAiModel,
          messages,
          tools: TOOL_DEFINITIONS,
          tool_choice: "auto",
          temperature: 0.4,
        }),
        signal: options?.signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw new AiProviderError("AI_PROVIDER_ABORTED", "Conversation turn was interrupted.", 499);
      }
      const message = err instanceof Error ? err.message : "Network request to AI provider failed.";
      session.status = "error";
      session.lastError = { code: "AI_PROVIDER_REQUEST_FAILED", message, timestamp: new Date().toISOString() };
      throw new AiProviderError("AI_PROVIDER_REQUEST_FAILED", `AI request failed: ${message}`, 502);
    }

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const errBody = (await response.json()) as { error?: { message?: string } };
        if (errBody.error?.message) detail = errBody.error.message;
      } catch {
        // keep HTTP status text
      }
      session.status = "error";
      session.lastError = {
        code: "AI_PROVIDER_REQUEST_FAILED",
        message: `AI provider returned an error: ${detail}`,
        timestamp: new Date().toISOString(),
      };
      throw new AiProviderError(
        "AI_PROVIDER_REQUEST_FAILED",
        `AI provider returned an error: ${detail}`,
        502
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{
        message?: {
          content?: string | null;
          tool_calls?: OpenAiToolCall[];
        };
      }>;
    };

    const choice = payload.choices?.[0]?.message;
    if (!choice) {
      throw new AiProviderError("AI_PROVIDER_REQUEST_FAILED", "AI provider returned an empty response.", 502);
    }

    if (choice.tool_calls && choice.tool_calls.length > 0) {
      messages.push({
        role: "assistant",
        content: choice.content ?? null,
        tool_calls: choice.tool_calls,
      });

      for (const tc of choice.tool_calls) {
        const { result, record } = await executeTool(session, tc.function.name, tc.function.arguments);
        turnToolExecutions.push(record);
        session.toolHistory.push(record);
        messages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(result),
        });
      }
      continue;
    }

    finalReply = (choice.content ?? "").trim();
    break;
  }

  if (!finalReply) {
    throw new AiProviderError(
      "AI_PROVIDER_REQUEST_FAILED",
      "The AI model did not return a spoken response after tool execution.",
      502
    );
  }

  const assistantMsg: ConversationMessage = {
    id: `MSG-${randomUUID().slice(0, 8)}`,
    role: "assistant",
    content: finalReply,
    timestamp: new Date().toISOString(),
    toolExecutions: turnToolExecutions,
  };
  session.messages.push(assistantMsg);
  session.status = "active";
  session.lastError = null;
  session.updatedAt = assistantMsg.timestamp;

  return { assistantMessage: assistantMsg, toolExecutions: turnToolExecutions };
}
