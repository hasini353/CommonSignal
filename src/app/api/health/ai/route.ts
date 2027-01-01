import { NextResponse } from "next/server";
import { getServerConfig } from "@/server/env";

export async function GET() {
  const config = getServerConfig();
  return NextResponse.json({
    ai: {
      configured: config.openAiConfigured,
      status: config.openAiConfigured ? "configured" : "not_configured",
      model: config.openAiConfigured ? config.openAiModel : null,
      message: config.openAiConfigured
        ? `OpenAI model "${config.openAiModel}" is configured server-side.`
        : "AI provider not configured. Add OPENAI_API_KEY to .env.local to enable live runtime conversations.",
    },
    twilio: {
      configured: config.twilioConfigured,
      status: config.twilioConfigured ? "configured" : "not_configured",
      message: config.twilioConfigured
        ? "Twilio credentials detected server-side (webhook verification required before marking live)."
        : "Twilio not configured. Live telephone calls are disabled.",
    },
  });
}
