import Link from "next/link";
import type { ReactNode } from "react";
import { Megaphone, Settings } from "lucide-react";
import { NavLinks, type NavItem } from "@/components/nav-links";
import { requireContext } from "@/server/session";
import { logout } from "@/server/auth-actions";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { t, business } = await requireContext();

  const main: NavItem[] = [
    { key: "dashboard", href: "/dashboard", label: t("nav.dashboard"), match: ["/dashboard"] },
    { key: "calendar", href: "/calendar", label: t("nav.calendar"), match: ["/calendar", "/appointments"] },
    { key: "clients", href: "/clients", label: t("nav.clients"), match: ["/clients"] },
    { key: "services", href: "/services", label: t("nav.services"), match: ["/services"] },
    { key: "finance", href: "/finance", label: t("nav.finance"), match: ["/finance"] },
  ];
  const extra: NavItem[] = [
    { key: "marketing", href: "/marketing", label: t("nav.marketing"), match: ["/marketing"] },
    { key: "settings", href: "/settings", label: t("nav.settings"), match: ["/settings"] },
  ];

  const sub = business.subscription;
  const daysLeft = sub ? Math.ceil((sub.endDate.getTime() - Date.now()) / 86400000) : 0;
  let banner: string | null = null;
  if (sub?.status === "TRIAL" && daysLeft > 0) banner = t("sub.trialLeft", { days: daysLeft });
  else if (!sub || daysLeft <= 0 || sub.status === "EXPIRED" || sub.status === "CANCELLED") banner = t("sub.expired");

  return (
    <div className="min-h-dvh md:flex">
      <aside className="hidden w-60 shrink-0 flex-col bg-brand p-4 md:flex">
        <div className="mb-6 px-2 text-xl font-extrabold text-white">
          MASTER <span className="text-accent">PRO</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          <NavLinks items={[...main, ...extra]} variant="side" />
        </nav>
        <form action={logout}>
          <button className="w-full rounded-xl px-3 py-2.5 text-left text-sm text-white/70 hover:bg-white/10">{t("nav.logout")}</button>
        </form>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between bg-brand px-4 py-3 md:hidden">
          <div className="font-extrabold text-white">
            MASTER <span className="text-accent">PRO</span>
          </div>
          <div className="flex gap-4 text-white">
            <Link href="/marketing" aria-label={t("nav.marketing")}><Megaphone size={20} /></Link>
            <Link href="/settings" aria-label={t("nav.settings")}><Settings size={20} /></Link>
          </div>
        </header>
        <main className="mx-auto max-w-5xl p-4 pb-24 md:p-8 md:pb-8">
          {banner ? (
            <Link href="/settings#subscription" className="mb-4 block rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              {banner}
            </Link>
          ) : null}
          <div className="mb-1 text-xs text-slate-400 md:hidden">{business.name}</div>
          {children}
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200 bg-white md:hidden">
        <NavLinks items={main} variant="bottom" />
      </nav>
    </div>
  );
}
