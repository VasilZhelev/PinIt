"use client";
import { hideOnError } from "@/lib/img";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Inbox, MapPin, Users, Zap } from "lucide-react";
import { TabBar, TABS_IDS, type Tab } from "@/components/home/TabBar";
import { FeedTab } from "@/components/home/FeedTab";
import { OutagesTab } from "@/components/home/OutagesTab";
import { cityStats } from "@/lib/cityStats";
import { SignalsMap } from "@/components/map";
import { Sheet } from "@/components/Sheet";
import { DeadlineBadge, StatusPill } from "@/components/StatusPill";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useLiveSignals } from "@/components/useLiveSignals";
import { config, getCategory } from "@/lib/config";
import { getMine } from "@/lib/reporter";
import { fmtAgo, t, tHome, tOut } from "@/lib/strings.bg";
import type { Outage, RankedSignal, WeatherWarning } from "@/lib/types";

const LEGEND: [string, string][] = [
  ["var(--s-new)", "Нов"],
  ["var(--s-accepted)", "Приет"],
  ["var(--s-in_progress)", "В работа"],
  ["var(--s-fixed)", "Поправен"],
  ["var(--s-reopened)", "Просрочен"],
];

export default function HomeClient({
  initial,
  outages,
  warnings,
  loadError,
}: {
  initial: RankedSignal[];
  outages: Outage[];
  warnings: WeatherWarning[];
  loadError: "config" | "network" | null;
}) {
  const { signals } = useLiveSignals(initial, "home-signals");
  const [selected, setSelected] = useState<string | null>(null);
  const [mineOpen, setMineOpen] = useState(false);
  const [mineIds, setMineIds] = useState<string[]>([]);
  const [tab, setTabState] = useState<Tab>("map");

  useEffect(() => {
    const read = () => setMineIds(Object.keys(getMine()));
    read();
    window.addEventListener("pinit:mine", read);
    return () => window.removeEventListener("pinit:mine", read);
  }, []);

  // Tab lives in the URL hash so "back" from a signal returns to the same tab.
  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1);
      setTabState((TABS_IDS as string[]).includes(h) ? (h as Tab) : "map");
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const setTab = (t: Tab) => {
    setTabState(t);
    history.replaceState(null, "", t === "map" ? location.pathname : `#${t}`);
    if (t !== "map") setSelected(null);
  };

  const sel = signals.find((s) => s.id === selected) ?? null;
  const mine = useMemo(() => signals.filter((s) => mineIds.includes(s.id)), [signals, mineIds]);
  const st = useMemo(() => cityStats(signals), [signals]);

  return (
    <main className="theme-night fixed inset-0 overflow-hidden">
      {/* Map tab (kept mounted so switching tabs is instant) */}
      <div className={tab === "map" ? "absolute inset-0" : "invisible absolute inset-0 [&_*]:!invisible"} aria-hidden={tab !== "map"}>
        <SignalsMap
          signals={signals}
          selectedId={selected}
          onSelect={setSelected}
          pitch={45}
          toggleClassName="right-4 top-[calc(max(12px,env(safe-area-inset-top))+132px)] !z-[1001]"
        />
        <div className="map-fade-top pointer-events-none absolute inset-x-0 top-0 z-[900] h-[300px]" />

        {/* HUD */}
        <header className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex items-start justify-between gap-3 px-5 pt-safe">
          <div className="pt-3 text-white">
            <div className="caps flex items-center gap-2 text-white/85">
              <span className="live-dot h-2 w-2 rounded-full bg-[#30d158]" aria-hidden />
              {config.name} · {tHome.live}
            </div>
            <div className="mt-1 flex items-end gap-2">
              <span className="num text-[104px] leading-[0.85] drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)]">{st.open}</span>
              <span className="pb-1.5 text-[22px] font-semibold text-white/90">{tHome.openNow}</span>
            </div>
            <div className="mt-3 flex items-baseline gap-5">
              <span className="flex items-baseline gap-2">
                <span className="caps text-white/70">{tHome.overdue}</span>
                <span className="num text-[30px] text-[#ff6b61]">{st.overdue}</span>
              </span>
              <span className="flex items-baseline gap-2">
                <span className="caps text-white/70">{tHome.today}</span>
                <span className="num text-[30px]">+{st.newToday}</span>
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-white/80">
              {LEGEND.map(([c, label]) => (
                <span key={label} className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ background: c }} />
                  {label}
                </span>
              ))}
            </div>
          </div>

          {/* Right rail */}
          <div className="glass-night pointer-events-auto mt-3 flex flex-col items-center rounded-full p-1">
            <button
              onClick={() => setMineOpen(true)}
              aria-label={t.mySignals}
              title={t.mySignals}
              className="relative flex h-12 w-12 items-center justify-center rounded-full text-white"
            >
              <Inbox size={22} aria-hidden />
              {mineIds.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 min-w-[20px] rounded-full bg-accent px-1 text-center text-[12px] font-bold leading-5 text-white">
                  {mineIds.length}
                </span>
              )}
            </button>
            <span className="my-0.5 h-px w-7 bg-white/15" />
            <button onClick={() => setTab("outages")} aria-label={tOut.link} title={tOut.link} className="flex h-12 w-12 items-center justify-center rounded-full text-[#ffd60a]">
              <Zap size={22} aria-hidden />
            </button>
          </div>
        </header>

        {(loadError || signals.length === 0) && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 z-[999] flex justify-center px-3">
            <div className="glass-night rounded-full px-4 py-2 text-[14px] font-medium text-white">
              {loadError === "config" ? t.notConfigured : loadError ? t.offline : t.mapEmpty}
            </div>
          </div>
        )}

        {/* Primary action */}
        <div className="absolute inset-x-0 bottom-[calc(max(16px,env(safe-area-inset-bottom))+84px)] z-[1000] px-3">
          <Link
            href="/report"
            className="mx-auto flex h-[72px] max-w-md items-center gap-3 rounded-[28px] bg-accent pl-3 pr-5 text-white shadow-[0_12px_40px_rgba(10,132,255,0.45)] transition-transform active:scale-[0.98]"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/20">
              <MapPin size={24} strokeWidth={2.4} aria-hidden />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block text-[20px] font-bold">{t.report}</span>
              <span className="block truncate text-[13px] font-medium text-white/80">{t.promise}</span>
            </span>
            <ChevronRight size={22} aria-hidden />
          </Link>
        </div>
      </div>

      {tab === "feed" && <FeedTab signals={signals} loadError={loadError} />}
      {tab === "outages" && <OutagesTab initial={outages} warnings={warnings} />}

      <TabBar tab={tab} onChange={setTab} />

      {/* Selected signal preview */}
      <Sheet open={!!sel} onClose={() => setSelected(null)} label={sel?.category_name ?? ""}>
        {sel && <Preview s={sel} />}
      </Sheet>

      {/* My signals */}
      <Sheet open={mineOpen} onClose={() => setMineOpen(false)} label={t.mySignals}>
        <div className="px-5 pb-4 pt-2">
          <h2 className="mb-3 text-[22px] font-bold">{t.mySignals}</h2>
          {mine.length === 0 ? (
            <div className="py-8 text-center">
              <p className="mb-4 text-ink-2">{t.noMySignals}</p>
              <Link href="/report" className="btn btn-tinted">
                {t.report}
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-hair overflow-hidden rounded-2xl bg-card-2">
              {mine.map((s) => (
                <li key={s.id}>
                  <Link href={`/s/${s.id}`} className="flex min-h-[64px] items-center gap-3 px-3 py-2.5">
                    <Thumb s={s} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[16px] font-semibold">{s.category_name}</div>
                      <div className="text-[13px] text-ink-2">{fmtAgo(s.created_at)}</div>
                    </div>
                    <StatusPill status={s.status} small />
                    <ChevronRight size={18} className="text-ink-3" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Sheet>
    </main>
  );
}

function Thumb({ s }: { s: RankedSignal }) {
  return s.photo_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img onError={hideOnError} src={s.photo_url} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
  ) : (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-fill text-ink-2">
      <CategoryIcon name={getCategory(s.category_id)?.icon} />
    </div>
  );
}

function Preview({ s }: { s: RankedSignal }) {
  const cat = getCategory(s.category_id);
  return (
    <div className="px-5 pb-3 pt-1">
      {s.photo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img onError={hideOnError} src={s.photo_url} alt={s.category_name} className="mb-4 aspect-[4/3] w-full rounded-2xl bg-fill object-cover" />
      )}
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-fill">
          <CategoryIcon name={cat?.icon} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] font-semibold leading-tight">{s.category_name}</h2>
          <p className="mt-0.5 text-[14px] text-ink-2">
            {[s.neighborhood, fmtAgo(s.created_at)].filter(Boolean).join(", ")}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StatusPill status={s.status} />
        <DeadlineBadge deadline={s.deadline} overdue={s.overdue} status={s.status} />
        {s.source === "camera" && s.confirmations_count === 0 && (
          <span className="rounded-full bg-fill px-2.5 py-1 text-[13px] font-medium text-ink-2">
            {t.camera}, {t.unverified}
          </span>
        )}
      </div>
      {s.description && <p className="mt-3 text-[16px]">{s.description}</p>}
      <p className="mt-3 flex items-center gap-1.5 text-[14px] text-ink-2">
        <Users size={16} aria-hidden /> {t.confirmations(s.confirmations_count)}
      </p>
      <Link href={`/s/${s.id}`} className="btn btn-primary mt-4 w-full">
        {t.details}
      </Link>
    </div>
  );
}
