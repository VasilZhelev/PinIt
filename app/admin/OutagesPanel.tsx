"use client";
import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Faucet, Lightbulb, Loader2 } from "lucide-react";
import { config, MUNI } from "@/lib/config";
import { fmtDateTime, fmtAgo, tAddr, tOut } from "@/lib/strings.bg";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { useToast } from "@/components/Toast";
import { CITY_SIM, isRelevant } from "@/lib/outages";
import type { Outage, OutageAlert } from "@/lib/types";
import { createOutage, deleteOutage, endOutage, loadAlerts, stopWaterEverywhere } from "./outageActions";

type Kind = "power" | "water";

function localInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function Icon({ type }: { type: Kind }) {
  return type === "power" ? (
    <Lightbulb size={18} aria-hidden style={{ color: "var(--s-in_progress)" }} />
  ) : (
    <Faucet size={18} aria-hidden style={{ color: "var(--accent)" }} />
  );
}

export default function OutagesPanel({ onAlerts }: { onAlerts?: (n: number) => void }) {
  const toast = useToast();
  const [outages, setOutages] = useState<Outage[] | null>(null);
  const [alerts, setAlerts] = useState<OutageAlert[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [type, setType] = useState<Kind>("power");
  const [hoods, setHoods] = useState<string[]>([]);
  const [starts, setStarts] = useState(() => localInput(new Date()));
  const [ends, setEnds] = useState("");
  const [desc, setDesc] = useState("");
  const [formErr, setFormErr] = useState(false);

  const refresh = useCallback(async () => {
    const [o, a] = await Promise.all([
      supabaseConfigured()
        ? getSupabase().from("outages").select("*").eq("municipality_id", MUNI).order("starts_at")
        : Promise.resolve({ data: [] }),
      loadAlerts(),
    ]);
    setOutages(((o.data ?? []) as Outage[]).filter((x) => isRelevant(x)));
    setAlerts(a);
    onAlerts?.(a.length);
  }, [onAlerts]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch + polling
    refresh();
    const iv = setInterval(refresh, 20000);
    if (!supabaseConfigured()) return () => clearInterval(iv);
    const sb = getSupabase();
    const ch = sb
      .channel("admin-outages")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "outage_reports" }, () => refresh())
      .subscribe();
    return () => {
      clearInterval(iv);
      sb.removeChannel(ch);
    };
  }, [refresh]);

  async function save() {
    if (!hoods.length || !starts) {
      setFormErr(true);
      return;
    }
    setBusy("save");
    const res = await createOutage({
      type,
      neighborhoods: hoods,
      startsAt: new Date(starts).toISOString(),
      endsAt: ends ? new Date(ends).toISOString() : null,
      description: desc,
      planned: new Date(starts).getTime() > Date.now() - 5 * 60000,
    });
    setBusy(null);
    if (!res.ok) {
      toast({ text: res.error === "input" ? tOut.required : "Не успяхме да запазим.", tone: "error" });
      return;
    }
    toast({ text: tOut.save, tone: "ok" });
    setHoods([]);
    setDesc("");
    setEnds("");
    setFormErr(false);
    refresh();
  }

  async function fromAlert(a: OutageAlert) {
    setBusy(`alert-${a.type}-${a.neighborhood}`);
    const res = await createOutage({
      type: a.type,
      neighborhoods: [a.neighborhood],
      startsAt: new Date().toISOString(),
      endsAt: null,
      description: "",
      planned: false,
      source: "auto",
    });
    setBusy(null);
    if (!res.ok) toast({ text: "Не успяхме да запазим.", tone: "error" });
    refresh();
  }

  async function act(id: string, fn: (id: string) => Promise<{ ok: boolean }>) {
    setBusy(id);
    const res = await fn(id);
    setBusy(null);
    if (!res.ok) toast({ text: "Не успяхме.", tone: "error" });
    refresh();
  }

  const citySim = outages?.find((o) => o.source === CITY_SIM);

  async function toggleCity() {
    setBusy("city");
    const res = citySim ? await endOutage(citySim.id) : await stopWaterEverywhere();
    setBusy(null);
    if (!res.ok) toast({ text: "Не успяхме.", tone: "error" });
    refresh();
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3">
      <section className="mb-4 rounded-2xl bg-card p-3">
        <h2 className="text-[15px] font-semibold">{tAddr.cityTitle}</h2>
        <p className="mt-0.5 text-[13px] text-ink-2">{tAddr.cityText}</p>
        <button
          className={`btn mt-3 w-full ${citySim ? "btn-primary" : "btn-danger"}`}
          disabled={!!busy || outages === null}
          onClick={toggleCity}
        >
          {busy === "city" ? <Loader2 size={18} className="spin" aria-hidden /> : <Faucet size={18} aria-hidden />}
          {citySim ? tAddr.cityRestore : tAddr.cityStop}
        </button>
      </section>

      {alerts.length > 0 && (
        <section className="mb-4 rounded-2xl p-3" style={{ background: "color-mix(in srgb, var(--danger) 12%, var(--card))" }}>
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-danger">
            <AlertTriangle size={18} aria-hidden /> {tOut.alerts}
          </h2>
          <ul className="mt-2 space-y-2">
            {alerts.map((a) => (
              <li key={`${a.type}-${a.neighborhood}`} className="flex items-center gap-2">
                <Icon type={a.type} />
                <span className="flex-1 text-[15px]">
                  {tOut.alertLine(Number(a.reports), a.type === "power" ? "ток" : "вода", a.neighborhood)}
                  <span className="block text-[12px] text-ink-2">{fmtAgo(a.last_at)}</span>
                </span>
                <button className="btn btn-sm btn-danger" disabled={!!busy} onClick={() => fromAlert(a)}>
                  {busy === `alert-${a.type}-${a.neighborhood}` ? <Loader2 size={16} className="spin" aria-hidden /> : tOut.createFromAlert}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl bg-card p-3">
        <h2 className="text-[15px] font-semibold">{tOut.activeList}</h2>
        {outages === null ? (
          <p className="mt-2 text-[14px] text-ink-2">…</p>
        ) : outages.length === 0 ? (
          <p className="mt-2 text-[14px] text-ink-2">{tOut.empty}</p>
        ) : (
          <ul className="mt-2 divide-y divide-hair">
            {outages.map((o) => (
              <li key={o.id} className="flex items-start gap-2 py-2.5">
                <span className="mt-0.5">
                  <Icon type={o.type} />
                </span>
                <div className="min-w-0 flex-1 text-[14px]">
                  <div className="font-semibold">
                    {o.source === CITY_SIM ? tAddr.cityWhole : o.neighborhoods.join(", ")}{" "}
                    <span className="font-normal text-ink-2">({o.planned ? tOut.planned : tOut.outage})</span>
                  </div>
                  <div className="text-ink-2">
                    {fmtDateTime(o.starts_at)} – {o.ends_at ? fmtDateTime(o.ends_at) : "?"}
                  </div>
                  {o.description && <div className="text-ink-2">{o.description}</div>}
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <button className="btn btn-sm btn-tinted min-h-[36px]" disabled={!!busy} onClick={() => act(o.id, endOutage)}>
                    {tOut.end}
                  </button>
                  <button className="min-h-[32px] text-[13px] text-danger" disabled={!!busy} onClick={() => act(o.id, deleteOutage)}>
                    {tOut.remove}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-4 rounded-2xl bg-card p-3">
        <h2 className="text-[15px] font-semibold">{tOut.add}</h2>
        <div className="mt-2 flex rounded-xl bg-fill p-1" role="radiogroup" aria-label={tOut.type}>
          {(["power", "water"] as const).map((k) => (
            <button
              key={k}
              role="radio"
              aria-checked={type === k}
              onClick={() => setType(k)}
              className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg text-[15px] font-medium ${type === k ? "bg-card shadow-sm" : "text-ink-2"}`}
            >
              <Icon type={k} /> {k === "power" ? tOut.power : tOut.water}
            </button>
          ))}
        </div>
        <div className="mt-3 text-[13px] font-medium text-ink-2">{tOut.hoods}</div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {config.neighborhoods.map((n) => {
            const on = hoods.includes(n);
            return (
              <button
                key={n}
                onClick={() => setHoods((h) => (on ? h.filter((x) => x !== n) : [...h, n]))}
                aria-pressed={on}
                className="min-h-[36px] rounded-full px-3 text-[14px] font-medium"
                style={on ? { background: "var(--accent)", color: "#fff" } : { background: "var(--fill)" }}
              >
                {n}
              </button>
            );
          })}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="text-[13px] font-medium text-ink-2">
            {tOut.starts}
            <input type="datetime-local" className="field mt-1 text-[15px]" value={starts} onChange={(e) => setStarts(e.target.value)} />
          </label>
          <label className="text-[13px] font-medium text-ink-2">
            {tOut.ends}
            <input type="datetime-local" className="field mt-1 text-[15px]" value={ends} onChange={(e) => setEnds(e.target.value)} />
          </label>
        </div>
        <input className="field mt-2 text-[15px]" placeholder={tOut.description} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={500} />
        {formErr && <p className="mt-2 text-[14px] text-danger">{tOut.required}</p>}
        <button className="btn btn-primary mt-3 w-full" disabled={busy === "save"} onClick={save}>
          {busy === "save" ? <Loader2 size={18} className="spin" aria-hidden /> : tOut.save}
        </button>
      </section>
    </div>
  );
}
