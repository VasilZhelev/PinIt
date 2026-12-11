import { OPEN_STATUSES, type RankedSignal } from "./types";

const DAY = 86400000;

export type DeptStat = { id: string; name: string; open: number; fixed: number; total: number };

export type CityStats = {
  total: number;
  open: number;
  overdue: number;
  inProgress: number;
  newToday: number;
  fixed7: number;
  avgFixDays: number | null;
  onTimeRate: number | null;
  confirmations: number;
  depts: DeptStat[];
};

const isFixed = (s: RankedSignal) => s.status === "fixed" || s.status === "confirmed";

export function cityStats(signals: RankedSignal[], now = Date.now()): CityStats {
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  let open = 0,
    overdue = 0,
    inProgress = 0,
    newToday = 0,
    fixed7 = 0,
    confirmations = 0,
    fixSum = 0,
    fixN = 0,
    onTime = 0;
  const depts = new Map<string, DeptStat>();

  for (const s of signals) {
    const o = OPEN_STATUSES.includes(s.status);
    const f = isFixed(s);
    if (o) open++;
    if (o && s.overdue) overdue++;
    if (s.status === "in_progress") inProgress++;
    if (new Date(s.created_at).getTime() >= startOfDay.getTime()) newToday++;
    confirmations += s.confirmations_count;
    if (f && s.fixed_at) {
      const fixedAt = new Date(s.fixed_at).getTime();
      if (now - fixedAt <= 7 * DAY) fixed7++;
      fixSum += fixedAt - new Date(s.created_at).getTime();
      fixN++;
      if (fixedAt <= new Date(s.deadline).getTime()) onTime++;
    }
    const d = depts.get(s.department_id) ?? { id: s.department_id, name: s.department_name, open: 0, fixed: 0, total: 0 };
    d.total++;
    if (o) d.open++;
    if (f) d.fixed++;
    depts.set(s.department_id, d);
  }

  return {
    total: signals.length,
    open,
    overdue,
    inProgress,
    newToday,
    fixed7,
    avgFixDays: fixN ? fixSum / fixN / DAY : null,
    onTimeRate: fixN ? onTime / fixN : null,
    confirmations,
    depts: [...depts.values()].sort((a, b) => b.total - a.total),
  };
}
