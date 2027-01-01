"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ArrowUp,
  BarChart3,
  Building2,
  ChevronLeft,
  ChevronRight,
  FileWarning,
  Inbox,
  LayoutDashboard,
  Menu,
  Moon,
  PhoneCall,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useSignalStore } from "@/stores/signal-store";
import { useTheme } from "@/components/theme-provider";
import { useScrollLock } from "@/hooks/use-scroll-lock";
import { cn } from "@/lib/utils";
import { CommonSignalMark } from "@/components/ui/signal-motif";
import { CommandPalette } from "./command-palette";
import { NotificationsPopover } from "./notifications-popover";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: "activeIncidents" | "pendingReports";
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Workspace",
    items: [
      { href: "/overview", label: "Overview", icon: LayoutDashboard },
      { href: "/incidents", label: "Incidents", icon: FileWarning, badgeKey: "activeIncidents" },
      { href: "/reports", label: "Reports", icon: Inbox, badgeKey: "pendingReports" },
      { href: "/calls", label: "Calls & Conversations", icon: PhoneCall },
    ],
  },
  {
    title: "Management",
    items: [
      { href: "/operations", label: "Review & Assignments", icon: Activity },
      { href: "/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { dataset, sidebarCollapsed, toggleSidebar } = useSignalStore();
  const { theme, toggleTheme } = useTheme();
  const mainScrollRef = useRef<HTMLElement | null>(null);

  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useScrollLock(mobileMenuOpen || commandOpen);

  const activeIncidentsCount = useMemo(
    () => dataset.incidents.filter((i) => i.status !== "Resolved").length,
    [dataset.incidents]
  );

  const pendingReportsCount = useMemo(
    () =>
      dataset.reports.filter(
        (r) =>
          r.linkedIncidentId === null &&
          (r.processingState === "pending_review" || r.processingState === "unlinked") &&
          r.reviewState !== "rejected"
      ).length,
    [dataset.reports]
  );

  // Return to top cleanly on route navigation (desktop scroll container + mobile window)
  useEffect(() => {
    setMobileMenuOpen(false);
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: "auto" });
    }
    window.scrollTo({ top: 0, behavior: "auto" });
    setShowScrollTop(false);
  }, [pathname]);

  // Track scroll position for subtle Scroll-to-Top control
  useEffect(() => {
    const mainEl = mainScrollRef.current;
    const onMainScroll = () => {
      const y = mainEl ? mainEl.scrollTop : 0;
      setShowScrollTop(y > 380);
    };
    const onWindowScroll = () => {
      if (window.innerWidth < 1024) {
        setShowScrollTop(window.scrollY > 420);
      }
    };
    mainEl?.addEventListener("scroll", onMainScroll, { passive: true });
    window.addEventListener("scroll", onWindowScroll, { passive: true });
    return () => {
      mainEl?.removeEventListener("scroll", onMainScroll);
      window.removeEventListener("scroll", onWindowScroll);
    };
  }, []);

  const handleScrollToTop = () => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const behavior: ScrollBehavior = prefersReduced ? "auto" : "smooth";
    if (window.innerWidth >= 1024 && mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior });
    } else {
      window.scrollTo({ top: 0, behavior });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const breadcrumb = useMemo(() => {
    const segments = pathname.split("/").filter(Boolean);
    if (segments.length === 0) return ["Overview"];
    return segments.map((seg) => {
      if (seg === "call-lab") return "Experience CommonSignal";
      const match = ALL_NAV_ITEMS.find((n) => n.href === `/${seg}`);
      if (match) return match.label;
      if (seg.startsWith("CS-")) return seg.toUpperCase();
      return seg.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
    });
  }, [pathname]);

  const renderBadge = (key?: NavItem["badgeKey"]) => {
    if (!key) return null;
    if (key === "activeIncidents") {
      return (
        <span className="ml-auto rounded-full bg-[var(--cs-surface-2)] px-2 py-0.5 font-mono text-[10.5px] font-medium tabular-nums text-[var(--cs-text-secondary)]">
          {activeIncidentsCount}
        </span>
      );
    }
    if (key === "pendingReports") {
      return pendingReportsCount > 0 ? (
        <span className="ml-auto rounded-full border border-[var(--cs-warning-border)] bg-[var(--cs-warning-soft)] px-2 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums text-[var(--cs-warning-text)]">
          {pendingReportsCount}
        </span>
      ) : null;
    }
    return null;
  };

  return (
    <div className="flex min-h-dvh w-full bg-[var(--cs-bg)] text-[var(--cs-text)] lg:h-dvh lg:overflow-hidden">
      {/* Desktop Fixed Sidebar (never scrolls with workspace) */}
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-[var(--cs-border)] bg-[var(--cs-sidebar-bg)] transition-[width] duration-200 lg:flex lg:h-dvh",
          sidebarCollapsed ? "w-[72px]" : "w-[258px]"
        )}
      >
        {/* Brand */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--cs-border)] px-4">
          <Link href="/overview" className="flex min-w-0 items-center gap-2.5">
            <CommonSignalMark size={30} />
            {!sidebarCollapsed ? (
              <span className="truncate text-[15px] font-semibold tracking-[-0.02em] text-[var(--cs-text)]">
                CommonSignal
              </span>
            ) : null}
          </Link>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--cs-text-muted)] transition hover:bg-[var(--cs-surface-2)] hover:text-[var(--cs-text)] cursor-pointer"
          >
            {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        {/* Workspace Selector */}
        {!sidebarCollapsed ? (
          <div className="shrink-0 px-3.5 pt-3.5">
            <div className="flex items-center gap-2.5 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] px-3 py-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--cs-primary-soft)] text-[var(--cs-primary)]">
                <Building2 className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold text-[var(--cs-text)]">
                  {dataset.organisation.name}
                </div>
                <div className="truncate text-[11px] text-[var(--cs-text-muted)]">
                  Preview workspace
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Nav Links (independently scrollable only on short viewports) */}
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              {!sidebarCollapsed ? (
                <div className="mb-2 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--cs-text-muted)]">
                  {group.title}
                </div>
              ) : null}
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href ||
                    (item.href !== "/overview" && pathname.startsWith(`${item.href}/`));
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={cn(
                        "group relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13.5px] font-medium transition-colors",
                        active
                          ? "bg-[var(--cs-primary-soft)] text-[var(--cs-primary-text)]"
                          : "text-[var(--cs-text-secondary)] hover:bg-[var(--cs-surface-2)] hover:text-[var(--cs-text)]",
                        sidebarCollapsed && "justify-center px-0"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4.5 w-4.5 shrink-0",
                          active
                            ? "text-[var(--cs-primary)]"
                            : "text-[var(--cs-text-muted)] group-hover:text-[var(--cs-text)]"
                        )}
                      />
                      {!sidebarCollapsed ? (
                        <>
                          <span className="truncate">{item.label}</span>
                          {renderBadge(item.badgeKey)}
                        </>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom: Guided Walkthrough + User Profile */}
        <div className="shrink-0 space-y-3 border-t border-[var(--cs-border)] p-3.5">
          <Link
            href="/call-lab"
            title={sidebarCollapsed ? "Experience CommonSignal" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-xl px-3 py-2 text-[12.5px] font-medium transition",
              pathname === "/call-lab"
                ? "bg-[var(--cs-primary-soft)] text-[var(--cs-primary-text)]"
                : "text-[var(--cs-text-secondary)] hover:bg-[var(--cs-surface-2)] hover:text-[var(--cs-text)]",
              sidebarCollapsed && "justify-center px-0"
            )}
          >
            <Sparkles className="h-4 w-4 shrink-0 text-[var(--cs-primary)]" />
            {!sidebarCollapsed ? <span className="truncate">Experience CommonSignal</span> : null}
          </Link>

          <div className={cn("flex items-center gap-2.5 px-1", sidebarCollapsed && "justify-center px-0")}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--cs-primary-border)] bg-[var(--cs-primary-soft)] text-[12px] font-semibold text-[var(--cs-primary-text)]">
              MP
            </div>
            {!sidebarCollapsed ? (
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold text-[var(--cs-text)]">Maya Patel</div>
                <div className="truncate text-[11.5px] text-[var(--cs-text-muted)]">Operations Lead</div>
              </div>
            ) : null}
          </div>
        </div>
      </aside>

      {/* Mobile Slide-out Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          <div
            className="fixed inset-0 backdrop-blur-[2px]"
            style={{ backgroundColor: "var(--cs-backdrop)" }}
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="cs-pop-shadow relative z-10 flex h-dvh w-[280px] max-w-[85vw] flex-col border-r border-[var(--cs-border)] bg-[var(--cs-surface)]">
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--cs-border)] px-4">
              <Link href="/overview" className="flex items-center gap-2.5">
                <CommonSignalMark size={28} />
                <span className="text-[15px] font-semibold text-[var(--cs-text)]">CommonSignal</span>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--cs-text-secondary)] hover:bg-[var(--cs-surface-2)]"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>
            <div className="cs-scroll-container flex-1 space-y-5 overflow-y-auto px-3 py-4">
              {NAV_GROUPS.map((group) => (
                <div key={group.title}>
                  <div className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--cs-text-muted)]">
                    {group.title}
                  </div>
                  <div className="space-y-1">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active =
                        pathname === item.href ||
                        (item.href !== "/overview" && pathname.startsWith(`${item.href}/`));
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={cn(
                            "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium",
                            active
                              ? "bg-[var(--cs-primary-soft)] text-[var(--cs-primary-text)]"
                              : "text-[var(--cs-text-secondary)] hover:bg-[var(--cs-surface-2)] hover:text-[var(--cs-text)]"
                          )}
                        >
                          <Icon className={cn("h-4.5 w-4.5", active ? "text-[var(--cs-primary)]" : "text-[var(--cs-text-muted)]")} />
                          <span>{item.label}</span>
                          {renderBadge(item.badgeKey)}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="border-t border-[var(--cs-border)] pt-3">
                <Link
                  href="/call-lab"
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium text-[var(--cs-text-secondary)] hover:bg-[var(--cs-surface-2)]"
                >
                  <Sparkles className="h-4.5 w-4.5 text-[var(--cs-primary)]" />
                  <span>Experience CommonSignal</span>
                </Link>
              </div>
            </div>
            <div className="shrink-0 border-t border-[var(--cs-border)] p-4">
              <button
                type="button"
                onClick={toggleTheme}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] px-3 py-2 text-[13px] font-medium text-[var(--cs-text)]"
              >
                {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                {theme === "light" ? "Dark theme" : "Light theme"}
              </button>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Right Column: Sticky Header + Primary Scroll Container on Desktop */}
      <div className="flex min-w-0 flex-1 flex-col lg:h-dvh lg:overflow-hidden">
        <header
          className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--cs-border)] px-4 backdrop-blur-md sm:px-6 lg:px-8"
          style={{ backgroundColor: "var(--cs-header-bg)" }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--cs-border)] bg-[var(--cs-surface)] text-[var(--cs-text-secondary)] lg:hidden"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-[13px]">
              <span className="hidden text-[var(--cs-text-muted)] sm:inline">{dataset.organisation.name}</span>
              {breadcrumb.map((crumb, idx) => (
                <div key={`${crumb}-${idx}`} className="flex min-w-0 items-center gap-2">
                  <span className="hidden text-[var(--cs-border-strong)] sm:inline">/</span>
                  <span
                    className={cn(
                      "truncate",
                      idx === breadcrumb.length - 1
                        ? "font-semibold text-[var(--cs-text)]"
                        : "text-[var(--cs-text-secondary)]"
                    )}
                  >
                    {crumb}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="inline-flex h-8.5 items-center gap-2 rounded-lg border border-[var(--cs-border)] bg-[var(--cs-surface-sunken)] px-2.5 text-[12.5px] text-[var(--cs-text-secondary)] transition hover:border-[var(--cs-border-strong)] hover:text-[var(--cs-text)] sm:w-52 lg:w-64 cursor-pointer"
              aria-label="Open command palette"
            >
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--cs-text-muted)]" />
              <span className="hidden flex-1 truncate text-left sm:inline">Search...</span>
              <kbd className="hidden rounded border border-[var(--cs-border)] bg-[var(--cs-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--cs-text-muted)] sm:inline">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-[var(--cs-border)] bg-[var(--cs-surface)] text-[var(--cs-text-secondary)] transition hover:border-[var(--cs-border-strong)] hover:text-[var(--cs-text)] cursor-pointer"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            <NotificationsPopover />
          </div>
        </header>

        {/* Primary Vertical Scroll Container (desktop) / Natural Page Flow (mobile) */}
        <main
          id="workspace-scroll"
          ref={mainScrollRef}
          className="min-w-0 flex-1 pb-24 lg:overflow-y-auto lg:overflow-x-hidden lg:overscroll-y-contain lg:pb-10 lg:[scrollbar-gutter:stable]"
        >
          {children}
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          className="fixed bottom-0 left-0 right-0 z-30 flex h-16 items-center justify-around border-t border-[var(--cs-border)] bg-[var(--cs-surface)]/95 px-1 backdrop-blur-md lg:hidden"
          aria-label="Quick navigation"
        >
          {[
            { href: "/overview", label: "Overview", icon: LayoutDashboard },
            { href: "/incidents", label: "Incidents", icon: FileWarning },
            { href: "/reports", label: "Reports", icon: Inbox },
            { href: "/calls", label: "Calls", icon: PhoneCall },
            { href: "/analytics", label: "Analytics", icon: BarChart3 },
          ].map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-w-[58px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-1 text-[10.5px] font-medium",
                  active ? "text-[var(--cs-primary)]" : "text-[var(--cs-text-muted)]"
                )}
              >
                <Icon className="h-4.5 w-4.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Subtle Scroll-to-Top Control on Long Pages */}
      {showScrollTop ? (
        <button
          type="button"
          onClick={handleScrollToTop}
          aria-label="Scroll to top"
          className="cs-pop-shadow fixed bottom-20 right-5 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] text-[var(--cs-text-secondary)] transition hover:border-[var(--cs-primary)] hover:text-[var(--cs-primary)] lg:bottom-6 lg:right-6 cursor-pointer"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      ) : null}

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
    </div>
  );
}
