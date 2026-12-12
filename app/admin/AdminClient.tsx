"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { CircleUser, LayoutDashboard, Lightbulb, Map as MapIcon } from "lucide-react";
import { SignalsMap } from "@/components/map";
import { useLiveSignals } from "@/components/useLiveSignals";
import { useToast } from "@/components/Toast";
import { config } from "@/lib/config";
import { t, tStaff } from "@/lib/strings.bg";
import type { RankedSignal } from "@/lib/types";
import AdminProfile from "./AdminProfile";
import Dashboard from "./Dashboard";
import OutagesPanel from "./OutagesPanel";
import SignalDrawer from "./SignalDrawer";
import { NO_FILTERS, inSegment, sortRanked, type Filters, type Segment } from "./shared";

const VIEWS = [
  { id: "board", Icon: LayoutDashboard },
  { id: "map", Icon: MapIcon },
  { id: "outages", Icon: Lightbulb },
  { id: "profile", Icon: CircleUser },
] as const;
type View = (typeof VIEWS)[number]["id"];
const MAP_SEGMENTS: Segment[] = ["open", "new", "overdue", "all"];

/** The whole staff app: its own navigation, no citizen tabs and no reporting. */
export default function AdminClient({
  initial,
  loadError,
  email,
}: {
  initial: RankedSignal[];
  loadError: "config" | "network" | null;
  email: string | null;
}) {
  const toast = useToast();
  const { signals, refetch, error } = useLiveSignals(initial, "admin-signals");
  const [view, setView] = useState<View>("board");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [selected, setSelected] = useState<string | null>(null);
  const [alertCount, setAlertCount] = useState(0);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const known = useRef(new Set(initial.map((s) => s.id)));

  // The view lives in the URL hash, so reload keeps the place.
  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1);
      setView(VIEWS.some((v) => v.id === h) ? (h as View) : "board");
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const go = (v: View) => {
    history.replaceState(null, "", v === "board" ? location.pathname : `#${v}`);
    setView(v);
  };

  // Highlight and announce new signals arriving in realtime.
  useEffect(() => {
    const added = signals.filter((s) => !known.current.has(s.id));
    if (!added.length) return;
    added.forEach((s) => known.current.add(s.id));
    setFresh((prev) => new Set([...prev, ...added.map((s) => s.id)]));
    toast({ text: tStaff.newSignal(added[0].category_name), tone: "info" });
    const tm = setTimeout(() => setFresh(new Set()), 8000);
    return () => clearTimeout(tm);
  }, [signals, toast]);

  const list = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    return signals
      .filter((s) => inSegment(s, filters.seg))
      .filter((s) => !filters.dept || s.department_id === filters.dept)
      .filter((s) => !filters.cat || s.category_id === filters.cat)
      .filter((s) => !filters.hood || s.neighborhood === filters.hood)
      .filter((s) => !q || [s.category_name, s.description, s.neighborhood, s.department_name].some((x) => x?.toLowerCase().includes(q)))
      .sort(sortRanked);
  }, [signals, filters]);

  const sel = signals.find((s) => s.id === selected) ?? null;

  const navButton = (id: View, Icon: typeof MapIcon, side: boolean) => {
    const on = view === id;
    return (
      <button
        key={id}
        onClick={() => go(id)}
        aria-current={on ? "page" : undefined}
        className={
          side
            ? `flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-[15px] font-semibold ${on ? "bg-accent/15 text-accent" : "text-ink-2 hover:bg-fill"}`
            : `relative flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${on ? "text-accent" : "text-ink-2"}`
        }
      >
        <Icon size={side ? 20 : 22} aria-hidden />
        <span className={side ? "flex-1 text-left" : undefined}>{tStaff.nav[id]}</span>
        {id === "outages" && alertCount > 0 && (
          <span className={`rounded-full bg-danger px-1.5 text-[12px] font-bold text-white ${side ? "" : "absolute right-[22%] top-1"}`}>{alertCount}</span>
        )}
      </button>
    );
  };

  return (
    <main className="flex h-dvh flex-col bg-bg lg:flex-row">
      {/* Sidebar (desktop) */}
      <nav className="hidden w-[232px] shrink-0 flex-col gap-1 border-r border-hair bg-card p-3 lg:flex" aria-label={t.adminTitle}>
        <Brand />
        <div className="mt-4 space-y-1">{VIEWS.map((v) => navButton(v.id, v.Icon, true))}</div>
      </nav>
      <header className="border-b border-hair bg-card px-4 py-2 pt-safe lg:hidden">
        <Brand />
      </header>

      <div className="relative min-h-0 min-w-0 flex-1">
        {(loadError || error) && (
          <p className="absolute inset-x-3 top-3 z-[1200] rounded-xl bg-card p-3 text-[15px] text-danger shadow-float">
            {loadError === "config" ? t.notConfigured : t.offline}{" "}
            <button onClick={refetch} className="font-semibold text-accent">
              {t.retry}
            </button>
          </p>
        )}
        {view === "board" && (
          <Dashboard
            signals={signals}
            list={list}
            filters={filters}
            setFilters={setFilters}
            onOpen={setSelected}
            onChanged={refetch}
            fresh={fresh}
            alertCount={alertCount}
            onAlerts={() => go("outages")}
          />
        )}
        {view === "map" && (
          <div className="h-full">
            <SignalsMap signals={list} selectedId={selected} onSelect={setSelected} flyTo={sel ? [sel.lat, sel.lng] : null} zoomControl />
            <div className="no-scrollbar absolute left-3 right-16 top-3 z-[998] flex gap-1.5 overflow-x-auto py-0.5">
              {MAP_SEGMENTS.map((k) => (
                <button
                  key={k}
                  onClick={() => setFilters({ ...NO_FILTERS, seg: k })}
                  aria-pressed={filters.seg === k}
                  className="min-h-[40px] shrink-0 rounded-full px-3.5 text-[14px] font-semibold shadow-float"
                  style={filters.seg === k ? { background: "var(--accent)", color: "#fff" } : { background: "var(--card)" }}
                >
                  {tStaff.seg[k]} <span className="tabular-nums opacity-70">{signals.filter((s) => inSegment(s, k)).length}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {/* Kept mounted so outage alerts are counted from any view. */}
        <div className={view === "outages" ? "mx-auto flex h-full max-w-3xl flex-col" : "hidden"}>
          <OutagesPanel onAlerts={setAlertCount} />
        </div>
        {view === "profile" && <AdminProfile email={email} signals={signals} />}
      </div>

      {/* Bottom bar (phone) */}
      <nav className="flex border-t border-hair bg-card pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label={t.adminTitle}>
        {VIEWS.map((v) => navButton(v.id, v.Icon, false))}
      </nav>

      {sel && <SignalDrawer key={sel.id} s={sel} onClose={() => setSelected(null)} onChanged={refetch} />}
    </main>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/mark-128.png" alt="" width={32} height={32} className="rounded-lg" />
      <div className="leading-tight">
        <div className="text-[16px] font-bold">{t.adminTitle}</div>
        <div className="text-[12px] text-ink-2">{config.name}</div>
      </div>
    </div>
  );
}
