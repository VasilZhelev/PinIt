"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { MUNI } from "@/lib/config";
import { RANKED_COLUMNS, type RankedSignal } from "@/lib/types";

/** Ranked signals kept fresh via Supabase Realtime (refetch on any change). */
export function useLiveSignals(initial: RankedSignal[], channel = "signals-live") {
  const [signals, setSignals] = useState(initial);
  const [error, setError] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refetch = useCallback(async () => {
    if (!supabaseConfigured()) return;
    const { data, error } = await getSupabase()
      .from("signals_ranked")
      .select(RANKED_COLUMNS)
      .eq("municipality_id", MUNI)
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) {
      setError(true);
      return;
    }
    setError(false);
    setSignals(data as unknown as RankedSignal[]);
  }, []);

  useEffect(() => {
    if (!supabaseConfigured()) return;
    const sb = getSupabase();
    const ch = sb
      .channel(channel)
      .on("postgres_changes", { event: "*", schema: "public", table: "signals" }, () => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(refetch, 250);
      })
      .subscribe();
    const onFocus = () => document.visibilityState === "visible" && refetch();
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      sb.removeChannel(ch);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [channel, refetch]);

  return { signals, setSignals, refetch, error };
}
