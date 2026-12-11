"use client";
import type { StyleSpecification } from "maplibre-gl";

// ArcGIS Location Platform — Basemap Styles Service v2.
// Key is public by design (basemap-only, referrer-restricted in the ArcGIS portal).
const ARCGIS_KEY = process.env.NEXT_PUBLIC_ARCGIS_API_KEY;
const BASE = "https://basemapstyles-api.arcgis.com/arcgis/rest/services/styles/v2/styles";

export type BasemapMode = "satellite" | "streets";

export const hasArcgis = Boolean(ARCGIS_KEY);

const darkPref = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;

/** Fallback when no ArcGIS key is configured: plain OSM raster tiles. */
const osmStyle: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

export function basemapStyle(mode: BasemapMode): string | StyleSpecification {
  if (!ARCGIS_KEY) return osmStyle;
  const name = mode === "satellite" ? "arcgis/imagery" : darkPref() ? "arcgis/navigation-night" : "arcgis/navigation";
  return `${BASE}/${name}?token=${encodeURIComponent(ARCGIS_KEY)}&language=bg`;
}

export const ESRI_ATTR = hasArcgis ? "Powered by Esri" : undefined;

const KEY = "pinit.basemap";
export function loadMode(): BasemapMode {
  if (typeof window === "undefined") return "satellite";
  return localStorage.getItem(KEY) === "streets" ? "streets" : "satellite";
}
export function saveMode(m: BasemapMode) {
  try {
    localStorage.setItem(KEY, m);
  } catch {}
}

/** Single raster tile URL for static map snippets (feed cards). Satellite with a key, OSM without. */
export function rasterTile(z: number, x: number, y: number) {
  return ARCGIS_KEY
    ? `https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?token=${encodeURIComponent(ARCGIS_KEY)}`
    : `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}
