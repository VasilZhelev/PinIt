import { AlarmClock, BadgeCheck, CircleCheck, CircleDashed, Hourglass, RotateCcw, ShieldCheck, Wrench, type LucideIcon } from "lucide-react";
import type { Status } from "@/lib/types";
import { statusLabel } from "@/lib/strings.bg";

// Where a signal is on its way to being fixed: 4-step progress bar + current status + deadline.
const STEPS: Status[] = ["new", "accepted", "in_progress", "fixed"];
const ICON: Record<Status, LucideIcon> = {
  new: CircleDashed,
  accepted: CircleCheck,
  in_progress: Wrench,
  fixed: BadgeCheck,
  confirmed: ShieldCheck,
  reopened: RotateCcw,
};
const STEP_SHORT: Record<string, string> = { new: "Подаден", accepted: "Приет", in_progress: "В работа", fixed: "Поправен" };
const DAY = 86400000;
const days = (n: number) => `${n} ${n === 1 ? "ден" : "дни"}`;

export function StatusTracker({ status, deadline, overdue }: { status: Status; deadline: string; overdue: boolean }) {
  const done = status === "fixed" || status === "confirmed";
  // Reopened = back in the queue: show progress up to "new" in red.
  const reached = status === "confirmed" ? 3 : status === "reopened" ? 0 : STEPS.indexOf(status);
  const color = status === "reopened" ? "var(--s-reopened)" : `var(--s-${status})`;
  const Icon = ICON[status];

  // eslint-disable-next-line react-hooks/purity -- time-relative label
  const diff = new Date(deadline).getTime() - Date.now();
  const late = !done && (overdue || diff < 0);
  const left = Math.max(1, Math.ceil(Math.abs(diff) / DAY));

  return (
    <div className="rounded-[14px] bg-card-2 p-3.5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full" style={{ background: `color-mix(in srgb, ${color} 18%, transparent)`, color }}>
          <Icon size={19} strokeWidth={2.3} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[16px] font-bold leading-tight" style={{ color }}>
            {statusLabel[status]}
          </p>
          <p className="text-[12px] text-ink-2">
            {status === "confirmed" ? "Гражданинът потвърди поправката" : `Стъпка ${reached + 1} от ${STEPS.length}`}
          </p>
        </div>
        {!done &&
          (late ? (
            <span className="flex h-7 shrink-0 items-center gap-1 rounded-[7px] bg-[#ff453a] px-2 text-[12px] font-bold text-white">
              <AlarmClock size={13} strokeWidth={2.5} aria-hidden /> +{days(left)}
            </span>
          ) : (
            <span
              className={`flex h-7 shrink-0 items-center gap-1 rounded-[7px] px-2 text-[12px] font-semibold ${diff < DAY ? "bg-[#ff9f0a]/18 text-[#ff9f0a]" : "bg-fill text-ink-2"}`}
            >
              <Hourglass size={12} strokeWidth={2.5} aria-hidden /> {diff < DAY ? "днес" : days(left)}
            </span>
          ))}
      </div>

      {/* Progress */}
      <div className="mt-3 grid grid-cols-4 gap-1" role="img" aria-label={`${statusLabel[status]}, стъпка ${reached + 1} от ${STEPS.length}`}>
        {STEPS.map((st, i) => (
          <span key={st} className="h-1.5 rounded-full" style={{ background: i <= reached ? color : "var(--fill)" }} />
        ))}
      </div>
      <div className="mt-1.5 grid grid-cols-4 gap-1 text-[11px] font-medium">
        {STEPS.map((st, i) => (
          <span key={st} className={i === reached ? "text-ink" : "text-ink-3"}>
            {STEP_SHORT[st]}
          </span>
        ))}
      </div>
      {late && <p className="mt-2 text-[12px] font-medium text-[#ff6b61]">Просрочен с {days(left)} — общината трябва да отговори.</p>}
    </div>
  );
}
