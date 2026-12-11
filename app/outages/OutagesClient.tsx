"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Droplets, Loader2, Zap } from "lucide-react";
import { config, MUNI } from "@/lib/config";
import { fmtDateTime, t, tOut } from "@/lib/strings.bg";
import { getReporterToken } from "@/lib/reporter";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { useToast } from "@/components/Toast";
import { isActive, isRelevant } from "@/lib/outages";
import type { Outage } from "@/lib/types";

const HOOD_KEY = "pinit_hood";
const SENT_KEY = "pinit_outage_sent";
type Kind = "power" | "water";
const nowMs = () => Date.now();

function TypeIcon({ type, size = 20 }: { type: Kind; size?: number }) {
  return type === "power" ? (
    <Zap size={size} aria-hidden style={{ color: "var(--s-in_progress)" }} />
  ) : (
    <Droplets size={size} aria-hidden style={{ color: "var(--accent)" }} />
  );
}

export default function OutagesClient({ initial, loadError }: { initial: Outage[]; loadError: boolean }) {
  const toast = useToast();
  const [outages, setOutages] = useState(initial);
  const [hood, setHood] = useState("");
  const [busy, setBusy] = useState<Kind | null>(null);
  const [counts, setCounts] = useState<Record<Kind, number>>({ power: 0, water: 0 });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read localStorage after hydration
    setHood(localStorage.getItem(HOOD_KEY) ?? "");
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
    if (!hood) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on neighborhood change
    loadCounts(hood);
  }, [hood, loadCounts]);

  useEffect(() => {
    if (!supabaseConfigured()) return;
    const sb = getSupabase();
    const ch = sb
      .channel("outages-live")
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

  const relevant = useMemo(
    () => outages.filter((o) => isRelevant(o) && (!hood || o.neighborhoods.includes(hood))),
    [outages, hood],
  );
  const current = relevant.filter((o) => isActive(o));
  const upcoming = relevant.filter((o) => !isActive(o));

  async function report(type: Kind) {
    if (!hood) {
      toast({ text: tOut.pickHoodFirst, tone: "error" });
      return;
    }
    const sent = JSON.parse(localStorage.getItem(SENT_KEY) || "{}") as Record<string, number>;
    const key = `${type}:${hood}`;
    if (sent[key] && nowMs() - sent[key] < 30 * 60000) {
      toast({ text: tOut.alreadyReported });
      return;
    }
    setBusy(type);
    const { error } = await getSupabase().from("outage_reports").insert({
      municipality_id: MUNI,
      type,
      neighborhood: hood,
      reporter_token: getReporterToken(),
    });
    setBusy(null);
    if (error) {
      toast({ text: t.offline, tone: "error" });
      return;
    }
    sent[key] = nowMs();
    localStorage.setItem(SENT_KEY, JSON.stringify(sent));
    toast({ text: current.some((o) => o.type === type) ? tOut.known : tOut.reportThanks, tone: "ok" });
    loadCounts(hood);
  }

  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-4 pb-safe">
      <header className="flex items-center pt-safe">
        <Link href="/" className="-ml-2 flex min-h-[44px] items-center gap-0.5 pr-2 text-[17px] text-accent">
          <ChevronLeft size={28} aria-hidden /> {t.successHome}
        </Link>
      </header>
      <h1 className="mt-1 text-[32px] font-bold leading-tight">{tOut.title}</h1>
      <p className="mt-1 text-[17px] text-ink-2">{tOut.subtitle}</p>

      <label htmlFor="hood" className="mt-5 block text-[15px] font-medium text-ink-2">
        {tOut.hoodLabel}
      </label>
      <select id="hood" className="field mt-1.5 bg-card" value={hood} onChange={(e) => pick(e.target.value)}>
        <option value="">{tOut.chooseHood}</option>
        {config.neighborhoods.map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        {(["power", "water"] as const).map((k) => (
          <button
            key={k}
            onClick={() => report(k)}
            disabled={busy !== null || !hood}
            className="flex min-h-[92px] flex-col items-start justify-between rounded-2xl bg-card p-3.5 text-left disabled:opacity-40"
          >
            {busy === k ? <Loader2 size={24} className="spin" aria-hidden /> : <TypeIcon type={k} size={24} />}
            <span className="text-[17px] font-semibold">{k === "power" ? tOut.noPower : tOut.noWater}</span>
          </button>
        ))}
      </div>
      {hood && (counts.power > 0 || counts.water > 0) && (
        <p className="mt-2 text-[14px] text-ink-2">
          {counts.power > 0 && `${tOut.power}: ${tOut.neighbors(counts.power)}. `}
          {counts.water > 0 && `${tOut.water}: ${tOut.neighbors(counts.water)}.`}
        </p>
      )}

      {loadError && <p className="mt-6 rounded-2xl bg-card p-4 text-[15px] text-danger">{t.offline}</p>}

      <Section title={tOut.current} items={current} />
      <Section title={tOut.upcoming} items={upcoming} />
      {!loadError && relevant.length === 0 && (
        <p className="mt-8 rounded-2xl bg-card p-5 text-center text-[15px] text-ink-2">{hood ? tOut.none : tOut.noneAll}</p>
      )}
      <div className="h-8" />
    </main>
  );
}

function Section({ title, items }: { title: string; items: Outage[] }) {
  if (!items.length) return null;
  return (
    <section className="mt-7">
      <h2 className="mb-2 text-[20px] font-semibold">{title}</h2>
      <ul className="space-y-2.5">
        {items.map((o) => (
          <li key={o.id} className="rounded-2xl bg-card p-4">
            <div className="flex items-center gap-2">
              <TypeIcon type={o.type} />
              <span className="text-[17px] font-semibold">{o.type === "power" ? tOut.power : tOut.water}</span>
              <span
                className="ml-auto rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
                style={
                  o.planned
                    ? { background: "var(--fill)", color: "var(--ink-2)" }
                    : { background: "color-mix(in srgb, var(--danger) 14%, transparent)", color: "var(--danger)" }
                }
              >
                {o.planned ? tOut.planned : tOut.outage}
              </span>
            </div>
            <p className="mt-2 text-[15px]">{o.ends_at ? tOut.restoreBy(fmtDateTime(o.ends_at)) : tOut.unknownEnd}</p>
            <p className="mt-0.5 text-[13px] text-ink-2">
              {tOut.from(fmtDateTime(o.starts_at))}. {o.neighborhoods.join(", ")}
            </p>
            {o.description && <p className="mt-2 text-[15px] text-ink-2">{o.description}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
