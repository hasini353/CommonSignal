"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  ArrowUpRight,
  Building2,
  LayoutGrid,
  List,
  MessageSquareText,
  RotateCcw,
  Search,
} from "lucide-react";
import { useSignalStore } from "@/stores/signal-store";
import type { IncidentCategory, IncidentSeverity, IncidentStatus } from "@/domain/types";
import { cn, formatDateTime, formatTime } from "@/lib/utils";
import { Badge, SeverityBadge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Panel } from "@/components/ui/card";

type SortKey = "updated" | "reports" | "severity" | "first";

const SEVERITY_RANK: Record<IncidentSeverity, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

const PAGE_SIZE = 6;

export function IncidentsListView() {
  const { dataset } = useSignalStore();
  // Cards by default for approachable enterprise UX
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [locationFilter, setLocationFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<"all" | "today" | "previous">("all");
  const [sortBy, setSortBy] = useState<SortKey>("updated");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const categories = useMemo<IncidentCategory[]>(
    () => Array.from(new Set(dataset.incidents.map((i) => i.category))),
    [dataset.incidents]
  );

  const statuses: IncidentStatus[] = [
    "Open",
    "Awaiting Facilities Review",
    "Investigating",
    "Escalated",
    "In Progress",
    "Resolved",
  ];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dataset.incidents
      .filter((inc) => {
        const loc = dataset.locations.find((l) => l.id === inc.primaryLocationId);
        if (q) {
          const hay = `${inc.id} ${inc.title} ${inc.description} ${inc.category} ${loc?.name ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (categoryFilter !== "all" && inc.category !== categoryFilter) return false;
        if (statusFilter !== "all" && inc.status !== statusFilter) return false;
        if (severityFilter !== "all" && inc.severity !== severityFilter) return false;
        if (locationFilter !== "all" && inc.primaryLocationId !== locationFilter) return false;
        if (dateFilter === "today" && !inc.firstReportedAt.startsWith("2027-01-01")) return false;
        if (dateFilter === "previous" && inc.firstReportedAt.startsWith("2027-01-01")) return false;
        return true;
      })
      .sort((a, b) => {
        let delta = 0;
        if (sortBy === "updated") {
          delta = new Date(a.lastUpdatedAt).getTime() - new Date(b.lastUpdatedAt).getTime();
        } else if (sortBy === "first") {
          delta = new Date(a.firstReportedAt).getTime() - new Date(b.firstReportedAt).getTime();
        } else if (sortBy === "reports") {
          delta = a.reportIds.length - b.reportIds.length;
        } else if (sortBy === "severity") {
          delta = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
        }
        return sortDir === "desc" ? -delta : delta;
      });
  }, [
    dataset.incidents,
    dataset.locations,
    search,
    categoryFilter,
    statusFilter,
    severityFilter,
    locationFilter,
    dateFilter,
    sortBy,
    sortDir,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const hasFilters =
    search !== "" ||
    categoryFilter !== "all" ||
    statusFilter !== "all" ||
    severityFilter !== "all" ||
    locationFilter !== "all" ||
    dateFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setCategoryFilter("all");
    setStatusFilter("all");
    setSeverityFilter("all");
    setLocationFilter("all");
    setDateFilter("all");
    setPage(1);
  };

  const toggleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(key);
      setSortDir("desc");
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-[28px] font-semibold tracking-[-0.028em] text-[var(--cs-text)]">
            Incidents
          </h1>
          <p className="mt-1 text-[14.5px] text-[var(--cs-text-secondary)]">
            All active and resolved campus incidents, with related caller reports grouped together.
          </p>
        </div>

        <div className="inline-flex w-fit rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-1">
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition cursor-pointer",
              viewMode === "cards"
                ? "bg-[var(--cs-primary-soft)] text-[var(--cs-primary-text)]"
                : "text-[var(--cs-text-secondary)] hover:text-[var(--cs-text)]"
            )}
            aria-label="Card view"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Cards
          </button>
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition cursor-pointer",
              viewMode === "table"
                ? "bg-[var(--cs-primary-soft)] text-[var(--cs-primary-text)]"
                : "text-[var(--cs-text-secondary)] hover:text-[var(--cs-text)]"
            )}
            aria-label="Table view"
          >
            <List className="h-3.5 w-3.5" />
            Table
          </button>
        </div>
      </div>

      {/* Status Summary Strip (quick-filter) */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { value: "all", label: `All (${dataset.incidents.length})` },
          { value: "Escalated", label: `Escalated (${dataset.incidents.filter((i) => i.status === "Escalated").length})` },
          { value: "Awaiting Facilities Review", label: `Awaiting review (${dataset.incidents.filter((i) => i.status === "Awaiting Facilities Review").length})` },
          { value: "Investigating", label: `Investigating (${dataset.incidents.filter((i) => i.status === "Investigating").length})` },
          { value: "In Progress", label: `In progress (${dataset.incidents.filter((i) => i.status === "In Progress").length})` },
          { value: "Open", label: `Open (${dataset.incidents.filter((i) => i.status === "Open").length})` },
          { value: "Resolved", label: `Resolved (${dataset.incidents.filter((i) => i.status === "Resolved").length})` },
        ].map((chip) => {
          const active = statusFilter === chip.value;
          return (
            <button
              key={chip.value}
              type="button"
              onClick={() => {
                setStatusFilter(chip.value);
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-[12px] font-medium transition cursor-pointer",
                active
                  ? "border-[var(--cs-primary)] bg-[var(--cs-primary-soft)] text-[var(--cs-primary-text)]"
                  : "border-[var(--cs-border)] bg-[var(--cs-surface)] text-[var(--cs-text-secondary)] hover:border-[var(--cs-border-strong)] hover:text-[var(--cs-text)]"
              )}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <Panel className="p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--cs-text-muted)]" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by issue, building, or ID..."
              className="pl-9"
              aria-label="Search incidents"
            />
          </div>
          <Select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </Select>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            {statuses.map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </Select>
          <Select
            value={severityFilter}
            onChange={(e) => {
              setSeverityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by priority"
          >
            <option value="all">All priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High priority</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low priority</option>
          </Select>
          <Select
            value={locationFilter}
            onChange={(e) => {
              setLocationFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by building"
          >
            <option value="all">All buildings</option>
            {dataset.locations.map((loc) => (
              <option key={loc.id} value={loc.id}>{loc.name}</option>
            ))}
          </Select>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--cs-border)] pt-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <Select
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value as "all" | "today" | "previous");
                setPage(1);
              }}
              aria-label="Filter by date"
              className="h-8.5 text-[12.5px]"
            >
              <option value="all">All dates</option>
              <option value="today">Today</option>
              <option value="previous">Earlier records</option>
            </Select>
            <span className="text-[12.5px] text-[var(--cs-text-secondary)]">
              Showing <strong className="font-semibold text-[var(--cs-text)]">{filtered.length}</strong> of {dataset.incidents.length} incidents
            </span>
          </div>
          {hasFilters ? (
            <Button variant="ghost" size="xs" onClick={clearFilters}>
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filters
            </Button>
          ) : null}
        </div>
      </Panel>

      {/* Results */}
      {filtered.length === 0 ? (
        <Panel className="px-6 py-16 text-center">
          <p className="text-[16px] font-semibold text-[var(--cs-text)]">No matching incidents found</p>
          <p className="mt-1.5 text-[13.5px] text-[var(--cs-text-secondary)]">
            Try clearing a filter or searching for a different building or issue.
          </p>
          <Button variant="secondary" size="sm" className="mt-5" onClick={clearFilters}>
            Show all incidents
          </Button>
        </Panel>
      ) : viewMode === "cards" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {paginated.map((inc) => {
            const loc = dataset.locations.find((l) => l.id === inc.primaryLocationId);
            return (
              <Link
                key={inc.id}
                href={`/incidents/${inc.id}`}
                className="cs-card-shadow group flex flex-col rounded-2xl border border-[var(--cs-border)] bg-[var(--cs-surface)] p-5 transition hover:-translate-y-0.5 hover:border-[var(--cs-primary-border)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <SeverityBadge severity={inc.severity} />
                  <span className="font-mono text-[11px] text-[var(--cs-text-muted)]">{inc.id}</span>
                </div>
                <h2 className="mt-3 text-[16px] font-semibold leading-5.5 text-[var(--cs-text)] group-hover:text-[var(--cs-primary-text)]">
                  {inc.title}
                </h2>
                <p className="mt-2 line-clamp-2 flex-1 text-[13px] leading-5 text-[var(--cs-text-secondary)]">
                  {inc.description}
                </p>
                <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={inc.status} />
                  <Badge variant="outline">{inc.category}</Badge>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[var(--cs-border)] pt-3.5 text-[12.5px] text-[var(--cs-text-secondary)]">
                  <span className="inline-flex items-center gap-1.5 truncate">
                    <Building2 className="h-3.5 w-3.5 text-[var(--cs-text-muted)]" />
                    {loc?.shortName ?? inc.primaryLocationId}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-[var(--cs-text)]">
                    <MessageSquareText className="h-3.5 w-3.5 text-[var(--cs-primary)]" />
                    {inc.reportIds.length} · <span className="font-normal text-[var(--cs-text-muted)]">{formatDateTime(inc.lastUpdatedAt)}</span>
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <Panel className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-[13.5px]">
              <thead>
                <tr className="border-b border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--cs-text-secondary)]">
                  <th className="px-5 py-3.5">Incident</th>
                  <th className="px-4 py-3.5">Building</th>
                  <th className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleSort("severity")}
                      className="inline-flex items-center gap-1 hover:text-[var(--cs-text)] cursor-pointer"
                    >
                      Priority <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleSort("reports")}
                      className="inline-flex items-center gap-1 hover:text-[var(--cs-text)] cursor-pointer"
                    >
                      Reports <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleSort("updated")}
                      className="inline-flex items-center gap-1 hover:text-[var(--cs-text)] cursor-pointer"
                    >
                      Updated <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--cs-border)]">
                {paginated.map((inc) => {
                  const loc = dataset.locations.find((l) => l.id === inc.primaryLocationId);
                  return (
                    <tr key={inc.id} className="transition-colors hover:bg-[var(--cs-surface-hover)]">
                      <td className="px-5 py-4">
                        <Link href={`/incidents/${inc.id}`} className="group block">
                          <div className="font-semibold text-[var(--cs-text)] group-hover:text-[var(--cs-primary-text)]">
                            {inc.title}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 text-[11.5px] text-[var(--cs-text-muted)]">
                            <span className="font-mono">{inc.id}</span>
                            <span>·</span>
                            <span>{inc.category}</span>
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-[13px] font-medium text-[var(--cs-text)]">{loc?.name ?? inc.primaryLocationId}</div>
                        <div className="mt-0.5 text-[11.5px] text-[var(--cs-text-muted)]">
                          {inc.affectedFloors.length > 0 ? `Floor ${inc.affectedFloors.join(", ")}` : "Ground / Exterior"}
                        </div>
                      </td>
                      <td className="px-4 py-4"><SeverityBadge severity={inc.severity} /></td>
                      <td className="px-4 py-4"><StatusBadge status={inc.status} /></td>
                      <td className="px-4 py-4 font-medium tabular-nums text-[var(--cs-text)]">{inc.reportIds.length}</td>
                      <td className="px-4 py-4 font-mono text-[12px] tabular-nums text-[var(--cs-text-secondary)]">
                        {formatTime(inc.lastUpdatedAt)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <Link
                          href={`/incidents/${inc.id}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] px-3 text-[12px] font-medium text-[var(--cs-text)] transition hover:border-[var(--cs-primary-border)]"
                        >
                          Open <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {/* Pagination */}
      {totalPages > 1 ? (
        <div className="flex items-center justify-between pt-1">
          <span className="text-[12.5px] text-[var(--cs-text-secondary)]">
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="xs" disabled={currentPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Previous
            </Button>
            <Button variant="outline" size="xs" disabled={currentPage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
