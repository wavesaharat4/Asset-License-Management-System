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
      <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-white/80 bg-white/60 backdrop-blur-xl px-4 sm:px-6 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-300/90 bg-white/85 text-slate-700 shadow-sm hover:border-slate-400 hover:bg-white transition-colors"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-bold text-slate-900 lg:hidden">
            BMSP ITAM
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-xl border border-white/85 bg-white/70 backdrop-blur-md shadow-sm px-3 py-1.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900/90 text-white">
              {user.role === "ADMIN" ? (
                <Shield className="h-3.5 w-3.5" />
              ) : (
                <User className="h-3.5 w-3.5" />
              )}
            </div>
            <div className="hidden sm:block text-left">
              <div className="text-xs font-semibold text-slate-900 leading-tight">
                {user.full_name}
              </div>
              <div className="text-xs text-slate-600 leading-tight">
                {user.department} ·{" "}
                <span className="font-semibold text-[#b91c1c]">{user.role}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300/90 bg-white/85 backdrop-blur-md shadow-sm px-3 text-xs font-medium text-slate-800 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-300 transition-colors"
            aria-label="Sign out"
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
