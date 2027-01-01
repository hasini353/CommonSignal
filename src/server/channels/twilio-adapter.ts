import {
  createConversationSession,
  getConversationSession,
  type ConversationSession,
} from "@/server/data/workspace-store";
import { runConversationTurn } from "@/server/ai/conversation-engine";

/**
 * Reusable Twilio Conversation Relay / Agent Connect adapter contract.
 * Reuses the exact same `runConversationTurn` orchestration service as the
 * browser playground so voice and browser channels never diverge.
 *
 * No Twilio credentials exist in frontend code.
 */
export interface IncomingTwilioTurn {
  callSid: string;
  callerLabel: string;
  speechText: string;
  conversationId?: string;
}

export async function handleTwilioVoiceTurn(
  input: IncomingTwilioTurn,
  abortController?: AbortController
): Promise<{
  conversation: ConversationSession;
  spokenResponse: string;
}> {
  const session =
    (input.conversationId ? getConversationSession(input.conversationId) : undefined) ??
    createConversationSession({
      callerReference: input.callerLabel,
      callerRoleHint: "Phone Caller",
      channel: "twilio_voice",
    });

  const { assistantMessage } = await runConversationTurn(session, input.speechText, {
    signal: abortController?.signal,
  });

  return {
    conversation: session,
    spokenResponse: assistantMessage.content,
  };
}
