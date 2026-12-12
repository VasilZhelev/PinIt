"use client";
import { useState } from "react";
import { AlertTriangle, Loader2, Search, Users, Video, X } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { statusColor } from "@/components/StatusPill";
import { useToast } from "@/components/Toast";
import { config, getCategory } from "@/lib/config";
import { hideOnError } from "@/lib/img";
import { fmtAgo, statusLabel, t, tStaff } from "@/lib/strings.bg";
import type { RankedSignal, Status } from "@/lib/types";
import { updateSignal } from "./actions";
import { DeadlineTag, StatusTag } from "./StatusTags";
import { NO_FILTERS, avgFix, inSegment, type Filters, type Segment } from "./shared";

const SEGMENTS = Object.keys(tStaff.seg) as Segment[];

export default function Dashboard({
  signals,
  list,
  filters,
  setFilters,
  onOpen,
  onChanged,
  fresh,
  alertCount,
  onAlerts,
}: {
  signals: RankedSignal[];
  list: RankedSignal[];
  filters: Filters;
  setFilters: (f: Filters) => void;
  onOpen: (id: string) => void;
  onChanged: () => void;
  fresh: Set<string>;
  alertCount: number;
  onAlerts: () => void;
}) {
  const set = (patch: Partial<Filters>) => setFilters({ ...filters, ...patch });
  const count = (seg: Segment) => signals.filter((s) => inSegment(s, seg)).length;
  const dirty = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
  const hoods = [
    ...config.neighborhoods,
    ...Array.from(new Set(signals.map((s) => s.neighborhood).filter((n): n is string => !!n && !config.neighborhoods.includes(n)))).sort(),
  ];
  const kpis: { label: string; value: number | string; seg?: Segment; color?: string }[] = [
    { label: tStaff.kpi.new, value: count("new"), seg: "new", color: "var(--accent)" },
    { label: tStaff.kpi.open, value: count("open"), seg: "open" },
    { label: tStaff.kpi.overdue, value: count("overdue"), seg: "overdue", color: count("overdue") ? "var(--danger)" : undefined },
    { label: tStaff.kpi.fixed, value: count("fixed"), seg: "fixed", color: "var(--s-fixed)" },
    { label: tStaff.kpi.done, value: count("confirmed"), seg: "confirmed" },
    { label: tStaff.kpi.avg, value: avgFix(signals) },
  ];

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1280px] p-3 lg:p-5">
        {/* KPIs: tap to filter the queue */}
        <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
          {kpis.map((k) => {
            const on = !!k.seg && filters.seg === k.seg;
            const C = k.seg ? "button" : "div";
            return (
              <C
                key={k.label}
                onClick={k.seg ? () => set({ seg: k.seg }) : undefined}
                aria-pressed={k.seg ? on : undefined}
                className="flex flex-col rounded-2xl bg-card px-3 py-3 text-left"
                style={on ? { boxShadow: "inset 0 0 0 2px var(--accent)" } : undefined}
              >
                <span className="num text-[30px]" style={{ color: k.color }}>
                  {k.value}
                </span>
                <span className="mt-1 text-[12px] leading-tight text-ink-2">{k.label}</span>
              </C>
            );
          })}
        </div>

        {alertCount > 0 && (
          <button
            onClick={onAlerts}
            className="mt-3 flex min-h-[48px] w-full items-center gap-2 rounded-2xl px-3 text-left text-[15px] font-semibold text-danger"
            style={{ background: "color-mix(in srgb, var(--danger) 12%, var(--card))" }}
          >
            <AlertTriangle size={18} className="shrink-0" aria-hidden />
            <span className="flex-1">{tStaff.alerts(alertCount)}</span>
            <span>{tStaff.see}</span>
          </button>
        )}

        <div className="mt-4 flex items-start gap-4">
          <section className="min-w-0 flex-1">
            {/* Search + filters */}
            <label className="flex h-12 items-center gap-2 rounded-xl bg-card px-3">
              <Search size={18} className="shrink-0 text-ink-2" aria-hidden />
              <input
                type="search"
                value={filters.q}
                onChange={(e) => set({ q: e.target.value })}
                placeholder={tStaff.search}
                aria-label={tStaff.search}
                className="min-w-0 flex-1 bg-transparent text-[16px] outline-none"
              />
            </label>
            <div className="no-scrollbar -mx-3 mt-2 flex gap-1.5 overflow-x-auto px-3 py-0.5 lg:mx-0 lg:flex-wrap lg:px-0">
              {SEGMENTS.map((k) => (
                <button
                  key={k}
                  onClick={() => set({ seg: k })}
                  aria-pressed={filters.seg === k}
                  className="min-h-[40px] shrink-0 rounded-full px-3.5 text-[14px] font-semibold"
                  style={filters.seg === k ? { background: "var(--accent)", color: "#fff" } : { background: "var(--card)" }}
                >
                  {tStaff.seg[k]} <span className="tabular-nums opacity-70">{count(k)}</span>
                </button>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
              <select className={`field text-[15px] ${filters.dept ? "is-set" : ""}`} value={filters.dept} onChange={(e) => set({ dept: e.target.value })} aria-label={t.allDepartments}>
                <option value="">{t.allDepartments}</option>
                {config.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
              <select className={`field text-[15px] ${filters.cat ? "is-set" : ""}`} value={filters.cat} onChange={(e) => set({ cat: e.target.value })} aria-label={t.allCategories}>
                <option value="">{t.allCategories}</option>
                {config.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select className={`field text-[15px] ${filters.hood ? "is-set" : ""}`} value={filters.hood} onChange={(e) => set({ hood: e.target.value })} aria-label={t.allNeighborhoods}>
                <option value="">{t.allNeighborhoods}</option>
                {hoods.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>

            <div className="mb-2 mt-4 flex min-h-[32px] items-center justify-between gap-2 px-1">
              <h2 className="text-[17px] font-bold">
                {tStaff.queue} <span className="text-[14px] font-medium text-ink-2">{tStaff.count(list.length)}</span>
              </h2>
              {dirty && (
                <button onClick={() => setFilters(NO_FILTERS)} className="flex min-h-[44px] items-center gap-1 text-[14px] font-semibold text-accent">
                  <X size={15} aria-hidden /> {tStaff.clear}
                </button>
              )}
            </div>

            {list.length === 0 ? (
              <p className="rounded-2xl bg-card p-8 text-center text-[15px] text-ink-2">{t.listEmpty}</p>
            ) : (
              <ul className="divide-y divide-hair overflow-hidden rounded-2xl bg-card">
                {list.map((s) => (
                  <Row key={s.id} s={s} fresh={fresh.has(s.id)} onOpen={() => onOpen(s.id)} onChanged={onChanged} />
                ))}
              </ul>
            )}
          </section>

          <DeptPanel signals={signals} active={filters.dept} onPick={(dept) => set({ dept })} />
        </div>
      </div>
    </div>
  );
}

/** One queue line with the next step one tap away. */
function Row({ s, fresh, onOpen, onChanged }: { s: RankedSignal; fresh: boolean; onOpen: () => void; onChanged: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const quick: { label: string; status?: Status } | null =
    s.status === "new"
      ? { label: t.accept, status: "accepted" }
      : s.status === "accepted" || s.status === "reopened"
        ? { label: t.startWork, status: "in_progress" }
        : s.status === "in_progress"
          ? { label: tStaff.finish } // needs an after-photo, so it opens the drawer
          : null;

  async function run() {
    if (!quick?.status) return onOpen();
    setBusy(true);
    const res = await updateSignal(s.id, { status: quick.status });
    setBusy(false);
    if (!res.ok) {
      toast({ text: res.error === "auth" ? tStaff.reauth : t.genericError, tone: "error" });
      return;
    }
    toast({ text: statusLabel[quick.status], tone: "ok" });
    onChanged();
  }

  return (
    <li
      className="flex flex-wrap items-center gap-x-2 sm:flex-nowrap"
      style={fresh ? { background: "color-mix(in srgb, var(--s-in_progress) 14%, transparent)" } : undefined}
    >
      <button onClick={onOpen} className="flex min-w-0 flex-1 basis-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-fill/50 sm:basis-0">
        <span className="h-12 w-1 shrink-0 rounded-full" style={{ background: s.overdue ? "var(--danger)" : statusColor(s.status) }} />
        {s.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img onError={hideOnError} src={s.photo_url} alt="" className="h-14 w-14 shrink-0 rounded-xl bg-fill object-cover" loading="lazy" />
        ) : (
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-fill text-ink-2">
            <CategoryIcon name={getCategory(s.category_id)?.icon} />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-[15px] font-semibold">
            {s.source === "camera" && <Video size={14} className="shrink-0 text-ink-2" aria-label={t.camera} />}
            <span className="truncate">{s.category_name}</span>
          </span>
          <span className="block truncate text-[13px] text-ink-2">{[s.neighborhood, s.department_name, fmtAgo(s.created_at)].filter(Boolean).join(", ")}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            <StatusTag status={s.status} />
            <DeadlineTag deadline={s.deadline} overdue={s.overdue} status={s.status} />
            {s.confirmations_count > 0 && (
              <span className="flex items-center gap-0.5 text-[12px] text-ink-2">
                <Users size={12} aria-hidden /> +{s.confirmations_count}
              </span>
            )}
          </span>
        </span>
        <span className="flex w-12 shrink-0 flex-col items-end">
          <span className="num text-[20px]">{Number(s.priority).toFixed(1)}</span>
          <span className="text-[11px] text-ink-2">{t.priority}</span>
        </span>
      </button>
      <div className="flex w-full justify-end px-3 pb-2.5 empty:hidden sm:w-[160px] sm:shrink-0 sm:pb-0 sm:pl-0">
        {quick && (
          <button onClick={run} disabled={busy} className={`btn btn-sm w-full whitespace-nowrap ${s.status === "new" ? "btn-primary" : "btn-tinted"}`}>
            {busy ? <Loader2 size={16} className="spin" aria-hidden /> : quick.label}
          </button>
        )}
      </div>
    </li>
  );
}

/** Workload per department (wide screens); click to filter the queue. */
function DeptPanel({ signals, active, onPick }: { signals: RankedSignal[]; active: string; onPick: (id: string) => void }) {
  const rows = config.departments
    .map((d) => {
      const own = signals.filter((s) => s.department_id === d.id);
      return { ...d, open: own.filter((s) => inSegment(s, "open")).length, overdue: own.filter((s) => s.overdue).length, avg: avgFix(own) };
    })
    .sort((a, b) => b.overdue - a.overdue || b.open - a.open);
  const max = Math.max(1, ...rows.map((r) => r.open));
  return (
    <aside className="sticky top-0 hidden w-[300px] shrink-0 rounded-2xl bg-card p-2 xl:block">
      <h2 className="px-2 pb-1 pt-1.5 text-[15px] font-bold">{tStaff.byDept}</h2>
      {rows.map((r) => (
        <button
          key={r.id}
          onClick={() => onPick(active === r.id ? "" : r.id)}
          aria-pressed={active === r.id}
          className="block w-full rounded-xl px-2 py-2 text-left hover:bg-fill/50"
          style={active === r.id ? { background: "color-mix(in srgb, var(--accent) 12%, transparent)" } : undefined}
        >
          <span className="flex items-baseline justify-between gap-2 text-[14px] font-semibold">
            <span className="truncate">{r.name}</span>
            {r.overdue > 0 && <span className="shrink-0 text-[12px] text-danger">{tStaff.overdueShort(r.overdue)}</span>}
          </span>
          <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-fill">
            <span className="block h-full rounded-full" style={{ width: `${(r.open / max) * 100}%`, background: r.overdue ? "var(--danger)" : "var(--accent)" }} />
          </span>
          <span className="mt-1 block text-[12px] text-ink-2">{tStaff.deptLine(r.open, r.avg)}</span>
        </button>
      ))}
    </aside>
  );
}
