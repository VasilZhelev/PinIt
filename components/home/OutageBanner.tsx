"use client";
import { useState } from "react";
import { ChevronRight, Faucet, Lightbulb, X } from "lucide-react";
import { tAddr, tOut } from "@/lib/strings.bg";
import type { AddressAlert } from "./useUtilities";

const hhmm = (d: string) => new Date(d).toLocaleTimeString("bg-BG", { hour: "2-digit", minute: "2-digit" });

/** Persistent alert over the other tabs while power/water is off at one of your addresses. */
export function OutageBanner({ alerts }: { alerts: AddressAlert[] }) {
  const [hidden, setHidden] = useState<string>("");
  const key = alerts.map((a) => `${a.outage.id}:${a.address.id}`).join(",");
  if (!alerts.length || hidden === key) return null;
  const { outage: o, address: a } = alerts[0];
  const Icon = o.type === "water" ? Faucet : Lightbulb;
  const kind = o.type === "water" ? tAddr.kindWater : tAddr.kindPower;
  return (
    <div role="alert" className="anim-tab pointer-events-none fixed inset-x-0 top-0 z-[1100] px-3 pt-safe">
      <div className="pointer-events-auto mx-auto mt-2 flex max-w-md items-center gap-1 rounded-[16px] bg-[#ff453a] text-white shadow-[0_10px_30px_rgba(255,69,58,0.4)]">
        <button onClick={() => (location.hash = "outages")} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3 text-left">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20">
            <Icon size={19} aria-hidden />
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[15px] font-bold">
              {tAddr.offTitle(kind, a.label)}
              {alerts.length > 1 && ` +${alerts.length - 1}`}
            </span>
            <span className="block truncate text-[12px] text-white/85">
              {a.neighborhood} · {o.ends_at ? tOut.outageUntil(hhmm(o.ends_at)) : tOut.unknownEnd}
            </span>
          </span>
          <ChevronRight size={18} className="shrink-0 opacity-80" aria-hidden />
        </button>
        <button onClick={() => setHidden(key)} aria-label="Затвори" className="flex h-11 w-11 shrink-0 items-center justify-center">
          <X size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}
