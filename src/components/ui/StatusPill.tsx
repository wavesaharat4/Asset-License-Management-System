import { HARDWARE_STATUS_LABELS } from "@/lib/utils";
import type { HardwareLifecycleStatus } from "@/types/itam";

interface StatusPillProps {
  status: HardwareLifecycleStatus | string;
  showThai?: boolean;
}

export function StatusPill({ status }: StatusPillProps) {
  const info = HARDWARE_STATUS_LABELS[status] ?? {
    th: status,
    en: status,
    color: "bg-slate-100 text-slate-700 border-slate-200/80",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${info.color}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      <span>{info.en}</span>
    </span>
  );
}
