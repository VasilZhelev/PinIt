"use client";
import dynamic from "next/dynamic";
import { t } from "@/lib/strings.bg";

function MapLoading() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-card-2 text-[15px] text-ink-2">
      {t.mapLoading}
    </div>
  );
}

export const SignalsMap = dynamic(() => import("./SignalsMapInner"), { ssr: false, loading: MapLoading });
export const PickMap = dynamic(() => import("./PickMapInner"), { ssr: false, loading: MapLoading });
export type { MapSignal } from "./SignalsMapInner";
