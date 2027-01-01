import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createConversationSession,
  getWorkspaceSnapshot,
  listConversationSessions,
} from "@/server/data/workspace-store";

const createSchema = z.object({
  callerReference: z.string().trim().min(1).max(80).default("Caller"),
  callerRoleHint: z.string().trim().max(60).optional(),
  workspaceId: z.string().trim().max(60).optional(),
});

export async function GET() {
  const sessions = listConversationSessions();
  return NextResponse.json({
    conversations: sessions,
    workspace: getWorkspaceSnapshot(),
  });
}

export async function POST(req: Request) {
  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: "INVALID_REQUEST", message: parsed.error.issues[0]?.message ?? "Invalid conversation payload." },
      { status: 400 }
    );
  }

  const session = createConversationSession({
    callerReference: parsed.data.callerReference,
    callerRoleHint: parsed.data.callerRoleHint,
    workspaceId: parsed.data.workspaceId,
    channel: "browser_playground",
  });

  return NextResponse.json(
    {
      conversation: session,
      workspace: getWorkspaceSnapshot(),
    },
    { status: 201 }
  );
}
