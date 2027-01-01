"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Layers, MessageSquareText } from "lucide-react";
import type { Incident, Location } from "@/domain/types";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { SeverityBadge } from "@/components/ui/badge";

function severityColor(severity: Incident["severity"], dark: boolean): string {
  switch (severity) {
    case "Critical":
    case "High":
      return dark ? "#f16d78" : "#db5365";
    case "Medium":
      return dark ? "#f0b65a" : "#c78a27";
    default:
      return dark ? "#5b8cff" : "#3b6de8";
  }
}

export function CampusTopology({
  locations,
  incidents,
  selectedLocationId,
  onSelectLocation,
}: {
  locations: Location[];
  incidents: Incident[];
  selectedLocationId?: string | null;
  onSelectLocation?: (locationId: string | null) => void;
}) {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [internalSelected, setInternalSelected] = useState<string>("LOC-NRB");
  const activeId = selectedLocationId !== undefined ? selectedLocationId : internalSelected;

  const setActive = (id: string) => {
    setInternalSelected(id);
    onSelectLocation?.(id);
  };

  const incidentsByLocation = useMemo(() => {
    const map = new Map<string, Incident[]>();
    for (const loc of locations) {
      map.set(
        loc.id,
        incidents.filter(
          (i) =>
            i.status !== "Resolved" &&
            (i.primaryLocationId === loc.id || i.affectedLocationIds.includes(loc.id))
        )
      );
    }
    return map;
  }, [locations, incidents]);

  const activeLocation = locations.find((l) => l.id === activeId) ?? locations[1] ?? locations[0];
  const activeIncidents = activeLocation ? incidentsByLocation.get(activeLocation.id) ?? [] : [];
  const activeFloors = Array.from(
    new Set(activeIncidents.flatMap((i) => i.affectedFloors))
  ).sort((a, b) => a - b);
  const totalReportsAtBuilding = activeIncidents.reduce((sum, i) => sum + i.reportIds.length, 0);

  const colors = {
    bg: isDark ? "#0d0d16" : "#f4f3fa",
    node: isDark ? "#141422" : "#ffffff",
    nodeSelected: isDark ? "#1f1b38" : "#f4f0ff",
    borderClear: isDark ? "#2d2c46" : "#dcd8ec",
    primary: isDark ? "#8557f6" : "#7653e8",
    text: isDark ? "#f5f3ff" : "#171727",
    subText: isDark ? "#9c9ab3" : "#67677c",
    clearDot: isDark ? "#30c995" : "#169b72",
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.45fr_1fr]">
      {/* Compact Schematic Building Grid */}
      <div
        className="rounded-xl border border-[var(--cs-border)] p-3.5"
        style={{ backgroundColor: colors.bg }}
      >
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {locations.map((loc) => {
            const locIncidents = incidentsByLocation.get(loc.id) ?? [];
            const isSelected = activeLocation?.id === loc.id;
            const highestSeverity: Incident["severity"] | null = locIncidents.some(
              (i) => i.severity === "Critical" || i.severity === "High"
            )
              ? "High"
              : locIncidents.some((i) => i.severity === "Medium")
                ? "Medium"
                : locIncidents.length > 0
                  ? "Low"
                  : null;
            const dotColor = highestSeverity ? severityColor(highestSeverity, isDark) : colors.clearDot;

            return (
              <button
                key={loc.id}
                type="button"
                onClick={() => setActive(loc.id)}
                className={cn(
                  "flex flex-col rounded-xl border p-3.5 text-left transition cursor-pointer",
                  isSelected ? "shadow-xs" : "hover:opacity-95"
                )}
                style={{
                  backgroundColor: isSelected ? colors.nodeSelected : colors.node,
                  borderColor: isSelected
                    ? colors.primary
                    : locIncidents.length > 0
                      ? dotColor
                      : colors.borderClear,
                  borderWidth: isSelected ? 1.5 : 1,
                }}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: dotColor }}
                    aria-hidden="true"
                  />
                  <span
                    className="font-mono text-[10.5px] font-medium"
                    style={{ color: colors.subText }}
                  >
                    {highestSeverity ?? "Clear"}
                  </span>
                </div>
                <span
                  className="mt-2.5 text-[13px] font-semibold leading-4.5"
                  style={{ color: colors.text }}
                >
                  {loc.name}
                </span>
                <span
                  className="mt-1 text-[11.5px]"
                  style={{ color: colors.subText }}
                >
                  {locIncidents.length === 0
                    ? "No active issues"
                    : `${locIncidents.length} active ${locIncidents.length === 1 ? "incident" : "incidents"}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Selected Building Panel */}
      <div className="flex flex-col rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] p-4">
        {activeLocation ? (
          <>
            <div className="flex items-start justify-between gap-2 border-b border-[var(--cs-border)] pb-3">
              <div>
                <h3 className="text-[15px] font-semibold text-[var(--cs-text)]">
                  {activeLocation.name}
                </h3>
                <p className="mt-0.5 text-[12px] text-[var(--cs-text-secondary)]">
                  {activeIncidents.length === 0
                    ? "No active issues reported"
                    : `${activeIncidents.length} active · ${totalReportsAtBuilding} ${totalReportsAtBuilding === 1 ? "report" : "reports"}`}
                </p>
              </div>
              {activeFloors.length > 0 ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--cs-border)] bg-[var(--cs-surface)] px-2.5 py-0.5 text-[11.5px] text-[var(--cs-text-secondary)]">
                  <Layers className="h-3 w-3 text-[var(--cs-primary)]" />
                  Floor {activeFloors.map((f) => (f === 0 ? "G" : f)).join(", ")}
                </span>
              ) : null}
            </div>

            <div className="mt-3 flex-1 space-y-2">
              {activeIncidents.length === 0 ? (
                <p className="py-5 text-center text-[12.5px] text-[var(--cs-text-muted)]">
                  Select another building to inspect active issues.
                </p>
              ) : (
                activeIncidents.map((inc) => (
                  <Link
                    key={inc.id}
                    href={`/incidents/${inc.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface)] px-3.5 py-2.5 transition hover:border-[var(--cs-primary-border)]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-semibold text-[var(--cs-text)]">
                        {inc.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--cs-text-secondary)]">
                        <SeverityBadge severity={inc.severity} />
                        <span className="inline-flex items-center gap-1">
                          <MessageSquareText className="h-3 w-3 text-[var(--cs-primary)]" />
                          {inc.reportIds.length}
                        </span>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--cs-text-muted)]" />
                  </Link>
                ))
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
