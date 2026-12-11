"use client";
import { useEffect, useRef } from "react";
import { Marker, NavigationControl } from "maplibre-gl";
import { config } from "@/lib/config";
import type { RankedSignal } from "@/lib/types";
import { t } from "@/lib/strings.bg";
import { BasemapToggle, MapError, useMaplibre } from "./useMaplibre";

export type MapSignal = Pick<RankedSignal, "id" | "lat" | "lng" | "status" | "source"> & {
  overdue?: boolean;
};

function pinElement(s: MapSignal, selected: boolean, onClick?: () => void) {
  const color =
    s.overdue && s.status !== "fixed" && s.status !== "confirmed" ? "var(--s-reopened)" : `var(--s-${s.status})`;
  const size = selected ? 38 : 30;
  const cls = ["pin", selected && "pin-sel", s.overdue && "pin-overdue", s.source === "camera" && "pin-camera"]
    .filter(Boolean)
    .join(" ");
  const el = document.createElement("div");
  el.className = "pin-icon";
  el.style.width = el.style.height = `${size}px`;
  el.style.zIndex = selected ? "2" : "1";
  if (s.status === "confirmed" && !selected) el.style.opacity = "0.5";
  el.innerHTML = `<div class="${cls}" style="background:${color}"></div>`;
  if (onClick) {
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", t.details);
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      onClick();
    });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick();
      }
    });
  }
  return { el, size };
}

export default function SignalsMapInner({
  signals,
  selectedId,
  onSelect,
  flyTo,
  zoomControl = false,
  toggleClassName,
  pitch = 0,
}: {
  signals: MapSignal[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  flyTo?: [number, number] | null;
  zoomControl?: boolean;
  toggleClassName?: string;
  /** Tilt in degrees (0 = flat). Tilted maps let the user tilt too. */
  pitch?: number;
}) {
  const [[s, w], [n, e]] = config.map.bounds;
  const { ref, map, mode, toggle, failed } = useMaplibre({
    center: [config.map.center[1], config.map.center[0]],
    zoom: config.map.zoom,
    minZoom: 12,
    maxZoom: 19,
    pitch,
    maxPitch: pitch ? 60 : 0,
    touchPitch: pitch > 0,
    maxBounds: [
      [w - 0.05, s - 0.03],
      [e + 0.05, n + 0.03],
    ],
  });

  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // Markers are DOM elements, so they survive basemap style switches.
  useEffect(() => {
    if (!map) return;
    const markers = signals.map((sig) => {
      const selected = sig.id === selectedId;
      const { el, size } = pinElement(sig, selected, onSelectRef.current ? () => onSelectRef.current?.(sig.id) : undefined);
      return new Marker({ element: el, anchor: "bottom", offset: [0, -size * 0.2] })
        .setLngLat([sig.lng, sig.lat])
        .addTo(map);
    });
    return () => markers.forEach((m) => m.remove());
  }, [map, signals, selectedId]);

  useEffect(() => {
    if (!map || !zoomControl) return;
    const ctl = new NavigationControl({ showCompass: false });
    map.addControl(ctl, "bottom-right");
    return () => {
      map.removeControl(ctl);
    };
  }, [map, zoomControl]);

  const fLat = flyTo?.[0];
  const fLng = flyTo?.[1];
  useEffect(() => {
    if (!map || fLat == null || fLng == null) return;
    map.flyTo({ center: [fLng, fLat], zoom: Math.max(map.getZoom(), 16), duration: 500 });
  }, [map, fLat, fLng]);

  return (
    <div className="relative h-full w-full">
      <div ref={ref} className="h-full w-full" />
      <BasemapToggle mode={mode} onToggle={toggle} className={toggleClassName} />
      {failed && <MapError />}
    </div>
  );
}
