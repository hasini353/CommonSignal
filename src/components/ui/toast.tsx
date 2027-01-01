"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastKind = "success" | "info" | "warning" | "error";

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  kind: ToastKind;
}

interface ToastContextValue {
  pushToast: (toast: Omit<ToastItem, "id">) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const remove = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, "id">) => {
      const id = `tst-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
      setTimeout(() => remove(id), 4200);
    },
    [remove]
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
        aria-live="polite"
      >
        <AnimatePresence>
          {toasts.map((item) => {
            const icons: Record<ToastKind, ReactNode> = {
              success: <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-[var(--cs-success)]" />,
              info: <Info className="h-4.5 w-4.5 shrink-0 text-[var(--cs-blue)]" />,
              warning: <AlertCircle className="h-4.5 w-4.5 shrink-0 text-[var(--cs-warning)]" />,
              error: <AlertCircle className="h-4.5 w-4.5 shrink-0 text-[var(--cs-critical)]" />,
            };
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.18 }}
                className={cn(
                  "cs-pop-shadow pointer-events-auto flex items-start gap-2.5 rounded-xl border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] p-3.5"
                )}
              >
                {icons[item.kind]}
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-[var(--cs-text)]">{item.title}</p>
                  {item.description ? (
                    <p className="mt-0.5 text-[12px] text-[var(--cs-text-secondary)]">{item.description}</p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={() => remove(item.id)}
                  className="text-[var(--cs-text-muted)] transition hover:text-[var(--cs-text)]"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
