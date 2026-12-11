"use client";
import Link from "next/link";
import { Building2, Map as MapIcon, Newspaper, Zap } from "lucide-react";
import { tNav } from "@/lib/strings.bg";

export type Tab = "map" | "feed" | "outages";
export const TABS_IDS: Tab[] = ["map", "feed", "outages"];

const TABS: { id: Tab; label: string; Icon: typeof MapIcon }[] = [
  { id: "map", label: tNav.map, Icon: MapIcon },
  { id: "feed", label: tNav.feed, Icon: Newspaper },
  { id: "outages", label: tNav.outages, Icon: Zap },
];

const item =
  "flex h-[58px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] text-[12px] font-medium transition-colors duration-200";

/** Floating glass tab bar, pinned above the safe area. */
export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav aria-label={tNav.tabs} className="pointer-events-none fixed inset-x-0 bottom-0 z-[1100] px-3 pb-safe">
      <div className="glass-night pointer-events-auto mx-auto mb-2 flex max-w-md gap-1 rounded-[30px] p-1.5">
        {TABS.map(({ id, label, Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={active ? "page" : undefined}
              className={`${item} ${active ? "tab-pop bg-white/12 text-accent" : "text-white/75 hover:text-white"}`}
            >
              <Icon size={22} strokeWidth={active ? 2.4 : 1.8} aria-hidden />
              {label}
            </button>
          );
        })}
        <Link href="/admin" className={`${item} text-white/75 hover:text-white`}>
          <Building2 size={22} strokeWidth={1.8} aria-hidden />
          {tNav.staff}
        </Link>
      </div>
    </nav>
  );
}

/** Space reserved at the bottom of scrolling tabs so content clears the tab bar. */
export const TAB_BAR_SPACE = "pb-[calc(96px+env(safe-area-inset-bottom))]";
