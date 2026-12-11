"use client";
import { hideOnError } from "@/lib/img";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Loader2, MessageSquareText, Share2, Users, Video } from "lucide-react";
import { DeadlineBadge, StatusPill, statusColor } from "@/components/StatusPill";
import { CategoryIcon } from "@/components/CategoryIcon";
import { SignalsMap } from "@/components/map";
import { useToast } from "@/components/Toast";
import { getCategory } from "@/lib/config";
import { fmtDate, fmtDateTime, statusHint, statusLabel, t } from "@/lib/strings.bg";
import { addPlusOne, getMine, getPlusOnes, getReporterToken, setMine } from "@/lib/reporter";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { isReporter, reviewFix } from "@/app/actions";
import { RANKED_COLUMNS, type HistoryRow, type RankedSignal, type Status } from "@/lib/types";

export default function SignalView({ initial, history: h0 }: { initial: RankedSignal; history: HistoryRow[] }) {
  const toast = useToast();
  const [s, setS] = useState(initial);
  const [history, setHistory] = useState(h0);
  const [plussed, setPlussed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reporter, setReporter] = useState(false);

  const refetch = useCallback(async () => {
    const sb = getSupabase();
    const [a, b] = await Promise.all([
      sb.from("signals_ranked").select(RANKED_COLUMNS).eq("id", initial.id).maybeSingle(),
      sb.from("status_history").select("*").eq("signal_id", initial.id).order("created_at"),
    ]);
    if (a.data) setS(a.data as unknown as RankedSignal);
    if (b.data) setHistory(b.data as HistoryRow[]);
  }, [initial.id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read localStorage after hydration
    setPlussed(getPlusOnes().includes(initial.id));
    const mine = getMine();
    if (initial.id in mine) {
      setReporter(true);
      setMine(initial.id, initial.status);
    } else {
      isReporter(initial.id, getReporterToken()).then(setReporter);
    }
    if (!supabaseConfigured()) return;
    const sb = getSupabase();
    const ch = sb
      .channel(`signal-${initial.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "signals", filter: `id=eq.${initial.id}` }, () => refetch())
      .subscribe();
    return () => {
      sb.removeChannel(ch);
    };
  }, [initial.id, initial.status, refetch]);

  // Keep "last seen" status in sync so the watcher doesn't toast for what we are already looking at.
  useEffect(() => {
    if (reporter) setMine(s.id, s.status);
  }, [reporter, s.id, s.status]);

  async function plusOne() {
    setBusy(true);
    const { error } = await getSupabase().from("confirmations").insert({ signal_id: s.id, reporter_token: getReporterToken() });
    setBusy(false);
    if (error && error.code !== "23505") {
      toast({ text: t.genericError, tone: "error" });
      return;
    }
    addPlusOne(s.id);
    setPlussed(true);
    if (!error) setS((x) => ({ ...x, confirmations_count: x.confirmations_count + 1 }));
    toast({ text: t.dupThanks, tone: "ok" });
  }

  async function review(ok: boolean) {
    setBusy(true);
    const res = await reviewFix(s.id, getReporterToken(), ok);
    setBusy(false);
    if (!res.ok) {
      toast({ text: t.genericError, tone: "error" });
      return;
    }
    setS((x) => ({ ...x, status: ok ? "confirmed" : "reopened" }));
    setMine(s.id, ok ? "confirmed" : "reopened");
    toast({ text: ok ? t.thanksConfirm : t.thanksReopen, tone: ok ? "ok" : "info" });
    refetch();
  }

  async function share() {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title: s.category_name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast({ text: t.copied });
      }
    } catch {
      /* cancelled */
    }
  }

  const cat = getCategory(s.category_id);
  const closed = s.status === "fixed" || s.status === "confirmed";
  const unverifiedCam = s.source === "camera" && s.confirmations_count === 0;

  return (
    <main className="mx-auto min-h-dvh max-w-2xl pb-safe">
      <header className="sticky top-0 z-[1001] flex items-center justify-between bg-glass px-2 pt-safe pb-1 backdrop-blur-xl">
        <Link href="/" className="flex min-h-[44px] items-center gap-0.5 pr-2 text-[17px] text-accent">
          <ChevronLeft size={28} aria-hidden /> {t.successHome}
        </Link>
        <button onClick={share} className="flex h-11 w-11 items-center justify-center rounded-full text-accent" aria-label={t.share}>
          <Share2 size={21} aria-hidden />
        </button>
      </header>

      <div className="px-4">
        {/* Photos */}
        {s.after_photo_url && s.photo_url && s.status !== "reopened" ? (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Photo src={s.photo_url} label={t.before} />
            <Photo src={s.after_photo_url} label={t.after} accent />
          </div>
        ) : s.photo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img onError={hideOnError} src={s.photo_url} alt={s.category_name} className="mt-2 aspect-[4/3] w-full rounded-3xl bg-fill object-cover" />
        ) : null}

        <div className="mt-4 flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-card">
            <CategoryIcon name={cat?.icon} />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-[26px] font-bold leading-tight">{s.category_name}</h1>
            <p className="mt-0.5 text-[15px] text-ink-2">
              {[s.neighborhood, fmtDateTime(s.created_at)].filter(Boolean).join(", ")}
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <StatusPill status={s.status} />
          <DeadlineBadge deadline={s.deadline} overdue={s.overdue} status={s.status} />
          {s.source === "camera" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-fill px-2.5 py-1 text-[13px] font-medium text-ink-2">
              <Video size={14} aria-hidden /> {t.camera}
              {unverifiedCam && `, ${t.unverified}`}
            </span>
          )}
        </div>
        {unverifiedCam && <p className="mt-2 text-[15px] text-ink-2">{t.unverifiedHint}</p>}
        {s.description && <p className="mt-3 text-[17px]">{s.description}</p>}

        {/* Reporter review */}
        {reporter && s.status === "fixed" && (
          <section className="mt-5 rounded-3xl bg-card p-4">
            <h2 className="text-[20px] font-semibold">{t.isItFixed}</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn btn-primary px-3" disabled={busy} onClick={() => review(true)} style={{ background: "#248A3D" }}>
                {t.yesFixed}
              </button>
              <button className="btn btn-danger whitespace-nowrap px-3" disabled={busy} onClick={() => review(false)}>
                {t.notFixed}
              </button>
            </div>
          </section>
        )}

        {/* Staff reply */}
        {s.staff_reply && (
          <section className="mt-5 rounded-3xl bg-card p-4">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink-2">
              <MessageSquareText size={18} aria-hidden /> {t.staffReply}
            </h2>
            <p className="mt-1.5 text-[17px]">{s.staff_reply}</p>
            <p className="mt-1 text-[13px] text-ink-2">{s.department_name}</p>
          </section>
        )}

        {/* +1 */}
        <section className="mt-5 flex items-center gap-3 rounded-3xl bg-card p-4">
          <Users size={22} className="shrink-0 text-ink-2" aria-hidden />
          <p className="flex-1 text-[15px]">
            {reporter ? (
              <>
                <b className="font-semibold">{t.yourSignal}.</b> {statusHint[s.status]}{" "}
                {s.confirmations_count > 0 && t.confirmations(s.confirmations_count)}
              </>
            ) : (
              <span key={s.confirmations_count} className={plussed ? "num-pop" : undefined}>
                {t.confirmations(s.confirmations_count)}
              </span>
            )}
          </p>
          {!closed && !reporter && (
            <button className={`btn btn-sm ${plussed ? "btn-plain" : "btn-tinted"}`} disabled={plussed || busy} onClick={plusOne}>
              {busy ? <Loader2 size={18} className="spin" aria-hidden /> : plussed ? t.plusOneDone : t.plusOne}
            </button>
          )}
        </section>

        {/* Timeline */}
        <section className="mt-5 rounded-3xl bg-card p-4">
          <h2 className="mb-3 text-[20px] font-semibold">{t.timeline}</h2>
          <Timeline s={s} history={history} />
        </section>

        <section className="mt-5 h-48 overflow-hidden rounded-3xl">
          <SignalsMap signals={[s]} selectedId={s.id} flyTo={[s.lat, s.lng]} toggleClassName="right-2 top-2" />
        </section>
        <p className="mb-6 mt-3 text-center text-[13px] text-ink-2">
          {t.routedTo}: {s.department_name}
        </p>
      </div>
    </main>
  );
}

function Photo({ src, label, accent }: { src: string; label: string; accent?: boolean }) {
  return (
    <figure className="relative overflow-hidden rounded-2xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img onError={hideOnError} src={src} alt={label} className="aspect-[3/4] w-full bg-fill object-cover" />
      <figcaption
        className="absolute left-2 top-2 rounded-full px-2.5 py-1 text-[13px] font-semibold text-white"
        style={{ background: accent ? "var(--s-fixed)" : "rgba(0,0,0,.55)" }}
      >
        {label}
      </figcaption>
    </figure>
  );
}

const FLOW: Status[] = ["new", "accepted", "in_progress", "fixed", "confirmed"];

function Timeline({ s, history }: { s: RankedSignal; history: HistoryRow[] }) {
  const rows = history.length ? history : [{ id: "x", to_status: "new" as Status, created_at: s.created_at, note: null, photo_url: null, from_status: null, signal_id: s.id }];
  const future: Status[] =
    s.status === "reopened" ? ["in_progress", "fixed", "confirmed"] : FLOW.slice(FLOW.indexOf(s.status) + 1);
  return (
    <ol className="relative">
      {rows.map((r, i) => (
        <li key={r.id} className="relative flex gap-3 pb-4">
          <span className="relative z-10 mt-1 h-3.5 w-3.5 shrink-0 rounded-full ring-4 ring-card" style={{ background: statusColor(r.to_status) }} />
          {(i < rows.length - 1 || future.length > 0) && <span className="absolute left-[6px] top-5 h-full w-0.5 bg-hair" />}
          <div className="min-w-0">
            <div className="text-[16px] font-semibold">{statusLabel[r.to_status]}</div>
            <div className="text-[13px] text-ink-2">
              {fmtDateTime(r.created_at)}. {statusHint[r.to_status]}
            </div>
            {r.note && r.to_status !== "new" && <p className="mt-1 text-[15px]">„{r.note}“</p>}
          </div>
        </li>
      ))}
      {future.map((st, i) => (
        <li key={st} className="relative flex gap-3 pb-4 opacity-45 last:pb-0">
          <span className="relative z-10 mt-1 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-ink-3 bg-card" />
          {i < future.length - 1 && <span className="absolute left-[6px] top-5 h-full w-0.5 bg-hair" />}
          <div>
            <div className="text-[16px] font-medium">{statusLabel[st]}</div>
            {st === "fixed" && <div className="text-[13px] text-ink-2">{t.deadline(fmtDate(s.deadline))}</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
