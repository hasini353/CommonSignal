"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3 } from "lucide-react";
import { useSignalStore } from "@/stores/signal-store";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { Panel, PanelBody, PanelHeader } from "@/components/ui/card";
import {
  AffectedLocationsChart,
  IncidentsByCategoryChart,
  ReportsOverTimeChart,
} from "@/components/charts/overview-charts";

export function AnalyticsView() {
  const { dataset } = useSignalStore();
  const { theme } = useTheme();
  const isDark = theme === "dark";
  const [dateScope, setDateScope] = useState<"all" | "today">("all");

  const scopedIncidents = useMemo(() => {
    if (dateScope === "all") return dataset.incidents;
    return dataset.incidents.filter((i) => i.firstReportedAt.startsWith("2027-01-01"));
  }, [dataset.incidents, dateScope]);

  const scopedReports = useMemo(() => {
    if (dateScope === "all") return dataset.reports;
    return dataset.reports.filter((r) => r.receivedAt.startsWith("2027-01-01"));
  }, [dataset.reports, dateScope]);

  const reportsPerIncidentData = useMemo(
    () =>
      scopedIncidents
        .map((inc) => ({ id: inc.id, Reports: inc.reportIds.length }))
        .sort((a, b) => b.Reports - a.Reports),
    [scopedIncidents]
  );

  const distinctCategories = new Set(scopedIncidents.map((i) => i.category)).size;
  const distinctBuildings = new Set(scopedIncidents.map((i) => i.primaryLocationId)).size;
  const hasSecondaryData = distinctCategories >= 2 && distinctBuildings >= 2;

  const multiReportIncidents = scopedIncidents.filter((i) => i.reportIds.length >= 2).length;
  const avgReportsPerIncident = scopedIncidents.length
    ? (scopedReports.filter((r) => r.linkedIncidentId).length / scopedIncidents.length).toFixed(1)
    : "0";

  return (
    <div className="mx-auto max-w-[1380px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.028em] text-[var(--cs-text)]">
            Analytics
          </h1>
          <p className="mt-1 text-[14.5px] text-[var(--cs-text-secondary)]">
            See how incoming caller reports group into shared campus incidents.
          </p>
        </div>

        <div className="inline-flex w-fit rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-1">
          {[
            { id: "all", label: "All records" },
            { id: "today", label: "Today" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setDateScope(opt.id as "all" | "today")}
              className={cn(
                "rounded-lg px-3.5 py-1.5 text-[12.5px] font-medium transition cursor-pointer",
                dateScope === opt.id
                  ? "bg-[var(--cs-primary-soft)] text-[var(--cs-primary-text)]"
                  : "text-[var(--cs-text-secondary)] hover:text-[var(--cs-text)]"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Compact Grounded Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Panel className="p-5">
          <div className="text-[13px] font-medium text-[var(--cs-text-secondary)]">Reports grouped</div>
          <div className="mt-2 font-mono text-[30px] font-semibold tabular-nums text-[var(--cs-text)]">
            {scopedReports.filter((r) => r.linkedIncidentId !== null).length}
          </div>
          <p className="mt-1 text-[12px] text-[var(--cs-text-muted)]">
            of {scopedReports.length} reports received
          </p>
        </Panel>
        <Panel className="p-5">
          <div className="text-[13px] font-medium text-[var(--cs-text-secondary)]">Average reports per incident</div>
          <div className="mt-2 font-mono text-[30px] font-semibold tabular-nums text-[var(--cs-primary-text)]">
            {avgReportsPerIncident}
          </div>
          <p className="mt-1 text-[12px] text-[var(--cs-text-muted)]">
            across {scopedIncidents.length} incidents
          </p>
        </Panel>
        <Panel className="p-5">
          <div className="text-[13px] font-medium text-[var(--cs-text-secondary)]">Multi-caller incidents</div>
          <div className="mt-2 font-mono text-[30px] font-semibold tabular-nums text-[var(--cs-text)]">
            {multiReportIncidents}
          </div>
          <p className="mt-1 text-[12px] text-[var(--cs-text-muted)]">
            reported independently by 2+ people
          </p>
        </Panel>
      </div>

      {scopedReports.length === 0 ? (
        <Panel className="px-6 py-16 text-center">
          <BarChart3 className="mx-auto h-8 w-8 text-[var(--cs-text-muted)]" />
          <h2 className="mt-3 text-[16px] font-semibold text-[var(--cs-text)]">Not enough reporting activity yet</h2>
          <p className="mt-1 text-[13.5px] text-[var(--cs-text-secondary)]">
            Once more reports arrive in this time window, trend comparisons will appear here automatically.
          </p>
        </Panel>
      ) : (
        <>
          {/* Primary Analytics: Report activity over time & Reports per incident */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Panel>
              <PanelHeader
                title="Report activity over time"
                description="Incoming caller reports compared with reports linked to incidents."
              />
              <PanelBody>
                <ReportsOverTimeChart reports={scopedReports} rangeHours={dateScope === "today" ? 6 : 72} />
              </PanelBody>
            </Panel>

            <Panel>
              <PanelHeader
                title="Reports per incident"
                description="How many individual caller reports are combined inside each incident."
              />
              <PanelBody>
                <div className="h-[230px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={reportsPerIncidentData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "#232237" : "#eceaf4"} vertical={false} />
                      <XAxis dataKey="id" tick={{ fill: isDark ? "#9c9ab3" : "#5a5a70", fontSize: 11, fontFamily: "monospace" }} axisLine={{ stroke: isDark ? "#232237" : "#eceaf4" }} tickLine={false} />
                      <YAxis allowDecimals={false} tick={{ fill: isDark ? "#8c8aa4" : "#6c6c82", fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: isDark ? "#12121d" : "#ffffff",
                          borderColor: isDark ? "#373554" : "#d5d1e4",
                          borderRadius: "12px",
                          fontSize: "12.5px",
                          color: isDark ? "#f5f3ff" : "#171727",
                        }}
                      />
                      <Bar dataKey="Reports" fill={isDark ? "#8557f6" : "#7653e8"} radius={[6, 6, 0, 0]} barSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </PanelBody>
            </Panel>
          </div>

          {/* Optional Secondary Analysis (only when enough data exists) */}
          {hasSecondaryData ? (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <Panel>
                <PanelHeader
                  title="Incident categories"
                  description="Distribution across campus service areas."
                />
                <PanelBody>
                  <IncidentsByCategoryChart incidents={scopedIncidents} />
                </PanelBody>
              </Panel>

              <Panel>
                <PanelHeader
                  title="Affected buildings"
                  description="Reports received compared with incidents per building."
                />
                <PanelBody>
                  <AffectedLocationsChart
                    locations={dataset.locations}
                    incidents={scopedIncidents}
                    reports={scopedReports}
                  />
                </PanelBody>
              </Panel>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
