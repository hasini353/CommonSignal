"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => {
  return (
    <input
      ref={ref}
      className={cn(
        "h-9.5 w-full rounded-lg border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] px-3 text-[13.5px] text-[var(--cs-text)] placeholder:text-[var(--cs-text-muted)] transition-colors focus:border-[var(--cs-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cs-primary)]/20 disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
});
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={cn(
        "min-h-[90px] w-full rounded-lg border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] px-3.5 py-2.5 text-[13.5px] text-[var(--cs-text)] placeholder:text-[var(--cs-text-muted)] transition-colors focus:border-[var(--cs-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cs-primary)]/20 disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
});
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => {
  return (
    <select
      ref={ref}
      className={cn(
        "h-9.5 rounded-lg border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] px-3 text-[13.5px] text-[var(--cs-text)] transition-colors focus:border-[var(--cs-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--cs-primary)]/20 disabled:opacity-50 cursor-pointer",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
});
Select.displayName = "Select";
