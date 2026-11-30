import React from "react";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "slate" | "sky" | "emerald" | "amber" | "rose" | "indigo" | "purple";
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<BadgeProps["variant"]>, string> = {
  slate: "bg-slate-800 text-slate-200 border-slate-600/80",
  sky: "bg-blue-500/20 text-blue-200 border-blue-400/35",
  emerald: "bg-emerald-500/20 text-emerald-200 border-emerald-400/35",
  amber: "bg-amber-500/20 text-amber-200 border-amber-400/35",
  rose: "bg-rose-500/20 text-rose-200 border-rose-400/35",
  indigo: "bg-indigo-500/20 text-indigo-200 border-indigo-400/35",
  purple: "bg-violet-500/20 text-violet-200 border-violet-400/35",
};

export function Badge({
  children,
  variant = "slate",
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
