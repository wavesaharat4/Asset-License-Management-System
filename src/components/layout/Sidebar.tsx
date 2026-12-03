"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
  ShieldCheck,
} from "lucide-react";
import type { UserRole } from "@/types/itam";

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
    label: "Hardware & QR",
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
  role: UserRole;
}

export function Sidebar({ role }: SidebarProps) {
  const pathname = usePathname();
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(role));

  return (
    <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white/60 backdrop-blur-xl text-slate-700 border-r border-white/80">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-white/75">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#b91c1c] text-white shadow-sm">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <div className="text-sm font-bold tracking-tight text-slate-900">
            BMSP ITAM
          </div>
          <div className="text-xs text-slate-600">Bangkok MSP</div>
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
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-150 ${
                isActive
                  ? "bg-white/85 text-slate-950 font-semibold border border-white shadow-sm"
                  : "font-medium text-slate-600 border border-transparent hover:bg-white/55 hover:text-slate-900"
              }`}
            >
              <span className={isActive ? "text-[#b91c1c]" : "text-slate-500"}>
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
