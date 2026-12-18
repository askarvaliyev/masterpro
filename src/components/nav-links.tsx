"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, LayoutDashboard, Megaphone, Scissors, Settings, Users, Wallet } from "lucide-react";

const ICONS = { dashboard: LayoutDashboard, calendar: CalendarDays, clients: Users, services: Scissors, finance: Wallet, marketing: Megaphone, settings: Settings };

export type NavItem = { key: keyof typeof ICONS; href: string; label: string; match: string[] };

export function NavLinks({ items, variant }: { items: NavItem[]; variant: "side" | "bottom" }) {
  const pathname = usePathname();
  return (
    <>
      {items.map((it) => {
        const Icon = ICONS[it.key];
        const active = it.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
        if (variant === "side") {
          return (
            <Link
              key={it.key}
              href={it.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${active ? "bg-white/15 text-white" : "text-white/70 hover:bg-white/10"}`}
            >
              <Icon size={18} /> {it.label}
            </Link>
          );
        }
        return (
          <Link
            key={it.key}
            href={it.href}
            className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${active ? "font-semibold text-accent" : "text-slate-500"}`}
          >
            <Icon size={20} /> {it.label}
          </Link>
        );
      })}
    </>
  );
}
