"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  HardDrive,
  KeyRound,
  Users,
  Tags,
  BellRing,
  Database,
  UserCheck,
  ShieldCheck,
} from "lucide-react";
import type { UserRole } from "@/types/itam";

export interface NavItem {
  href: string;
  label: string;
  iconName:
    | "dashboard"
    | "hardware"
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
    label: "Hardware & QR",
    iconName: "hardware",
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
  role: UserRole;
}

export function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(role));

  return (
    <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0d1322] text-slate-100 border-r border-slate-800/80">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-800/80">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-sm shadow-indigo-950/60">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <div className="text-sm font-semibold tracking-tight text-white">
            BMSP ITAM
          </div>
          <div className="text-xs text-slate-200">Bangkok MSP</div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {visibleItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 ${
                isActive
                  ? "bg-gradient-to-r from-blue-600/20 to-violet-600/20 text-blue-200 border border-indigo-500/35"
                  : "text-slate-200 hover:bg-slate-800/60 hover:text-white border border-transparent"
              }`}
            >
              <span className={isActive ? "text-indigo-300" : "text-slate-300"}>
                {renderNavIcon(item.iconName, "h-4 w-4 shrink-0")}
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
