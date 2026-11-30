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
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#0d1322] text-slate-100 border-r border-slate-800 shadow-2xl">
        <div className="flex items-center justify-between px-4 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-white">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <span className="text-sm font-semibold text-white">BMSP ITAM</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-200 hover:bg-slate-800 hover:text-white"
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
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-gradient-to-r from-blue-600/20 to-violet-600/20 text-blue-200 border border-indigo-500/35"
                    : "text-slate-200 hover:bg-slate-800/60 hover:text-white border border-transparent"
                }`}
              >
                <span className={isActive ? "text-indigo-300" : "text-slate-300"}>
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
