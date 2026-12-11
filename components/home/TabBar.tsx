"use client";
import Link from "next/link";
import { Building2, Map as MapIcon, Zap } from "lucide-react";
import { tNav } from "@/lib/strings.bg";

export type Tab = "map" | "outages";
export const TABS_IDS: Tab[] = ["map", "outages"];

const TABS: { id: Tab; label: string; Icon: typeof MapIcon; href: string }[] = [
  { id: "map", label: tNav.map, Icon: MapIcon, href: "/" },
  { id: "outages", label: tNav.outages, Icon: Zap, href: "/#outages" },
];

const item =
  "flex h-[58px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] text-[12px] font-medium transition-colors duration-200";
const on = "tab-pop bg-white/12 text-accent";
const off = "text-white/75 hover:text-white";

/**
 * Floating glass tab bar, pinned above the safe area. Shown on the home screen (tabs switch in place via
 * `onChange`) and on the staff page (`tab="staff"`, the other tabs link back home), so the menu never disappears.
 */
export function TabBar({ tab, onChange }: { tab: Tab | "staff"; onChange?: (t: Tab) => void }) {
  return (
    <nav aria-label={tNav.tabs} className="pointer-events-none fixed inset-x-0 bottom-0 z-[1100] px-3 pb-safe">
      <div className="glass-night pointer-events-auto mx-auto mb-2 flex max-w-md gap-1 rounded-[30px] p-1.5">
        {TABS.map(({ id, label, Icon, href }) => {
          const active = tab === id;
          const body = (
            <>
              <Icon size={22} strokeWidth={active ? 2.4 : 1.8} aria-hidden />
              {label}
            </>
          );
          return onChange ? (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={active ? "page" : undefined}
              className={`${item} ${active ? on : off}`}
            >
              {body}
            </button>
          ) : (
            <Link key={id} href={href} className={`${item} ${off}`}>
              {body}
            </Link>
          );
        })}
        <Link
          href="/admin"
          aria-current={tab === "staff" ? "page" : undefined}
          className={`${item} ${tab === "staff" ? on : off}`}
        >
          <Building2 size={22} strokeWidth={tab === "staff" ? 2.4 : 1.8} aria-hidden />
          {tNav.staff}
        </Link>
      </div>
    </nav>
  );
}

/** Space reserved at the bottom of scrolling tabs so content clears the tab bar. */
export const TAB_BAR_SPACE = "pb-[calc(96px+env(safe-area-inset-bottom))]";
