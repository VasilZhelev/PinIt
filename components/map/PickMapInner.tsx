"use client";
import { useEffect, useRef } from "react";
import { config } from "@/lib/config";
import { BasemapToggle, MapError, useMaplibre } from "./useMaplibre";

/** Map with a fixed pin in the center; the user moves the map under it. */
export default function PickMapInner({
  center,
  onMove,
  toggleClassName,
}: {
  center: [number, number];
  onMove: (lat: number, lng: number) => void;
  toggleClassName?: string;
}) {
  const [[s, w], [n, e]] = config.map.bounds;
  const { ref, map, mode, toggle, failed } = useMaplibre({
    center: [center[1], center[0]],
    zoom: 17,
    minZoom: 13,
    maxZoom: 19,
    maxBounds: [
      [w, s],
      [e, n],
    ],
  });

  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  useEffect(() => {
    if (!map) return;
    const h = () => {
      const c = map.getCenter();
      onMoveRef.current(c.lat, c.lng);
    };
    map.on("moveend", h);
    return () => {
      map.off("moveend", h);
    };
  }, [map]);

  const [lat, lng] = center;
  useEffect(() => {
    if (!map) return;
    const c = map.getCenter();
    if (Math.abs(c.lat - lat) > 1e-6 || Math.abs(c.lng - lng) > 1e-6) {
      map.easeTo({ center: [lng, lat], zoom: Math.max(map.getZoom(), 17), duration: 500 });
    }
  }, [map, lat, lng]);

  return (
    <div className="relative h-full w-full">
      <div ref={ref} className="h-full w-full" />
      <BasemapToggle mode={mode} onToggle={toggle} className={toggleClassName} />
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-full">
        <svg width="44" height="56" viewBox="0 0 44 56" aria-hidden className="drop-shadow-lg">
          <path d="M22 2C11 2 2 10.7 2 21.6 2 36 22 54 22 54s20-18 20-32.4C42 10.7 33 2 22 2z" fill="var(--accent)" stroke="#fff" strokeWidth="3" />
          <circle cx="22" cy="21" r="7" fill="#fff" />
        </svg>
      </div>
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-[499] h-2 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/25 blur-[2px]" />
      {failed && <MapError />}
    </div>
  );
}
