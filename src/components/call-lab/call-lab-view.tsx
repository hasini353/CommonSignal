"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUpRight,
  Bot,
  ChevronDown,
  ChevronUp,
  Cpu,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  Plus,
  RotateCcw,
  Send,
  User,
} from "lucide-react";
import type { Incident, Report } from "@/domain/types";
import { useSignalStore } from "@/stores/signal-store";
import { useSmartScroll } from "@/hooks/use-smart-scroll";
import { cn, formatTime } from "@/lib/utils";
import { Badge, SeverityBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface ToolExecution {
  id: string;
  toolName: string;
  status: "succeeded" | "failed";
  summary: string;
  timestamp: string;
  incidentId?: string;
  reportId?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
  toolExecutions?: ToolExecution[];
}

interface ServerConversation {
  id: string;
  callerReference: string;
  callerRoleHint: string;
  channel: string;
  status: "active" | "completed" | "error";
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  linkedReportIds: string[];
  linkedIncidentIds: string[];
  toolHistory: ToolExecution[];
  lastError: { code: string; message: string; timestamp: string } | null;
}

interface AiHealth {
  ai: { configured: boolean; status: string; model: string | null; message: string };
  twilio: { configured: boolean; status: string; message: string };
}

const STARTER_PROMPTS = [
  "The water has stopped in our building.",
  "We have the same water problem on the third floor.",
  "The lift is stuck between floors.",
  "Has anyone reported the water issue already?",
];

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function CallLabView() {
  const { dataset, syncFromServerWorkspace } = useSignalStore();

  const [health, setHealth] = useState<AiHealth | null>(null);
  const [sessions, setSessions] = useState<ServerConversation[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [callerNameInput, setCallerNameInput] = useState("Caller A");
  const [messageInput, setMessageInput] = useState("");
  const [sending, setSending] = useState(false);
  const [creating, setCreating] = useState(false);
  const [turnError, setTurnError] = useState<{ code: string; message: string } | null>(null);
  const [showTools, setShowTools] = useState(false);
  const [micSupported, setMicSupported] = useState(false);
  const [listening, setListening] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const textareaRef = useRef<HTMLInputElement | null>(null);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? null,
    [sessions, activeSessionId]
  );

  const { containerRef, handleScroll, showJumpToLatest, scrollToLatest } = useSmartScroll<HTMLDivElement>(
    `${activeSessionId ?? "none"}-${activeSession?.messages.length ?? 0}-${sending}`
  );

  // Detect browser Web Speech API support safely on client
  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    setMicSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  // Load real provider health & existing sessions from backend
  useEffect(() => {
    let mounted = true;
    async function bootstrap() {
      try {
        const [hRes, cRes] = await Promise.all([
          fetch("/api/health/ai", { cache: "no-store" }),
          fetch("/api/conversations", { cache: "no-store" }),
        ]);
        if (mounted && hRes.ok) {
          setHealth((await hRes.json()) as AiHealth);
        }
        if (mounted && cRes.ok) {
          const data = (await cRes.json()) as {
            conversations: ServerConversation[];
            workspace?: { incidents: Incident[]; reports: Report[] };
          };
          setSessions(data.conversations);
          if (data.conversations.length > 0) {
            setActiveSessionId((prev) => prev ?? data.conversations[0].id);
          }
          if (data.workspace) {
            syncFromServerWorkspace(data.workspace);
          }
        }
      } catch {
        // leave null health so UI displays honest offline warning
      }
    }
    bootstrap();
    return () => {
      mounted = false;
    };
  }, [syncFromServerWorkspace]);

  const startNewSession = useCallback(async (labelOverride?: string) => {
    const label = (labelOverride ?? callerNameInput).trim() || `Caller ${sessions.length + 1}`;
    setCreating(true);
    setTurnError(null);
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callerReference: label }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { code?: string; message?: string };
        setTurnError({
          code: err.code ?? "SESSION_ERROR",
          message: err.message ?? "Could not start a new caller session.",
        });
        return;
      }
      const data = (await res.json()) as {
        conversation: ServerConversation;
        workspace?: { incidents: Incident[]; reports: Report[] };
      };
      setSessions((prev) => [data.conversation, ...prev]);
      setActiveSessionId(data.conversation.id);
      const nextLetter = String.fromCharCode(65 + ((sessions.length + 1) % 26));
      setCallerNameInput(`Caller ${nextLetter}`);
      if (data.workspace) syncFromServerWorkspace(data.workspace);
    } catch {
      setTurnError({
        code: "NETWORK_ERROR",
        message: "Unable to reach the conversation server.",
      });
    } finally {
      setCreating(false);
    }
  }, [callerNameInput, sessions.length, syncFromServerWorkspace]);

  const sendMessage = useCallback(async () => {
    const text = messageInput.trim();
    if (!text || sending) return;

    let sessionId = activeSessionId;
    if (!sessionId) {
      // Automatically create a session for the caller first so typing works seamlessly
      const createRes = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ callerReference: callerNameInput.trim() || "Caller A" }),
      });
      if (!createRes.ok) {
        setTurnError({ code: "SESSION_ERROR", message: "Could not start caller session." });
        return;
      }
      const created = (await createRes.json()) as { conversation: ServerConversation };
      setSessions((prev) => [created.conversation, ...prev]);
      setActiveSessionId(created.conversation.id);
      sessionId = created.conversation.id;
    }

    setSending(true);
    setTurnError(null);
    setMessageInput("");

    try {
      const res = await fetch(`/api/conversations/${encodeURIComponent(sessionId)}/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });

      const data = (await res.json()) as {
        code?: string;
        message?: string;
        conversation?: ServerConversation;
        workspace?: { incidents: Incident[]; reports: Report[] };
      };

      if (data.conversation) {
        setSessions((prev) =>
          prev.map((s) => (s.id === data.conversation!.id ? data.conversation! : s))
        );
      }
      if (data.workspace) {
        syncFromServerWorkspace(data.workspace);
      }

      if (!res.ok) {
        // NEVER fall back silently to canned replies!
        setTurnError({
          code: data.code ?? "AI_PROVIDER_ERROR",
          message: data.message ?? "The AI provider could not generate a response.",
        });
      }
    } catch {
      setTurnError({
        code: "NETWORK_ERROR",
        message: "Request failed before receiving an AI response.",
      });
      setMessageInput(text);
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  }, [activeSessionId, callerNameInput, messageInput, sending, syncFromServerWorkspace]);

  const toggleMicrophone = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? "";
      if (transcript) {
        setMessageInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  // Shared incident panel derives strictly from backend-confirmed store state
  const sessionIncidents = useMemo(() => {
    if (!activeSession || activeSession.linkedIncidentIds.length === 0) return [];
    return dataset.incidents.filter((i) => activeSession.linkedIncidentIds.includes(i.id));
  }, [activeSession, dataset.incidents]);

  const activeCampusIncidents = useMemo(
    () => dataset.incidents.filter((i) => i.status !== "Resolved").slice(0, 4),
    [dataset.incidents]
  );

  const aiNotConfigured = health !== null && !health.ai.configured;

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <span className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--cs-text-secondary)]">
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                health?.ai.configured ? "bg-[var(--cs-success)]" : "bg-[var(--cs-warning)]"
              )}
            />
            Browser agent test · Not a live Twilio call
          </span>
          <h1 className="text-[28px] font-semibold tracking-[-0.03em] text-[var(--cs-text)] sm:text-[30px]">
            Experience CommonSignal
          </h1>
          <p className="mt-1 text-[14.5px] text-[var(--cs-text-secondary)]">
            Talk naturally as separate callers and see how reports connect to one shared incident.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={callerNameInput}
            onChange={(e) => setCallerNameInput(e.target.value)}
            placeholder="Caller name"
            className="w-40"
            aria-label="New caller reference"
          />
          <Button variant="primary" size="md" disabled={creating} onClick={() => startNewSession()}>
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            New caller session
          </Button>
        </div>
      </div>

      {/* Honest AI Provider Status Banner */}
      {aiNotConfigured ? (
        <div
          role="alert"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-[var(--cs-warning-border)] bg-[var(--cs-warning-soft)]/70 px-5 py-4 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--cs-warning)]" />
            <div>
              <p className="text-[14px] font-semibold text-[var(--cs-text)]">
                AI provider not configured
              </p>
              <p className="mt-0.5 text-[13px] text-[var(--cs-text-secondary)]">
                Scripted replies have been removed. Add <code className="rounded bg-[var(--cs-surface)] px-1.5 py-0.5 font-mono text-[11.5px]">OPENAI_API_KEY</code> (and optional <code className="rounded bg-[var(--cs-surface)] px-1.5 py-0.5 font-mono text-[11.5px]">OPENAI_MODEL</code>) in <code className="rounded bg-[var(--cs-surface)] px-1.5 py-0.5 font-mono text-[11.5px]">.env.local</code> on the server to enable live runtime responses.
              </p>
            </div>
          </div>
          <Link
            href="/settings"
            className="inline-flex h-9 shrink-0 items-center justify-center rounded-lg border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] px-3.5 text-[12.5px] font-medium text-[var(--cs-text)] hover:border-[var(--cs-primary-border)]"
          >
            Check status
          </Link>
        </div>
      ) : null}

      {/* Main Grid: Caller Sessions | Live Conversation | Shared Incident Panel */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[240px_1fr_320px]">
        {/* Caller Sessions List */}
        <Panel className="overflow-hidden lg:flex lg:max-h-[640px] lg:flex-col">
          <PanelHeader
            title="Caller sessions"
            description="Independent histories, shared incidents"
          />
          <div className="divide-y divide-[var(--cs-border)] lg:flex-1 lg:overflow-y-auto">
            {sessions.length === 0 ? (
              <p className="px-4 py-8 text-center text-[12.5px] text-[var(--cs-text-muted)]">
                Start a caller session to begin a conversation.
              </p>
            ) : (
              sessions.map((s) => {
                const active = s.id === activeSessionId;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setActiveSessionId(s.id);
                      setTurnError(s.lastError ? { code: s.lastError.code, message: s.lastError.message } : null);
                    }}
                    className={cn(
                      "w-full px-4 py-3.5 text-left transition cursor-pointer",
                      active ? "bg-[var(--cs-primary-soft)]/70" : "hover:bg-[var(--cs-surface-hover)]"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[13.5px] font-semibold text-[var(--cs-text)]">
                        {s.callerReference}
                      </span>
                      <span className="font-mono text-[10.5px] text-[var(--cs-text-muted)]">
                        {s.messages.length} msg
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-[11.5px] text-[var(--cs-text-secondary)]">
                      <span className="font-mono">{s.id}</span>
                      {s.status === "error" ? (
                        <Badge variant="warning">Error</Badge>
                      ) : s.linkedIncidentIds.length > 0 ? (
                        <Badge variant="violet">{s.linkedIncidentIds[0]}</Badge>
                      ) : null}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Panel>

        {/* Live Conversation Playground */}
        <Panel className="relative flex flex-col overflow-hidden lg:h-[640px]">
          <PanelHeader
            title={
              <span className="flex items-center gap-2">
                <MessageSquareText className="h-4 w-4 text-[var(--cs-primary)]" />
                {activeSession ? activeSession.callerReference : "New conversation"}
              </span>
            }
            description={
              health?.ai.configured
                ? `Connected to ${health.ai.model ?? "OpenAI"}`
                : "Awaiting server-side AI provider configuration"
            }
            action={
              activeSession ? (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => startNewSession(activeSession.callerReference)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  New session
                </Button>
              ) : null
            }
          />

          {/* Smart-Scrolling Message Area */}
          <div
            ref={containerRef}
            onScroll={handleScroll}
            className="relative flex-1 space-y-4 bg-[var(--cs-surface-sunken)] p-5 lg:overflow-y-auto lg:overscroll-y-contain"
          >
            {(!activeSession || activeSession.messages.length === 0) ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--cs-primary-soft)] text-[var(--cs-primary)]">
                  <Bot className="h-5 w-5" />
                </div>
                <p className="mt-3.5 text-[15px] font-semibold text-[var(--cs-text)]">
                  Type naturally as a campus caller
                </p>
                <p className="mt-1 max-w-md text-[13px] text-[var(--cs-text-secondary)]">
                  Messages go directly to the runtime AI agent API with live tool calling — no predetermined replies.
                </p>

                {/* Optional prompt starters (fill composer only — never auto-play) */}
                <div className="mt-5 flex max-w-lg flex-wrap justify-center gap-2">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => {
                        setMessageInput(prompt);
                        textareaRef.current?.focus();
                      }}
                      className="rounded-full border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] px-3.5 py-1.5 text-[12px] text-[var(--cs-text-secondary)] transition hover:border-[var(--cs-primary-border)] hover:text-[var(--cs-text)] cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeSession.messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div key={msg.id} className={cn("flex gap-3", isUser ? "justify-end" : "justify-start")}>
                    {!isUser ? (
                      <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--cs-primary-soft)] text-[var(--cs-primary)]">
                        <Bot className="h-4 w-4" />
                      </span>
                    ) : null}
                    <div className={cn("max-w-[82%] space-y-2")}>
                      <div
                        className={cn(
                          "rounded-2xl px-4 py-3",
                          isUser
                            ? "bg-[var(--cs-primary)] text-white"
                            : "border border-[var(--cs-border)] bg-[var(--cs-surface)] text-[var(--cs-text)]"
                        )}
                      >
                        <div
                          className={cn(
                            "mb-1 flex items-center justify-between gap-4 text-[11px]",
                            isUser ? "text-white/75" : "text-[var(--cs-text-muted)]"
                          )}
                        >
                          <span className="font-medium">
                            {isUser ? activeSession.callerReference : "CommonSignal"}
                          </span>
                          <span className="font-mono">{formatTime(msg.timestamp)}</span>
                        </div>
                        <p className="whitespace-pre-wrap text-[14px] leading-5.5">{msg.content}</p>
                      </div>

                      {msg.toolExecutions && msg.toolExecutions.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {msg.toolExecutions.map((tool) => (
                            <span
                              key={tool.id}
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10.5px]",
                                tool.status === "succeeded"
                                  ? "border-[var(--cs-success-border)] bg-[var(--cs-success-soft)] text-[var(--cs-success-text)]"
                                  : "border-[var(--cs-warning-border)] bg-[var(--cs-warning-soft)] text-[var(--cs-warning-text)]"
                              )}
                            >
                              <Cpu className="h-3 w-3" />
                              {tool.summary}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    {isUser ? (
                      <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface)] text-[var(--cs-blue)]">
                        <User className="h-4 w-4" />
                      </span>
                    ) : null}
                  </div>
                );
              })
            )}

            {sending ? (
              <div className="flex items-center gap-2.5 text-[13px] text-[var(--cs-text-secondary)]">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--cs-primary)]" />
                Thinking and checking campus incidents...
              </div>
            ) : null}

            {turnError ? (
              <div
                role="alert"
                className="rounded-xl border border-[var(--cs-critical-border)] bg-[var(--cs-critical-soft)] px-4 py-3 text-[13px] text-[var(--cs-critical-text)]"
              >
                <div className="font-semibold">
                  {turnError.code === "AI_PROVIDER_NOT_CONFIGURED"
                    ? "AI provider not configured"
                    : "AI request failed"}
                </div>
                <p className="mt-0.5">{turnError.message}</p>
              </div>
            ) : null}
          </div>

          {/* Jump to Latest Button */}
          {showJumpToLatest ? (
            <button
              type="button"
              onClick={() => scrollToLatest(true)}
              className="cs-pop-shadow absolute bottom-20 left-1/2 z-10 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-[var(--cs-primary-border)] bg-[var(--cs-surface)] px-3.5 py-1.5 text-[12px] font-medium text-[var(--cs-primary-text)] cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              Jump to latest
            </button>
          ) : null}

          {/* Always-visible Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex shrink-0 items-center gap-2 border-t border-[var(--cs-border)] bg-[var(--cs-surface)] p-3.5"
          >
            {micSupported ? (
              <Button
                variant={listening ? "danger" : "outline"}
                size="icon"
                onClick={toggleMicrophone}
                aria-label={listening ? "Stop voice input" : "Start voice input"}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
            ) : null}
            <Input
              ref={textareaRef}
              value={messageInput}
              onChange={(e) => setMessageInput(e.target.value)}
              placeholder="Say something like: There's no water in North Residence B..."
              disabled={sending}
              aria-label="Caller message"
              className="flex-1"
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={sending || !messageInput.trim()}
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send
            </Button>
          </form>
        </Panel>

        {/* Backend-Confirmed Shared Incident Panel */}
        <div className="space-y-4">
          <Panel>
            <PanelHeader
              title="Shared incidents"
              description="Backend-confirmed state only."
            />
            <PanelBody className="space-y-3">
              {sessionIncidents.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--cs-primary-text)]">
                    Connected to this caller
                  </div>
                  {sessionIncidents.map((inc) => (
                    <Link
                      key={inc.id}
                      href={`/incidents/${inc.id}`}
                      className="block rounded-xl border border-[var(--cs-primary-border)] bg-[var(--cs-primary-soft)]/50 p-3.5 transition hover:opacity-90"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11.5px] font-semibold text-[var(--cs-primary-text)]">
                          {inc.id}
                        </span>
                        <ArrowUpRight className="h-3.5 w-3.5 text-[var(--cs-text-muted)]" />
                      </div>
                      <p className="mt-1 text-[13px] font-semibold text-[var(--cs-text)]">{inc.title}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <SeverityBadge severity={inc.severity} />
                        <StatusBadge status={inc.status} />
                      </div>
                      <p className="mt-2 text-[11.5px] text-[var(--cs-text-secondary)]">
                        {inc.reportIds.length} confirmed {inc.reportIds.length === 1 ? "report" : "reports"}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : null}

              <div className="space-y-2">
                <div className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[var(--cs-text-muted)]">
                  Active campus records
                </div>
                {activeCampusIncidents.map((inc) => (
                  <Link
                    key={inc.id}
                    href={`/incidents/${inc.id}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] px-3.5 py-2.5 text-[12.5px] transition hover:border-[var(--cs-primary-border)]"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--cs-text)]">{inc.title}</div>
                      <div className="mt-0.5 font-mono text-[10.5px] text-[var(--cs-text-muted)]">
                        {inc.id} · {inc.reportIds.length} reports
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--cs-text-muted)]" />
                  </Link>
                ))}
              </div>
            </PanelBody>
          </Panel>

          {/* Collapsible Actual Tool Execution Log */}
          <Panel className="overflow-hidden">
            <button
              type="button"
              onClick={() => setShowTools((v) => !v)}
              aria-expanded={showTools}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left text-[13px] font-semibold text-[var(--cs-text)] transition hover:bg-[var(--cs-surface-hover)] cursor-pointer"
            >
              <span>Tool activity ({activeSession?.toolHistory.length ?? 0})</span>
              {showTools ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {showTools ? (
              <div className="max-h-[240px] space-y-2 overflow-y-auto border-t border-[var(--cs-border)] p-4">
                {!activeSession || activeSession.toolHistory.length === 0 ? (
                  <p className="text-center text-[12px] text-[var(--cs-text-muted)]">
                    Real server-side tool executions will appear here after an AI turn runs.
                  </p>
                ) : (
                  activeSession.toolHistory.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-lg border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] px-3 py-2 text-[11.5px]"
                    >
                      <div className="flex items-center justify-between font-mono">
                        <span className="font-semibold text-[var(--cs-primary-text)]">{t.toolName}</span>
                        <span className={t.status === "succeeded" ? "text-[var(--cs-success-text)]" : "text-[var(--cs-warning-text)]"}>
                          {t.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[var(--cs-text-secondary)]">{t.summary}</p>
                    </div>
                  ))
                )}
              </div>
            ) : null}
          </Panel>
        </div>
      </div>
    </div>
  );
}
