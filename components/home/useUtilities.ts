"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MUNI } from "@/lib/config";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { CITY_SIM, isActive } from "@/lib/outages";
import { systemNotify } from "@/lib/notify";
import { tAddr } from "@/lib/strings.bg";
import { useToast } from "@/components/Toast";
import type { Address, Outage } from "@/lib/types";

const FEEDS = ["erp-sever", "energo-pro", "vik-dobrich"];
const isFeed = (o: Outage) => FEEDS.includes((o.source ?? "").split("|")[0]);
const SEEN_KEY = "pinit_util_alerts";

/** Outages kept live: DB rows via Realtime, live-feed rows (ЕРП/ВиК) from the server render. */
export function useLiveOutages(initial: Outage[]) {
  const [db, setDb] = useState(() => initial.filter((o) => !isFeed(o)));
  const feed = useMemo(() => initial.filter(isFeed), [initial]);

  const refetch = useCallback(async () => {
    if (!supabaseConfigured()) return;
    const { data } = await getSupabase()
      .from("outages")
      .select("*")
      .eq("municipality_id", MUNI)
      .or(`ends_at.is.null,ends_at.gte.${new Date().toISOString()}`)
      .order("starts_at");
    if (data) setDb((data as Outage[]).filter((o) => o.source !== "demo"));
  }, []);

  useEffect(() => {
    if (!supabaseConfigured()) return;
    const sb = getSupabase();
    const ch = sb
      .channel("outages-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "outages" }, () => refetch())
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [refetch]);

  /** Apply a row we just wrote ourselves, so the UI never waits on Realtime. */
  const upsert = useCallback((o: Outage) => {
    setDb((cur) => [...cur.filter((x) => x.id !== o.id), o].sort((a, b) => a.starts_at.localeCompare(b.starts_at)));
  }, []);

  const outages = useMemo(() => [...db, ...feed].sort((a, b) => a.starts_at.localeCompare(b.starts_at)), [db, feed]);
  return { outages, upsert };
}

export type AddressAlert = { outage: Outage; address: Address };

const hhmm = (d: string) => new Date(d).toLocaleTimeString("bg-BG", { hour: "2-digit", minute: "2-digit" });

/** Active outages hitting the user's addresses; notifies (toast + system notification) when one starts or ends. */
export function useAddressAlerts(outages: Outage[], addresses: Address[]) {
  const toast = useToast();
  const [now, setNow] = useState(() => Date.now());
  const first = useRef(true);

  // Planned outages start/end by the clock, not by a DB event.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(id);
  }, []);

  const alerts = useMemo<AddressAlert[]>(() => {
    const out: AddressAlert[] = [];
    for (const o of outages) {
      if (!isActive(o, now)) continue;
      for (const a of addresses) if (o.neighborhoods.includes(a.neighborhood)) out.push({ outage: o, address: a });
    }
    return out;
  }, [outages, addresses, now]);

  useEffect(() => {
    if (!addresses.length) return;
    let seen: Record<string, { type: Outage["type"]; label: string }> = {};
    try {
      seen = JSON.parse(localStorage.getItem(SEEN_KEY) || "{}");
    } catch {
      /* ignore */
    }
    const activeKeys = new Set<string>();
    for (const { outage: o, address: a } of alerts) {
      if (o.source === CITY_SIM) continue; // announced once by CitywideOutage
      const key = `${o.id}:${a.id}`;
      activeKeys.add(key);
      if (seen[key]) continue;
      seen[key] = { type: o.type, label: a.label };
      const kind = o.type === "water" ? tAddr.kindWater : tAddr.kindPower;
      const title = tAddr.offTitle(kind, a.label);
      const body = tAddr.offBody(a.neighborhood, o.ends_at ? hhmm(o.ends_at) : null);
      systemNotify(title, body, key);
      toast({ text: title, tone: "error" });
    }
    // Skip "restored" on the very first pass: the feed rows may still be loading.
    if (!first.current) {
      for (const [key, v] of Object.entries(seen)) {
        if (activeKeys.has(key)) continue;
        delete seen[key];
        const title = v.type === "water" ? tAddr.backTitleWater(v.label) : tAddr.backTitlePower(v.label);
        systemNotify(title, tAddr.backBody, key);
        toast({ text: title, tone: "ok" });
      }
    }
    first.current = false;
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
    } catch {
      /* ignore */
    }
  }, [alerts, addresses.length, toast]);

  return alerts;
}
