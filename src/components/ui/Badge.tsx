import React from "react";

interface BadgeProps {
  children: React.ReactNode;
  variant?: "slate" | "sky" | "emerald" | "amber" | "rose" | "indigo" | "purple";
  className?: string;
}

const VARIANT_CLASSES: Record<NonNullable<BadgeProps["variant"]>, string> = {
  slate: "bg-slate-100 text-slate-700 border-slate-200/90",
  sky: "bg-sky-50 text-sky-700 border-sky-200/90",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200/90",
  amber: "bg-amber-50 text-amber-700 border-amber-200/90",
  rose: "bg-rose-50 text-rose-700 border-rose-200/90",
  indigo: "bg-indigo-50 text-indigo-700 border-indigo-200/90",
  purple: "bg-violet-50 text-violet-700 border-violet-200/90",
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
