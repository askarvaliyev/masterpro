import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { getAuthLocale } from "@/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "MASTER PRO",
  description: "CRM, календарь и финансы для бьюти-мастеров",
};

export const viewport: Viewport = { themeColor: "#172B4D", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getAuthLocale();
  return (
    <html lang={locale}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
