"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CloudLightning, Droplets, ExternalLink, Loader2, LocateFixed, Zap } from "lucide-react";
import { config, MUNI } from "@/lib/config";
import { fmtDate, t, tHome, tOut } from "@/lib/strings.bg";
import { getReporterToken } from "@/lib/reporter";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { useToast } from "@/components/Toast";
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
  water: { label: tOut.water, off: tOut.noWater, color: "#3ea6ff", Icon: Droplets },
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
      <div className="mx-auto max-w-xl px-5">
        <div className="caps flex items-center gap-2 pt-6 text-[#30d158]">
          <span className="live-dot h-2.5 w-2.5 rounded-full bg-[#30d158]" aria-hidden />
          {tHome.live}
        </div>
        <h1 className="mt-2 text-[40px] font-bold leading-none tracking-tight">{tOut.title}</h1>

        {warnings.map((w) => (
          <div
            key={w.id}
            role="alert"
            className="mt-5 rounded-[22px] p-4"
            style={{ background: `color-mix(in srgb, ${WARN_COLOR[w.level]} 16%, transparent)`, boxShadow: `inset 0 0 0 1px ${WARN_COLOR[w.level]}55` }}
          >
            <div className="caps flex items-center gap-1.5" style={{ color: WARN_COLOR[w.level] }}>
              <CloudLightning size={15} aria-hidden /> {tOut.weatherLevel[w.level]} · {w.event}
            </div>
            {w.text && <p className="mt-1.5 line-clamp-3 text-[15px]">{w.text}</p>}
            <p className="mt-1 text-[12px] text-ink-2">
              {tOut.until(`${fmtDate(w.until)} ${hhmm(w.until)}`)} · НИМХ
            </p>
          </div>
        ))}

        {/* Neighborhood */}
        <div className="caps mt-7 text-ink-2">
          {tOut.yourHood}
          {hood && <span className="text-white"> · {hood}</span>}
        </div>
        <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1">
          <button
            onClick={findMe}
            disabled={finding}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 text-[15px] font-semibold text-white disabled:opacity-60"
          >
            {finding ? <Loader2 size={18} className="spin" aria-hidden /> : <LocateFixed size={18} aria-hidden />}
            {finding ? tOut.findingHood : tOut.findHood}
          </button>
          {[...config.neighborhoods].sort((a, b) => Number(b === hood) - Number(a === hood)).map((n) => (
            <button
              key={n}
              onClick={() => pick(n)}
              aria-pressed={hood === n}
              className={`h-11 shrink-0 rounded-full px-4 text-[15px] font-semibold transition-colors ${
                hood === n ? "bg-white text-black" : "bg-fill text-ink-2"
              }`}
            >
              {n}
            </button>
          ))}
        </div>

        {/* Status of my neighborhood */}
        <div className="mt-6 grid grid-cols-2">
          {(["power", "water"] as const).map((k, i) => {
            const K = KIND[k];
            const o = hood ? mineActive(k) : undefined;
            const reports = counts[k];
            return (
              <div key={k} className={`border-t border-hair py-5 ${i ? "border-l pl-5" : "pr-4"}`}>
                <div className="caps flex items-center gap-1.5" style={{ color: K.color }}>
                  <K.Icon size={15} aria-hidden /> {K.label}
                </div>
                <div className={`num mt-2 text-[64px] ${!hood ? "text-ink-3" : o ? "text-[#ff453a]" : "text-[#30d158]"}`}>
                  {!hood ? "—" : o ? tOut.off : tOut.ok}
                </div>
                <div className="mt-1 min-h-[20px] text-[14px] text-ink-2">
                  {o ? (o.ends_at ? tOut.until(hhmm(o.ends_at)) : tOut.unknownEnd) : reports > 0 ? tOut.reportedBy(reports) : ""}
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {(["power", "water"] as const).map((k) => {
            const K = KIND[k];
            return (
              <button
                key={k}
                onClick={() => report(k)}
                disabled={busy !== null}
                className="glass-night flex h-[60px] items-center justify-center gap-2 rounded-[22px] text-[17px] font-semibold text-white transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                {busy === k ? <Loader2 size={20} className="spin" aria-hidden /> : <K.Icon size={20} style={{ color: K.color }} aria-hidden />}
                {K.off}
              </button>
            );
          })}
        </div>
        {hood && counts.power + counts.water > 0 && (
          <p className="mt-2 text-[13px] text-ink-2">
            {counts.power > 0 && `${tOut.power}: ${tOut.neighbors(counts.power)}. `}
            {counts.water > 0 && `${tOut.water}: ${tOut.neighbors(counts.water)}.`}
          </p>
        )}

        <List title={tOut.inCity} items={[...active].sort(sortMine)} empty={tOut.nothingNow} hood={hood} />
        <List title={tOut.next} items={[...upcoming].sort(sortMine)} empty={tOut.nothingNext} hood={hood} />

        <p className="mt-8 pb-4 text-[13px] text-ink-3">{tOut.sources}</p>
      </div>
    </div>
  );
}

function List({ title, items, empty, hood }: { title: string; items: Outage[]; empty: string; hood: string }) {
  return (
    <section className="mt-10">
      <h2 className="text-[26px] font-bold tracking-tight">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-[15px] text-ink-2">{empty}</p>
      ) : (
        <ul className="stagger mt-3 divide-y divide-hair">
          {items.map((o) => (
            <OutageRow key={o.id} o={o} mine={!!hood && o.neighborhoods.includes(hood)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function OutageRow({ o, mine }: { o: Outage; mine: boolean }) {
  const K = KIND[o.type];
  const [src, url] = (o.source ?? "").split("|");
  // Daily bulletins (ВиК) have no hours: show "Днес" instead of 00:00.
  const wholeDay = !o.ends_at && hhmm(o.starts_at) === "00:00";
  return (
    <li className="py-4">
      <div className="flex items-center gap-2">
        <span className="caps flex items-center gap-1.5" style={{ color: K.color }}>
          <K.Icon size={15} aria-hidden /> {K.label}
        </span>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${o.planned ? "bg-fill text-ink-2" : "bg-[#ff453a]/20 text-[#ff6b61]"}`}
        >
          {o.planned ? tOut.planned : tOut.outage}
        </span>
        {mine && <span className="ml-auto rounded-full bg-accent px-2.5 py-0.5 text-[12px] font-semibold text-white">{tOut.yourHood}</span>}
      </div>
      <div className="mt-2 flex items-baseline gap-3">
        {wholeDay ? (
          <span className="num text-[34px]">{tOut.today}</span>
        ) : (
          <span className="num text-[34px]">
            {hhmm(o.starts_at)}
            {o.ends_at && <span className="text-ink-3"> – </span>}
            {o.ends_at && hhmm(o.ends_at)}
          </span>
        )}
        <span className="text-[14px] text-ink-2">
          {fmtDate(o.starts_at)}
          {o.ends_at && fmtDate(o.ends_at) !== fmtDate(o.starts_at) && ` – ${fmtDate(o.ends_at)}`}
        </span>
      </div>
      {o.neighborhoods.length > 0 && <p className="mt-1 text-[16px] font-medium">{o.neighborhoods.join(", ")}</p>}
      {o.description && <p className="mt-1 line-clamp-3 text-[14px] text-ink-2">{o.description}</p>}
      {src && (
        <p className="mt-1.5 flex items-center gap-1 text-[12px] text-ink-3">
          {tOut.source}: {SOURCE_LABEL[src] ?? src}
          {url && (
            <a href={url} target="_blank" rel="noreferrer" aria-label={`${tOut.source}: ${SOURCE_LABEL[src] ?? src}`} className="ml-1 inline-flex min-h-[32px] items-center gap-0.5 text-accent">
              <ExternalLink size={12} aria-hidden />
            </a>
          )}
        </p>
      )}
    </li>
  );
}
