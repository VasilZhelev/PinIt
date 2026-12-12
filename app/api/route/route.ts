import { NextResponse, type NextRequest } from "next/server";
import { dist, fromOsrmAll, obstaclesOnRoute, sideStep, snap, type LngLat, type NavRoute, type Obstacle, type TravelMode } from "@/lib/nav";
import { config, inRegion, MUNI } from "@/lib/config";
import { getMe } from "@/lib/auth";
import { loadNeeds } from "@/lib/needs";
import { assessSignal, type Passability, type Traveller } from "@/lib/passability";
import { supabasePublic } from "@/lib/supabase/server";
import { OPEN_STATUSES } from "@/lib/types";

// Street routing via the public OSM routing servers (OSRM, no key). Car and foot profiles.
// Obstacle-aware: open signals the user wants to avoid (from their profile needs) are routed around,
// by comparing OSRM alternatives and detours through a point beside each blocking obstacle.
const PROVIDERS: Record<TravelMode, string[]> = {
  car: ["https://routing.openstreetmap.de/routed-car/route/v1/driving", "https://router.project-osrm.org/route/v1/driving"],
  foot: ["https://routing.openstreetmap.de/routed-foot/route/v1/foot"],
};

const HIT_M = { foot: 15, car: 20 } as const; // an obstacle this close to the line blocks the route
const SIDE_M = { foot: 60, car: 120 } as const; // detour point offset

const num = (v: string | null) => (v != null && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const fmt = (p: LngLat) => `${p[0].toFixed(6)},${p[1].toFixed(6)}`;

async function osrm(mode: TravelMode, points: LngLat[], alternatives: boolean, timeoutMs = 8000): Promise<NavRoute[]> {
  const path = points.map(fmt).join(";");
  for (const base of PROVIDERS[mode]) {
    try {
      const res = await fetch(
        `${base}/${path}?overview=full&geometries=geojson&steps=true${alternatives ? "&alternatives=3" : ""}`,
        { headers: { "User-Agent": "PinIt civic app (hackathon)" }, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" },
      );
      if (!res.ok) continue;
      const routes = fromOsrmAll(await res.json());
      if (routes.length) return routes;
    } catch {
      /* try next provider */
    }
  }
  return [];
}

type Prefs = { cats: string[] | null; mobility: boolean };

/** Which categories this user wants routed around (null when signed out / none / disabled), and whether
 * they move with a wheelchair, stroller or walking aid (then the AI verdict is judged for a wheelchair). */
async function userPrefs(enabled: boolean): Promise<Prefs> {
  const me = await getMe();
  if (!me) return { cats: null, mobility: false };
  const needs = await loadNeeds(me.id);
  const mobility = /колич|инвалид|бебешк|проходил|патериц|бастун|трудно ход|трудно вървя|wheelchair|stroller/i.test(needs.text);
  if (!enabled) return { cats: null, mobility };
  const cats = needs.avoidAll ? config.categories.map((c) => c.id) : needs.avoid;
  return { cats: cats.length ? cats : null, mobility };
}

type Obs = Obstacle & { passRaw?: Passability | null };

async function loadObstacles(cats: string[], start: LngLat, dest: LngLat): Promise<Obs[]> {
  const [a, b] = [start, dest];
  const pad = 0.02;
  const [w, e] = [Math.min(a[0], b[0]) - pad, Math.max(a[0], b[0]) + pad];
  const [s, n] = [Math.min(a[1], b[1]) - pad, Math.max(a[1], b[1]) + pad];
  try {
    const query = (cols: string) =>
      supabasePublic()
        .from("signals")
        .select(cols)
        .eq("municipality_id", MUNI)
        .in("status", OPEN_STATUSES)
        .in("category_id", cats)
        .gte("lat", s)
        .lte("lat", n)
        .gte("lng", w)
        .lte("lng", e)
        .limit(300);
    const base = "id,lat,lng,category_id,photo_url,description,status,created_at";
    // extra_photos / passability come with patch-04; fall back if it has not been run yet.
    let { data, error } = await query(`${base},extra_photos,passability`);
    if (error) ({ data, error } = await query(base));
    const rows = (data ?? []) as unknown as Record<string, unknown>[];
    return rows
      .map((r) => ({
        id: r.id as string,
        lat: r.lat as number,
        lng: r.lng as number,
        category: r.category_id as string,
        photo: (r.photo_url as string | null) ?? null,
        description: (r.description as string | null) ?? null,
        status: r.status as string,
        createdAt: r.created_at as string,
        extraPhotos: (r.extra_photos as string[] | undefined) ?? [],
        passRaw: (r.passability as Passability | null | undefined) ?? null,
      }))
      // Where you start and where you go are never "obstacles" (you are already there / it is the goal).
      .filter((o) => dist([o.lng, o.lat], dest) > 30 && dist([o.lng, o.lat], start) > 30);
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  const started = Date.now();
  const q = req.nextUrl.searchParams;
  const [fLng, fLat, tLng, tLat] = ["fromLng", "fromLat", "toLng", "toLat"].map((k) => num(q.get(k)));
  const mode: TravelMode = q.get("mode") === "foot" ? "foot" : "car";
  if ([fLng, fLat, tLng, tLat].some((v) => v == null)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  // Routes only start inside the served region (the app also blocks this in the UI).
  if (!inRegion(fLat!, fLng!) || !inRegion(tLat!, tLng!)) return NextResponse.json({ error: "outside" }, { status: 403 });
  const from: LngLat = [fLng!, fLat!];
  const to: LngLat = [tLng!, tLat!];

  const [routes, prefs] = await Promise.all([osrm(mode, [from, to], true), userPrefs(q.get("avoid") !== "0")]);
  const cats = prefs.cats;
  if (!routes.length) return NextResponse.json({ error: "no_route" }, { status: 502 });
  const fastest = routes[0];
  if (!cats) return NextResponse.json({ ...fastest, avoid: null });

  const obstacles = await loadObstacles(cats, from, to);
  const hits = (r: NavRoute) => obstaclesOnRoute(r, obstacles, HIT_M[mode]);
  const onFastest = hits(fastest);

  type Cand = { r: NavRoute; hit: Obstacle[]; vias: LngLat[] };
  const limit = fastest.duration * 2 + 300; // never accept an absurd detour
  const pick = (cs: Cand[]) =>
    cs
      .filter((c) => c.r.duration <= limit || c.r === fastest)
      .sort((a, b) => a.hit.length - b.hit.length || a.r.duration - b.r.duration)[0];
  // Keep detour points in travel order along the original route.
  const order = (vias: LngLat[]) => [...vias].sort((a, b) => snap(a, fastest.coords).i - snap(b, fastest.coords).i);

  let candidates: Cand[] = routes.map((r) => ({ r, hit: hits(r), vias: [] }));
  let best = pick(candidates);
  const tried = new Set<string>();
  // Up to 3 rounds: step around the next obstacle still on the best route, on either side.
  // Time-boxed so a slow routing server never makes the user wait long.
  const deadline = Date.now() + 5000;
  for (let round = 0; round < 3 && best.hit.length && Date.now() < deadline; round++) {
    const o = best.hit.find((x) => !tried.has(x.id));
    if (!o) break;
    tried.add(o.id);
    const next = await Promise.all(
      ([1, -1] as const).map(async (side) => {
        const vias = order([...best.vias, sideStep(best.r, o, SIDE_M[mode], side)]);
        const [r] = await osrm(mode, [from, ...vias, to], false, Math.max(1000, Math.min(4000, deadline - Date.now())));
        return r ? { r, hit: hits(r), vias } : null;
      }),
    );
    candidates = candidates.concat(next.filter((c): c is Cand => !!c));
    best = pick(candidates);
  }

  // AI verdict for every obstacle that could not be avoided, judged for how this person travels.
  const who: Traveller = mode === "car" ? "car" : prefs.mobility ? "wheelchair" : "pedestrian";
  const verdictDeadline = Math.max(1500, 9000 - (Date.now() - started));
  const blocked = await Promise.all(
    best.hit.slice(0, 5).map(async (o: Obs) => {
      const p = o.passRaw ?? (o.photo ? await assessSignal(o.id, verdictDeadline).catch(() => null) : null);
      const { passRaw: _raw, ...rest } = o;
      void _raw;
      return { ...rest, pass: p ? { level: p[who], note: p.note, who } : null };
    }),
  );
  const strip = (o: Obs) => {
    const { passRaw: _raw, ...rest } = o;
    void _raw;
    return rest;
  };

  return NextResponse.json({
    ...best.r,
    avoid: {
      categories: cats,
      avoided: Math.max(0, onFastest.length - best.hit.length),
      onRoute: [...blocked, ...best.hit.slice(5).map(strip)],
      nearby: obstacles.slice(0, 150).map(strip),
    },
  });
}
