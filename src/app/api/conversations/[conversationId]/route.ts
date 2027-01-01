import { NextResponse } from "next/server";
import { getConversationSession, getWorkspaceSnapshot } from "@/server/data/workspace-store";

export async function GET(
  _req: Request,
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
  return NextResponse.json({
    conversation: session,
    workspace: getWorkspaceSnapshot(),
  });
}
