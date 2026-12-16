"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import type { SessionUser } from "@/types/itam";
import { MobileNav } from "@/components/layout/MobileNav";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { ChangePasswordModal } from "@/components/auth/ChangePasswordModal";

interface HeaderProps {
  user: SessionUser;
}

export function Header({ user }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);

  return (
    <>
      <header className="no-print sticky top-0 z-30 flex lg:hidden items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm px-4 py-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <BrandLogo size="sm" align="left" subtitle={false} />
        </div>
      </header>

      <MobileNav
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onChangePassword={() => {
          setMobileOpen(false);
          setChangePwOpen(true);
        }}
        user={user}
      />

      <ChangePasswordModal
        open={changePwOpen}
        onClose={() => setChangePwOpen(false)}
      />
    </>
  );
}
