"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, CloudLightning, ExternalLink, Faucet, Lightbulb, Loader2, LocateFixed, MapPin, type LucideIcon } from "lucide-react";
import { config, MUNI } from "@/lib/config";
import { fmtDate, t, tOut } from "@/lib/strings.bg";
import { getReporterToken } from "@/lib/reporter";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { useToast } from "@/components/Toast";
import { Sheet } from "@/components/Sheet";
import { isActive, isRelevant } from "@/lib/outages";
import { whichNeighborhood } from "@/app/actions";
import type { Outage, WeatherWarning } from "@/lib/types";
import { TAB_BAR_SPACE } from "./TabBar";

const HOOD_KEY = "pinit_hood";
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
  auto: "Граждани",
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

export function OutagesTab({ initial, warnings = [] }: { initial: Outage[]; warnings?: WeatherWarning[] }) {
  const toast = useToast();
  const [outages, setOutages] = useState(initial);
  const [hood, setHood] = useState("");
  const [busy, setBusy] = useState<Kind | null>(null);
  const [finding, setFinding] = useState(false);
  const [hoodOpen, setHoodOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [counts, setCounts] = useState<Record<Kind, number>>({ power: 0, water: 0 });

  useEffect(() => {
    const read = () => setHood(localStorage.getItem(HOOD_KEY) ?? "");
    read();
  }, []);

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
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on neighborhood change
    if (hood) loadCounts(hood);
  }, [hood, loadCounts]);

  useEffect(() => {
    if (!supabaseConfigured()) return;
    const sb = getSupabase();
    const ch = sb
      .channel("outages-tab")
      .on("postgres_changes", { event: "*", schema: "public", table: "outages" }, async () => {
        const { data } = await sb.from("outages").select("*").eq("municipality_id", MUNI).order("starts_at");
        if (data) setOutages(data as Outage[]);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "outage_reports" }, () => {
        const h = localStorage.getItem(HOOD_KEY);
        if (h) loadCounts(h);
      })
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [loadCounts]);

  const pick = (h: string) => {
    setHood(h);
    localStorage.setItem(HOOD_KEY, h);
    setHoodOpen(false);
  };

  const findMe = () => {
    if (!("geolocation" in navigator)) return toast({ text: t.locDenied, tone: "error" });
    setFinding(true);
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        const h = await whichNeighborhood(p.coords.latitude, p.coords.longitude).catch(() => null);
        setFinding(false);
        if (h) pick(h);
        else toast({ text: tOut.hoodNotFound, tone: "error" });
      },
      () => {
        setFinding(false);
        toast({ text: t.locDenied, tone: "error" });
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  const relevant = useMemo(() => outages.filter((o) => isRelevant(o)), [outages]);
  const active = relevant.filter((o) => isActive(o));
  const mineActive = (k: Kind) => active.find((o) => o.type === k && o.neighborhoods.includes(hood));

  // Schedule: "now" first, then upcoming grouped by day; your neighborhood first within a group.
  const groups = useMemo(() => {
    const list = relevant.filter((o) => filter === "all" || o.type === filter);
    const mineFirst = (a: Outage, b: Outage) =>
      Number(b.neighborhoods.includes(hood)) - Number(a.neighborhoods.includes(hood)) ||
      a.starts_at.localeCompare(b.starts_at);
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
  }, [relevant, filter, hood]);

  async function report(type: Kind) {
    if (!hood) return setHoodOpen(true);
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
    toast({ text: mineActive(type) ? tOut.known : tOut.reportThanks, tone: "ok" });
    loadCounts(hood);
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

        {/* My neighborhood status */}
        <section className="mt-5 overflow-hidden rounded-[12px] bg-card">
          <button onClick={() => setHoodOpen(true)} className="flex w-full items-center gap-3 px-4 pb-3 pt-3.5 text-left">
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] font-medium uppercase tracking-[0.05em] text-ink-2">{tOut.yourHood}</span>
              <span className={`mt-0.5 block truncate text-[22px] font-bold leading-tight tracking-[-0.01em] ${hood ? "" : "text-accent"}`}>
                {hood || tOut.pickHood}
              </span>
            </span>
            <span className="flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] bg-accent pl-3 pr-2.5 text-[15px] font-semibold text-white shadow-[0_4px_14px_color-mix(in_srgb,var(--accent)_40%,transparent)]">
              <MapPin size={17} aria-hidden />
              {hood ? tOut.change : tOut.choose}
              <ChevronRight size={17} className="-ml-0.5 opacity-80" aria-hidden />
            </span>
          </button>

          <div className="grid grid-cols-2 border-t border-hair">
            {(["power", "water"] as const).map((k, i) => {
              const K = KIND[k];
              const o = hood ? mineActive(k) : undefined;
              const state = !hood ? "none" : o ? "off" : "ok";
              const color = state === "off" ? BAD : state === "ok" ? OK : "var(--ink-3)";
              const detail = !hood
                ? tOut.noData
                : o
                  ? o.ends_at
                    ? tOut.outageUntil(hhmm(o.ends_at))
                    : tOut.unknownEnd
                  : counts[k] > 0
                    ? tOut.reportedBy(counts[k])
                    : tOut.normal;
              return (
                <div key={k} className={`relative flex flex-col px-4 pb-4 pt-3.5 ${i ? "border-l border-hair" : ""}`}>
                  <span className="flex items-center gap-1.5 text-[14px] font-semibold text-ink-2">
                    <K.Icon size={16} style={{ color: K.color }} aria-hidden />
                    {K.label}
                  </span>
                  {state === "none" ? (
                    <span className="mt-2 text-[17px] font-semibold leading-tight text-ink-3">{tOut.noDataShort}</span>
                  ) : (
                    <span className="mt-2 flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${state === "off" ? "live-dot" : ""}`} style={{ background: color }} aria-hidden />
                      <span className="text-[26px] font-bold leading-none tracking-[-0.02em]">{state === "off" ? tOut.statusOff : tOut.statusOk}</span>
                    </span>
                  )}
                  <span className={`mt-1.5 text-[12px] leading-snug ${state === "off" ? "text-[#ff6b61]" : "text-ink-2"}`}>{detail}</span>
                  <span className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: color, opacity: state === "none" ? 0.3 : 1 }} aria-hidden />
                </div>
              );
            })}
          </div>
        </section>

        {/* Report */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(["power", "water"] as const).map((k) => {
            const K = KIND[k];
            return (
              <button
                key={k}
                onClick={() => report(k)}
                disabled={busy !== null}
                className="flex h-12 items-center justify-center gap-2 rounded-[10px] bg-card text-[15px] font-semibold disabled:opacity-50"
              >
                {busy === k ? (
                  <Loader2 size={18} className="spin" aria-hidden />
                ) : (
                  <K.Icon size={18} style={{ color: K.color }} aria-hidden />
                )}
                {K.off}
              </button>
            );
          })}
        </div>
        <p className="mt-2 px-1 text-[12px] text-ink-3">{tOut.reportHint}</p>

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
                  <Row key={o.id} o={o} mine={!!hood && o.neighborhoods.includes(hood)} first={i === 0} />
                ))}
              </ul>
            </section>
          ))
        )}

        <p className="mt-6 px-1 pb-4 text-[12px] leading-relaxed text-ink-3">{tOut.sources}</p>
      </div>

      {/* Neighborhood picker */}
      <Sheet aboveTabBar open={hoodOpen} onClose={() => setHoodOpen(false)} label={tOut.yourHood}>
        <div className="px-4 pb-4">
          <div className="flex items-center justify-between px-1 pb-3 pt-1">
            <h2 className="text-[20px] font-bold">{tOut.yourHood}</h2>
            <button onClick={() => setHoodOpen(false)} className="min-h-[44px] px-2 text-[17px] font-semibold text-accent">
              {tOut.done}
            </button>
          </div>
          <button
            onClick={findMe}
            disabled={finding}
            className="flex min-h-[48px] w-full items-center gap-3 rounded-[10px] bg-card-2 px-3.5 text-left text-[16px] font-medium text-accent disabled:opacity-60"
          >
            {finding ? <Loader2 size={19} className="spin" aria-hidden /> : <LocateFixed size={19} aria-hidden />}
            {finding ? tOut.findingHood : tOut.findHood}
          </button>
          <ul className="mt-3 overflow-hidden rounded-[10px] bg-card-2">
            {config.neighborhoods.map((n, i) => (
              <li key={n}>
                <button
                  onClick={() => pick(n)}
                  aria-pressed={hood === n}
                  className={`flex min-h-[46px] w-full items-center justify-between px-3.5 text-left text-[16px] ${i ? "border-t border-hair" : ""}`}
                >
                  {n}
                  {hood === n && <Check size={19} className="text-accent" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </Sheet>
    </div>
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
        {o.neighborhoods.length > 0 && <p className="mt-1 text-[15px] font-semibold leading-snug">{o.neighborhoods.join(", ")}</p>}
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
