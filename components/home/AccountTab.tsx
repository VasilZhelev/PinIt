"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Home, Lock, LogOut, PlayCircle, ShieldCheck, User } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { StatusPill } from "@/components/StatusPill";
import { hideOnError } from "@/lib/img";
import { getCategory } from "@/lib/config";
import { fmtAgo, t, tAcc, tAddr, tAuth, tGo, tNeeds, tStory } from "@/lib/strings.bg";
import { signOut } from "@/app/login/actions";
import type { Address, RankedSignal } from "@/lib/types";
import type { NeedsInfo } from "./NavigateTab";
import { TAB_BAR_SPACE } from "./TabBar";

type Me = { email: string | null; role: "citizen" | "admin" } | null;
const SHOW = 4;

/** "Акаунт" tab: who you are, your reports, settings and sign-out. */
export function AccountTab({ me, needs, mine, addresses }: { me: Me; needs: NeedsInfo; mine: RankedSignal[]; addresses: Address[] }) {
  const [all, setAll] = useState(false);
  const staff = me?.role === "admin";
  const done = mine.filter((s) => s.status === "fixed" || s.status === "confirmed").length;
  const list = all ? mine : mine.slice(0, SHOW);
  const hasNeeds = !!needs && (needs.avoidAll || needs.avoid.length > 0);

  return (
    <div className={`anim-tab h-full overflow-y-auto pt-safe ${TAB_BAR_SPACE}`}>
      <div className="mx-auto max-w-xl px-4">
        <h1 className="pt-5 text-[32px] font-bold leading-tight tracking-[-0.02em]">{tAcc.title}</h1>

        {/* Profile */}
        <section className="mt-4 flex items-center gap-3.5 rounded-[14px] bg-card p-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-accent text-[24px] font-bold uppercase text-white">
            {(me?.email ?? "?").slice(0, 1)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px] font-semibold">{me?.email ?? "—"}</p>
            <span
              className={`mt-1 inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[12px] font-semibold ${
                staff ? "bg-accent/20 text-accent" : "bg-fill text-ink-2"
              }`}
            >
              {staff ? <ShieldCheck size={13} aria-hidden /> : <User size={13} aria-hidden />}
              {tAuth.role[me?.role ?? "citizen"]}
            </span>
          </div>
        </section>

        {/* Stats */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {(
            [
              [tAcc.stats.all, mine.length, "text-ink"],
              [tAcc.stats.open, mine.length - done, "text-[#ff9f0a]"],
              [tAcc.stats.done, done, "text-[#30d158]"],
            ] as const
          ).map(([label, n, color]) => (
            <div key={label} className="rounded-[12px] bg-card px-3 py-3">
              <p className={`text-[26px] font-bold leading-none tabular-nums ${color}`}>{n}</p>
              <p className="mt-1 text-[12px] font-medium text-ink-2">{label}</p>
            </div>
          ))}
        </div>

        {/* My signals */}
        <h2 className="mt-7 px-1 text-[20px] font-bold">{tAcc.mySignals}</h2>
        <p className="px-1 text-[12px] text-ink-3">{tAcc.deviceNote}</p>
        {mine.length === 0 ? (
          <div className="mt-2 rounded-[12px] bg-card px-4 py-6 text-center">
            <p className="text-[15px] text-ink-2">{tAcc.empty}</p>
            <Link href="/report" className="btn btn-tinted mt-3 rounded-[12px]">
              {t.report}
            </Link>
          </div>
        ) : (
          <>
            <ul className="stagger mt-2 overflow-hidden rounded-[12px] bg-card">
              {list.map((s, i) => (
                <li key={s.id}>
                  <Link href={`/s/${s.id}`} className={`flex min-h-[64px] items-center gap-3 px-3.5 py-2.5 ${i ? "border-t border-hair" : ""}`}>
                    {s.photo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img onError={hideOnError} src={s.photo_url} alt="" className="h-11 w-11 shrink-0 rounded-[10px] bg-fill object-cover" />
                    ) : (
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-fill text-ink-2">
                        <CategoryIcon name={getCategory(s.category_id)?.icon} size={20} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{s.category_name}</span>
                      <span className="block text-[12px] text-ink-2">{fmtAgo(s.created_at)}</span>
                    </span>
                    <StatusPill status={s.status} small />
                    <ChevronRight size={17} className="shrink-0 text-ink-3" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            {mine.length > SHOW && (
              <button onClick={() => setAll((v) => !v)} className="mt-1 flex min-h-[44px] w-full items-center justify-center text-[15px] font-semibold text-accent">
                {all ? tAcc.showLess : tAcc.showAll(mine.length)}
              </button>
            )}
          </>
        )}

        {/* Settings */}
        <h2 className="mt-7 px-1 text-[20px] font-bold">{tAcc.settings}</h2>
        <ul className="mt-2 overflow-hidden rounded-[12px] bg-card">
          <li>
            <button onClick={() => (location.hash = "outages")} className="flex min-h-[56px] w-full items-center gap-3 px-3.5 py-2.5 text-left">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#5ac8fa] text-black">
                <Home size={17} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold">{tAddr.title}</span>
                <span className="block truncate text-[12px] text-ink-2">
                  {addresses.length ? addresses.map((a) => a.label).join(", ") : tAddr.add}
                </span>
              </span>
              <ChevronRight size={17} className="shrink-0 text-ink-3" aria-hidden />
            </button>
          </li>
          {!staff && (
            <li className="border-t border-hair">
              <Link href={`/profile/needs?next=${encodeURIComponent("/#account")}`} className="flex min-h-[56px] items-center gap-3 px-3.5 py-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#30d158] text-black">
                  <ShieldCheck size={17} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">{tNeeds.profileRow}</span>
                  <span className="block truncate text-[12px] text-ink-2">
                    {hasNeeds ? needs!.summary || tGo.needsSet : tNeeds.notSet}
                  </span>
                </span>
                <ChevronRight size={17} className="shrink-0 text-ink-3" aria-hidden />
              </Link>
            </li>
          )}
          <li className={staff ? "" : "border-t border-hair"}>
            <Link href="/privacy" className="flex min-h-[52px] items-center gap-3 px-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-fill text-ink-2">
                <Lock size={16} aria-hidden />
              </span>
              <span className="flex-1 text-[15px] font-semibold">{tAcc.privacy}</span>
              <ChevronRight size={17} className="shrink-0 text-ink-3" aria-hidden />
            </Link>
          </li>
          <li className="border-t border-hair">
            <Link href="/story" className="flex min-h-[52px] items-center gap-3 px-3.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-accent/15 text-accent">
                <PlayCircle size={16} aria-hidden />
              </span>
              <span className="flex-1 text-[15px] font-semibold">{tStory.howRow}</span>
              <ChevronRight size={17} className="shrink-0 text-ink-3" aria-hidden />
            </Link>
          </li>
        </ul>

        <form action={signOut} className="mt-5 pb-4">
          <button className="flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-[#ff453a]/15 text-[16px] font-semibold text-[#ff6b61]">
            <LogOut size={18} aria-hidden /> {tAuth.signOut}
          </button>
        </form>
      </div>
    </div>
  );
}
