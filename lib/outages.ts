import type { Outage } from "./types";

/** `source` of the city-wide demo outage started from the admin panel. */
export const CITY_SIM = "sim-all";

export function isActive(o: Outage, now = Date.now()) {
  return new Date(o.starts_at).getTime() <= now && (!o.ends_at || new Date(o.ends_at).getTime() >= now);
}

export function isRelevant(o: Outage, now = Date.now()) {
  return !o.ends_at || new Date(o.ends_at).getTime() >= now;
}
