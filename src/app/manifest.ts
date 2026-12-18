import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MASTER PRO",
    short_name: "MASTER PRO",
    description: "CRM, календарь и финансы для бьюти-мастеров",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#F4F6FA",
    theme_color: "#172B4D",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
