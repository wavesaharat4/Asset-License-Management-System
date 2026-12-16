"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  HardDrive,
  Armchair,
  KeyRound,
  Users,
  Tags,
  BellRing,
  Database,
  UserCheck,
  LogOut,
  Shield,
  User as UserIcon,
} from "lucide-react";
import type { SessionUser, UserRole } from "@/types/itam";
import { confirmAction } from "@/lib/swal";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { ChangePasswordModal } from "@/components/auth/ChangePasswordModal";

export interface NavItem {
  href: string;
  label: string;
  iconName:
  | "dashboard"
  | "hardware"
  | "office-assets"
  | "licenses"
  | "users"
  | "categories"
  | "alerts"
  | "master-data"
  | "my-assets";
  roles: UserRole[];
}

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    iconName: "dashboard",
    roles: ["ADMIN"],
  },
  {
    href: "/hardware",
    label: "Hardware",
    iconName: "hardware",
    roles: ["ADMIN"],
  },
  {
    href: "/office-assets",
    label: "Office Assets",
    iconName: "office-assets",
    roles: ["ADMIN"],
  },
  {
    href: "/licenses",
    label: "Software Licenses",
    iconName: "licenses",
    roles: ["ADMIN"],
  },
  {
    href: "/users",
    label: "Users & Holdings",
    iconName: "users",
    roles: ["ADMIN"],
  },
  {
    href: "/categories",
    label: "Categories",
    iconName: "categories",
    roles: ["ADMIN"],
  },
  {
    href: "/alerts",
    label: "Expiry Alerts",
    iconName: "alerts",
    roles: ["ADMIN"],
  },
  {
    href: "/master-data",
    label: "Master Data",
    iconName: "master-data",
    roles: ["ADMIN"],
  },
  {
    href: "/my-assets",
    label: "My Assets",
    iconName: "my-assets",
    roles: ["ADMIN", "USER"],
  },
];

export function renderNavIcon(iconName: NavItem["iconName"], className = "h-4 w-4") {
  switch (iconName) {
    case "dashboard":
      return <LayoutDashboard className={className} />;
    case "hardware":
      return <HardDrive className={className} />;
    case "office-assets":
      return <Armchair className={className} />;
    case "licenses":
      return <KeyRound className={className} />;
    case "users":
      return <Users className={className} />;
    case "categories":
      return <Tags className={className} />;
    case "alerts":
      return <BellRing className={className} />;
    case "master-data":
      return <Database className={className} />;
    case "my-assets":
      return <UserCheck className={className} />;
  }
}

interface SidebarProps {
  user: SessionUser;
}

export function Sidebar({ user }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [changePwOpen, setChangePwOpen] = useState(false);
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
    router.replace("/login");
    router.refresh();
  }

  return (
    <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0f172a] text-slate-300 border-r border-slate-800">
      <div className="px-5 py-5 border-b border-slate-800">
        <BrandLogo size="md" align="left" subtitle="Bangkok MSP" tone="dark" />
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {visibleItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors duration-150 ${isActive
                  ? "bg-blue-600 text-white font-semibold shadow-[0_2px_8px_rgba(37,99,235,0.3)]"
                  : "font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
            >
              <span className={isActive ? "text-white" : "text-slate-400"}>
                {renderNavIcon(item.iconName, "h-4 w-4 shrink-0")}
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom User Account & Sign Out */}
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
            <div
              className="truncate text-xs font-semibold text-white leading-tight"
              title={user.full_name}
            >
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
          onClick={() => setChangePwOpen(true)}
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

      <ChangePasswordModal
        open={changePwOpen}
        onClose={() => setChangePwOpen(false)}
      />
    </aside>
  );
}
