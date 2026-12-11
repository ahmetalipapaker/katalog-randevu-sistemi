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
  Megaphone,
  Menu,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { BusinessPlan, BusinessType } from "@/lib/types/database";

type NavLink = { href: string; label: string; icon: LucideIcon };

const PLAN_LABELS: Record<BusinessPlan, string> = {
  deneme: "Deneme sürümü",
  temel: "Temel plan",
  pro: "Pro plan",
};

function getGroups(businessType: BusinessType | null, bookingEnabled: boolean): { title: string; links: NavLink[] }[] {
  return [
    {
      title: "İşletme",
      links: [
        { href: "/dashboard", label: "Genel Bakış", icon: LayoutDashboard },
        { href: "/dashboard/catalog", label: "Katalog Yönetimi", icon: BookOpen },
        ...(bookingEnabled ? [{ href: "/dashboard/appointments", label: "Randevular", icon: CalendarDays }] : []),
        ...(bookingEnabled && businessType === "barber" ? [{ href: "/dashboard/staff", label: "Çalışanlar", icon: Users }] : []),
      ],
    },
    {
      title: "Büyüme",
      links: [
        { href: "/dashboard/analiz", label: "Analiz", icon: BarChart3 },
        { href: "/dashboard/paylasim", label: "Paylaşım Stüdyosu", icon: Megaphone },
        { href: "/dashboard/asistan", label: "AI Asistan", icon: Sparkles },
      ],
    },
    {
      title: "Hesap",
      links: [
        { href: "/dashboard/settings", label: "Ayarlar", icon: Settings },
        { href: "/dashboard/planlarim", label: "Planlarım", icon: CreditCard },
        { href: "/dashboard/kilavuz", label: "Kullanım Kılavuzu", icon: Compass },
      ],
    },
  ];
}

function getBottomTabs(bookingEnabled: boolean): NavLink[] {
  return [
    { href: "/dashboard", label: "Bugün", icon: LayoutDashboard },
    bookingEnabled
      ? { href: "/dashboard/appointments", label: "Randevular", icon: CalendarDays }
      : { href: "/dashboard/analiz", label: "Analiz", icon: BarChart3 },
    { href: "/dashboard/catalog", label: "Katalog", icon: BookOpen },
  ];
}

export interface SidebarBusiness {
  name: string;
  logoUrl: string | null;
  plan: BusinessPlan;
}

export function Sidebar({
  businessType,
  business,
  newAppointmentsCount = 0,
  bookingEnabled = true,
  newCommentsCount = 0,
}: {
  businessType: BusinessType | null;
  business: SidebarBusiness | null;
  newAppointmentsCount?: number;
  bookingEnabled?: boolean;
  newCommentsCount?: number;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const groups = getGroups(businessType, bookingEnabled);
  const badges: Record<string, number> = {
    "/dashboard/appointments": newAppointmentsCount,
    "/dashboard/analiz": newCommentsCount,
  };

  const identity = (
    <div className="flex min-w-0 items-center gap-2.5">
      {business?.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- arbitrary stored URL, not next/image's allowlisted domains
        <img src={business.logoUrl} alt="" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
      ) : (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground">
          {(business?.name ?? "P").charAt(0).toLocaleUpperCase("tr")}
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-white">{business?.name ?? "Panel"}</p>
        {business && <p className="truncate text-xs text-zinc-400">{PLAN_LABELS[business.plan]}</p>}
      </div>
    </div>
  );

  function renderNav(onNavigate?: () => void) {
    return groups.map((group) => (
      <div key={group.title} className="space-y-0.5">
        <p className="px-3 pb-1 pt-4 text-[11px] font-medium uppercase tracking-wider text-zinc-500">{group.title}</p>
        {group.links.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "bg-white/10 text-white" : "text-zinc-400 hover:bg-white/5 hover:text-white"
              )}
            >
              {active && <span aria-hidden className="absolute -left-3 bottom-2 top-2 w-[3px] rounded-r bg-primary" />}
              <Icon className="h-4 w-4 shrink-0" />
              {label}
              {(badges[href] ?? 0) > 0 && (
                <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                  {badges[href] > 9 ? "9+" : badges[href]}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    ));
  }

  return (
    <>
      <div className="bg-zinc-900 px-4 py-3 lg:hidden">{identity}</div>

      <nav
        aria-label="Hızlı menü"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {getBottomTabs(bookingEnabled).map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors",
                active ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Icon className="h-5 w-5" />
              {label}
              {href === "/dashboard/appointments" && newAppointmentsCount > 0 && (
                <span className="absolute left-1/2 top-1 ml-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                  {newAppointmentsCount > 9 ? "9+" : newAppointmentsCount}
                </span>
              )}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={newCommentsCount > 0 ? `Menü, ${newCommentsCount} yeni yorum` : "Menü"}
          className="relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <Menu className="h-5 w-5" />
          Menü
          {newCommentsCount > 0 && (
            <span aria-hidden className="absolute left-1/2 top-1.5 ml-2 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-card" />
          )}
        </button>
      </nav>

      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col overflow-y-auto bg-zinc-900 px-3 py-5 lg:flex">
        <div className="px-1 pb-2">{identity}</div>
        <nav>{renderNav()}</nav>
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} aria-hidden />
          <aside className="absolute left-0 top-0 flex h-full w-64 flex-col overflow-y-auto bg-zinc-900 px-3 py-5 shadow-xl">
            <div className="flex items-center justify-between gap-2 px-1 pb-2">
              {identity}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Menüyü kapat"
                className="rounded-lg p-1.5 text-zinc-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav>{renderNav(() => setOpen(false))}</nav>
          </aside>
        </div>
      )}
    </>
  );
}
