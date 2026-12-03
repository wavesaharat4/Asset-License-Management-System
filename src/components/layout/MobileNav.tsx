"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { X, ShieldCheck } from "lucide-react";
import type { UserRole } from "@/types/itam";
import { NAV_ITEMS, renderNavIcon } from "@/components/layout/Sidebar";

interface MobileNavProps {
  open: boolean;
  onClose: () => void;
  role: UserRole;
}

export function MobileNav({ open, onClose, role }: MobileNavProps) {
  const pathname = usePathname();
  if (!open) return null;

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(role));

  return (
    <div className="no-print fixed inset-0 z-50 lg:hidden flex">
      <div
        className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white/60 backdrop-blur-xl text-slate-700 border-r border-white/80 shadow-[0_24px_60px_rgba(15,23,42,0.16)]">
        <div className="flex items-center justify-between px-4 py-4 border-b border-white/75">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#b91c1c] text-white shadow-sm">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold text-slate-900">
              BMSP ITAM
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300/90 bg-white/85 text-slate-700 hover:border-slate-400 hover:bg-white hover:text-slate-900 transition-colors"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleItems.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-150 ${
                  isActive
                    ? "bg-white/85 text-slate-950 font-semibold border border-white shadow-sm"
                    : "font-medium text-slate-600 border border-transparent hover:bg-white/55 hover:text-slate-900"
                }`}
              >
                <span className={isActive ? "text-[#b91c1c]" : "text-slate-500"}>
                  {renderNavIcon(item.iconName, "h-4 w-4 shrink-0")}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
