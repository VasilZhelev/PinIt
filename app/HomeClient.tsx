"use client";
import { hideOnError } from "@/lib/img";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Inbox, LogOut, MapPin, Navigation, ShieldCheck, User, Users } from "lucide-react";
import { NavigationView } from "@/components/nav";
import { signOut } from "@/app/login/actions";
import { tabFromHash, type Tab } from "@/components/home/TabBar";
import { OutagesTab } from "@/components/home/OutagesTab";
import { NavigateTab, type NeedsInfo } from "@/components/home/NavigateTab";
import { SignalsMap } from "@/components/map";
import { Sheet } from "@/components/Sheet";
import { StatusPill } from "@/components/StatusPill";
import { StatusTracker } from "@/components/StatusTracker";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useLiveSignals } from "@/components/useLiveSignals";
import { getCategory } from "@/lib/config";
import { getMine } from "@/lib/reporter";
import { fmtAgo, t, tAuth, tGo, tNav2, tNeeds } from "@/lib/strings.bg";
import type { Outage, RankedSignal, WeatherWarning } from "@/lib/types";

export default function HomeClient({
  initial,
  outages,
  warnings,
  loadError,
  me,
  needs,
}: {
  initial: RankedSignal[];
  outages: Outage[];
  warnings: WeatherWarning[];
  loadError: "config" | "network" | null;
  me: { email: string | null; role: "citizen" | "admin" } | null;
  needs: NeedsInfo;
}) {
  const { signals } = useLiveSignals(initial, "home-signals");
  const [selected, setSelected] = useState<string | null>(null);
  const [mineOpen, setMineOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [navTo, setNavTo] = useState<RankedSignal | null>(null);
  const [mineIds, setMineIds] = useState<string[]>([]);
  const [tab, setTabState] = useState<Tab>("map");

  useEffect(() => {
    const read = () => setMineIds(Object.keys(getMine()));
    read();
    window.addEventListener("pinit:mine", read);
    return () => window.removeEventListener("pinit:mine", read);
  }, []);

  // Tab lives in the URL hash (the global TabBar changes it), so "back" from a signal returns to the same tab.
  useEffect(() => {
    const read = () => {
      const next = tabFromHash();
      setTabState(next);
      if (next !== "map") setSelected(null);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const sel = signals.find((s) => s.id === selected) ?? null;
  const mine = useMemo(() => signals.filter((s) => mineIds.includes(s.id)), [signals, mineIds]);

  return (
    <main className="theme-night fixed inset-0 overflow-hidden">
      {/* Map tab (kept mounted so switching tabs is instant) */}
      <div className={tab === "map" ? "anim-tab absolute inset-0" : "invisible absolute inset-0 [&_*]:!invisible"} aria-hidden={tab !== "map"}>
        <SignalsMap
          signals={signals}
          selectedId={selected}
          onSelect={setSelected}
          pitch={45}
          toggleClassName="right-5 top-[calc(max(12px,env(safe-area-inset-top))+131px)] !z-[1001]"
        />
        <div className="map-fade-top pointer-events-none absolute inset-x-0 top-0 z-[900] h-[140px]" />

        {/* HUD */}
        <header className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex items-start justify-end gap-3 px-5 pt-safe">

          {/* Right rail */}
          <div className="glass-night pointer-events-auto mt-3 flex flex-col items-center rounded-full p-1">
            <button
              onClick={() => setProfileOpen(true)}
              aria-label={tAuth.profile}
              title={tAuth.profile}
              className="flex h-12 w-12 items-center justify-center rounded-full text-white"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-[15px] font-bold uppercase">
                {(me?.email ?? "?").slice(0, 1)}
              </span>
            </button>
            <span className="my-0.5 h-px w-7 bg-white/15" />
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

      {tab === "outages" && <OutagesTab initial={outages} warnings={warnings} />}
      {tab === "navigate" && <NavigateTab needs={needs} staff={me?.role === "admin"} />}


      {/* Selected signal preview */}
      <Sheet aboveTabBar open={!!sel} onClose={() => setSelected(null)} label={sel?.category_name ?? ""}>
        {sel && <Preview s={sel} onRoute={me?.role === "admin" ? () => setNavTo(sel) : undefined} />}
      </Sheet>

      {navTo && (
        <NavigationView
          dest={[navTo.lat, navTo.lng]}
          title={navTo.category_name}
          defaultMode="foot"
          onClose={() => setNavTo(null)}
        />
      )}

      {/* Profile */}
      <Sheet aboveTabBar open={profileOpen} onClose={() => setProfileOpen(false)} label={tAuth.profile}>
        <div className="px-5 pb-5 pt-2">
          <h2 className="text-[22px] font-bold">{tAuth.profile}</h2>
          <div className="mt-4 flex items-center gap-3 rounded-[12px] bg-card-2 p-3.5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent text-[20px] font-bold uppercase text-white">
              {(me?.email ?? "?").slice(0, 1)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[16px] font-semibold">{me?.email}</span>
              <span
                className={`mt-1 inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[12px] font-semibold ${
                  me?.role === "admin" ? "bg-accent/20 text-accent" : "bg-fill text-ink-2"
                }`}
              >
                {me?.role === "admin" ? <ShieldCheck size={13} aria-hidden /> : <User size={13} aria-hidden />}
                {tAuth.role[me?.role ?? "citizen"]}
              </span>
            </span>
          </div>
          {me?.role !== "admin" && (
          <Link
            href="/profile/needs?next=%2F"
            className="mt-3 flex min-h-[56px] items-center gap-3 rounded-[12px] bg-card-2 px-3.5 py-2.5"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#30d158]/15 text-[#30d158]">
              <ShieldCheck size={19} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold">{tNeeds.profileRow}</span>
              <span className="block truncate text-[13px] text-ink-2">
                {needs && (needs.avoidAll || needs.avoid.length) ? needs.summary || tGo.needsSet : tNeeds.notSet}
              </span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden />
          </Link>
          )}
          <form action={signOut} className="mt-4">
            <button className="flex h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-[#ff453a]/15 text-[16px] font-semibold text-[#ff6b61]">
              <LogOut size={18} aria-hidden /> {tAuth.signOut}
            </button>
          </form>
        </div>
      </Sheet>

      {/* My signals */}
      <Sheet aboveTabBar open={mineOpen} onClose={() => setMineOpen(false)} label={t.mySignals}>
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

/** onRoute is given only to staff (admin profiles): routing to a signal is a staff tool. */
function Preview({ s, onRoute }: { s: RankedSignal; onRoute?: () => void }) {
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
      <div className="mt-3">
        <StatusTracker status={s.status} deadline={s.deadline} overdue={s.overdue} />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 empty:hidden">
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
      {onRoute ? (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button onClick={onRoute} className="btn btn-primary rounded-[12px]">
            <Navigation size={19} aria-hidden /> {tNav2.route}
          </button>
          <Link href={`/s/${s.id}`} className="btn btn-tinted rounded-[12px]">
            {t.details}
          </Link>
        </div>
      ) : (
        <Link href={`/s/${s.id}`} className="btn btn-primary mt-4 w-full rounded-[12px]">
          {t.details}
        </Link>
      )}
    </div>
  );
}
