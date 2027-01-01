import { NextResponse } from "next/server";
import { z } from "zod";
import { getConversationSession, getWorkspaceSnapshot } from "@/server/data/workspace-store";
import { AiProviderError, runConversationTurn } from "@/server/ai/conversation-engine";

const turnSchema = z.object({
  message: z.string().trim().min(1, "Enter a message before sending.").max(1200),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ conversationId: string }> }
) {
  const { conversationId } = await context.params;
  const session = getConversationSession(conversationId);
  if (!session) {
    return NextResponse.json(
      { code: "NOT_FOUND", message: `Conversation ${conversationId} not found.` },
      { status: 404 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { code: "INVALID_JSON", message: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const parsed = turnSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "INVALID_REQUEST", message: parsed.error.issues[0]?.message ?? "Invalid message payload." },
      { status: 400 }
    );
  }

  try {
    const result = await runConversationTurn(session, parsed.data.message, {
      signal: req.signal,
    });

    const snapshot = getWorkspaceSnapshot();
    const relatedReports = snapshot.reports.filter((r) => session.linkedReportIds.includes(r.id));
    const relatedIncidents = snapshot.incidents.filter((i) => session.linkedIncidentIds.includes(i.id));

    return NextResponse.json({
      conversation: session,
      assistantMessage: result.assistantMessage,
      toolExecutions: result.toolExecutions,
      relatedReports,
      relatedIncidents,
      workspace: snapshot,
    });
  } catch (err) {
    if (err instanceof AiProviderError) {
      return NextResponse.json(
        {
          code: err.code,
          message: err.message,
          conversation: session,
          workspace: getWorkspaceSnapshot(),
        },
        { status: err.httpStatus }
      );
    }

    const message = err instanceof Error ? err.message : "Unexpected conversation engine error.";
    return NextResponse.json(
      {
        code: "INTERNAL_ERROR",
        message,
        conversation: session,
      },
      { status: 500 }
    );
  }
}
