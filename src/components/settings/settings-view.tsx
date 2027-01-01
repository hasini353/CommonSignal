"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  Building2,
  Cpu,
  Lock,
  Moon,
  Palette,
  PhoneOff,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  Tag,
  Users,
} from "lucide-react";
import { useSignalStore } from "@/stores/signal-store";
import { useTheme } from "@/components/theme-provider";
import { workspaceSettingsSchema } from "@/domain/schemas";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

type SettingsSection =
  | "appearance"
  | "organisation"
  | "buildings"
  | "team"
  | "categories"
  | "notifications"
  | "integrations"
  | "privacy";

const SECTIONS: Array<{ id: SettingsSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "organisation", label: "Organisation", icon: Building2 },
  { id: "buildings", label: "Campus & Buildings", icon: Building2 },
  { id: "team", label: "Team & Operators", icon: Users },
  { id: "categories", label: "Categories", icon: Tag },
  { id: "notifications", label: "Review & Alerts", icon: Bell },
  { id: "integrations", label: "Voice & AI Status", icon: Cpu },
  { id: "privacy", label: "Data & Privacy", icon: Lock },
];

export function SettingsView() {
  const { dataset, updateSettings, resetDemoData } = useSignalStore();
  const { theme, setTheme } = useTheme();
  const { pushToast } = useToast();
  const [section, setSection] = useState<SettingsSection>("appearance");

  const [orgName, setOrgName] = useState(dataset.settings.organisationName);
  const [liveHealth, setLiveHealth] = useState<{
    ai: { configured: boolean; model: string | null; message: string };
    twilio: { configured: boolean; message: string };
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/health/ai", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setLiveHealth(data);
      })
      .catch(() => {
        if (active) setLiveHealth(null);
      });
    return () => {
      active = false;
    };
  }, []);
  const [campusName, setCampusName] = useState(dataset.settings.campusName);
  const [hotlineLabel, setHotlineLabel] = useState(dataset.settings.hotlineLabel);
  const [threshold, setThreshold] = useState(dataset.settings.autoFlagReviewThreshold);
  const [notifyEsc, setNotifyEsc] = useState(dataset.settings.notifyOnEscalation);
  const [notifyLow, setNotifyLow] = useState(dataset.settings.notifyOnLowConfidenceMatch);
  const [notifyNew, setNotifyNew] = useState(dataset.settings.notifyOnNewIncident);
  const [digest, setDigest] = useState(dataset.settings.digestFrequency);

  const handleSave = () => {
    const parsed = workspaceSettingsSchema.safeParse({
      organisationName: orgName,
      campusName,
      hotlineLabel,
      autoFlagReviewThreshold: threshold,
      notifyOnEscalation: notifyEsc,
      notifyOnLowConfidenceMatch: notifyLow,
      notifyOnNewIncident: notifyNew,
      digestFrequency: digest,
    });
    if (!parsed.success) {
      pushToast({ kind: "error", title: "Check your settings", description: parsed.error.issues[0]?.message });
      return;
    }
    updateSettings(parsed.data);
    pushToast({ kind: "success", title: "Settings saved", description: "Stored locally for this demo session." });
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.028em] text-[var(--cs-text)]">
            Settings
          </h1>
          <p className="mt-1 text-[14.5px] text-[var(--cs-text-secondary)]">
            Manage workspace appearance, organisation details, preferences, and voice integration status.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            resetDemoData();
            pushToast({ kind: "info", title: "Preview workspace reset" });
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset preview data
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[248px_1fr]">
        <Panel className="h-fit p-2">
          <nav className="space-y-1" aria-label="Settings sections">
            {SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-medium transition cursor-pointer",
                    active
                      ? "bg-[var(--cs-primary-soft)] text-[var(--cs-primary-text)]"
                      : "text-[var(--cs-text-secondary)] hover:bg-[var(--cs-surface-2)] hover:text-[var(--cs-text)]"
                  )}
                >
                  <Icon className={cn("h-4 w-4 shrink-0", active ? "text-[var(--cs-primary)]" : "text-[var(--cs-text-muted)]")} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </Panel>

        <div className="space-y-5">
          {section === "appearance" ? (
            <Panel>
              <PanelHeader
                title="Appearance"
                description="Both themes share identical behavior and save automatically across reloads."
              />
              <PanelBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setTheme("light");
                    pushToast({ kind: "info", title: "Switched to Everyday Workspace (Light)" });
                  }}
                  className={cn(
                    "flex flex-col items-start rounded-2xl border p-5 text-left transition cursor-pointer",
                    theme === "light"
                      ? "border-[var(--cs-primary)] bg-[var(--cs-primary-soft)]/50"
                      : "border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] hover:border-[var(--cs-border-strong)]"
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#7653e8] shadow-xs border border-[#e7e5ef]">
                      <Sun className="h-5 w-5" />
                    </span>
                    {theme === "light" ? <Badge variant="violet">Active</Badge> : <Badge variant="outline">Default</Badge>}
                  </div>
                  <h3 className="mt-4 text-[15.5px] font-semibold text-[var(--cs-text)]">Everyday Workspace</h3>
                  <p className="mt-1 text-[13px] text-[var(--cs-text-secondary)]">
                    Bright, calm light surface designed for campus administrators and everyday review.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTheme("dark");
                    pushToast({ kind: "info", title: "Switched to Control Room (Dark)" });
                  }}
                  className={cn(
                    "flex flex-col items-start rounded-2xl border p-5 text-left transition cursor-pointer",
                    theme === "dark"
                      ? "border-[var(--cs-primary)] bg-[var(--cs-primary-soft)]/50"
                      : "border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] hover:border-[var(--cs-border-strong)]"
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#12121d] text-[#a875ff] border border-[#2d2b45]">
                      <Moon className="h-5 w-5" />
                    </span>
                    {theme === "dark" ? <Badge variant="violet">Active</Badge> : <Badge variant="outline">Optional</Badge>}
                  </div>
                  <h3 className="mt-4 text-[15.5px] font-semibold text-[var(--cs-text)]">Control Room</h3>
                  <p className="mt-1 text-[13px] text-[var(--cs-text-secondary)]">
                    Refined dark interface built for low-light operations desks and focused monitoring.
                  </p>
                </button>
              </PanelBody>
            </Panel>
          ) : null}

          {section === "organisation" ? (
            <Panel>
              <PanelHeader title="Organisation Profile" description="Shown across your workspace headers." />
              <PanelBody className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[12.5px] font-medium text-[var(--cs-text-secondary)]">Organisation name</label>
                    <Input value={orgName} onChange={(e) => setOrgName(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[12.5px] font-medium text-[var(--cs-text-secondary)]">Campus name</label>
                    <Input value={campusName} onChange={(e) => setCampusName(e.target.value)} />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-[12.5px] font-medium text-[var(--cs-text-secondary)]">Hotline display label</label>
                    <Input value={hotlineLabel} onChange={(e) => setHotlineLabel(e.target.value)} />
                  </div>
                </div>
                <div className="flex justify-end border-t border-[var(--cs-border)] pt-4">
                  <Button variant="primary" size="sm" onClick={handleSave}>
                    <Save className="h-4 w-4" /> Save profile
                  </Button>
                </div>
              </PanelBody>
            </Panel>
          ) : null}

          {section === "buildings" ? (
            <Panel>
              <PanelHeader title="Campus & Buildings" description="Buildings connected to the interactive campus map." />
              <div className="divide-y divide-[var(--cs-border)]">
                {dataset.locations.map((loc) => (
                  <div key={loc.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-semibold text-[var(--cs-text)]">{loc.name}</span>
                        <span className="font-mono text-[11px] text-[var(--cs-text-muted)]">{loc.code}</span>
                      </div>
                      <p className="mt-0.5 text-[12.5px] text-[var(--cs-text-secondary)]">
                        {loc.zone} · {loc.type} · {loc.floors} floors · ~{loc.occupantsEstimate} people
                      </p>
                    </div>
                    <Badge variant="outline">Preview record</Badge>
                  </div>
                ))}
              </div>
            </Panel>
          ) : null}

          {section === "team" ? (
            <Panel>
              <PanelHeader title="Team & Operators" description="People available for incident assignments." />
              <div className="divide-y divide-[var(--cs-border)]">
                {dataset.operators.map((op) => (
                  <div key={op.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--cs-primary-border)] bg-[var(--cs-primary-soft)] text-[12px] font-semibold text-[var(--cs-primary-text)]">
                        {op.initials}
                      </span>
                      <div>
                        <div className="text-[14px] font-semibold text-[var(--cs-text)]">{op.name}</div>
                        <div className="text-[12.5px] text-[var(--cs-text-secondary)]">{op.role} · {op.team}</div>
                      </div>
                    </div>
                    <Badge variant={op.status === "on_duty" ? "success" : op.status === "available" ? "blue" : "outline"}>
                      {op.status.replace("_", " ")}
                    </Badge>
                  </div>
                ))}
              </div>
            </Panel>
          ) : null}

          {section === "categories" ? (
            <Panel>
              <PanelHeader title="Incident categories" description="Labels used to organize incoming campus reports." />
              <PanelBody className="flex flex-wrap gap-2">
                {dataset.settings.enabledCategories.map((cat) => (
                  <Badge key={cat} variant="violet" className="px-3.5 py-1.5 text-[12.5px]">{cat}</Badge>
                ))}
              </PanelBody>
            </Panel>
          ) : null}

          {section === "notifications" ? (
            <Panel>
              <PanelHeader title="Review & Alert Preferences" description="Choose when reports are flagged for manual review." />
              <PanelBody className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-[var(--cs-text)]">Review sensitivity</span>
                    <span className="font-mono font-semibold text-[var(--cs-primary-text)]">{Math.round(threshold * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={0.95}
                    step={0.01}
                    value={threshold}
                    onChange={(e) => setThreshold(Number(e.target.value))}
                    className="w-full accent-[var(--cs-primary)]"
                  />
                  <p className="text-[12px] text-[var(--cs-text-secondary)]">
                    Uncertain matches always ask for a human decision — reports are never merged silently.
                  </p>
                </div>
                <div className="space-y-3 border-t border-[var(--cs-border)] pt-4 text-[13.5px]">
                  {[
                    { label: "Alert when an incident is escalated", checked: notifyEsc, set: setNotifyEsc },
                    { label: "Alert when a report needs match review", checked: notifyLow, set: setNotifyLow },
                    { label: "Alert when a new incident opens", checked: notifyNew, set: setNotifyNew },
                  ].map((item) => (
                    <label key={item.label} className="flex cursor-pointer items-center justify-between gap-3">
                      <span className="text-[var(--cs-text)]">{item.label}</span>
                      <input
                        type="checkbox"
                        checked={item.checked}
                        onChange={(e) => item.set(e.target.checked)}
                        className="h-4 w-4 accent-[var(--cs-primary)]"
                      />
                    </label>
                  ))}
                </div>
                <div className="space-y-1.5 border-t border-[var(--cs-border)] pt-4">
                  <label className="text-[12.5px] font-medium text-[var(--cs-text-secondary)]">Summary frequency</label>
                  <Select value={digest} onChange={(e) => setDigest(e.target.value as "realtime" | "hourly" | "shift")} className="w-full sm:w-56">
                    <option value="realtime">Right away</option>
                    <option value="hourly">Hourly digest</option>
                    <option value="shift">Shift handover</option>
                  </Select>
                </div>
                <div className="flex justify-end border-t border-[var(--cs-border)] pt-4">
                  <Button variant="primary" size="sm" onClick={handleSave}>
                    <Save className="h-4 w-4" /> Save preferences
                  </Button>
                </div>
              </PanelBody>
            </Panel>
          ) : null}

          {section === "integrations" ? (
            <Panel>
              <PanelHeader title="Voice & AI Status" description="Live server-side configuration status — no credentials are exposed in the browser." />
              <PanelBody className="space-y-3.5">
                <div className={cn(
                  "rounded-xl border p-4",
                  liveHealth?.twilio.configured
                    ? "border-[var(--cs-success-border)] bg-[var(--cs-success-soft)]/50"
                    : "border-[var(--cs-warning-border)] bg-[var(--cs-warning-soft)]/60"
                )}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <PhoneOff className="h-4.5 w-4.5 text-[var(--cs-warning)]" />
                      <span className="text-[14px] font-semibold text-[var(--cs-text)]">Twilio Conversation Relay &amp; Agent Connect</span>
                    </div>
                    <Badge variant={liveHealth?.twilio.configured ? "success" : "warning"}>
                      {liveHealth?.twilio.configured ? "Twilio connected" : "Twilio not configured"}
                    </Badge>
                  </div>
                  <p className="mt-2 text-[13px] leading-5.5 text-[var(--cs-text-secondary)]">
                    {liveHealth?.twilio.message ?? "Checking server-side Twilio configuration..."}
                  </p>
                </div>

                <div className={cn(
                  "rounded-xl border p-4",
                  liveHealth?.ai.configured
                    ? "border-[var(--cs-success-border)] bg-[var(--cs-success-soft)]/50"
                    : "border-[var(--cs-warning-border)] bg-[var(--cs-warning-soft)]/50"
                )}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Cpu className={cn("h-4.5 w-4.5", liveHealth?.ai.configured ? "text-[var(--cs-success)]" : "text-[var(--cs-warning)]")} />
                      <span className="text-[14px] font-semibold text-[var(--cs-text)]">Runtime AI Conversation Engine</span>
                    </div>
                    <Badge variant={liveHealth?.ai.configured ? "success" : "warning"}>
                      {liveHealth === null
                        ? "Checking..."
                        : liveHealth.ai.configured
                          ? "AI provider connected"
                          : "AI provider not configured"}
                    </Badge>
                  </div>
                  <p className="mt-2 text-[13px] leading-5.5 text-[var(--cs-text-secondary)]">
                    {liveHealth?.ai.message ?? "Checking server-side OPENAI_API_KEY configuration..."}
                  </p>
                  {liveHealth?.ai.configured ? (
                    <p className="mt-1 text-[12px] font-medium text-[var(--cs-success-text)]">
                      Conversation engine ready ({liveHealth.ai.model}).
                    </p>
                  ) : null}
                </div>

                <div className="rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4.5 w-4.5 text-[var(--cs-primary)]" />
                      <span className="text-[14px] font-semibold text-[var(--cs-text)]">Shared Channel Architecture</span>
                    </div>
                    <Badge variant="outline">Ready for Twilio adapter</Badge>
                  </div>
                  <p className="mt-2 text-[12.5px] leading-5 text-[var(--cs-text-secondary)]">
                    Both browser agent tests and future Twilio Conversation Relay webhooks route through the same server-side orchestration service with tool validation and interruption support.
                  </p>
                </div>
              </PanelBody>
            </Panel>
          ) : null}

          {section === "privacy" ? (
            <Panel>
              <PanelHeader title="Data & Privacy" description="How sample demonstration data is handled." />
              <PanelBody className="space-y-3 text-[13.5px] leading-6 text-[var(--cs-text-secondary)]">
                <p>
                  All callers, conversations, and campus incidents in this demo are synthetic examples saved locally in your browser via <code className="rounded bg-[var(--cs-surface-2)] px-1.5 py-0.5 font-mono text-[12px] text-[var(--cs-text)]">localStorage</code>.
                </p>
                <p>
                  No real audio recordings, personal phone numbers, or API secrets are stored or sent from this frontend.
                </p>
                <div className="pt-2">
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      resetDemoData();
                      pushToast({ kind: "info", title: "Local demo data cleared" });
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Clear local demo data
                  </Button>
                </div>
              </PanelBody>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
