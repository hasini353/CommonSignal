"use client";

import { cn } from "@/lib/utils";

/**
 * CommonSignal geometric brand mark:
 * Three independent caller observations converging onto one shared incident core.
 */
export function CommonSignalMark({
  className,
  size = 30,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="csMarkBg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7653E8" />
          <stop offset="100%" stopColor="#956DFA" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#csMarkBg)" />
      <circle cx="16" cy="16" r="10.25" stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="1.15" strokeDasharray="2.5 2.5" />
      <line x1="9" y1="9.5" x2="16" y2="16" stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="1.45" strokeLinecap="round" />
      <line x1="23.5" y1="10.5" x2="16" y2="16" stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="1.45" strokeLinecap="round" />
      <line x1="16" y1="24.5" x2="16" y2="16" stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="1.45" strokeLinecap="round" />
      <circle cx="9" cy="9.5" r="2.2" fill="#EEE9FF" />
      <circle cx="23.5" cy="10.5" r="2.2" fill="#EEE9FF" />
      <circle cx="16" cy="24.5" r="2.2" fill="#90F0CB" />
      <circle cx="16" cy="16" r="4.1" fill="#FFFFFF" fillOpacity="0.26" />
      <circle cx="16" cy="16" r="2.5" fill="#FFFFFF" />
    </svg>
  );
}

export function SignalPulseDot({
  color = "violet",
  pulse = false,
  className,
}: {
  color?: "violet" | "blue" | "success" | "warning" | "critical" | "muted";
  pulse?: boolean;
  className?: string;
}) {
  const colors: Record<typeof color, string> = {
    violet: "bg-[var(--cs-primary)]",
    blue: "bg-[var(--cs-blue)]",
    success: "bg-[var(--cs-success)]",
    warning: "bg-[var(--cs-warning)]",
    critical: "bg-[var(--cs-critical)]",
    muted: "bg-[var(--cs-text-muted)]",
  };
  const bg = colors[color];

  return (
    <span className={cn("relative inline-flex h-2 w-2 shrink-0 items-center justify-center", className)}>
      {pulse ? (
        <span className={cn("animate-signal-ring absolute inline-flex h-full w-full rounded-full opacity-55", bg)} />
      ) : null}
      <span className={cn("relative inline-flex h-2 w-2 rounded-full", bg)} />
    </span>
  );
}

export function WaveformBars({
  active = false,
  bars = 9,
  color = "var(--cs-primary)",
  className,
}: {
  active?: boolean;
  bars?: number;
  color?: string;
  className?: string;
}) {
  const heights = [0.45, 0.78, 0.56, 1, 0.68, 0.88, 0.5, 0.82, 0.42, 0.74, 0.6];
  return (
    <div className={cn("inline-flex h-4 items-center gap-[2.5px]", className)} aria-hidden="true">
      {Array.from({ length: bars }).map((_, idx) => {
        const baseHeight = heights[idx % heights.length];
        return (
          <span
            key={idx}
            className={cn(
              "w-[2px] rounded-full transition-opacity",
              active ? "animate-waveform-bar opacity-95" : "opacity-35"
            )}
            style={{
              height: `${Math.round(baseHeight * 14)}px`,
              backgroundColor: color,
              animationDelay: `${(idx * 0.11).toFixed(2)}s`,
            }}
          />
        );
      })}
    </div>
  );
}

export function DemoModePill({
  label = "Demo data",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-[var(--cs-warning-border)] bg-[var(--cs-warning-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--cs-warning-text)]",
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--cs-warning)]" />
      {label}
    </span>
  );
}
