import { z } from "zod";

const serverEnvSchema = z.object({
  OPENAI_API_KEY: z.string().trim().optional(),
  OPENAI_MODEL: z.string().trim().min(1).default("gpt-4o-mini"),
  TWILIO_ACCOUNT_SID: z.string().trim().optional(),
  TWILIO_AUTH_TOKEN: z.string().trim().optional(),
  TWILIO_PHONE_NUMBER: z.string().trim().optional(),
});

export interface ServerConfig {
  openAiApiKey: string | null;
  openAiModel: string;
  openAiConfigured: boolean;
  twilioConfigured: boolean;
}

/**
 * Server-only configuration reader.
 * Never import this module from a Client Component.
 */
export function getServerConfig(): ServerConfig {
  const parsed = serverEnvSchema.safeParse({
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    OPENAI_MODEL: process.env.OPENAI_MODEL || "gpt-4o-mini",
    TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
    TWILIO_PHONE_NUMBER: process.env.TWILIO_PHONE_NUMBER,
  });

  const data = parsed.success
    ? parsed.data
    : {
        OPENAI_API_KEY: undefined,
        OPENAI_MODEL: "gpt-4o-mini",
        TWILIO_ACCOUNT_SID: undefined,
        TWILIO_AUTH_TOKEN: undefined,
        TWILIO_PHONE_NUMBER: undefined,
      };

  const openAiApiKey =
    data.OPENAI_API_KEY && data.OPENAI_API_KEY.length > 0 ? data.OPENAI_API_KEY : null;

  const twilioConfigured = Boolean(
    data.TWILIO_ACCOUNT_SID && data.TWILIO_AUTH_TOKEN && data.TWILIO_PHONE_NUMBER
  );

  return {
    openAiApiKey,
    openAiModel: data.OPENAI_MODEL,
    openAiConfigured: openAiApiKey !== null,
    twilioConfigured,
  };
}
