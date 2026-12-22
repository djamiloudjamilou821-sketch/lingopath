"use client";

import React from "react";
import { cn } from "@/lib/utils";

type Variant = "green" | "blue" | "red" | "gold" | "outline" | "ghost";
type Size = "sm" | "md" | "lg";

interface TactileButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
}

const variantClasses: Record<Variant, string> = {
  green:
    "bg-emerald-500 text-white border-emerald-600 shadow-tactile-green hover:bg-emerald-400",
  blue: "bg-sky-500 text-white border-sky-600 shadow-tactile-blue hover:bg-sky-400",
  red: "bg-coral-500 text-white border-coral-600 shadow-tactile-red hover:bg-coral-400",
  gold: "bg-amber-400 text-slate-900 border-amber-500 shadow-tactile-gold hover:bg-amber-300",
  outline:
    "bg-white text-slate-700 border-2 border-slate-200 shadow-tactile-gray hover:bg-slate-50",
  ghost:
    "bg-transparent text-slate-600 hover:bg-slate-100 shadow-none border-transparent",
};

const sizeClasses: Record<Size, string> = {
  sm: "px-3.5 py-2 text-xs rounded-xl",
  md: "px-5 py-3 text-sm rounded-2xl",
  lg: "px-7 py-3.5 text-base rounded-2xl",
};

export function TactileButton({
  variant = "green",
  size = "md",
  fullWidth = false,
  className,
  disabled,
  children,
  ...props
}: TactileButtonProps) {
  return (
    <button
      disabled={disabled}
      className={cn(
        "tactile-press inline-flex items-center justify-center gap-2 font-extrabold uppercase tracking-wide select-none disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none disabled:transform-none",
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && "w-full",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
