import Link from "next/link";
import { ChevronRight, Lock, LogOut, PlayCircle, ShieldCheck } from "lucide-react";
import { config } from "@/lib/config";
import { tAcc, tAuth, tStaff, tStory } from "@/lib/strings.bg";
import { signOut } from "@/app/login/actions";
import type { RankedSignal } from "@/lib/types";
import { avgFix, inSegment } from "./shared";

/** Staff profile: who is signed in, the city's numbers, category deadlines, sign out. */
export default function AdminProfile({ email, signals }: { email: string | null; signals: RankedSignal[] }) {
  const stats: [string, number | string][] = [
    [tStaff.total, signals.length],
    [tStaff.kpi.open, signals.filter((s) => inSegment(s, "open")).length],
    [tStaff.kpi.done, signals.filter((s) => inSegment(s, "confirmed")).length],
    [tStaff.kpi.avg, avgFix(signals)],
  ];
  const links = [
    { href: "/privacy", label: tAcc.privacy, Icon: Lock },
    { href: "/story", label: tStory.howRow, Icon: PlayCircle },
  ];
  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-xl p-4">
        <section className="flex items-center gap-3.5 rounded-2xl bg-card p-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent text-[24px] font-bold uppercase text-white">
            {(email ?? "?").slice(0, 1)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[17px] font-semibold">{email ?? "—"}</p>
            <p className="flex items-center gap-1 text-[13px] font-medium text-accent">
              <ShieldCheck size={14} aria-hidden /> {tStaff.role}
            </p>
            <p className="text-[13px] text-ink-2">{config.name}</p>
          </div>
        </section>

        <h2 className="mt-6 px-1 text-[20px] font-bold">{tStaff.handled}</h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {stats.map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-card px-3 py-3">
              <p className="num text-[28px]">{value}</p>
              <p className="mt-1 text-[12px] text-ink-2">{label}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-6 px-1 text-[20px] font-bold">{tStaff.sla}</h2>
        <ul className="mt-2 divide-y divide-hair rounded-2xl bg-card px-3.5">
          {config.categories.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-[15px]">
              <span className="min-w-0">
                <span className="block truncate font-medium">{c.name}</span>
                <span className="block truncate text-[12px] text-ink-2">{config.departments.find((d) => d.id === c.department)?.name}</span>
              </span>
              <span className="shrink-0 tabular-nums text-ink-2">{tStaff.days(c.slaDays)}</span>
            </li>
          ))}
        </ul>

        <ul className="mt-6 divide-y divide-hair rounded-2xl bg-card px-3.5">
          {links.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link href={href} className="flex min-h-[52px] items-center gap-3 text-[15px] font-semibold">
                <Icon size={18} className="text-ink-2" aria-hidden />
                <span className="flex-1">{label}</span>
                <ChevronRight size={17} className="text-ink-3" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>

        <form action={signOut} className="mt-5 pb-4">
          <button className="btn btn-danger w-full">
            <LogOut size={18} aria-hidden /> {tAuth.signOut}
          </button>
        </form>
      </div>
    </div>
  );
}
