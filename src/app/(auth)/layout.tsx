import type { ReactNode } from "react";
import { setLanguage } from "@/server/auth-actions";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center p-4">
      <div className="mb-6 text-center">
        <div className="text-3xl font-extrabold tracking-tight text-brand">
          MASTER <span className="text-accent">PRO</span>
        </div>
      </div>
      {children}
      <form action={setLanguage} className="mt-6 flex justify-center gap-2 text-sm">
        <button name="lang" value="ru" className="rounded-lg px-3 py-1 text-slate-600 hover:bg-white">RU</button>
        <button name="lang" value="kk" className="rounded-lg px-3 py-1 text-slate-600 hover:bg-white">ҚАЗ</button>
      </form>
    </div>
  );
}
