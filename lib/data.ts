import "server-only";
import { hasSupabase, supabasePublic } from "./supabase/server";
import { MUNI } from "./config";
import { fetchPowerOutages, fetchWaterOutages, fetchWeatherWarnings } from "./liveSources";
import { RANKED_COLUMNS, type HistoryRow, type Outage, type RankedSignal } from "./types";

export type Loaded<T> = { data: T; error: null } | { data: null; error: "config" | "network" };

export async function loadSignals(): Promise<Loaded<RankedSignal[]>> {
  if (!hasSupabase()) return { data: null, error: "config" };
  const { data, error } = await supabasePublic()
    .from("signals_ranked")
    .select(RANKED_COLUMNS)
    .eq("municipality_id", MUNI)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) {
    console.error("loadSignals", error.message);
    return { data: null, error: "network" };
  }
  return { data: data as unknown as RankedSignal[], error: null };
}

export async function loadSignal(
  id: string,
): Promise<Loaded<{ signal: RankedSignal | null; history: HistoryRow[] }>> {
  if (!hasSupabase()) return { data: null, error: "config" };
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { data: { signal: null, history: [] }, error: null };
  const sb = supabasePublic();
  const [s, h] = await Promise.all([
    sb.from("signals_ranked").select(RANKED_COLUMNS).eq("id", id).maybeSingle(),
    sb.from("status_history").select("*").eq("signal_id", id).order("created_at"),
  ]);
  if (s.error) {
    console.error("loadSignal", s.error.message);
    return { data: null, error: "network" };
  }
  return {
    data: { signal: s.data as unknown as RankedSignal | null, history: (h.data ?? []) as HistoryRow[] },
    error: null,
  };
}

/** Active and upcoming outages: municipal ones from the DB + live ЕРП Север and ВиК Добрич feeds. */
export async function loadOutages(): Promise<Outage[]> {
  const db = async () => {
    if (!hasSupabase()) return [] as Outage[];
    const { data, error } = await supabasePublic()
      .from("outages")
      .select("*")
      .eq("municipality_id", MUNI)
      .or(`ends_at.is.null,ends_at.gte.${new Date().toISOString()}`)
      .order("starts_at");
    if (error) console.error("loadOutages", error.message);
    return (data ?? []) as Outage[];
  };
  const [own, power, water] = await Promise.all([db(), fetchPowerOutages(), fetchWaterOutages()]);
  const now = Date.now();
  // Seeded demo rows are hidden now that real feeds exist.
  return [...own.filter((o) => o.source !== "demo"), ...power, ...water]
    .filter((o) => !o.ends_at || new Date(o.ends_at).getTime() >= now)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

export { fetchWeatherWarnings };
