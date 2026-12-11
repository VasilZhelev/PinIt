"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, CloudLightning, Droplets, ExternalLink, Loader2, LocateFixed, MapPin, Zap } from "lucide-react";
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
const nowMs = () => Date.now();

const KIND = {
  power: { label: tOut.power, off: tOut.noPower, color: "#ffd60a", Icon: Zap },
  water: { label: tOut.water, off: tOut.noWater, color: "#64d2ff", Icon: Droplets },
} as const;

const hhmm = (d: string) => new Date(d).toLocaleTimeString("bg-BG", { hour: "2-digit", minute: "2-digit" });
const WARN_COLOR = { yellow: "#ffd60a", orange: "#ff9f0a", red: "#ff453a" } as const;
const SOURCE_LABEL: Record<string, string> = {
  "erp-sever": "ЕРП Север",
  "energo-pro": "ЕРП Север",
  "vik-dobrich": "ВиК Добрич",
  manual: "Общината",
  auto: "Граждани",
};

export function OutagesTab({ initial, warnings = [] }: { initial: Outage[]; warnings?: WeatherWarning[] }) {
  const toast = useToast();
  const [outages, setOutages] = useState(initial);
  const [hood, setHood] = useState("");
  const [busy, setBusy] = useState<Kind | null>(null);
  const [finding, setFinding] = useState(false);
  const [hoodOpen, setHoodOpen] = useState(false);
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
  const upcoming = relevant.filter((o) => !isActive(o));
  const mineActive = (k: Kind) => active.find((o) => o.type === k && o.neighborhoods.includes(hood));
  // Mine first, then by start.
  const sortMine = (a: Outage, b: Outage) =>
    Number(b.neighborhoods.includes(hood)) - Number(a.neighborhoods.includes(hood)) ||
    a.starts_at.localeCompare(b.starts_at);

  async function report(type: Kind) {
    if (!hood) return toast({ text: tOut.pickHoodFirst, tone: "error" });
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
    <div className={`anim-screen h-full overflow-y-auto pt-safe ${TAB_BAR_SPACE}`}>
      <div className="mx-auto max-w-xl px-4">
        {/* Large title */}
        <header className="px-1 pt-5">
          <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#30d158]">
            <span className="live-dot h-2 w-2 rounded-full bg-[#30d158]" aria-hidden />
            {tOut.updated}
          </div>
          <h1 className="mt-1 text-[34px] font-bold leading-tight tracking-[-0.02em]">{tOut.title}</h1>
        </header>

        {/* Weather warnings: notification-style cards */}
        {warnings.map((w) => (
          <div key={w.id} role="alert" className="mt-4 flex gap-3 rounded-[20px] bg-card p-3.5">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px]"
              style={{ background: WARN_COLOR[w.level], color: "#000" }}
            >
              <CloudLightning size={20} aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-[15px] font-semibold">
                  {tOut.weatherLevel[w.level]} · {w.event}
                </p>
                <span className="shrink-0 text-[12px] text-ink-2">НИМХ</span>
              </div>
              {w.text && <p className="mt-0.5 line-clamp-2 text-[14px] leading-snug text-ink-2">{w.text}</p>}
              <p className="mt-1 text-[12px] text-ink-3">{tOut.until(`${fmtDate(w.until)} ${hhmm(w.until)}`)}</p>
            </div>
          </div>
        ))}

        {/* Neighborhood row (iOS settings cell) */}
        <button
          onClick={() => setHoodOpen(true)}
          className="mt-5 flex min-h-[60px] w-full items-center gap-3 rounded-[20px] bg-card px-3.5 py-2.5 text-left"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-accent text-white">
            <MapPin size={19} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-ink-2">{tOut.yourHood}</span>
            <span className={`block truncate text-[17px] font-semibold ${hood ? "" : "text-accent"}`}>{hood || tOut.pickHood}</span>
          </span>
          <ChevronRight size={20} className="shrink-0 text-ink-3" aria-hidden />
        </button>

        {/* Status widgets */}
        <div className="mt-3 grid grid-cols-2 gap-3">
          {(["power", "water"] as const).map((k) => {
            const K = KIND[k];
            const o = hood ? mineActive(k) : undefined;
            const reports = counts[k];
            const state = !hood ? "none" : o ? "off" : "ok";
            return (
              <div key={k} className="rounded-[24px] bg-card p-4">
                <div className="flex items-center justify-between">
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-full"
                    style={{ background: `color-mix(in srgb, ${K.color} 20%, transparent)`, color: K.color }}
                  >
                    <K.Icon size={19} aria-hidden />
                  </span>
                  {state !== "none" && (
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${state === "off" ? "live-dot" : ""}`}
                      style={{ background: state === "off" ? "#ff453a" : "#30d158" }}
                      aria-hidden
                    />
                  )}
                </div>
                <p className="mt-3 text-[15px] font-semibold text-ink-2">{K.label}</p>
                {state === "none" ? (
                  <p className="mt-0.5 text-[17px] font-semibold leading-tight text-ink-3">{tOut.pickHood}</p>
                ) : (
                  <p className={`mt-0.5 text-[34px] font-bold leading-none tracking-[-0.02em] ${state === "off" ? "text-[#ff453a]" : ""}`}>
                    {state === "off" ? tOut.off : tOut.ok}
                  </p>
                )}
                <p className="mt-1.5 min-h-[18px] text-[13px] leading-snug text-ink-2">
                  {o
                    ? o.ends_at
                      ? tOut.until(hhmm(o.ends_at))
                      : tOut.unknownEnd
                    : state === "ok"
                      ? reports > 0
                        ? tOut.reportedBy(reports)
                        : tOut.noOutage
                      : ""}
                </p>
              </div>
            );
          })}
        </div>

        {/* Report */}
        <section className="mt-3 rounded-[24px] bg-card p-4">
          <p className="text-[17px] font-semibold">{tOut.reportTitle}</p>
          <p className="mt-0.5 text-[14px] text-ink-2">{hood ? tOut.reportHint : tOut.pickHoodHint}</p>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {(["power", "water"] as const).map((k) => {
              const K = KIND[k];
              return (
                <button
                  key={k}
                  onClick={() => (hood ? report(k) : setHoodOpen(true))}
                  disabled={busy !== null}
                  className="flex h-[52px] items-center justify-center gap-2 rounded-full text-[16px] font-semibold disabled:opacity-50"
                  style={{ background: `color-mix(in srgb, ${K.color} 18%, transparent)`, color: K.color }}
                >
                  {busy === k ? <Loader2 size={19} className="spin" aria-hidden /> : <K.Icon size={19} aria-hidden />}
                  {K.off}
                </button>
              );
            })}
          </div>
          {hood && counts.power + counts.water > 0 && (
            <p className="mt-3 text-[13px] text-ink-2">
              {counts.power > 0 && `${tOut.power}: ${tOut.neighbors(counts.power)}. `}
              {counts.water > 0 && `${tOut.water}: ${tOut.neighbors(counts.water)}.`}
            </p>
          )}
        </section>

        <List title={tOut.inCity} items={[...active].sort(sortMine)} empty={tOut.nothingNow} hood={hood} />
        <List title={tOut.next} items={[...upcoming].sort(sortMine)} empty={tOut.nothingNext} hood={hood} />

        <p className="mt-6 px-4 pb-4 text-[12px] leading-relaxed text-ink-3">{tOut.sources}</p>
      </div>

      {/* Neighborhood picker */}
      <Sheet open={hoodOpen} onClose={() => setHoodOpen(false)} label={tOut.yourHood}>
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
            className="flex min-h-[52px] w-full items-center gap-3 rounded-[14px] bg-card-2 px-3.5 text-left text-[17px] font-medium text-accent disabled:opacity-60"
          >
            {finding ? <Loader2 size={20} className="spin" aria-hidden /> : <LocateFixed size={20} aria-hidden />}
            {finding ? tOut.findingHood : tOut.findHood}
          </button>
          <ul className="mt-3 overflow-hidden rounded-[14px] bg-card-2">
            {config.neighborhoods.map((n, i) => (
              <li key={n}>
                <button
                  onClick={() => pick(n)}
                  aria-pressed={hood === n}
                  className={`flex min-h-[48px] w-full items-center justify-between px-3.5 text-left text-[17px] ${
                    i ? "border-t border-hair" : ""
                  }`}
                >
                  {n}
                  {hood === n && <Check size={20} className="text-accent" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </Sheet>
    </div>
  );
}

function List({ title, items, empty, hood }: { title: string; items: Outage[]; empty: string; hood: string }) {
  return (
    <section className="mt-8">
      <h2 className="px-1 text-[22px] font-bold tracking-[-0.01em]">
        {title}
        {items.length > 0 && <span className="ml-2 text-[17px] font-semibold text-ink-3">{items.length}</span>}
      </h2>
      {items.length === 0 ? (
        <p className="mt-2 rounded-[20px] bg-card px-4 py-4 text-[15px] text-ink-2">{empty}</p>
      ) : (
        <ul className="stagger mt-2 overflow-hidden rounded-[20px] bg-card">
          {items.map((o, i) => (
            <OutageRow key={o.id} o={o} mine={!!hood && o.neighborhoods.includes(hood)} first={i === 0} />
          ))}
        </ul>
      )}
    </section>
  );
}

function OutageRow({ o, mine, first }: { o: Outage; mine: boolean; first: boolean }) {
  const K = KIND[o.type];
  const [src, url] = (o.source ?? "").split("|");
  // Daily bulletins (ВиК) have no hours: show "Днес" instead of 00:00.
  const wholeDay = !o.ends_at && hhmm(o.starts_at) === "00:00";
  const srcLabel = SOURCE_LABEL[src] ?? src;
  return (
    <li className="flex gap-3 pl-4">
      <span
        className="mt-3.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]"
        style={{ background: K.color, color: "#000" }}
        aria-label={K.label}
      >
        <K.Icon size={19} aria-hidden />
      </span>
      <div className={`min-w-0 flex-1 py-3 pr-4 ${first ? "" : "border-t border-hair"}`}>
        <div className="flex items-baseline gap-2">
          <span className="text-[17px] font-semibold tabular-nums">
            {wholeDay ? tOut.today : (
              <>
                {hhmm(o.starts_at)}
                {o.ends_at && <> – {hhmm(o.ends_at)}</>}
              </>
            )}
          </span>
          <span className="text-[13px] text-ink-2">
            {fmtDate(o.starts_at)}
            {o.ends_at && fmtDate(o.ends_at) !== fmtDate(o.starts_at) && ` – ${fmtDate(o.ends_at)}`}
          </span>
          <span
            className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              o.planned ? "bg-fill text-ink-2" : "bg-[#ff453a]/20 text-[#ff6b61]"
            }`}
          >
            {o.planned ? tOut.planned : tOut.outage}
          </span>
        </div>
        {mine && (
          <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-accent/20 px-2 py-0.5 text-[12px] font-semibold text-accent">
            <MapPin size={12} aria-hidden /> {tOut.yourHood}
          </span>
        )}
        {o.neighborhoods.length > 0 && <p className="mt-0.5 text-[15px] font-medium">{o.neighborhoods.join(", ")}</p>}
        {o.description && <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-ink-2">{o.description}</p>}
        {src && (
          <p className="mt-1 flex items-center text-[12px] text-ink-3">
            {tOut.source}: {srcLabel}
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
        )}
      </div>
    </li>
  );
}
