"use client";
import { useEffect, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Marker, NavigationControl } from "maplibre-gl";
import { config, getCategory } from "@/lib/config";
import { CategoryIcon } from "@/components/CategoryIcon";
import type { RankedSignal } from "@/lib/types";
import { t } from "@/lib/strings.bg";
import { BasemapToggle, hasBasemapChoice, MapError, useMaplibre } from "./useMaplibre";

export type MapSignal = Pick<RankedSignal, "id" | "lat" | "lng" | "status" | "source" | "category_id"> & {
  overdue?: boolean;
};

// Category icon SVG markup, rendered once per icon+size and reused by every marker.
const iconCache = new Map<string, string>();
function iconSvg(name: string | undefined, size: number): string {
  const key = `${name}|${size}`;
  const hit = iconCache.get(key);
  if (hit != null) return hit;
  const html = renderToStaticMarkup(<CategoryIcon name={name} size={size} />);
  iconCache.set(key, html);
  return html;
}

const PIN_TAIL = 7;

// Signals already shown on a map in this page; only new ones get the drop-in animation.
const seenPins = new Set<string>();

function pinElement(s: MapSignal, selected: boolean, onClick?: () => void) {
  const color =
    s.overdue && s.status !== "fixed" && s.status !== "confirmed" ? "var(--s-reopened)" : `var(--s-${s.status})`;
  const size = selected ? 40 : 32;
  const isNew = !seenPins.has(s.id);
  seenPins.add(s.id);
  const cls = ["pin", isNew && "pin-enter", selected && "pin-sel", s.overdue && "pin-overdue", s.source === "camera" && "pin-camera"]
    .filter(Boolean)
    .join(" ");
  const el = document.createElement("div");
  el.className = "pin-icon";
  el.style.width = el.style.height = `${size}px`;
  el.style.zIndex = selected ? "2" : "1";
  if (s.status === "confirmed" && !selected) el.style.opacity = "0.5";
  const icon = iconSvg(getCategory(s.category_id)?.icon, selected ? 20 : 16);
  el.innerHTML = `<div class="${cls}" style="background:${color}">${icon}</div>`;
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
  return { el };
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

  // Tilted maps get a 3D ⇄ 2D switch next to the basemap button.
  const [is3d, setIs3d] = useState(pitch > 0);
  const toggle3d = () => {
    if (!map) return;
    const next = !is3d;
    setIs3d(next);
    map.easeTo({ pitch: next ? pitch : 0, bearing: next ? map.getBearing() : 0, duration: 600 });
  };

  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // Markers are DOM elements, so they survive basemap style switches.
  useEffect(() => {
    if (!map) return;
    const markers = signals.map((sig) => {
      const selected = sig.id === selectedId;
      const { el } = pinElement(sig, selected, onSelectRef.current ? () => onSelectRef.current?.(sig.id) : undefined);
      return new Marker({ element: el, anchor: "bottom", offset: [0, -PIN_TAIL] })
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
      // On unmount the map itself may already be destroyed (useMaplibre cleans up first).
      try {
        map.removeControl(ctl);
      } catch {
        /* map already removed */
      }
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
      {pitch > 0 ? (
        // Same glass pill as the profile/inbox rail above it, so the top-right reads as one control column.
        <div className={`glass-night absolute z-[998] flex flex-col items-center rounded-full p-1 ${toggleClassName ?? "right-3 top-3"}`}>
          <button
            type="button"
            onClick={toggle3d}
            aria-label={is3d ? t.map2d : t.map3d}
            title={is3d ? t.map2d : t.map3d}
            aria-pressed={!is3d}
            className="flex h-12 w-12 items-center justify-center rounded-full text-[15px] font-bold tracking-tight text-white"
          >
            {is3d ? "2D" : "3D"}
          </button>
          {hasBasemapChoice && (
            <>
              <span className="my-0.5 h-px w-7 bg-white/15" aria-hidden />
              <BasemapToggle mode={mode} onToggle={toggle} inline />
            </>
          )}
        </div>
      ) : (
        <BasemapToggle mode={mode} onToggle={toggle} className={toggleClassName} />
      )}
      {failed && <MapError />}
    </div>
  );
}
