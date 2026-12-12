import { OPEN_STATUSES, type RankedSignal } from "@/lib/types";
import { tStaff } from "@/lib/strings.bg";

export type Segment = keyof typeof tStaff.seg;
export type Filters = { seg: Segment; dept: string; cat: string; hood: string; q: string };
export const NO_FILTERS: Filters = { seg: "open", dept: "", cat: "", hood: "", q: "" };

export function inSegment(s: RankedSignal, seg: Segment) {
  if (seg === "all") return true;
  if (seg === "open") return OPEN_STATUSES.includes(s.status);
  if (seg === "overdue") return s.overdue;
  return s.status === seg;
}

/** Overdue first, then open, then by priority. */
export function sortRanked(a: RankedSignal, b: RankedSignal) {
  if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
  const ao = OPEN_STATUSES.includes(a.status);
  if (ao !== OPEN_STATUSES.includes(b.status)) return ao ? -1 : 1;
  return Number(b.priority) - Number(a.priority);
}

/** Average time from report to fix, or a dash. */
export function avgFix(signals: RankedSignal[]) {
  const done = signals.filter((s) => s.fixed_at);
  if (!done.length) return "—";
  const h = done.reduce((a, s) => a + (new Date(s.fixed_at!).getTime() - new Date(s.created_at).getTime()), 0) / done.length / 3600000;
  return h < 48 ? `${Math.round(h)} ч` : `${Math.round(h / 24)} дни`;
}
