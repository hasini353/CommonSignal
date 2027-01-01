"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  CornerDownLeft,
  FileWarning,
  Inbox,
  LayoutDashboard,
  Moon,
  PhoneCall,
  Search,
  Settings,
  Sparkles,
  Sun,
} from "lucide-react";
import { useSignalStore } from "@/stores/signal-store";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { SeverityBadge } from "@/components/ui/badge";

interface CommandItem {
  id: string;
  group: "Navigation" | "Incidents" | "Reports" | "Preferences";
  title: string;
  subtitle: string;
  href?: string;
  action?: () => void;
  icon: React.ReactNode;
  badge?: React.ReactNode;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { dataset } = useSignalStore();
  const { theme, toggleTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  const allItems = useMemo<CommandItem[]>(() => {
    const nav: CommandItem[] = [
      { id: "nav-overview", group: "Navigation", title: "Overview", subtitle: "What's happening across campus", href: "/overview", icon: <LayoutDashboard className="h-4 w-4" /> },
      { id: "nav-incidents", group: "Navigation", title: "Incidents", subtitle: "Current and past campus issues", href: "/incidents", icon: <FileWarning className="h-4 w-4" /> },
      { id: "nav-reports", group: "Navigation", title: "Reports", subtitle: "Review incoming caller reports", href: "/reports", icon: <Inbox className="h-4 w-4" /> },
      { id: "nav-calls", group: "Navigation", title: "Calls & Conversations", subtitle: "Browse simulated conversations", href: "/calls", icon: <PhoneCall className="h-4 w-4" /> },
      { id: "nav-call-lab", group: "Navigation", title: "Experience CommonSignal", subtitle: "Guided 3-caller walkthrough", href: "/call-lab", icon: <Sparkles className="h-4 w-4 text-[var(--cs-primary)]" /> },
      { id: "nav-operations", group: "Navigation", title: "Review & Assignments", subtitle: "Pending decisions and team queues", href: "/operations", icon: <Activity className="h-4 w-4" /> },
      { id: "nav-analytics", group: "Navigation", title: "Analytics", subtitle: "Campus trends and breakdowns", href: "/analytics", icon: <BarChart3 className="h-4 w-4" /> },
      { id: "nav-settings", group: "Navigation", title: "Settings", subtitle: "Preferences and integration status", href: "/settings", icon: <Settings className="h-4 w-4" /> },
    ];

    const prefs: CommandItem[] = [
      {
        id: "pref-theme",
        group: "Preferences",
        title: theme === "light" ? "Switch to Control Room (Dark)" : "Switch to Everyday Workspace (Light)",
        subtitle: "Change visual appearance across all views",
        action: toggleTheme,
        icon: theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />,
      },
    ];

    const incidents: CommandItem[] = dataset.incidents.map((inc) => ({
      id: `inc-${inc.id}`,
      group: "Incidents",
      title: inc.title,
      subtitle: `${inc.id} · ${inc.status} · ${inc.reportIds.length} report(s)`,
      href: `/incidents/${inc.id}`,
      icon: <FileWarning className="h-4 w-4 text-[var(--cs-primary)]" />,
      badge: <SeverityBadge severity={inc.severity} />,
    }));

    const reports: CommandItem[] = dataset.reports.slice(0, 6).map((rep) => ({
      id: `rep-${rep.id}`,
      group: "Reports",
      title: `${rep.callerReference} — ${rep.extracted.issue}`,
      subtitle: `${rep.id} · ${rep.extracted.locationText}`,
      href: `/reports?selected=${rep.id}`,
      icon: <Inbox className="h-4 w-4 text-[var(--cs-blue)]" />,
    }));

    return [...nav, ...prefs, ...incidents, ...reports];
  }, [dataset.incidents, dataset.reports, theme, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 14);
    return allItems.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [allItems, query]);

  const activate = (item: CommandItem) => {
    if (item.action) {
      item.action();
    } else if (item.href) {
      router.push(item.href);
    }
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((idx) => (filtered.length ? (idx + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((idx) => (filtered.length ? (idx - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        activate(filtered[activeIndex]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!open) return null;

  const groups: CommandItem["group"][] = ["Navigation", "Preferences", "Incidents", "Reports"];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Search workspace">
      <div
        className="fixed inset-0 backdrop-blur-[2px]"
        style={{ backgroundColor: "var(--cs-backdrop)" }}
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="cs-pop-shadow relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--cs-border-strong)] bg-[var(--cs-surface)]">
        <div className="flex items-center gap-3 border-b border-[var(--cs-border)] px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--cs-text-muted)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Search incidents, reports, buildings, or pages..."
            className="w-full bg-transparent text-[14px] text-[var(--cs-text)] placeholder:text-[var(--cs-text-muted)] focus:outline-none"
          />
          <kbd className="hidden rounded border border-[var(--cs-border)] bg-[var(--cs-surface-2)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--cs-text-secondary)] sm:inline">
            ESC
          </kbd>
        </div>
        <div className="max-h-[55vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-[13.5px] text-[var(--cs-text-secondary)]">
              Nothing found for &ldquo;{query}&rdquo;. Try a building name or incident ID.
            </div>
          ) : (
            groups.map((group) => {
              const items = filtered.filter((i) => i.group === group);
              if (items.length === 0) return null;
              return (
                <div key={group} className="mb-2 last:mb-0">
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cs-text-muted)]">
                    {group}
                  </div>
                  {items.map((item) => {
                    const globalIdx = filtered.indexOf(item);
                    const isActive = globalIdx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(globalIdx)}
                        onClick={() => activate(item)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer",
                          isActive
                            ? "bg-[var(--cs-primary-soft)] text-[var(--cs-text)]"
                            : "text-[var(--cs-text-secondary)] hover:bg-[var(--cs-surface-2)]"
                        )}
                      >
                        <span className="shrink-0 text-[var(--cs-text-muted)]">{item.icon}</span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13.5px] font-medium text-[var(--cs-text)]">{item.title}</div>
                          <div className="truncate text-[12px] text-[var(--cs-text-secondary)]">{item.subtitle}</div>
                        </div>
                        {item.badge}
                        {isActive ? <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-[var(--cs-primary)]" /> : null}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
        <div className="flex items-center justify-between border-t border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] px-4 py-2 text-[11.5px] text-[var(--cs-text-muted)]">
          <span>Use ↑↓ to move, Enter to open, Esc to close</span>
          <span>Northbridge University</span>
        </div>
      </div>
    </div>
  );
}
