"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-[13px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cs-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--cs-bg)] disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--cs-primary)] text-white shadow-xs hover:bg-[var(--cs-primary-hover)]",
        secondary:
          "border border-[var(--cs-border-strong)] bg-[var(--cs-surface)] text-[var(--cs-text)] hover:bg-[var(--cs-surface-hover)]",
        soft:
          "border border-[var(--cs-primary-border)] bg-[var(--cs-primary-soft)] text-[var(--cs-primary-text)] hover:opacity-90",
        outline:
          "border border-[var(--cs-border)] bg-transparent text-[var(--cs-text-secondary)] hover:border-[var(--cs-border-strong)] hover:bg-[var(--cs-surface-2)] hover:text-[var(--cs-text)]",
        ghost:
          "bg-transparent text-[var(--cs-text-secondary)] hover:bg-[var(--cs-surface-2)] hover:text-[var(--cs-text)]",
        danger:
          "border border-[var(--cs-critical-border)] bg-[var(--cs-critical-soft)] text-[var(--cs-critical-text)] hover:opacity-90",
        success:
          "border border-[var(--cs-success-border)] bg-[var(--cs-success-soft)] text-[var(--cs-success-text)] hover:opacity-90",
      },
      size: {
        xs: "h-7.5 px-2.5 text-[12px]",
        sm: "h-8.5 px-3 text-[12.5px]",
        md: "h-9.5 px-4 text-[13px]",
        lg: "h-11 px-5 text-[14px]",
        icon: "h-8.5 w-8.5 p-0",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        type={type}
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
