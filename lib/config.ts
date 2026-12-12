export type Department = { id: string; name: string; external?: boolean };
export type Category = {
  id: string;
  name: string;
  department: string;
  slaDays: number;
  icon: string;
};
export type MuniConfig = {
  id: string;
  name: string;
  appName: string;
  map: {
    center: [number, number];
    zoom: number;
    bounds: [[number, number], [number, number]];
  };
  /** Wider area served (e.g. the province). Navigation only starts from inside it. */
  region?: { name: string; bounds: [[number, number], [number, number]] };
  neighborhoods: string[];
  departments: Department[];
  categories: Category[];
  outages: {
    powerSourceUrl: string | null;
    waterSourceUrl: string | null;
    alertMinReports: number;
    alertWindowMinutes: number;
  };
  branding: { accent: string; logo: string };
};

// Inlined at build time by next.config.ts from config/municipalities/<id>.json
export const config: MuniConfig = JSON.parse(
  process.env.NEXT_PUBLIC_MUNI_CONFIG as string,
);

export const MUNI = config.id;

export function getCategory(id: string | null | undefined): Category | undefined {
  return config.categories.find((c) => c.id === id);
}

export function getDepartment(id: string | null | undefined): Department | undefined {
  return config.departments.find((d) => d.id === id);
}

export function clampToBounds(lat: number, lng: number): [number, number] {
  const [[s, w], [n, e]] = config.map.bounds;
  return [Math.min(n, Math.max(s, lat)), Math.min(e, Math.max(w, lng))];
}

export function inBounds(lat: number, lng: number): boolean {
  const [[s, w], [n, e]] = config.map.bounds;
  return lat >= s && lat <= n && lng >= w && lng <= e;
}

/** Is the point inside the served region (falls back to the city bounds)? */
export function inRegion(lat: number, lng: number): boolean {
  const [[s, w], [n, e]] = config.region?.bounds ?? config.map.bounds;
  return lat >= s && lat <= n && lng >= w && lng <= e;
}

export const regionName = config.region?.name ?? config.name;
