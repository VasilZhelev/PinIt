"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell, Check, CloudLightning, ExternalLink, Faucet, FlaskConical, Home, Lightbulb, Loader2, LocateFixed, Plus, Trash2, type LucideIcon,
} from "lucide-react";
import { config, MUNI } from "@/lib/config";
import { fmtDate, t, tAddr, tOut } from "@/lib/strings.bg";
import { getReporterToken } from "@/lib/reporter";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { useToast } from "@/components/Toast";
import { Sheet } from "@/components/Sheet";
import { CITY_SIM, isActive, isRelevant } from "@/lib/outages";
import { enableNotifications, notifyPermission } from "@/lib/notify";
import { whichNeighborhood } from "@/app/actions";
import { addAddress, removeAddress, restoreOutage, simulateOutage } from "@/app/profile/addresses/actions";
import type { Address, Outage, WeatherWarning } from "@/lib/types";
import type { AddressAlert } from "./useUtilities";
import { TAB_BAR_SPACE } from "./TabBar";

const OLD_HOOD_KEY = "pinit_hood";
const SENT_KEY = "pinit_outage_sent";
type Kind = "power" | "water";
type Filter = Kind | "all";
const nowMs = () => Date.now();

const KIND: Record<Kind, { label: string; off: string; color: string; Icon: LucideIcon }> = {
  power: { label: tOut.power, off: tOut.noPower, color: "#ffcc00", Icon: Lightbulb },
  water: { label: tOut.water, off: tOut.noWater, color: "#5ac8fa", Icon: Faucet },
};
const OK = "#30d158";
const BAD = "#ff453a";

const hhmm = (d: string) => new Date(d).toLocaleTimeString("bg-BG", { hour: "2-digit", minute: "2-digit" });
const WARN_COLOR = { yellow: "#ffcc00", orange: "#ff9f0a", red: "#ff453a" } as const;
const SOURCE_LABEL: Record<string, string> = {
  "erp-sever": "ЕРП Север",
  "energo-pro": "ЕРП Север",
  "vik-dobrich": "ВиК Добрич",
  manual: "Общината",
  [CITY_SIM]: tAddr.demoLabel,
  auto: "Граждани",
  sim: tAddr.demoLabel,
};

const dayKey = (d: string) => new Date(d).toDateString();
function dayLabel(d: string) {
  const date = new Date(d);
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400000);
  const weekday = date.toLocaleDateString("bg-BG", { weekday: "long" });
  if (date.toDateString() === today.toDateString()) return `${tOut.today} · ${fmtDate(d)}`;
  if (date.toDateString() === tomorrow.toDateString()) return `${tOut.tomorrow} · ${fmtDate(d)}`;
  return `${weekday[0].toUpperCase()}${weekday.slice(1)} · ${fmtDate(d)}`;
}

export function OutagesTab({
  outages,
  onOutage,
  warnings = [],
  signedIn,
  addresses,
  onAddresses,
  alerts,
}: {
  outages: Outage[];
  onOutage: (o: Outage) => void;
  warnings?: WeatherWarning[];
  signedIn: boolean;
  addresses: Address[];
  onAddresses: (a: Address[]) => void;
  alerts: AddressAlert[];
}) {
  const toast = useToast();
  const [selId, setSelId] = useState<string | null>(null);
  const [busy, setBusy] = useState<Kind | null>(null);
  const [demoBusy, setDemoBusy] = useState<Kind | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [counts, setCounts] = useState<Record<Kind, number>>({ power: 0, water: 0 });
  const [perm, setPerm] = useState<ReturnType<typeof notifyPermission>>("unsupported");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only value
    setPerm(notifyPermission());
  }, []);

  const sel = addresses.find((a) => a.id === selId) ?? addresses[0] ?? null;
  const hood = sel?.neighborhood ?? "";
  const myHoods = useMemo(() => new Set(addresses.map((a) => a.neighborhood)), [addresses]);

  const loadCounts = useCallback(async (h: string) => {
    if (!h || !supabaseConfigured()) return;
    const since = new Date(Date.now() - config.outages.alertWindowMinutes * 60000).toISOString();
    const { data } = await getSupabase()
      .from("outage_reports")
      .select("type,reporter_token")
      .eq("municipality_id", MUNI)
      .eq("neighborhood", h)
      .gte("created_at", since);
    const c = { power: new Set<string>(), water: new Set<string>() };
    for (const r of data ?? []) c[r.type as Kind].add(r.reporter_token);
    setCounts({ power: c.power.size, water: c.water.size });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on address change
    if (hood) loadCounts(hood);
  }, [hood, loadCounts]);

  useEffect(() => {
    if (!supabaseConfigured() || !hood) return;
    const sb = getSupabase();
    const ch = sb
      .channel("outage-reports-tab")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "outage_reports" }, () => loadCounts(hood))
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [hood, loadCounts]);

  // The city-wide demo is for signed-in residents only.
  const relevant = useMemo(
    () => outages.filter((o) => isRelevant(o) && (signedIn || o.source !== CITY_SIM)),
    [outages, signedIn],
  );
  const activeAt = (a: Address, k: Kind) => alerts.find((x) => x.address.id === a.id && x.outage.type === k)?.outage;
  const simFor = (k: Kind) =>
    sel ? relevant.find((o) => o.source === "sim" && o.type === k && isActive(o) && o.neighborhoods.includes(sel.neighborhood)) : undefined;

  // Schedule: "now" first, then upcoming grouped by day; your addresses first within a group.
  const groups = useMemo(() => {
    const list = relevant.filter((o) => filter === "all" || o.type === filter);
    const mine = (o: Outage) => o.neighborhoods.some((n) => myHoods.has(n));
    const mineFirst = (a: Outage, b: Outage) => Number(mine(b)) - Number(mine(a)) || a.starts_at.localeCompare(b.starts_at);
    const out: { key: string; label: string; items: Outage[]; live: boolean }[] = [];
    const now = list.filter((o) => isActive(o)).sort(mineFirst);
    if (now.length) out.push({ key: "now", label: tOut.now, items: now, live: true });
    const byDay = new Map<string, Outage[]>();
    for (const o of list.filter((x) => !isActive(x)).sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
      const k = dayKey(o.starts_at);
      byDay.set(k, [...(byDay.get(k) ?? []), o]);
    }
    for (const [k, items] of byDay) out.push({ key: k, label: dayLabel(items[0].starts_at), items: items.sort(mineFirst), live: false });
    return out;
  }, [relevant, filter, myHoods]);

  async function report(type: Kind) {
    if (!sel) return setAddOpen(true);
    const sent = JSON.parse(localStorage.getItem(SENT_KEY) || "{}") as Record<string, number>;
    const key = `${type}:${hood}`;
    if (sent[key] && nowMs() - sent[key] < 30 * 60000) return toast({ text: tOut.alreadyReported });
    setBusy(type);
    const { error } = await getSupabase().from("outage_reports").insert({
      municipality_id: MUNI,
      type,
      neighborhood: hood,
      reporter_token: getReporterToken(),
    });
    setBusy(null);
    if (error) return toast({ text: t.offline, tone: "error" });
    sent[key] = nowMs();
    localStorage.setItem(SENT_KEY, JSON.stringify(sent));
    toast({ text: activeAt(sel, type) ? tOut.known : tOut.reportThanks, tone: "ok" });
    loadCounts(hood);
  }

  async function askNotify() {
    setPerm(await enableNotifications());
  }

  async function demo(k: Kind) {
    if (!sel) return;
    if (perm === "default") await askNotify();
    setDemoBusy(k);
    const live = simFor(k);
    const r = live ? await restoreOutage(live.id) : await simulateOutage(sel.id, k);
    setDemoBusy(null);
    if (!r.ok) return toast({ text: t.offline, tone: "error" });
    onOutage(r.data);
  }

  async function remove(a: Address) {
    const r = await removeAddress(a.id);
    if (!r.ok) return toast({ text: t.offline, tone: "error" });
    onAddresses(addresses.filter((x) => x.id !== a.id));
    toast({ text: tAddr.removed });
  }

  return (
    <div className={`anim-tab h-full overflow-y-auto pt-safe ${TAB_BAR_SPACE}`}>
      <div className="mx-auto max-w-xl px-4">
        {/* Header */}
        <header className="flex items-end justify-between gap-3 pt-5">
          <div>
            <p className="text-[13px] font-medium text-ink-2">{config.name}</p>
            <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em]">{tOut.title}</h1>
          </div>
          <span className="mb-2 flex items-center gap-1.5 text-[12px] font-medium text-ink-2">
            <span className="live-dot h-1.5 w-1.5 rounded-full" style={{ background: OK }} aria-hidden />
            {tOut.updated}
          </span>
        </header>

        {/* Weather warnings */}
        {warnings.map((w) => (
          <div
            key={w.id}
            role="alert"
            className="mt-4 flex gap-3 rounded-[10px] border-l-[3px] bg-card py-3 pl-3 pr-3.5"
            style={{ borderColor: WARN_COLOR[w.level] }}
          >
            <CloudLightning size={18} className="mt-0.5 shrink-0" style={{ color: WARN_COLOR[w.level] }} aria-hidden />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold">
                {tOut.weatherLevel[w.level]} · {w.event}
              </p>
              {w.text && <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-ink-2">{w.text}</p>}
              <p className="mt-1 text-[12px] text-ink-3">
                {tOut.until(`${fmtDate(w.until)} ${hhmm(w.until)}`)} · НИМХ
              </p>
            </div>
          </div>
        ))}

        {/* My addresses */}
        {!signedIn ? (
          <Invite title={tAddr.signInTitle} text={tAddr.signInText}>
            <Link href="/login?next=%2F%23outages" className="btn btn-tinted mt-4 rounded-[12px]">
              {tAddr.signIn}
            </Link>
          </Invite>
        ) : addresses.length === 0 ? (
          <Invite title={tAddr.emptyTitle} text={tAddr.emptyText}>
            <button onClick={() => setAddOpen(true)} className="btn btn-tinted mt-4 rounded-[12px]">
              <Plus size={18} aria-hidden /> {tAddr.add}
            </button>
          </Invite>
        ) : (
          <>
            <div className="mt-6 flex items-end justify-between gap-3 px-1">
              <h2 className="text-[22px] font-bold tracking-[-0.01em]">{tAddr.title}</h2>
              {addresses.length < 5 && (
                <button onClick={() => setAddOpen(true)} className="-mr-2 flex min-h-[44px] items-center gap-1 px-2 text-[15px] font-semibold text-accent">
                  <Plus size={17} aria-hidden /> {tAddr.add}
                </button>
              )}
            </div>
            <ul className="mt-1 space-y-2">
              {addresses.map((a) => (
                <AddressCard
                  key={a.id}
                  a={a}
                  selected={addresses.length > 1 && sel?.id === a.id}
                  onSelect={() => setSelId(a.id)}
                  onRemove={() => remove(a)}
                  status={(k) => activeAt(a, k)}
                  reports={sel?.id === a.id ? counts : null}
                />
              ))}
            </ul>
            <p className="mt-2 px-1 text-[12px] leading-snug text-ink-3">{tAddr.hint}</p>

            {perm === "default" && (
              <button onClick={askNotify} className="mt-3 flex min-h-[56px] w-full items-center gap-3 rounded-[12px] bg-card px-3.5 py-2.5 text-left">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#ff453a] text-white">
                  <Bell size={17} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-accent">{tAddr.notifyOn}</span>
                  <span className="block text-[12px] text-ink-2">{tAddr.notifyOnHint}</span>
                </span>
              </button>
            )}
            {perm === "denied" && <p className="mt-2 px-1 text-[12px] text-ink-3">{tAddr.notifyBlocked}</p>}

            {/* Report */}
            {addresses.length > 1 && <p className="mt-5 px-1 text-[13px] font-medium text-ink-2">{tAddr.reportFor} {sel?.label}</p>}
            <div className={`${addresses.length > 1 ? "mt-1.5" : "mt-5"} grid grid-cols-2 gap-2`}>
              {(["power", "water"] as const).map((k) => {
                const K = KIND[k];
                return (
                  <button
                    key={k}
                    onClick={() => report(k)}
                    disabled={busy !== null}
                    className="flex h-12 items-center justify-center gap-2 rounded-[10px] bg-card text-[15px] font-semibold disabled:opacity-50"
                  >
                    {busy === k ? <Loader2 size={18} className="spin" aria-hidden /> : <K.Icon size={18} style={{ color: K.color }} aria-hidden />}
                    {K.off}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 px-1 text-[12px] text-ink-3">{tOut.reportHint}</p>

            {/* Demo */}
            <section className="mt-5 rounded-[12px] border border-dashed border-hair px-3.5 pb-3.5 pt-3">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold uppercase tracking-[0.04em] text-ink-2">
                <FlaskConical size={14} aria-hidden /> {tAddr.demoTitle}
                {sel && <span className="normal-case tracking-normal text-ink-3">· {sel.label}</span>}
              </p>
              <p className="mt-0.5 text-[13px] text-ink-2">{tAddr.demoText}</p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {(["water", "power"] as const).map((k) => {
                  const live = !!simFor(k);
                  const K = KIND[k];
                  return (
                    <button
                      key={k}
                      onClick={() => demo(k)}
                      disabled={demoBusy !== null}
                      className={`flex h-11 items-center justify-center gap-2 rounded-[10px] text-[14px] font-semibold disabled:opacity-50 ${
                        live ? "bg-[#30d158]/15 text-[#30d158]" : "bg-fill"
                      }`}
                    >
                      {demoBusy === k ? <Loader2 size={17} className="spin" aria-hidden /> : <K.Icon size={17} style={{ color: live ? OK : K.color }} aria-hidden />}
                      {live ? tAddr.demoRestore : k === "water" ? tAddr.demoWater : tAddr.demoPower}
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* Schedule */}
        <div className="mt-8 flex items-center justify-between gap-3">
          <h2 className="text-[22px] font-bold tracking-[-0.01em]">{tOut.schedule}</h2>
          <div className="flex rounded-[9px] bg-fill p-0.5" role="tablist" aria-label={tOut.schedule}>
            {(["all", "power", "water"] as const).map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={`flex h-8 min-w-[56px] items-center justify-center rounded-[7px] px-2.5 text-[13px] font-semibold ${
                  filter === f ? "bg-card-2 text-ink shadow-sm" : "text-ink-2"
                }`}
              >
                {f === "all" ? tOut.filterAll : KIND[f].label}
              </button>
            ))}
          </div>
        </div>

        {groups.length === 0 ? (
          <p className="mt-3 rounded-[12px] bg-card px-4 py-5 text-[15px] text-ink-2">
            {filter === "all" ? tOut.nothingNext : tOut.nothingKind}
          </p>
        ) : (
          groups.map((g) => (
            <section key={g.key} className="mt-5">
              <h3 className="mb-1.5 flex items-center gap-1.5 px-1 text-[13px] font-semibold uppercase tracking-[0.04em] text-ink-2">
                {g.live && <span className="live-dot h-1.5 w-1.5 rounded-full" style={{ background: BAD }} aria-hidden />}
                {g.label}
              </h3>
              <ul className="stagger overflow-hidden rounded-[12px] bg-card">
                {g.items.map((o, i) => (
                  <Row key={o.id} o={o} mine={o.neighborhoods.some((n) => myHoods.has(n))} first={i === 0} />
                ))}
              </ul>
            </section>
          ))
        )}

        <p className="mt-6 px-1 pb-4 text-[12px] leading-relaxed text-ink-3">{tOut.sources}</p>
      </div>

      <AddAddressSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onAdded={(a) => {
          onAddresses([...addresses, a]);
          setSelId(a.id);
          setAddOpen(false);
          if (notifyPermission() === "default") askNotify();
        }}
      />
    </div>
  );
}

function Invite({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section className="mt-5 rounded-[14px] bg-card px-5 pb-5 pt-5 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent">
        <Home size={24} aria-hidden />
      </span>
      <h2 className="mt-3 text-[20px] font-bold">{title}</h2>
      <p className="mx-auto mt-1 max-w-xs text-[14px] leading-snug text-ink-2">{text}</p>
      <div className="flex justify-center">{children}</div>
    </section>
  );
}

/** One saved address with live power/water status. */
function AddressCard({
  a,
  selected,
  onSelect,
  onRemove,
  status,
  reports,
}: {
  a: Address;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  status: (k: Kind) => Outage | undefined;
  reports: Record<Kind, number> | null;
}) {
  return (
    <li className={`overflow-hidden rounded-[12px] bg-card ${selected ? "ring-2 ring-accent" : ""}`}>
      <div className="flex items-center gap-2 pl-4 pr-1">
        <button onClick={onSelect} className="min-w-0 flex-1 py-3 text-left">
          <span className="block truncate text-[17px] font-bold leading-tight">{a.label}</span>
          <span className="block truncate text-[13px] text-ink-2">{[a.street, a.neighborhood].filter(Boolean).join(" · ")}</span>
        </button>
        <button onClick={onRemove} aria-label={`${tAddr.remove} ${a.label}`} className="flex h-11 w-11 shrink-0 items-center justify-center text-ink-3">
          <Trash2 size={17} aria-hidden />
        </button>
      </div>
      <div className="grid grid-cols-2 border-t border-hair">
        {(["power", "water"] as const).map((k, i) => {
          const K = KIND[k];
          const o = status(k);
          const color = o ? BAD : OK;
          const detail = o
            ? o.ends_at
              ? tOut.outageUntil(hhmm(o.ends_at))
              : tOut.unknownEnd
            : reports && reports[k] > 0
              ? tOut.reportedBy(reports[k])
              : tOut.normal;
          return (
            <div key={k} className={`relative flex flex-col px-4 pb-3.5 pt-3 ${i ? "border-l border-hair" : ""}`}>
              <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-2">
                <K.Icon size={15} style={{ color: K.color }} aria-hidden />
                {K.label}
              </span>
              <span className="mt-1.5 flex items-center gap-2">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${o ? "live-dot" : ""}`} style={{ background: color }} aria-hidden />
                <span className="text-[22px] font-bold leading-none tracking-[-0.02em]">{o ? tOut.statusOff : tOut.statusOk}</span>
              </span>
              <span className={`mt-1 text-[12px] leading-snug ${o ? "text-[#ff6b61]" : "text-ink-2"}`}>{detail}</span>
              <span className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: color }} aria-hidden />
            </div>
          );
        })}
      </div>
    </li>
  );
}

function AddAddressSheet({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: (a: Address) => void }) {
  const toast = useToast();
  const [label, setLabel] = useState(tAddr.labels[0]);
  const [street, setStreet] = useState("");
  const [hood, setHood] = useState("");
  const [finding, setFinding] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- prefill from the old neighborhood picker
    setHood((h) => h || localStorage.getItem(OLD_HOOD_KEY) || "");
  }, [open]);

  const findMe = () => {
    if (!("geolocation" in navigator)) return toast({ text: t.locDenied, tone: "error" });
    setFinding(true);
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const h = await whichNeighborhood(p.coords.latitude, p.coords.longitude).catch(() => null);
        setFinding(false);
        if (h) setHood(h);
        else toast({ text: tOut.hoodNotFound, tone: "error" });
      },
      () => {
        setFinding(false);
        toast({ text: t.locDenied, tone: "error" });
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  async function save() {
    if (!hood) return toast({ text: tAddr.pickHood, tone: "error" });
    setSaving(true);
    const r = await addAddress({ label, street, neighborhood: hood });
    setSaving(false);
    if (!r.ok) return toast({ text: r.error === "limit" ? tAddr.limit : r.error === "db" ? tAddr.noDb : t.offline, tone: "error" });
    toast({ text: tAddr.saved, tone: "ok" });
    setStreet("");
    onAdded(r.data);
  }

  return (
    <Sheet aboveTabBar open={open} onClose={onClose} label={tAddr.addTitle}>
      <div className="px-4 pb-4">
        <div className="flex items-center justify-between px-1 pb-3 pt-1">
          <h2 className="text-[20px] font-bold">{tAddr.addTitle}</h2>
          <button onClick={onClose} className="min-h-[44px] px-2 text-[17px] font-semibold text-accent">
            {tOut.done}
          </button>
        </div>

        <p className="px-1 text-[13px] font-medium text-ink-2">{tAddr.label}</p>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {tAddr.labels.map((l) => (
            <button
              key={l}
              onClick={() => setLabel(l)}
              aria-pressed={label === l}
              className={`h-9 rounded-full px-3.5 text-[14px] font-semibold ${label === l ? "bg-accent text-white" : "bg-card-2 text-ink"}`}
            >
              {l}
            </button>
          ))}
        </div>

        <label className="mt-4 block px-1 text-[13px] font-medium text-ink-2" htmlFor="addr-street">
          {tAddr.street}
        </label>
        <input
          id="addr-street"
          value={street}
          onChange={(e) => setStreet(e.target.value)}
          placeholder={tAddr.streetPh}
          autoComplete="street-address"
          className="mt-1.5 h-12 w-full rounded-[10px] bg-card-2 px-3.5 text-[16px] outline-none placeholder:text-ink-3 focus:ring-2 focus:ring-accent"
        />

        <p className="mt-4 px-1 text-[13px] font-medium text-ink-2">{tAddr.hood}</p>
        <button
          onClick={findMe}
          disabled={finding}
          className="mt-1.5 flex min-h-[48px] w-full items-center gap-3 rounded-[10px] bg-card-2 px-3.5 text-left text-[16px] font-medium text-accent disabled:opacity-60"
        >
          {finding ? <Loader2 size={19} className="spin" aria-hidden /> : <LocateFixed size={19} aria-hidden />}
          {finding ? tOut.findingHood : tAddr.locate}
        </button>
        <ul className="mt-2 max-h-[34vh] overflow-y-auto rounded-[10px] bg-card-2">
          {config.neighborhoods.map((n, i) => (
            <li key={n}>
              <button
                onClick={() => setHood(n)}
                aria-pressed={hood === n}
                className={`flex min-h-[46px] w-full items-center justify-between px-3.5 text-left text-[16px] ${i ? "border-t border-hair" : ""}`}
              >
                {n}
                {hood === n && <Check size={19} className="text-accent" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>

        <button onClick={save} disabled={saving} className="btn btn-primary mt-4 w-full rounded-[12px] disabled:opacity-60">
          {saving ? <Loader2 size={18} className="spin" aria-hidden /> : <Check size={18} aria-hidden />}
          {tAddr.save}
        </button>
      </div>
    </Sheet>
  );
}

/** One outage in the schedule: time column, colored type bar, details. */
function Row({ o, mine, first }: { o: Outage; mine: boolean; first: boolean }) {
  const K = KIND[o.type];
  const [src, url] = (o.source ?? "").split("|");
  const srcLabel = SOURCE_LABEL[src] ?? src;
  // Daily bulletins (ВиК) have no hours.
  const wholeDay = !o.ends_at && hhmm(o.starts_at) === "00:00";
  const multiDay = !!o.ends_at && fmtDate(o.ends_at) !== fmtDate(o.starts_at);
  return (
    <li className={`flex gap-3 px-4 py-3 ${first ? "" : "border-t border-hair"}`}>
      <div className="w-[56px] shrink-0 pt-0.5 tabular-nums">
        {wholeDay ? (
          <p className="text-[13px] font-semibold leading-tight">{tOut.allDay}</p>
        ) : (
          <>
            <p className="text-[15px] font-semibold leading-tight">{hhmm(o.starts_at)}</p>
            {o.ends_at && <p className="text-[13px] leading-tight text-ink-2">{hhmm(o.ends_at)}</p>}
          </>
        )}
      </div>
      <span className="w-[3px] shrink-0 rounded-full" style={{ background: K.color }} aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[12px] font-semibold">
          <K.Icon size={14} style={{ color: K.color }} aria-hidden />
          <span style={{ color: K.color }}>{K.label}</span>
          <span className="text-ink-3">·</span>
          <span className={o.planned ? "text-ink-2" : "text-[#ff6b61]"}>{o.planned ? tOut.planned : tOut.outage}</span>
          {mine && <span className="ml-auto rounded-[5px] bg-accent/20 px-1.5 py-0.5 text-[11px] text-accent">{tOut.yourHood}</span>}
        </div>
        {o.neighborhoods.length > 0 && (
          <p className="mt-1 text-[15px] font-semibold leading-snug">{src === CITY_SIM ? tAddr.cityWhole : o.neighborhoods.join(", ")}</p>
        )}
        {o.description && <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-ink-2">{o.description}</p>}
        <p className="mt-1 flex items-center text-[12px] text-ink-3">
          {multiDay && `${fmtDate(o.starts_at)} – ${fmtDate(o.ends_at!)} · `}
          {src && `${tOut.source}: ${srcLabel}`}
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              aria-label={`${tOut.source}: ${srcLabel}`}
              className="-my-2 ml-0.5 inline-flex min-h-[36px] min-w-[36px] items-center justify-center text-accent"
            >
              <ExternalLink size={13} aria-hidden />
            </a>
          )}
        </p>
      </div>
    </li>
  );
}
