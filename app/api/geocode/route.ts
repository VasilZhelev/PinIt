import { NextResponse, type NextRequest } from "next/server";
import { config } from "@/lib/config";

// Place search for the navigation tab (OpenStreetMap Nominatim), limited to the served region.
// Nominatim policy: identify the app, keep it light (the client debounces; results are cached briefly).
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 120);
  if (q.length < 3) return NextResponse.json([]);
  const [[s, w], [n, e]] = config.region?.bounds ?? config.map.bounds;
  const url =
    "https://nominatim.openstreetmap.org/search?" +
    new URLSearchParams({
      q,
      format: "jsonv2",
      addressdetails: "1",
      limit: "7",
      countrycodes: "bg",
      "accept-language": "bg",
      viewbox: `${w},${n},${e},${s}`,
      bounded: "1",
    });
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "PinIt civic app (hackathon)" },
      signal: AbortSignal.timeout(6000),
      next: { revalidate: 3600 },
    });
    if (!res.ok) return NextResponse.json([], { status: 502 });
    const rows = (await res.json()) as {
      display_name: string;
      name?: string;
      lat: string;
      lon: string;
      address?: Record<string, string>;
    }[];
    return NextResponse.json(
      rows.map((r) => {
        const a = r.address ?? {};
        const street = [a.road, a.house_number].filter(Boolean).join(" ");
        const place = a.city || a.town || a.village || a.suburb || "";
        return {
          name: r.name || street || r.display_name.split(",")[0],
          address: [street !== r.name ? street : "", a.suburb && a.suburb !== place ? a.suburb : "", place].filter(Boolean).join(", "),
          lat: Number(r.lat),
          lng: Number(r.lon),
        };
      }),
    );
  } catch {
    return NextResponse.json([], { status: 502 });
  }
}
