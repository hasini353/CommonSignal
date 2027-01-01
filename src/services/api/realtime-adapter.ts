import type { CommonSignalEvent } from "@/domain/types";

export type RealtimeConnectionStatus = "disconnected" | "connecting" | "connected" | "demo_local";

export type EventListener = (event: CommonSignalEvent) => void;

/**
 * Abstraction boundary for future WebSocket or SSE streams driven by the
 * CommonSignal Node.js backend + Twilio Conversation Relay webhooks.
 *
 * No Twilio credentials or browser-to-Twilio connections exist in this layer.
 */
export interface RealtimeAdapter {
  readonly mode: "demo_local" | "sse" | "websocket";
  getStatus(): RealtimeConnectionStatus;
  subscribe(listener: EventListener): () => void;
  publishLocal?(event: CommonSignalEvent): void;
  disconnect(): void;
}

export class LocalDemoRealtimeAdapter implements RealtimeAdapter {
  readonly mode = "demo_local" as const;
  private listeners = new Set<EventListener>();

  getStatus(): RealtimeConnectionStatus {
    return "demo_local";
  }

  subscribe(listener: EventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  publishLocal(event: CommonSignalEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  disconnect(): void {
    this.listeners.clear();
  }
}

export interface BackendIntegrationHealth {
  twilioConfigured: boolean;
  openAiConfigured: boolean;
  realtimeConnected: boolean;
  databaseConnected: boolean;
  message: string;
}

export function getDemoIntegrationHealth(): BackendIntegrationHealth {
  return {
    twilioConfigured: false,
    openAiConfigured: false,
    realtimeConnected: false,
    databaseConnected: false,
    message:
      "Frontend is operating against a local synthetic demo repository. Configure the backend API, PostgreSQL, OpenAI tool-calling service, and Twilio Conversation Relay credentials server-side to enable live telephony.",
  };
}
