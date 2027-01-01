"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Incident, Location, Report } from "@/domain/types";
import { useTheme } from "@/components/theme-provider";

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

function ThemeChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="cs-pop-shadow rounded-xl border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] px-3.5 py-2.5 text-[12.5px]">
      {label ? <div className="mb-1.5 font-medium text-[var(--cs-text-secondary)]">{label}</div> : null}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-2 text-[var(--cs-text-secondary)]">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: entry.color ?? "#7653e8" }}
            />
            {entry.name}
          </span>
          <span className="font-mono font-semibold tabular-nums text-[var(--cs-text)]">
            {entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ReportsOverTimeChart({
  reports,
  rangeHours,
}: {
  reports: Report[];
  rangeHours: number;
}) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const gridColor = isDark ? "#232237" : "#eceaf4";
  const tickColor = isDark ? "#8c8aa4" : "#6c6c82";
  const primary = isDark ? "#a875ff" : "#7653e8";
  const blue = isDark ? "#5b8cff" : "#3b6de8";

  const data = useMemo(() => {
    const buckets =
      rangeHours <= 6
        ? [
            { label: "06:00", start: "2027-01-01T06:00:00.000Z", end: "2027-01-01T07:00:00.000Z" },
            { label: "07:00", start: "2027-01-01T07:00:00.000Z", end: "2027-01-01T08:00:00.000Z" },
            { label: "08:00", start: "2027-01-01T08:00:00.000Z", end: "2027-01-01T09:00:00.000Z" },
            { label: "09:00+", start: "2027-01-01T09:00:00.000Z", end: "2029-01-01T00:00:00.000Z" },
          ]
        : [
            { label: "Earlier", start: "2026-12-31T00:00:00.000Z", end: "2027-01-01T06:00:00.000Z" },
            { label: "06:00", start: "2027-01-01T06:00:00.000Z", end: "2027-01-01T07:00:00.000Z" },
            { label: "07:00", start: "2027-01-01T07:00:00.000Z", end: "2027-01-01T08:00:00.000Z" },
            { label: "08:00", start: "2027-01-01T08:00:00.000Z", end: "2027-01-01T09:00:00.000Z" },
            { label: "09:00+", start: "2027-01-01T09:00:00.000Z", end: "2029-01-01T00:00:00.000Z" },
          ];

    return buckets.map((b) => {
      const startMs = new Date(b.start).getTime();
      const endMs = new Date(b.end).getTime();
      const inBucket = reports.filter((r) => {
        const t = new Date(r.receivedAt).getTime();
        return t >= startMs && t < endMs;
      });
      return {
        label: b.label,
        Reports: inBucket.length,
        Linked: inBucket.filter((r) => r.linkedIncidentId !== null).length,
      };
    });
  }, [reports, rangeHours]);

  return (
    <div className="h-[230px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="csVioletFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={primary} stopOpacity={isDark ? 0.34 : 0.22} />
              <stop offset="95%" stopColor={primary} stopOpacity={0} />
            </linearGradient>
            <linearGradient id="csBlueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={blue} stopOpacity={isDark ? 0.22 : 0.14} />
              <stop offset="95%" stopColor={blue} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis dataKey="label" tick={{ fill: tickColor, fontSize: 11.5 }} axisLine={{ stroke: gridColor }} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: tickColor, fontSize: 11.5 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ThemeChartTooltip />} />
          <Area type="monotone" dataKey="Reports" stroke={primary} strokeWidth={2.2} fill="url(#csVioletFill)" />
          <Area type="monotone" dataKey="Linked" stroke={blue} strokeWidth={1.8} fill="url(#csBlueFill)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function IncidentsByCategoryChart({ incidents }: { incidents: Incident[] }) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const gridColor = isDark ? "#232237" : "#eceaf4";
  const tickColor = isDark ? "#b2b0c9" : "#4b4b61";
  const palette = isDark
    ? ["#8557f6", "#5b8cff", "#30c995", "#f0b65a", "#f16d78", "#a875ff", "#6e6c85"]
    : ["#7653e8", "#3b6de8", "#169b72", "#c78a27", "#db5365", "#956dfa", "#7f7f96"];

  const data = useMemo(() => {
    const counts = new Map<string, number>();
    for (const inc of incidents) {
      counts.set(inc.category, (counts.get(inc.category) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, value]) => ({ name: name.replace(" / Vertical Transit", ""), Incidents: value }))
      .sort((a, b) => b.Incidents - a.Incidents);
  }, [incidents]);

  return (
    <div className="h-[230px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
          <XAxis type="number" allowDecimals={false} tick={{ fill: tickColor, fontSize: 11 }} axisLine={{ stroke: gridColor }} tickLine={false} />
          <YAxis type="category" dataKey="name" width={116} tick={{ fill: tickColor, fontSize: 12 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ThemeChartTooltip />} cursor={{ fill: isDark ? "rgba(133, 87, 246, 0.1)" : "rgba(118, 83, 232, 0.06)" }} />
          <Bar dataKey="Incidents" radius={[0, 6, 6, 0]} barSize={18}>
            {data.map((_, idx) => (
              <Cell key={idx} fill={palette[idx % palette.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function StatusDistributionBar({ incidents }: { incidents: Incident[] }) {
  const items = useMemo(() => {
    const map: Array<{ label: string; color: string; count: number }> = [
      { label: "Escalated", color: "var(--cs-critical)", count: incidents.filter((i) => i.status === "Escalated").length },
      { label: "Awaiting Review", color: "var(--cs-warning)", count: incidents.filter((i) => i.status === "Awaiting Facilities Review").length },
      { label: "Investigating", color: "var(--cs-primary)", count: incidents.filter((i) => i.status === "Investigating").length },
      { label: "In Progress", color: "var(--cs-blue)", count: incidents.filter((i) => i.status === "In Progress").length },
      { label: "Open", color: "var(--cs-text-muted)", count: incidents.filter((i) => i.status === "Open").length },
      { label: "Resolved", color: "var(--cs-success)", count: incidents.filter((i) => i.status === "Resolved").length },
    ];
    return map.filter((m) => m.count > 0);
  }, [incidents]);

  const total = incidents.length || 1;

  return (
    <div className="space-y-4">
      <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-[var(--cs-surface-2)]">
        {items.map((item) => (
          <div
            key={item.label}
            style={{ width: `${(item.count / total) * 100}%`, backgroundColor: item.color }}
            title={`${item.label}: ${item.count}`}
            className="h-full border-r-2 border-[var(--cs-surface)] last:border-r-0"
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] px-3.5 py-2.5"
          >
            <span className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--cs-text-secondary)]">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              {item.label}
            </span>
            <span className="font-mono text-[13px] font-semibold tabular-nums text-[var(--cs-text)]">
              {item.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AffectedLocationsChart({
  locations,
  incidents,
  reports,
}: {
  locations: Location[];
  incidents: Incident[];
  reports: Report[];
}) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const gridColor = isDark ? "#232237" : "#eceaf4";
  const tickColor = isDark ? "#9c9ab3" : "#5a5a70";
  const barReports = isDark ? "#8557f6" : "#7653e8";
  const barIncidents = isDark ? "#5b8cff" : "#3b6de8";

  const data = useMemo(() => {
    return locations
      .map((loc) => ({
        name: loc.shortName,
        Incidents: incidents.filter((i) => i.primaryLocationId === loc.id).length,
        Reports: reports.filter((r) => r.extracted.buildingId === loc.id).length,
      }))
      .sort((a, b) => b.Reports - a.Reports);
  }, [locations, incidents, reports]);

  return (
    <div className="h-[230px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
          <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 11.5 }} axisLine={{ stroke: gridColor }} tickLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: tickColor, fontSize: 11.5 }} axisLine={false} tickLine={false} />
          <Tooltip content={<ThemeChartTooltip />} cursor={{ fill: isDark ? "rgba(91, 140, 255, 0.08)" : "rgba(118, 83, 232, 0.06)" }} />
          <Bar dataKey="Reports" fill={barReports} radius={[5, 5, 0, 0]} barSize={16} />
          <Bar dataKey="Incidents" fill={barIncidents} radius={[5, 5, 0, 0]} barSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
