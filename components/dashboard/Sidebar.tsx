"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  Settings,
  Users,
  Sparkles,
  Compass,
  CreditCard,
  BarChart3,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { BusinessType } from "@/lib/types/database";

const baseLinks = [
  { href: "/dashboard/kilavuz", label: "Kullanım Kılavuzu", icon: Compass },
  { href: "/dashboard", label: "Genel Bakış", icon: LayoutDashboard },
  { href: "/dashboard/catalog", label: "Katalog Yönetimi", icon: BookOpen },
  { href: "/dashboard/asistan", label: "AI Asistan", icon: Sparkles },
];

const staffLink = { href: "/dashboard/staff", label: "Çalışanlar", icon: Users };

const trailingLinks = [
  { href: "/dashboard/appointments", label: "Randevular", icon: CalendarDays },
  { href: "/dashboard/analiz", label: "Analiz", icon: BarChart3 },
  { href: "/dashboard/settings", label: "Ayarlar", icon: Settings },
  { href: "/dashboard/planlarim", label: "Planlarım", icon: CreditCard },
];

export function Sidebar({
  businessType,
  newAppointmentsCount = 0,
}: {
  businessType: BusinessType | null;
  newAppointmentsCount?: number;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = [...baseLinks, ...(businessType === "barber" ? [staffLink] : []), ...trailingLinks];

  function renderLinks(onNavigate?: () => void) {
    return links.map(({ href, label, icon: Icon }) => {
      const active = pathname === href;
      return (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-2 rounded-md border-l-2 px-3 py-2 text-sm font-medium transition-colors",
            active
              ? "border-primary bg-accent text-primary"
              : "border-transparent text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          )}
        >
          <Icon className="h-4 w-4" />
          {label}
          {href === "/dashboard/appointments" && newAppointmentsCount > 0 && (
            <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
              {newAppointmentsCount > 9 ? "9+" : newAppointmentsCount}
            </span>
          )}
        </Link>
      );
    });
  }

  return (
    <>
      <div className="flex items-center justify-between border-b p-4 lg:hidden">
        <span className="text-sm font-semibold">Menü</span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Menüyü aç"
          className="rounded-md p-1.5 hover:bg-accent"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      <nav className="hidden w-56 shrink-0 flex-col gap-1 border-r p-4 lg:flex">{renderLinks()}</nav>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} aria-hidden />
          <nav className="absolute left-0 top-0 flex h-full w-64 flex-col gap-1 bg-background p-4 shadow-lg">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold">Menü</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Menüyü kapat"
                className="rounded-md p-1.5 hover:bg-accent"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderLinks(() => setOpen(false))}
          </nav>
        </div>
      )}
    </>
  );
}
