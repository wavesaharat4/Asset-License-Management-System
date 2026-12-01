"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Menu, Shield, User } from "lucide-react";
import type { SessionUser } from "@/types/itam";
import { confirmAction } from "@/lib/swal";
import { MobileNav } from "@/components/layout/MobileNav";

interface HeaderProps {
  user: SessionUser;
}

export function Header({ user }: HeaderProps) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    const confirmed = await confirmAction({
      title: "ยืนยันการออกจากระบบ?",
      confirmText: "ออกจากระบบ",
      variant: "warning",
    });
    if (!confirmed) return;

    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <>
      <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-800/80 bg-[#0d1322]/90 backdrop-blur px-4 sm:px-6 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden rounded-lg border border-slate-700/80 p-2 text-slate-100 hover:bg-slate-800"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-white lg:hidden">
            BMSP ITAM
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-lg border border-slate-800 bg-[#141c2f] px-3 py-1.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300">
              {user.role === "ADMIN" ? (
                <Shield className="h-3.5 w-3.5" />
              ) : (
                <User className="h-3.5 w-3.5" />
              )}
            </div>
            <div className="hidden sm:block text-left">
              <div className="text-xs font-semibold text-white leading-tight">
                {user.full_name}
              </div>
              <div className="text-[11px] text-slate-200 leading-tight">
                {user.department} ·{" "}
                <span className="font-medium text-indigo-300">{user.role}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-800/70 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-rose-500/20 hover:text-rose-200 hover:border-rose-400/35 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      <MobileNav
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        role={user.role}
      />
    </>
  );
}
