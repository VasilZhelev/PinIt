import { NextResponse, type NextRequest } from "next/server";
import { config } from "@/lib/config";

// Place search for the navigation tab, limited to the served region.
// 1) OpenStreetMap Nominatim, 2) Photon (komoot) as a backup when Nominatim is rate-limited or finds nothing.
// Addresses are cleaned up ("ул. Независимост 5" → "Независимост 5"), and retried without the house number.

type Place = { name: string; address: string; lat: number; lng: number };
const UA = { "User-Agent": "PinIt civic app (hackathon)" };

const [[S, W], [N, E]] = config.region?.bounds ?? config.map.bounds;

/** Strip street-type prefixes people type but OSM names do not use. */
function clean(q: string) {
  return q
    // (^|\s) instead of \b: \b does not treat Cyrillic letters as word characters.
    .replace(/(^|\s)(ул|улица|бул|булевард|пл|площад|жк|ж\.к|кв|квартал)\.?\s+/giu, "$1")
    .replace(/[„“"«»]/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}
const withoutNumber = (q: string) => q.replace(/\s*(№\s*)?\d+[а-яa-z]?\s*$/i, "").trim();

async function nominatim(q: string): Promise<Place[] | null> {
  const url =
    "https://nominatim.openstreetmap.org/search?" +
    new URLSearchParams({
      q,
      format: "jsonv2",
      addressdetails: "1",
      limit: "7",
      countrycodes: "bg",
      "accept-language": "bg",
      viewbox: `${W},${N},${E},${S}`,
      bounded: "1",
    });
  try {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(5000), next: { revalidate: 3600 } });
    if (!res.ok) return null; // 429 / blocked → let the backup try
    const rows = (await res.json()) as { display_name: string; name?: string; lat: string; lon: string; address?: Record<string, string> }[];
    return rows.map((r) => {
      const a = r.address ?? {};
      const street = [a.road, a.house_number].filter(Boolean).join(" ");
      const place = a.city || a.town || a.village || a.suburb || "";
      return {
        name: r.name || street || r.display_name.split(",")[0],
        address: [street !== r.name ? street : "", a.suburb && a.suburb !== place ? a.suburb : "", place].filter(Boolean).join(", "),
        lat: Number(r.lat),
        lng: Number(r.lon),
      };
    });
  } catch {
    return null;
  }
}

async function photon(q: string): Promise<Place[] | null> {
  const url = `https://photon.komoot.io/api/?${new URLSearchParams({ q, limit: "7", bbox: `${W},${S},${E},${N}` })}`;
  try {
    const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(5000), next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      features: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }[];
    };
    return data.features.map((f) => {
      const p = f.properties;
      const street = [p.street, p.housenumber].filter(Boolean).join(" ");
      const place = p.city || p.town || p.village || p.district || "";
      return {
        name: p.name || street || place,
        address: [street !== p.name ? street : "", p.district && p.district !== place ? p.district : "", place].filter(Boolean).join(", "),
        lng: f.geometry.coordinates[0],
        lat: f.geometry.coordinates[1],
      };
    });
  } catch {
    return null;
  }
}

const inRegionBox = (p: Place) => p.lat >= S && p.lat <= N && p.lng >= W && p.lng <= E && !!p.name;

export async function GET(req: NextRequest) {
  const raw = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 120);
  if (raw.length < 3) return NextResponse.json([]);
  const q = clean(raw) || raw;
  const tries = [...new Set([q, withoutNumber(q)].filter((x) => x.length >= 3))];

  let anyAnswer = false;
  for (const term of tries) {
    for (const provider of [nominatim, photon]) {
      const found = await provider(term);
      if (found == null) continue;
      anyAnswer = true;
      const ok = found.filter(inRegionBox);
      if (ok.length) {
        // De-duplicate places that both services or several OSM objects return.
        const seen = new Set<string>();
        const unique = ok.filter((p) => {
          const k = `${p.name}|${p.lat.toFixed(4)}|${p.lng.toFixed(4)}`;
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
        return NextResponse.json(unique.slice(0, 7));
      }
    }
  }
  return anyAnswer ? NextResponse.json([]) : NextResponse.json([], { status: 502 });
}
