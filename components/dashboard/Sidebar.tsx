"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, BookOpen, CalendarDays, Settings, Users, Sparkles, Compass } from "lucide-react";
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
  { href: "/dashboard/settings", label: "Ayarlar", icon: Settings },
];

export function Sidebar({ businessType }: { businessType: BusinessType | null }) {
  const pathname = usePathname();
  const links = [...baseLinks, ...(businessType === "barber" ? [staffLink] : []), ...trailingLinks];

  return (
    <nav className="flex w-56 flex-col gap-1 border-r p-4">
      {links.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-2 rounded-md border-l-2 px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "border-primary bg-accent text-primary"
                : "border-transparent text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
          >
            <Icon className="h-4 w-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
