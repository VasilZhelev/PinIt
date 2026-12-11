import "server-only";
import { config } from "./config";

/** Best-effort neighborhood name via OSM Nominatim; matched to the city's list when possible. */
export async function reverseNeighborhood(lat: number, lng: number): Promise<string | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=16&accept-language=bg`;
    const res = await fetch(url, {
      headers: { "User-Agent": "PinIt civic reporting app" },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as { address?: Record<string, string> };
    const a = j.address ?? {};
    const candidates = [a.neighbourhood, a.suburb, a.quarter, a.city_district, a.residential].filter(
      Boolean,
    ) as string[];
    const ALIASES: Record<string, string> = { "ЦГЧ": "Център", "Централна градска част": "Център" };
    for (const c of candidates) {
      const alias = Object.keys(ALIASES).find((k) => c.includes(k));
      if (alias && config.neighborhoods.includes(ALIASES[alias])) return ALIASES[alias];
      const hit = config.neighborhoods.find((n) => c.toLowerCase().includes(n.toLowerCase()));
      if (hit) return hit;
    }
    return candidates[0]?.replace(/^(ж\.к\.|кв\.)\s*/i, "") ?? null;
  } catch {
    return null;
  }
}

export function distanceM(a: [number, number], b: [number, number]) {
  const R = 6371000;
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(b[0] - a[0]);
  const dLng = toR(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a[0])) * Math.cos(toR(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
