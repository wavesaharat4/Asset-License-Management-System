"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { X, LogOut, Shield, User as UserIcon, KeyRound } from "lucide-react";
import type { SessionUser } from "@/types/itam";
import { confirmAction } from "@/lib/swal";
import { NAV_ITEMS, renderNavIcon } from "@/components/layout/Sidebar";
import { BrandLogo } from "@/components/layout/BrandLogo";

interface MobileNavProps {
  open: boolean;
  onClose: () => void;
  onChangePassword: () => void;
  user: SessionUser;
}

export function MobileNav({
  open,
  onClose,
  onChangePassword,
  user,
}: MobileNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  if (!open) return null;

  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  async function handleLogout() {
    const confirmed = await confirmAction({
      title: "Sign out of BMSP ITAM?",
      confirmText: "Sign Out",
      variant: "warning",
    });
    if (!confirmed) return;

    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    onClose();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="no-print fixed inset-0 z-50 lg:hidden flex">
      <div
        className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#0f172a] text-slate-300 border-r border-slate-800 shadow-[0_20px_50px_rgba(15,23,42,0.35)]">
        <div className="flex items-center justify-between px-4 py-4 border-b border-slate-800">
          <BrandLogo size="sm" align="left" subtitle="Bangkok MSP" tone="dark" />
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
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
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors duration-150 ${
                  isActive
                    ? "bg-blue-600 text-white font-semibold shadow-sm"
                    : "font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <span className={isActive ? "text-white" : "text-slate-400"}>
                  {renderNavIcon(item.iconName, "h-4 w-4 shrink-0")}
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-3 space-y-2">
          <div className="flex items-center gap-2.5 rounded-xl bg-slate-800/90 border border-slate-700/80 px-3 py-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
              {user.role === "ADMIN" ? (
                <Shield className="h-4 w-4" />
              ) : (
                <UserIcon className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-white leading-tight">
                {user.full_name}
              </div>
              <div className="truncate text-[11px] text-slate-400 leading-tight mt-0.5">
                {user.department} ·{" "}
                <span className="font-medium text-sky-400">{user.role}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onChangePassword}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-transparent px-3 py-2 text-xs font-medium text-slate-300 hover:border-blue-500/60 hover:bg-blue-500/15 hover:text-blue-200 transition-colors"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Change Password</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-transparent px-3 py-2 text-xs font-medium text-slate-300 hover:border-rose-500/60 hover:bg-rose-500/15 hover:text-rose-300 transition-colors disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{loggingOut ? "Signing out..." : "Sign Out"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
