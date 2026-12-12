import type { Metadata, Viewport } from "next";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";
import { Roboto_Condensed } from "next/font/google";
import { config } from "@/lib/config";
import { t } from "@/lib/strings.bg";
import { ToastProvider } from "@/components/Toast";
import { MySignalsWatcher } from "@/components/MySignalsWatcher";
import { Splash } from "@/components/Splash";
import { Haptics } from "@/components/Haptics";
import { TabBar } from "@/components/home/TabBar";
import { CitywideOutage } from "@/components/CitywideOutage";
import { getMe } from "@/lib/auth";

// Condensed numerals for big stats (speedometer-style). Labels stay in the system font.
const num = Roboto_Condensed({ subsets: ["latin", "cyrillic"], weight: ["600", "700"], variable: "--font-num", display: "swap" });

export const metadata: Metadata = {
  title: config.appName,
  description: `${t.appTagline} ${t.promise}`,
  applicationName: config.appName,
  appleWebApp: { capable: true, title: "PinIt", statusBarStyle: "default" },
  icons: { icon: [{ url: "/icons/favicon-64.png", sizes: "64x64", type: "image/png" }], apple: "/icons/icon-180.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const me = await getMe();
  return (
    <html lang="bg" className={num.variable}>
      <body>
        <Splash />
        <ToastProvider>
          {children}
          <MySignalsWatcher />
          <Haptics />
          {me && me.role !== "admin" && <CitywideOutage />}
          {me?.role !== "admin" && <TabBar />}
        </ToastProvider>
      </body>
    </html>
  );
}
