"use client";
import { useEffect, useMemo, useState } from "react";
import { cityStats } from "@/lib/cityStats";
import { config } from "@/lib/config";
import { t, tHome, tStats } from "@/lib/strings.bg";
import type { RankedSignal } from "@/lib/types";
import { TAB_BAR_SPACE } from "./TabBar";

function Clock() {
  const [now, setNow] = useState<string>("");
  useEffect(() => {
    const f = () => setNow(new Date().toLocaleTimeString("bg-BG", { hour: "2-digit", minute: "2-digit" }));
    f();
    const id = setInterval(f, 30000);
    return () => clearInterval(id);
  }, []);
  return <>{now}</>;
}

function Cell({ label, value, unit, color }: { label: string; value: string; unit?: string; color: string }) {
  return (
    <div className="border-t border-hair py-5 odd:pr-4 even:border-l even:pl-5">
      <div className="caps" style={{ color }}>
        {label}
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="num text-[56px]">{value}</span>
        {unit && <span className="text-[17px] font-medium text-ink-2">{unit}</span>}
      </div>
    </div>
  );
}

export function StatsTab({ signals, loadError }: { signals: RankedSignal[]; loadError: string | null }) {
  const st = useMemo(() => cityStats(signals), [signals]);
  const rate = st.onTimeRate;

  return (
    <div className={`h-full overflow-y-auto pt-safe ${TAB_BAR_SPACE}`}>
      <div className="mx-auto max-w-xl px-5">
        <div className="caps flex items-center gap-2 pt-6 text-[#30d158]">
          <span className="live-dot h-2.5 w-2.5 rounded-full bg-[#30d158]" aria-hidden />
          {tHome.live} · <Clock />
        </div>
        <h1 className="mt-2 text-[40px] font-bold leading-none tracking-tight">{tStats.title}</h1>
        <p className="mt-2 text-[17px] text-ink-2">{tStats.subtitle(config.name)}</p>

        {loadError ? (
          <p className="py-16 text-center text-ink-2">{loadError === "config" ? t.notConfigured : t.offline}</p>
        ) : st.total === 0 ? (
          <p className="py-16 text-center text-ink-2">{tStats.empty}</p>
        ) : (
          <>
            <div className="caps mt-10 text-ink-2">{tStats.openNow}</div>
            <div className="mt-1 flex items-end gap-3">
              <span className="num text-[140px] leading-[0.82]">{st.open}</span>
              <span className="pb-2 text-[22px] font-medium text-ink-2">{tHome.openNow}</span>
            </div>

            {rate != null && (
              <div className="mt-8">
                <div className="mb-2 flex justify-between text-[14px] text-ink-2">
                  <span>{tStats.onTime}</span>
                  <span className="font-semibold text-ink">{Math.round(rate * 100)}%</span>
                </div>
                <div
                  className="relative h-2 rounded-full bg-fill"
                  role="meter"
                  aria-valuenow={Math.round(rate * 100)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={tStats.onTime}
                >
                  <div className="h-full rounded-full bg-[#30d158]" style={{ width: `${rate * 100}%` }} />
                  <div className="absolute -top-1 h-4 w-1 rounded-full bg-[#ffd60a]" style={{ left: `calc(${rate * 100}% - 2px)` }} />
                </div>
              </div>
            )}

            <div className="mt-8 grid grid-cols-2">
              <Cell label={tStats.newToday} value={String(st.newToday)} color="#3ea6ff" />
              <Cell label={tStats.inProgress} value={String(st.inProgress)} color="#ff9f0a" />
              <Cell label={tStats.fixed7} value={String(st.fixed7)} unit={tStats.in7days} color="#a3e635" />
              <Cell label={tStats.overdue} value={String(st.overdue)} color="#ff453a" />
              <Cell
                label={tStats.avgFix}
                value={st.avgFixDays == null ? "—" : st.avgFixDays.toFixed(1)}
                unit={st.avgFixDays == null ? undefined : tStats.days}
                color="#bf5af2"
              />
              <Cell label={tStats.confirmations} value={String(st.confirmations)} color="#ff6bb5" />
            </div>

            <h2 className="mt-10 text-[28px] font-bold tracking-tight">{tStats.byDept}</h2>
            <ul className="mt-4 space-y-5 pb-4">
              {st.depts.map((d) => {
                const pct = d.total ? (d.fixed / d.total) * 100 : 0;
                return (
                  <li key={d.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[17px] font-semibold">{d.name}</span>
                      <span className="shrink-0 text-[14px] text-ink-2">{tStats.deptLine(d.fixed, d.total)}</span>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-fill">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, background: "linear-gradient(90deg, #3ea6ff, #30d158)" }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
