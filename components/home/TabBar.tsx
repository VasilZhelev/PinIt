"use client";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Building2, CircleUser, Lightbulb, Map as MapIcon, Navigation } from "lucide-react";
import { tNav } from "@/lib/strings.bg";

export type Tab = "map" | "outages" | "navigate" | "account";
export const TABS_IDS: Tab[] = ["map", "outages", "navigate", "account"];

type NavId = Tab | "staff";
const ITEMS: { id: NavId; label: string; Icon: typeof MapIcon; href: string }[] = [
  { id: "map", label: tNav.map, Icon: MapIcon, href: "/" },
  { id: "outages", label: tNav.outages, Icon: Lightbulb, href: "/#outages" },
  { id: "navigate", label: tNav.navigate, Icon: Navigation, href: "/#navigate" },
  { id: "staff", label: tNav.staff, Icon: Building2, href: "/admin" },
  { id: "account", label: tNav.account, Icon: CircleUser, href: "/#account" },
];
const indexOf = (id: NavId) => ITEMS.findIndex((i) => i.id === id);

/** Which home tab the URL hash points to. */
export function tabFromHash(): Tab {
  const h = typeof location === "undefined" ? "" : location.hash.slice(1);
  return (TABS_IDS as string[]).includes(h) ? (h as Tab) : "map";
}

/** Record the direction of travel so screens can slide in from the correct side. */
function setDirection(from: NavId, to: NavId) {
  document.documentElement.dataset.tabDir = indexOf(to) >= indexOf(from) ? "right" : "left";
}

/** Space reserved at the bottom of scrolling tabs so content clears the tab bar. */
export const TAB_BAR_SPACE = "pb-[calc(96px+env(safe-area-inset-bottom))]";

/**
 * Floating glass tab bar, mounted once in the root layout so it persists across "/" and "/admin".
 * A single highlight pill slides between items; home tabs switch in place via the URL hash.
 */
export function TabBar({ admin = false }: { admin?: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const [hashTab, setHashTab] = useState<Tab>("map");
  // Tab the user just tapped: the pill moves at once, before the next page has loaded.
  const [pending, setPending] = useState<NavId | null>(null);
  // Resolves the running view transition once the new route has rendered.
  const routeDone = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (typeof document !== "undefined" && "startViewTransition" in document) document.documentElement.classList.add("vt");
  }, []);

  useEffect(() => {
    const read = () => {
      setHashTab(tabFromHash());
      setPending(null);
    };
    read();
    routeDone.current?.();
    routeDone.current = null;
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [path]);

  const onHome = path === "/";
  const onStaff = path.startsWith("/admin");
  const active: NavId = pending ?? (onStaff ? "staff" : hashTab);
  // Citizens never see the staff tab; only admins do.
  const items = admin ? ITEMS : ITEMS.filter((i) => i.id !== "staff");
  // Tabs sit in two halves around the raised "report" button in the middle.
  const half = Math.ceil(items.length / 2);

  // The highlight pill follows the active tab's real position (halves can differ in width).
  const rowRef = useRef<HTMLDivElement>(null);
  const tabEls = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = tabEls.current[active];
      if (el) setPill({ x: el.offsetLeft, w: el.offsetWidth });
    };
    measure();
    const ro = rowRef.current ? new ResizeObserver(measure) : null;
    if (rowRef.current) ro?.observe(rowRef.current);
    return () => ro?.disconnect();
  }, [active, items.length, onHome, onStaff]);

  if (!onHome && !onStaff) return null;

  const go = (id: NavId) => {
    if (id === active) return;
    setDirection(active, id);
    const sameRoute = onHome && id !== "staff";
    const update = (): void | Promise<void> => {
      if (sameRoute) {
        // Same page: swap the hash without a navigation and let HomeClient render synchronously.
        history.replaceState(null, "", id === "map" ? location.pathname : `#${id}`);
        flushSync(() => window.dispatchEvent(new HashChangeEvent("hashchange")));
        return;
      }
      flushSync(() => setPending(id));
      return new Promise<void>((resolve) => {
        routeDone.current = resolve;
        setTimeout(resolve, 2000); // never leave the screen frozen if loading is slow
        router.push(id === "staff" ? "/admin" : id === "map" ? "/" : `/#${id}`);
      });
    };
    // iOS-style push: the browser snapshots both screens and slides between them (see globals.css).
    const doc = document as Document & { startViewTransition?: (cb: () => void | Promise<void>) => unknown };
    if (doc.startViewTransition) doc.startViewTransition(update);
    else void update();
  };

  return (
    <nav aria-label={tNav.tabs} className="pointer-events-none fixed inset-x-0 bottom-0 z-[1100] px-3 pb-safe">
      <div className="tab-bar glass-night pointer-events-auto relative mx-auto mb-2 max-w-md rounded-[30px] p-1.5">
        {/* Glass dome joins the button to the bar: same material, rising out of the bar's top edge */}
        <span aria-hidden className="tab-dome" />
        <Link
          href="/report"
          aria-label={tNav.report}
          title={tNav.report}
          className="report-fab absolute -top-[31px] left-1/2 z-[2] flex h-[62px] w-[62px] -translate-x-1/2 items-center justify-center rounded-full bg-accent text-white"
        >
          <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden>
            <path d="M32 6c-10.5 0-19 8.2-19 18.5C13 38.3 32 58 32 58s19-19.7 19-33.5C51 14.2 42.5 6 32 6z" fill="#fff" />
            <circle cx="32" cy="24.5" r="7" fill="var(--accent)" />
          </svg>
        </Link>
        <div ref={rowRef} className="relative flex">
          {/* Sliding highlight */}
          {pill && (
            <span
              aria-hidden
              className="tab-pill absolute inset-y-0 left-0 rounded-[22px] bg-white/12"
              style={{ width: pill.w, transform: `translateX(${pill.x}px)` }}
            />
          )}
          {items.map(({ id, label, Icon, href }, i) => {
            const on = id === active;
            return (
              <Fragment key={id}>
                {i === half && <span aria-hidden className="w-[74px] shrink-0" />}
                <a
                  ref={(el) => {
                    tabEls.current[id] = el;
                  }}
                  href={href}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
                    e.preventDefault();
                    go(id);
                  }}
                  aria-current={on ? "page" : undefined}
                  className={`relative z-[1] flex h-[58px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[22px] font-medium transition-colors duration-300 ${
                    items.length > 4 ? "text-[10.5px]" : "text-[11.5px]"
                  } ${on ? "tab-pop text-accent" : "text-white/75 hover:text-white"}`}
                >
                  <Icon size={22} strokeWidth={on ? 2.4 : 1.8} aria-hidden />
                  <span className="max-w-full truncate px-0.5">{label}</span>
                </a>
              </Fragment>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
