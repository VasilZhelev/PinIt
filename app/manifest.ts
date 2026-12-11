import type { MetadataRoute } from "next";
import { config } from "@/lib/config";
import { t } from "@/lib/strings.bg";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: config.appName,
    short_name: "PinIt",
    description: t.appTagline,
    start_url: "/",
    display: "standalone",
    background_color: "#f2f2f7",
    theme_color: "#0a84ff",
    lang: "bg",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
