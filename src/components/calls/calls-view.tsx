"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Cpu,
  PhoneCall,
  Sparkles,
  User,
} from "lucide-react";
import { useSignalStore } from "@/stores/signal-store";
import type { VoiceLifecycleStage } from "@/domain/types";
import { cn, formatDuration, formatTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/card";
import { WaveformBars } from "@/components/ui/signal-motif";

const LIFECYCLE_STAGES: Array<{ key: VoiceLifecycleStage; label: string }> = [
  { key: "call_received", label: "Call received" },
  { key: "conversation_established", label: "Conversation started" },
  { key: "speech_recognised", label: "Speech transcribed" },
  { key: "ai_processing", label: "Details understood" },
  { key: "tool_execution", label: "Matched against incidents" },
  { key: "report_created", label: "Report recorded" },
  { key: "incident_updated", label: "Shared incident updated" },
];

export function CallsView() {
  const { dataset } = useSignalStore();
  const sortedCalls = useMemo(
    () =>
      [...dataset.calls].sort(
        (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
      ),
    [dataset.calls]
  );

  const [selectedCallId, setSelectedCallId] = useState<string>(sortedCalls[0]?.id ?? "");
  const [showTechPanel, setShowTechPanel] = useState(false);
  const activeCall = sortedCalls.find((c) => c.id === selectedCallId) ?? sortedCalls[0];

  const outcomeLabel = (intent: string, incidentId: string | null) => {
    if (intent === "status_inquiry") return "Answered status check";
    if (incidentId) return `Linked to ${incidentId}`;
    return "Waiting for review";
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.028em] text-[var(--cs-text)]">
            Calls &amp; Conversations
          </h1>
          <p className="mt-1 text-[14.5px] text-[var(--cs-text-secondary)]">
            Read caller conversations and review what was captured. Voice line is not connected yet; records shown are simulated.
          </p>
        </div>

        <Link
          href="/call-lab"
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] px-4 text-[13px] font-medium text-[var(--cs-text)] transition hover:border-[var(--cs-primary-border)]"
        >
          <Sparkles className="h-4 w-4 text-[var(--cs-primary)]" />
          Experience CommonSignal
        </Link>
      </div>

      {/* Conversation-First Layout (independent scrolling on desktop, natural page flow on mobile) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[360px_1fr]">
        {/* Call List */}
        <Panel className="overflow-hidden lg:flex lg:max-h-[640px] lg:flex-col">
          <PanelHeader
            title="Recent calls"
            description={`${sortedCalls.length} simulated voice sessions`}
          />
          <div className="divide-y divide-[var(--cs-border)] lg:flex-1 lg:overflow-y-auto lg:overscroll-y-contain">
            {sortedCalls.map((call) => {
              const selected = activeCall?.id === call.id;
              return (
                <button
                  key={call.id}
                  type="button"
                  onClick={() => setSelectedCallId(call.id)}
                  className={cn(
                    "w-full px-5 py-4 text-left transition cursor-pointer",
                    selected ? "bg-[var(--cs-primary-soft)]/70" : "hover:bg-[var(--cs-surface-hover)]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PhoneCall
                        className={cn(
                          "h-4 w-4 shrink-0",
                          selected ? "text-[var(--cs-primary)]" : "text-[var(--cs-text-muted)]"
                        )}
                      />
                      <span className="text-[14px] font-semibold text-[var(--cs-text)]">
                        {call.callerReference}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--cs-text-muted)]">
                      {formatTime(call.startedAt)}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-[12px] text-[var(--cs-text-secondary)]">
                    <span>{outcomeLabel(call.intent, call.incidentId)}</span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--cs-text-muted)]">
                      <Clock className="h-3 w-3" /> {formatDuration(call.durationSeconds)}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <Badge variant="outline">Simulated</Badge>
                    {call.incidentId ? <Badge variant="violet">{call.incidentId}</Badge> : null}
                  </div>
                </button>
              );
            })}
          </div>
        </Panel>

        {/* Natural Conversation View + Collapsible Technical Details */}
        <div className="space-y-4">
          <Panel className="flex flex-col overflow-hidden lg:max-h-[560px]">
            <PanelHeader
              title={
                activeCall ? (
                  <span className="flex items-center gap-3">
                    <span>{activeCall.callerReference}</span>
                    <WaveformBars active={false} bars={8} />
                  </span>
                ) : (
                  "Select a conversation"
                )
              }
              description={
                activeCall
                  ? `${outcomeLabel(activeCall.intent, activeCall.incidentId)} · ${formatDuration(activeCall.durationSeconds)} · Simulated call`
                  : undefined
              }
              action={
                activeCall?.incidentId ? (
                  <Link
                    href={`/incidents/${activeCall.incidentId}`}
                    className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-[var(--cs-primary-border)] bg-[var(--cs-primary-soft)] px-3 text-[12.5px] font-medium text-[var(--cs-primary-text)] hover:opacity-90"
                  >
                    Open {activeCall.incidentId}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                ) : null
              }
            />

            <PanelBody className="space-y-4 bg-[var(--cs-surface-sunken)] lg:flex-1 lg:overflow-y-auto lg:overscroll-y-contain">
              {activeCall ? (
                activeCall.transcript.map((entry) => {
                  if (entry.speaker === "system") {
                    return (
                      <div key={entry.id} className="flex justify-center">
                        <span className="rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface)] px-3.5 py-1 text-[11.5px] text-[var(--cs-text-muted)]">
                          {entry.text}
                        </span>
                      </div>
                    );
                  }
                  if (entry.speaker === "extraction") {
                    return (
                      <div
                        key={entry.id}
                        className="mx-auto max-w-xl rounded-xl border border-[var(--cs-primary-border)] bg-[var(--cs-primary-soft)]/50 px-4 py-2.5 text-center text-[12px] text-[var(--cs-primary-text)]"
                      >
                        <Cpu className="mr-1.5 inline h-3.5 w-3.5" />
                        {entry.text}
                      </div>
                    );
                  }
                  const isCaller = entry.speaker === "caller";
                  return (
                    <div key={entry.id} className={cn("flex gap-3", isCaller ? "justify-start" : "justify-end")}>
                      {isCaller ? (
                        <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface)] text-[var(--cs-blue)]">
                          <User className="h-4 w-4" />
                        </span>
                      ) : null}
                      <div
                        className={cn(
                          "max-w-[78%] rounded-2xl px-4 py-3",
                          isCaller
                            ? "border border-[var(--cs-border)] bg-[var(--cs-surface)] text-[var(--cs-text)]"
                            : "bg-[var(--cs-primary)] text-white"
                        )}
                      >
                        <div
                          className={cn(
                            "mb-1 flex items-center justify-between gap-4 text-[11px]",
                            isCaller ? "text-[var(--cs-text-muted)]" : "text-white/75"
                          )}
                        >
                          <span className="font-medium">
                            {isCaller ? activeCall.callerReference : "CommonSignal assistant"}
                          </span>
                          <span className="font-mono">{formatTime(entry.timestamp)}</span>
                        </div>
                        <p className="text-[13.5px] leading-5.5">{entry.text}</p>
                      </div>
                      {!isCaller ? (
                        <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--cs-primary-soft)] text-[var(--cs-primary)]">
                          <Bot className="h-4 w-4" />
                        </span>
                      ) : null}
                    </div>
                  );
                })
              ) : null}
            </PanelBody>
          </Panel>

          {/* Collapsible Technical Processing Details */}
          {activeCall ? (
            <Panel className="overflow-hidden">
              <button
                type="button"
                onClick={() => setShowTechPanel((v) => !v)}
                aria-expanded={showTechPanel}
                className="flex w-full items-center justify-between px-5 py-4 text-left text-[13.5px] font-semibold text-[var(--cs-text)] transition hover:bg-[var(--cs-surface-hover)] cursor-pointer"
              >
                <span>Technical processing details ({activeCall.reference})</span>
                {showTechPanel ? <ChevronUp className="h-4 w-4 text-[var(--cs-text-muted)]" /> : <ChevronDown className="h-4 w-4 text-[var(--cs-text-muted)]" />}
              </button>
              {showTechPanel ? (
                <div className="border-t border-[var(--cs-border)] px-5 py-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {LIFECYCLE_STAGES.map((stage) => {
                      const done = activeCall.completedStages.includes(stage.key);
                      return (
                        <div
                          key={stage.key}
                          className="flex items-center gap-2.5 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] px-3.5 py-2.5 text-[12.5px]"
                        >
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--cs-success)]" />
                          ) : (
                            <Circle className="h-4 w-4 shrink-0 text-[var(--cs-text-muted)]" />
                          )}
                          <span className={done ? "font-medium text-[var(--cs-text)]" : "text-[var(--cs-text-muted)]"}>
                            {stage.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
