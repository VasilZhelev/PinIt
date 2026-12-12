// Routing + turn-by-turn helpers (OSRM response format). Pure functions, usable on client and server.

export type TravelMode = "car" | "foot";
export type LngLat = [number, number];

export type NavStep = {
  /** Where the maneuver happens. */
  at: LngLat;
  type: string;
  modifier?: string;
  exit?: number;
  name: string;
  /** Length of the stretch after this maneuver, meters. */
  distance: number;
  duration: number;
};

export type NavRoute = {
  coords: LngLat[];
  distance: number;
  duration: number;
  steps: NavStep[];
};

const R = 6371000;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in meters. */
export function dist(a: LngLat, b: LngLat) {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Initial bearing a → b, degrees from north. */
export function bearing(a: LngLat, b: LngLat) {
  const y = Math.sin(rad(b[0] - a[0])) * Math.cos(rad(b[1]));
  const x = Math.cos(rad(a[1])) * Math.sin(rad(b[1])) - Math.sin(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(rad(b[0] - a[0]));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Nearest point on the route polyline: distance to it (m) and the segment index. */
export function snap(p: LngLat, coords: LngLat[]) {
  // Local equirectangular projection around p (meters) is accurate enough at city scale.
  const kx = R * rad(1) * Math.cos(rad(p[1]));
  const ky = R * rad(1);
  let best = { d: Infinity, i: 0, point: coords[0] as LngLat };
  for (let i = 0; i < coords.length - 1; i++) {
    const ax = (coords[i][0] - p[0]) * kx, ay = (coords[i][1] - p[1]) * ky;
    const bx = (coords[i + 1][0] - p[0]) * kx, by = (coords[i + 1][1] - p[1]) * ky;
    const dx = bx - ax, dy = by - ay;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    const x = ax + t * dx, y = ay + t * dy;
    const d = Math.hypot(x, y);
    if (d < best.d) best = { d, i, point: [p[0] + x / kx, p[1] + y / ky] };
  }
  return best;
}

const MOD: Record<string, string> = {
  left: "наляво",
  "slight left": "леко наляво",
  "sharp left": "рязко наляво",
  right: "надясно",
  "slight right": "леко надясно",
  "sharp right": "рязко надясно",
  straight: "направо",
  uturn: "обратно",
};
const ordinal = (n: number) => `${n}-${n === 1 ? "ви" : n === 2 ? "ри" : n === 7 || n === 8 ? "ми" : "ти"}`;

/** Short Bulgarian instruction for a maneuver, e.g. "Завий наляво по ул. Победа". */
export function instruction(s: NavStep): string {
  const on = s.name ? ` по ${s.name}` : "";
  const m = s.modifier ? MOD[s.modifier] ?? "" : "";
  switch (s.type) {
    case "depart":
      return `Тръгни${on}`;
    case "arrive":
      return "Пристигаш при сигнала";
    case "roundabout":
    case "rotary":
    case "exit roundabout":
    case "exit rotary":
      return s.exit ? `В кръговото вземи ${ordinal(s.exit)} изход${on}` : `Мини през кръговото${on}`;
    case "continue":
    case "new name":
      return m && m !== "направо" ? `Продължи ${m}${on}` : `Продължи направо${on}`;
    case "merge":
      return `Влез в платното${on}`;
    case "fork":
      return `На разклонението дръж ${m || "направо"}${on}`;
    case "end of road":
      return `В края на пътя завий ${m}${on}`;
    default:
      if (s.modifier === "uturn") return `Обърни${on}`;
      if (s.modifier === "straight") return `Продължи направо${on}`;
      return m ? `Завий ${m}${on}` : `Продължи${on}`;
  }
}

/** Arrow shape for the maneuver icon. */
export function arrowKind(s: NavStep): "left" | "right" | "slight-left" | "slight-right" | "uturn" | "straight" | "roundabout" | "arrive" {
  if (s.type === "arrive") return "arrive";
  if (s.type.includes("roundabout") || s.type.includes("rotary")) return "roundabout";
  switch (s.modifier) {
    case "left":
    case "sharp left":
      return "left";
    case "right":
    case "sharp right":
      return "right";
    case "slight left":
      return "slight-left";
    case "slight right":
      return "slight-right";
    case "uturn":
      return "uturn";
    default:
      return "straight";
  }
}

export function fmtDist(m: number) {
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} м`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0).replace(".", ",")} км`;
}

export function fmtDuration(s: number) {
  const min = Math.max(1, Math.round(s / 60));
  if (min < 60) return `${min} мин`;
  return `${Math.floor(min / 60)} ч ${min % 60} мин`;
}

type OsrmStep = {
  maneuver: { location: LngLat; type: string; modifier?: string; exit?: number };
  name?: string;
  ref?: string;
  distance: number;
  duration: number;
};

/** Convert an OSRM /route response to our compact route. */
export function fromOsrm(json: unknown): NavRoute | null {
  const r = (json as { code?: string; routes?: { geometry: { coordinates: LngLat[] }; distance: number; duration: number; legs: { steps: OsrmStep[] }[] }[] })?.routes?.[0];
  if (!r) return null;
  return {
    coords: r.geometry.coordinates,
    distance: r.distance,
    duration: r.duration,
    steps: r.legs.flatMap((l) =>
      l.steps.map((s) => ({
        at: s.maneuver.location,
        type: s.maneuver.type,
        modifier: s.maneuver.modifier,
        exit: s.maneuver.exit,
        name: s.name || s.ref || "",
        distance: s.distance,
        duration: s.duration,
      })),
    ),
  };
}
