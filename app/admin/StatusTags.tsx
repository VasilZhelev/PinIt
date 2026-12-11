import { AlarmClock, BadgeCheck, CircleCheck, CircleDashed, Hourglass, RotateCcw, ShieldCheck, Wrench, type LucideIcon } from "lucide-react";
import type { Status } from "@/lib/types";
import { statusLabel } from "@/lib/strings.bg";

// Staff list tags: each status has its own icon (not only color), compact square-ish shape.
const STATUS_ICON: Record<Status, LucideIcon> = {
  new: CircleDashed,
  accepted: CircleCheck,
  in_progress: Wrench,
  fixed: BadgeCheck,
  confirmed: ShieldCheck,
  reopened: RotateCcw,
};

const base = "inline-flex h-6 shrink-0 items-center gap-1 rounded-[6px] pl-1.5 pr-2 text-[12px] font-semibold leading-none";

export function StatusTag({ status }: { status: Status }) {
  const c = `var(--s-${status})`;
  const Icon = STATUS_ICON[status];
  return (
    <span className={base} style={{ color: c, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${c} 45%, transparent)` }}>
      <Icon size={13} strokeWidth={2.4} aria-hidden />
      {statusLabel[status]}
    </span>
  );
}

const DAY = 86400000;
const plural = (n: number) => `${n} ${n === 1 ? "ден" : "дни"}`;

/** Time left to the public deadline; overdue is a solid red tag so it is impossible to miss. */
export function DeadlineTag({ deadline, overdue, status }: { deadline: string; overdue: boolean; status: Status }) {
  if (status === "fixed" || status === "confirmed") return null;
  // eslint-disable-next-line react-hooks/purity -- time-relative label
  const diff = new Date(deadline).getTime() - Date.now();
  const days = Math.max(1, Math.ceil(Math.abs(diff) / DAY));
  if (overdue || diff < 0) {
    return (
      <span className={`${base} bg-[#ff453a] text-white`}>
        <AlarmClock size={13} strokeWidth={2.4} aria-hidden />
        Просрочен {plural(days)}
      </span>
    );
  }
  const soon = diff < DAY;
  return (
    <span
      className={`${base} ${soon ? "text-[#ff9f0a]" : "text-ink-2"}`}
      style={{ background: soon ? "color-mix(in srgb, #ff9f0a 16%, transparent)" : "var(--fill)" }}
    >
      <Hourglass size={12} strokeWidth={2.4} aria-hidden />
      {soon ? "Срок: днес" : `Остават ${plural(days)}`}
    </span>
  );
}
