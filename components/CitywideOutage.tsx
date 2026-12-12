"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Faucet, X } from "lucide-react";
import { MUNI } from "@/lib/config";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { CITY_SIM } from "@/lib/outages";
import { systemNotify } from "@/lib/notify";
import { tAddr, tOut } from "@/lib/strings.bg";
import { useToast } from "@/components/Toast";
import type { Outage } from "@/lib/types";

/** Short interval on top of Realtime: a phone that missed the event still catches up in seconds. */
const POLL_MS = 4000;
const hhmm = (d: string) => new Date(d).toLocaleTimeString("bg-BG", { hour: "2-digit", minute: "2-digit" });

/** City-wide demo outage started from the admin panel: shown to every signed-in resident, address or not. */
export function CitywideOutage() {
  const toast = useToast();
  const path = usePathname();
  const [outage, setOutage] = useState<Outage | null>(null);
  const [hidden, setHidden] = useState("");

  useEffect(() => {
    if (!supabaseConfigured()) return;
    const sb = getSupabase();
    let shown: string | null = null;
    let alive = true;

    const check = async () => {
      const { data, error } = await sb
        .from("outages")
        .select("*")
        .eq("municipality_id", MUNI)
        .eq("source", CITY_SIM)
        .gt("ends_at", new Date().toISOString())
        .limit(1);
      // A failed request says nothing about the water: keep what is on screen.
      if (!alive || error) return;
      const next = (data?.[0] as Outage | undefined) ?? null;
      setOutage(next);
      const prev = shown;
      shown = next?.id ?? null;
      if (next && next.id !== prev) {
        systemNotify(tAddr.cityOffTitle, tAddr.cityDemo, next.id);
        navigator.vibrate?.([120, 60, 120]);
      } else if (!next && prev) {
        systemNotify(tAddr.cityBackTitle, tAddr.backBody, prev);
        toast({ text: tAddr.cityBackTitle, tone: "ok" });
      }
    };

    check();
    const iv = setInterval(check, POLL_MS);
    const ch = sb
      .channel("outages-city")
      .on("postgres_changes", { event: "*", schema: "public", table: "outages" }, () => check())
      .subscribe();
    document.addEventListener("visibilitychange", check);
    return () => {
      alive = false;
      clearInterval(iv);
      document.removeEventListener("visibilitychange", check);
      sb.removeChannel(ch);
    };
  }, [toast]);

  if (!outage || hidden === outage.id || path.startsWith("/admin")) return null;

  return (
    <div role="alert" className="anim-tab pointer-events-none fixed inset-x-0 top-0 z-[2000] px-3 pt-safe">
      <div className="pointer-events-auto mx-auto mt-2 flex max-w-md items-center gap-3 rounded-[16px] bg-[#ff453a] py-3 pl-3 pr-1 text-white">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
          <Faucet size={21} aria-hidden />
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[17px] font-bold">{tAddr.cityOffTitle}</p>
          {outage.ends_at && <p className="mt-0.5 text-[13px]">{tOut.outageUntil(hhmm(outage.ends_at))}</p>}
          <p className="mt-0.5 text-[12px] text-white/85">{tAddr.cityDemo}</p>
        </div>
        <button onClick={() => setHidden(outage.id)} aria-label={tAddr.close} className="flex h-11 w-11 shrink-0 items-center justify-center">
          <X size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}
