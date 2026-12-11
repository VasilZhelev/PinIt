import type { Status } from "@/lib/types";
import { statusLabel } from "@/lib/strings.bg";

export function statusColor(s: Status) {
  return `var(--s-${s})`;
}

export function StatusPill({ status, small }: { status: Status; small?: boolean }) {
  const c = statusColor(status);
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-semibold ${small ? "px-2 py-0.5 text-[12px]" : "px-2.5 py-1 text-[13px]"}`}
      style={{ color: c, background: `color-mix(in srgb, ${c} 15%, transparent)` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />
      {statusLabel[status]}
    </span>
  );
}

const DAY = 86400000;

export function DeadlineBadge({
  deadline,
  overdue,
  status,
  small,
}: {
  deadline: string;
  overdue: boolean;
  status: Status;
  small?: boolean;
}) {
  if (status === "fixed" || status === "confirmed") return null;
  // eslint-disable-next-line react-hooks/purity -- time-relative label
  const diff = new Date(deadline).getTime() - Date.now();
  const days = Math.ceil(Math.abs(diff) / DAY);
  const cls = small ? "px-2 py-0.5 text-[12px]" : "px-2.5 py-1 text-[13px]";
  if (overdue || diff < 0) {
    return (
      <span
        className={`inline-flex shrink-0 items-center rounded-full font-semibold ${cls}`}
        style={{ color: "var(--danger)", background: "color-mix(in srgb, var(--danger) 14%, transparent)" }}
      >
        Просрочен с {days} {days === 1 ? "ден" : "дни"}
      </span>
    );
  }
  const left = Math.ceil(diff / DAY);
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full bg-fill font-medium text-ink-2 ${cls}`}>
      {left <= 1 && diff < DAY / 2 ? "Срок: днес" : `Срок: ${left} ${left === 1 ? "ден" : "дни"}`}
    </span>
  );
}
