import React from "react";
import { Inbox } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#111829] px-6 py-12 text-center">
      <div className="mb-3 rounded-full bg-indigo-500/10 border border-indigo-500/20 p-3 text-indigo-300">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-xs text-slate-200">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
