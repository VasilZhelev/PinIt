"use client";
import { useEffect, useRef, useState } from "react";
import { Map as MLMap, setWorkerUrl, type MapOptions } from "maplibre-gl";
import { Layers, Satellite } from "lucide-react";
import { t } from "@/lib/strings.bg";
import { basemapStyle, ESRI_ATTR, hasArcgis, loadMode, saveMode, type BasemapMode } from "./tiles";

/** Whether there is a second basemap to switch to (needs the ArcGIS key). */
export const hasBasemapChoice = hasArcgis;

// Worker is copied to /public by scripts/copy-maplibre-worker.mjs.
setWorkerUrl("/maplibre-gl-worker.mjs");

type Opts = Omit<MapOptions, "container" | "style">;

/** Creates a MapLibre map in the returned container ref; handles resize, basemap mode and cleanup. */
export function useMaplibre(opts: Opts) {
  const ref = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MLMap | null>(null);
  const [mode, setMode] = useState<BasemapMode>("satellite");
  const [failed, setFailed] = useState(false);
  const optsRef = useRef(opts);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const initial = loadMode();
    setMode(initial);
    const m = new MLMap({
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      maxPitch: 0,
      ...optsRef.current,
      container: el,
      style: basemapStyle(initial),
      attributionControl: { compact: true, customAttribution: ESRI_ATTR },
    });
    m.touchZoomRotate.disableRotation();
    // A style/auth failure leaves no basemap at all — show the error state. Single tile errors are ignored.
    m.on("error", () => {
      let layers = 0;
      try {
        layers = m.getStyle()?.layers?.length ?? 0;
      } catch {}
      if (!layers) setFailed(true);
    });
    m.on("styledata", () => setFailed(false));
    // Start with the compact attribution collapsed ("i" button); long Esri credits cover small maps.
    const collapse = () => el.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
    m.once("load", collapse);
    m.once("idle", collapse);
    const ro = new ResizeObserver(() => m.resize());
    ro.observe(el);
    setMap(m);
    return () => {
      ro.disconnect();
      m.remove();
      setMap(null);
    };
  }, []);

  const toggle = () => {
    const next: BasemapMode = mode === "satellite" ? "streets" : "satellite";
    setMode(next);
    saveMode(next);
    map?.setStyle(basemapStyle(next));
  };

  return { ref, map, mode, toggle, failed };
}

export function BasemapToggle({
  mode,
  onToggle,
  className = "right-3 top-3",
  inline = false,
}: {
  mode: BasemapMode;
  onToggle: () => void;
  className?: string;
  /** Rendered inside a positioned group instead of positioning itself. */
  inline?: boolean;
}) {
  if (!hasArcgis) return null;
  const label = mode === "satellite" ? t.mapStreets : t.mapSatellite;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      title={label}
      className={
        inline
          ? "flex h-12 w-12 items-center justify-center rounded-full text-white"
          : `absolute z-[998] flex h-11 w-11 items-center justify-center rounded-full bg-glass text-accent shadow-float backdrop-blur-xl ${className}`
      }
    >
      {mode === "satellite" ? <Layers size={inline ? 22 : 20} aria-hidden /> : <Satellite size={inline ? 22 : 20} aria-hidden />}
    </button>
  );
}

export function MapError() {
  return (
    <div className="absolute inset-0 z-[997] flex items-center justify-center bg-card-2 px-6 text-center text-[15px] text-ink-2">
      {t.mapError}
    </div>
  );
}
