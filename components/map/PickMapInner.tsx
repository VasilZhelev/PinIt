"use client";
import { useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { config } from "@/lib/config";
import { tileUrl, TILE_ATTR } from "./tiles";

function Tracker({ onMove, center }: { onMove: (lat: number, lng: number) => void; center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    const c = map.getCenter();
    if (Math.abs(c.lat - center[0]) > 1e-6 || Math.abs(c.lng - center[1]) > 1e-6) {
      map.setView(center, Math.max(map.getZoom(), 17), { animate: true });
    }
  }, [center, map]);
  useMapEvents({
    moveend: () => {
      const c = map.getCenter();
      onMove(c.lat, c.lng);
    },
  });
  return null;
}

/** Map with a fixed pin in the center; the user moves the map under it. */
export default function PickMapInner({
  center,
  onMove,
}: {
  center: [number, number];
  onMove: (lat: number, lng: number) => void;
}) {
  const url = useMemo(() => tileUrl(), []);
  const [[s, w], [n, e]] = config.map.bounds;
  return (
    <div className="relative h-full w-full">
      <MapContainer
        center={center}
        zoom={17}
        minZoom={13}
        maxBounds={L.latLngBounds([s, w], [n, e])}
        maxBoundsViscosity={1}
        zoomControl={false}
        className="h-full w-full"
      >
        <TileLayer url={url} attribution={TILE_ATTR} subdomains="abcd" maxZoom={20} />
        <Tracker onMove={onMove} center={center} />
      </MapContainer>
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-[500] -translate-x-1/2 -translate-y-full">
        <svg width="44" height="56" viewBox="0 0 44 56" aria-hidden className="drop-shadow-lg">
          <path d="M22 2C11 2 2 10.7 2 21.6 2 36 22 54 22 54s20-18 20-32.4C42 10.7 33 2 22 2z" fill="var(--accent)" stroke="#fff" strokeWidth="3" />
          <circle cx="22" cy="21" r="7" fill="#fff" />
        </svg>
      </div>
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-[499] h-2 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/25 blur-[2px]" />
    </div>
  );
}
