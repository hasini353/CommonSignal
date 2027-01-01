"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "@/components/theme-provider";
import { SignalStoreProvider } from "@/stores/signal-store";
import { ToastProvider } from "@/components/ui/toast";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <ToastProvider>
          <SignalStoreProvider>{children}</SignalStoreProvider>
        </ToastProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
