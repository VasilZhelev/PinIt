"use client";
import { hideOnError } from "@/lib/img";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Inbox, MapPin, Users, Zap } from "lucide-react";
import { SignalsMap } from "@/components/map";
import { Sheet } from "@/components/Sheet";
import { DeadlineBadge, StatusPill } from "@/components/StatusPill";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useLiveSignals } from "@/components/useLiveSignals";
import { config, getCategory } from "@/lib/config";
import { getMine } from "@/lib/reporter";
import { fmtAgo, t, tOut } from "@/lib/strings.bg";
import type { RankedSignal } from "@/lib/types";

const LEGEND: [string, string][] = [
  ["var(--s-new)", "Нов"],
  ["var(--s-accepted)", "Приет"],
  ["var(--s-in_progress)", "В работа"],
  ["var(--s-fixed)", "Поправен"],
  ["var(--s-reopened)", "Просрочен"],
];

export default function HomeClient({
  initial,
  loadError,
}: {
  initial: RankedSignal[];
  loadError: "config" | "network" | null;
}) {
  const { signals } = useLiveSignals(initial, "home-signals");
  const [selected, setSelected] = useState<string | null>(null);
  const [mineOpen, setMineOpen] = useState(false);
  const [mineIds, setMineIds] = useState<string[]>([]);

  useEffect(() => {
    const read = () => setMineIds(Object.keys(getMine()));
    read();
    window.addEventListener("pinit:mine", read);
    return () => window.removeEventListener("pinit:mine", read);
  }, []);

  const sel = signals.find((s) => s.id === selected) ?? null;
  const mine = useMemo(() => signals.filter((s) => mineIds.includes(s.id)), [signals, mineIds]);

  return (
    <main className="fixed inset-0 overflow-hidden">
      <div className="absolute inset-0">
        <SignalsMap
          signals={signals}
          selectedId={selected}
          onSelect={setSelected}
          toggleClassName="right-3 top-[calc(max(12px,env(safe-area-inset-top))+148px)]"
        />
      </div>

      {/* Top bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-[1000] flex items-start justify-between gap-2 px-3 pt-safe">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl bg-glass py-2 pl-2 pr-4 shadow-float backdrop-blur-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="" width={32} height={32} className="rounded-[9px]" />
          <div className="leading-tight">
            <div className="text-[17px] font-bold tracking-tight">PinIt</div>
            <div className="text-[12px] text-ink-2">{config.name}</div>
          </div>
        </div>
        <button
          onClick={() => setMineOpen(true)}
          aria-label={t.mySignals}
          className="pointer-events-auto flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-2xl bg-glass px-4 text-[15px] font-semibold shadow-float backdrop-blur-xl"
        >
          <Inbox size={18} className="text-accent" aria-hidden />
          {t.mine}
          {mineIds.length > 0 && (
            <span className="rounded-full bg-accent px-1.5 text-[12px] font-bold text-white">{mineIds.length}</span>
          )}
        </button>
      </header>

      {/* Legend */}
      <div className="pointer-events-none absolute inset-x-0 top-[calc(max(12px,env(safe-area-inset-top))+60px)] z-[999] flex justify-center px-3">
        <div className="flex items-center gap-2.5 whitespace-nowrap rounded-full bg-glass px-3 py-1.5 text-[12px] font-medium text-ink-2 shadow-float backdrop-blur-xl">
          {LEGEND.map(([c, label]) => (
            <span key={label} className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full" style={{ background: c }} />
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Status messages */}
      {(loadError || signals.length === 0) && (
        <div className="pointer-events-none absolute inset-x-0 top-[calc(max(12px,env(safe-area-inset-top))+100px)] z-[999] flex justify-center px-3">
          <div className="rounded-full bg-glass px-4 py-2 text-[14px] font-medium text-ink-2 shadow-float backdrop-blur-xl">
            {loadError === "config" ? t.notConfigured : loadError ? t.offline : t.mapEmpty}
          </div>
        </div>
      )}

      {/* Primary action */}
      <div className="absolute inset-x-0 bottom-0 z-[1000] px-4 pb-safe">
        <div className="mx-auto max-w-md rounded-[24px] bg-glass p-2 shadow-float backdrop-blur-xl">
          <p className="pb-1.5 pt-0.5 text-center text-[13px] font-medium text-ink-2">{t.promise}</p>
          <Link href="/report" className="btn btn-primary h-[58px] w-full rounded-[18px] text-[19px]">
            <MapPin size={22} strokeWidth={2.4} aria-hidden />
            {t.report}
          </Link>
          <div className="flex items-center justify-between px-2">
            <Link href="/outages" className="flex min-h-[44px] items-center gap-1 text-[14px] font-medium text-accent">
              <Zap size={14} aria-hidden /> {tOut.link}
            </Link>
            <Link href="/admin" className="flex min-h-[44px] items-center text-[14px] font-medium text-accent">
              {t.staffLink}
            </Link>
          </div>
        </div>
      </div>

      {/* Selected signal preview */}
      <Sheet open={!!sel} onClose={() => setSelected(null)} label={sel?.category_name ?? ""}>
        {sel && <Preview s={sel} />}
      </Sheet>

      {/* My signals */}
      <Sheet open={mineOpen} onClose={() => setMineOpen(false)} label={t.mySignals}>
        <div className="px-5 pb-4 pt-2">
          <h2 className="mb-3 text-[22px] font-bold">{t.mySignals}</h2>
          {mine.length === 0 ? (
            <div className="py-8 text-center">
              <p className="mb-4 text-ink-2">{t.noMySignals}</p>
              <Link href="/report" className="btn btn-tinted">
                {t.report}
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-hair overflow-hidden rounded-2xl bg-card-2">
              {mine.map((s) => (
                <li key={s.id}>
                  <Link href={`/s/${s.id}`} className="flex min-h-[64px] items-center gap-3 px-3 py-2.5">
                    <Thumb s={s} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[16px] font-semibold">{s.category_name}</div>
                      <div className="text-[13px] text-ink-2">{fmtAgo(s.created_at)}</div>
                    </div>
                    <StatusPill status={s.status} small />
                    <ChevronRight size={18} className="text-ink-3" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Sheet>
    </main>
  );
}

function Thumb({ s }: { s: RankedSignal }) {
  return s.photo_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img onError={hideOnError} src={s.photo_url} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
  ) : (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-fill text-ink-2">
      <CategoryIcon name={getCategory(s.category_id)?.icon} />
    </div>
  );
}

function Preview({ s }: { s: RankedSignal }) {
  const cat = getCategory(s.category_id);
  return (
    <div className="px-5 pb-3 pt-1">
      {s.photo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img onError={hideOnError} src={s.photo_url} alt={s.category_name} className="mb-4 aspect-[4/3] w-full rounded-2xl bg-fill object-cover" />
      )}
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-fill">
          <CategoryIcon name={cat?.icon} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] font-semibold leading-tight">{s.category_name}</h2>
          <p className="mt-0.5 text-[14px] text-ink-2">
            {[s.neighborhood, fmtAgo(s.created_at)].filter(Boolean).join(", ")}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StatusPill status={s.status} />
        <DeadlineBadge deadline={s.deadline} overdue={s.overdue} status={s.status} />
        {s.source === "camera" && s.confirmations_count === 0 && (
          <span className="rounded-full bg-fill px-2.5 py-1 text-[13px] font-medium text-ink-2">
            {t.camera}, {t.unverified}
          </span>
        )}
      </div>
      {s.description && <p className="mt-3 text-[16px]">{s.description}</p>}
      <p className="mt-3 flex items-center gap-1.5 text-[14px] text-ink-2">
        <Users size={16} aria-hidden /> {t.confirmations(s.confirmations_count)}
      </p>
      <Link href={`/s/${s.id}`} className="btn btn-primary mt-4 w-full">
        {t.details}
      </Link>
    </div>
  );
}
