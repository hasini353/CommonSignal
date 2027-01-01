"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRightLeft, Bell, CheckCheck, GitMerge, Info, Radio } from "lucide-react";
import { useSignalStore } from "@/stores/signal-store";
import { cn, formatTime } from "@/lib/utils";
import type { AppNotification } from "@/domain/types";

export function NotificationsPopover() {
  const { dataset, markNotificationRead, markAllNotificationsRead } = useSignalStore();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const unreadCount = dataset.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const iconFor = (kind: AppNotification["kind"]) => {
    switch (kind) {
      case "match":
        return <GitMerge className="h-4 w-4 text-[var(--cs-blue)]" />;
      case "escalation":
        return <AlertTriangle className="h-4 w-4 text-[var(--cs-critical)]" />;
      case "status":
        return <ArrowRightLeft className="h-4 w-4 text-[var(--cs-success)]" />;
      case "signal":
        return <Radio className="h-4 w-4 text-[var(--cs-primary)]" />;
      default:
        return <Info className="h-4 w-4 text-[var(--cs-text-muted)]" />;
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications (${unreadCount} unread)`}
        className="relative inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-[var(--cs-border)] bg-[var(--cs-surface)] text-[var(--cs-text-secondary)] transition hover:border-[var(--cs-border-strong)] hover:text-[var(--cs-text)] cursor-pointer"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--cs-primary)] px-1 font-mono text-[9.5px] font-semibold text-white">
            {unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="cs-pop-shadow absolute right-0 top-10.5 z-40 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-[var(--cs-border-strong)] bg-[var(--cs-surface)]">
          <div className="flex items-center justify-between border-b border-[var(--cs-border)] px-4 py-3">
            <span className="text-[13.5px] font-semibold text-[var(--cs-text)]">Updates</span>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--cs-primary-text)] transition hover:opacity-80 cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            ) : (
              <span className="text-[12px] text-[var(--cs-text-muted)]">All caught up</span>
            )}
          </div>
          <div className="max-h-[360px] divide-y divide-[var(--cs-border)] overflow-y-auto">
            {dataset.notifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-[13px] text-[var(--cs-text-muted)]">No updates yet.</p>
            ) : (
              dataset.notifications.map((item) => {
                const content = (
                  <div
                    className={cn(
                      "flex items-start gap-3 px-4 py-3.5 transition hover:bg-[var(--cs-surface-hover)]",
                      !item.read && "bg-[var(--cs-primary-soft)]/50"
                    )}
                  >
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--cs-border)] bg-[var(--cs-surface)]">
                      {iconFor(item.kind)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[13px] font-medium text-[var(--cs-text)]">{item.title}</p>
                        {!item.read ? (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--cs-primary)]" />
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[12px] leading-4.5 text-[var(--cs-text-secondary)]">{item.description}</p>
                      <span className="mt-1 block font-mono text-[10.5px] text-[var(--cs-text-muted)]">
                        {formatTime(item.timestamp)}
                      </span>
                    </div>
                  </div>
                );
                return item.href ? (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => {
                      markNotificationRead(item.id);
                      setOpen(false);
                    }}
                    className="block"
                  >
                    {content}
                  </Link>
                ) : (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => markNotificationRead(item.id)}
                    className="block w-full text-left"
                  >
                    {content}
                  </button>
                );
              })
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
