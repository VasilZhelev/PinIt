"use client";
import { useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, ZoomControl } from "react-leaflet";
import { config } from "@/lib/config";
import type { RankedSignal } from "@/lib/types";
import { tileUrl, TILE_ATTR } from "./tiles";

export type MapSignal = Pick<RankedSignal, "id" | "lat" | "lng" | "status" | "source"> & {
  overdue?: boolean;
};

function pinIcon(s: MapSignal, selected: boolean) {
  const color = s.overdue && s.status !== "fixed" && s.status !== "confirmed" ? "var(--s-reopened)" : `var(--s-${s.status})`;
  const size = selected ? 38 : 30;
  const cls = ["pin", selected && "pin-sel", s.overdue && "pin-overdue", s.source === "camera" && "pin-camera"]
    .filter(Boolean)
    .join(" ");
  return L.divIcon({
    className: "pin-icon",
    html: `<div class="${cls}" style="background:${color}"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size * 1.2],
  });
}

function FlyTo({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo(target, Math.max(map.getZoom(), 16), { duration: 0.5 });
  }, [target, map]);
  return null;
}

function InvalidateOnResize() {
  const map = useMap();
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);
  return null;
}

export default function SignalsMapInner({
  signals,
  selectedId,
  onSelect,
  flyTo,
  zoomControl = false,
}: {
  signals: MapSignal[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  flyTo?: [number, number] | null;
  zoomControl?: boolean;
}) {
  const url = useMemo(() => tileUrl(), []);
  const [[s, w], [n, e]] = config.map.bounds;
  const maxBounds = L.latLngBounds([s - 0.03, w - 0.05], [n + 0.03, e + 0.05]);
  // Render selected last so it is on top
  const ordered = useMemo(
    () => [...signals].sort((a, b) => Number(a.id === selectedId) - Number(b.id === selectedId)),
    [signals, selectedId],
  );
  return (
    <MapContainer
      center={config.map.center}
      zoom={config.map.zoom}
      minZoom={12}
      maxBounds={maxBounds}
      zoomControl={false}
      attributionControl
      className="h-full w-full"
    >
      <TileLayer url={url} attribution={TILE_ATTR} maxZoom={19} />
      {zoomControl && <ZoomControl position="bottomright" />}
      <InvalidateOnResize />
      <FlyTo target={flyTo ?? null} />
      {ordered.map((sig) => (
        <Marker
          key={sig.id}
          position={[sig.lat, sig.lng]}
          icon={pinIcon(sig, sig.id === selectedId)}
          zIndexOffset={sig.id === selectedId ? 1000 : 0}
          opacity={sig.status === "confirmed" && sig.id !== selectedId ? 0.5 : 1}
          eventHandlers={{ click: () => onSelect?.(sig.id) }}
          keyboard
        />
      ))}
    </MapContainer>
  );
}
