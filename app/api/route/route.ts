import { NextResponse, type NextRequest } from "next/server";
import { fromOsrm, type TravelMode } from "@/lib/nav";
import { inRegion } from "@/lib/config";

// Street routing via the public OSM routing servers (OSRM, no key). Car and foot profiles.
// Proxied here so the provider can be swapped in one place and the browser never calls it directly.
const PROVIDERS: Record<TravelMode, string[]> = {
  car: ["https://routing.openstreetmap.de/routed-car/route/v1/driving", "https://router.project-osrm.org/route/v1/driving"],
  foot: ["https://routing.openstreetmap.de/routed-foot/route/v1/foot"],
};

const num = (v: string | null) => (v != null && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const [fLng, fLat, tLng, tLat] = ["fromLng", "fromLat", "toLng", "toLat"].map((k) => num(q.get(k)));
  const mode: TravelMode = q.get("mode") === "foot" ? "foot" : "car";
  if ([fLng, fLat, tLng, tLat].some((v) => v == null)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  // Routes only start inside the served region (the app also blocks this in the UI).
  if (!inRegion(fLat!, fLng!) || !inRegion(tLat!, tLng!)) return NextResponse.json({ error: "outside" }, { status: 403 });
  const path = `${fLng!.toFixed(6)},${fLat!.toFixed(6)};${tLng!.toFixed(6)},${tLat!.toFixed(6)}`;

  for (const base of PROVIDERS[mode]) {
    try {
      const res = await fetch(`${base}/${path}?overview=full&geometries=geojson&steps=true`, {
        headers: { "User-Agent": "PinIt civic app (hackathon)" },
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });
      if (!res.ok) continue;
      const route = fromOsrm(await res.json());
      if (route) return NextResponse.json(route);
    } catch {
      /* try next provider */
    }
  }
  return NextResponse.json({ error: "no_route" }, { status: 502 });
}
