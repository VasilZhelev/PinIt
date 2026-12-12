"use client";
import { hideOnError } from "@/lib/img";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Navigation, Users } from "lucide-react";
import { NavigationView } from "@/components/nav";
import { tabFromHash, type Tab } from "@/components/home/TabBar";
import { OutagesTab } from "@/components/home/OutagesTab";
import { NavigateTab, type NeedsInfo } from "@/components/home/NavigateTab";
import { AccountTab } from "@/components/home/AccountTab";
import { useAddressAlerts, useLiveOutages } from "@/components/home/useUtilities";
import { OutageBanner } from "@/components/home/OutageBanner";
import { SignalsMap } from "@/components/map";
import { Sheet } from "@/components/Sheet";
import { StatusTracker } from "@/components/StatusTracker";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useLiveSignals } from "@/components/useLiveSignals";
import { getCategory } from "@/lib/config";
import { getMine } from "@/lib/reporter";
import { fmtAgo, t, tNav2 } from "@/lib/strings.bg";
import type { Address, Outage, RankedSignal, WeatherWarning } from "@/lib/types";

export default function HomeClient({
  initial,
  outages,
  warnings,
  loadError,
  me,
  needs,
  addresses: initialAddresses,
}: {
  initial: RankedSignal[];
  outages: Outage[];
  warnings: WeatherWarning[];
  loadError: "config" | "network" | null;
  me: { email: string | null; role: "citizen" | "admin" } | null;
  needs: NeedsInfo;
  addresses: Address[];
}) {
  const { outages: liveOutages, upsert: upsertOutage } = useLiveOutages(outages);
  const [addresses, setAddresses] = useState(initialAddresses);
  const alerts = useAddressAlerts(liveOutages, addresses);
  const { signals } = useLiveSignals(initial, "home-signals");
  const [selected, setSelected] = useState<string | null>(null);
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
          toggleClassName="right-5 top-[calc(max(12px,env(safe-area-inset-top))+12px)] !z-[1001]"
        />
        <div className="map-fade-top pointer-events-none absolute inset-x-0 top-0 z-[900] h-[140px]" />


        {(loadError || signals.length === 0) && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 z-[999] flex justify-center px-3">
            <div className="glass-night rounded-full px-4 py-2 text-[14px] font-medium text-white">
              {loadError === "config" ? t.notConfigured : loadError ? t.offline : t.mapEmpty}
            </div>
          </div>
        )}

      </div>

      {tab !== "outages" && <OutageBanner alerts={alerts} />}
      {tab === "outages" && (
        <OutagesTab
          outages={liveOutages}
          onOutage={upsertOutage}
          warnings={warnings}
          signedIn={!!me}
          addresses={addresses}
          onAddresses={setAddresses}
          alerts={alerts}
        />
      )}
      {tab === "navigate" && <NavigateTab needs={needs} staff={me?.role === "admin"} />}
      {tab === "account" && <AccountTab me={me} needs={needs} mine={mine} addresses={addresses} />}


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

    </main>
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
