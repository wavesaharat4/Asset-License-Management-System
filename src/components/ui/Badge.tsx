import React from "react";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "slate" | "sky" | "emerald" | "amber" | "rose" | "indigo" | "purple";
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<BadgeProps["variant"]>, string> = {
  slate: "bg-slate-100/80 text-slate-700 border-slate-200/80 backdrop-blur-sm",
  sky: "bg-sky-100/80 text-sky-800 border-sky-200/80 backdrop-blur-sm",
  emerald: "bg-emerald-100/80 text-emerald-800 border-emerald-200/80 backdrop-blur-sm",
  amber: "bg-amber-100/80 text-amber-800 border-amber-200/80 backdrop-blur-sm",
  rose: "bg-rose-100/80 text-rose-800 border-rose-200/80 backdrop-blur-sm",
  indigo: "bg-slate-900/90 text-white border-slate-900/90 backdrop-blur-sm",
  purple: "bg-teal-100/80 text-teal-800 border-teal-200/80 backdrop-blur-sm",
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
