"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, ExternalLink, Loader2, Navigation, Video, X } from "lucide-react";
import { NavigationView } from "@/components/nav";
import { DeadlineBadge, StatusPill, statusColor } from "@/components/StatusPill";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useToast } from "@/components/Toast";
import { getCategory } from "@/lib/config";
import { fmtDateTime, statusLabel, t, tNav2 } from "@/lib/strings.bg";
import { resizeImage, uploadPhoto } from "@/lib/photo";
import { hideOnError } from "@/lib/img";
import { OPEN_STATUSES, type HistoryRow, type RankedSignal, type Status } from "@/lib/types";
import { loadHistory, updateSignal } from "./actions";

/** Staff detail drawer: photos, facts, status actions, after-photo, reply and history. */
export default function Drawer({ s, onClose, onChanged }: { s: RankedSignal; onClose: () => void; onChanged: () => void }) {
  const [navOpen, setNavOpen] = useState(false);
  const toast = useToast();
  const [history, setHistory] = useState<HistoryRow[] | null>(null);
  const [reply, setReply] = useState(s.staff_reply ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [afterUrl, setAfterUrl] = useState<string | null>(s.status === "reopened" ? null : s.after_photo_url);
  const [afterErr, setAfterErr] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadHistory(s.id).then(setHistory);
  }, [s.id, s.status]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  async function run(label: string, patch: Parameters<typeof updateSignal>[1], okText: string) {
    setBusy(label);
    const res = await updateSignal(s.id, patch);
    setBusy(null);
    if (!res.ok) {
      if (res.error === "photo_required") setAfterErr(true);
      toast({
        text: res.error === "photo_required" ? t.afterPhotoRequired : res.error === "auth" ? "Влез отново." : t.genericError,
        tone: "error",
      });
      return;
    }
    toast({ text: okText, tone: "ok" });
    onChanged();
  }

  async function onAfter(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy("photo");
    try {
      const url = await uploadPhoto(await resizeImage(file), "after");
      setAfterUrl(url);
      setAfterErr(false);
    } catch {
      toast({ text: t.uploadError, tone: "error" });
    }
    setBusy(null);
  }

  const next: { status: Status; label: string; primary?: boolean }[] =
    s.status === "new"
      ? [
          { status: "accepted", label: t.accept, primary: true },
          { status: "in_progress", label: t.startWork },
        ]
      : s.status === "accepted"
        ? [{ status: "in_progress", label: t.startWork, primary: true }]
        : s.status === "reopened"
          ? [{ status: "in_progress", label: t.restart, primary: true }]
          : [];

  return (
    <div className="fixed inset-0 z-[1600] flex justify-end" role="dialog" aria-modal aria-label={s.category_name}>
      <button aria-label={t.close} className="anim-fade absolute inset-0 bg-black/25" onClick={onClose} />
      <aside className="anim-drawer relative flex h-full w-full max-w-[480px] flex-col bg-bg shadow-float">
        <div className="flex items-center justify-between border-b border-hair bg-card px-4 py-2 pt-safe">
          <div className="flex min-w-0 items-center gap-2">
            <CategoryIcon name={getCategory(s.category_id)?.icon} />
            <h2 className="truncate text-[18px] font-semibold">{s.category_name}</h2>
          </div>
          <button onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full bg-fill" aria-label={t.close}>
            <X size={20} aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className={`grid gap-2 ${s.after_photo_url && s.status !== "reopened" ? "grid-cols-2" : "grid-cols-1"}`}>
            {s.photo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img onError={hideOnError} src={s.photo_url} alt={t.before} className="aspect-[4/3] w-full rounded-2xl bg-fill object-cover" />
            )}
            {s.after_photo_url && s.status !== "reopened" && (
              // eslint-disable-next-line @next/next/no-img-element
              <img onError={hideOnError} src={s.after_photo_url} alt={t.after} className="aspect-[4/3] w-full rounded-2xl bg-fill object-cover" />
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StatusPill status={s.status} />
            <DeadlineBadge deadline={s.deadline} overdue={s.overdue} status={s.status} />
            {s.source === "camera" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-fill px-2.5 py-1 text-[13px] font-medium text-ink-2">
                <Video size={14} aria-hidden /> {t.camera}
                {s.confirmations_count === 0 && `, ${t.unverified}`}
              </span>
            )}
          </div>
          {s.description && <p className="mt-3 text-[16px]">{s.description}</p>}

          <button onClick={() => setNavOpen(true)} className="btn btn-primary mt-4 w-full rounded-[12px]">
            <Navigation size={19} aria-hidden /> {tNav2.route}
          </button>
          {navOpen && <NavigationView dest={[s.lat, s.lng]} title={s.category_name} defaultMode="car" onClose={() => setNavOpen(false)} />}

          <dl className="mt-4 divide-y divide-hair overflow-hidden rounded-2xl bg-card text-[15px]">
            <Row k={t.priority} v={`${Number(s.priority).toFixed(1)}${s.near_sensitive ? " (чувствително място)" : ""}`} />
            <Row k={t.routedTo} v={s.department_name} />
            <Row k="Потвърждения" v={`+${s.confirmations_count}`} />
            <Row k={t.reported} v={fmtDateTime(s.created_at)} />
            <Row
              k={t.location}
              v={
                <a
                  className="inline-flex items-center gap-1 text-accent"
                  href={`https://www.openstreetmap.org/?mlat=${s.lat}&mlon=${s.lng}#map=18/${s.lat}/${s.lng}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {s.neighborhood ?? `${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}`} <ExternalLink size={14} aria-hidden />
                </a>
              }
            />
          </dl>

          {/* Actions */}
          {next.length > 0 && (
            <div className="mt-4 flex gap-2">
              {next.map((n) => (
                <button
                  key={n.status}
                  disabled={!!busy}
                  className={`btn flex-1 ${n.primary ? "btn-primary" : "btn-tinted"}`}
                  onClick={() => run(n.status, { status: n.status, reply }, `${statusLabel[n.status]}`)}
                >
                  {busy === n.status ? <Loader2 size={18} className="spin" aria-hidden /> : n.label}
                </button>
              ))}
            </div>
          )}

          {OPEN_STATUSES.includes(s.status) && (
            <div className="mt-4 rounded-2xl bg-card p-3">
              <div className="text-[15px] font-semibold">{t.afterPhoto}</div>
              <input ref={fileRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={onAfter} />
              {afterUrl ? (
                <button onClick={() => fileRef.current?.click()} className="mt-2 block w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={afterUrl} alt={t.after} className="aspect-[4/3] w-full rounded-xl object-cover" />
                </button>
              ) : (
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={busy === "photo"}
                  className="mt-2 flex min-h-[96px] w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed text-[15px] text-ink-2"
                  style={{ borderColor: afterErr ? "var(--danger)" : "var(--hair)" }}
                >
                  {busy === "photo" ? <Loader2 className="spin" aria-hidden /> : <Camera aria-hidden />}
                  {t.addAfterPhoto}
                </button>
              )}
              {afterErr && <p className="mt-2 text-[14px] text-danger">{t.afterPhotoRequired}</p>}
              <button
                className="btn mt-3 w-full text-white"
                style={{ background: "var(--s-fixed)" }}
                disabled={!!busy}
                onClick={() => {
                  if (!afterUrl) {
                    setAfterErr(true);
                    return;
                  }
                  run("fixed", { status: "fixed", afterPhotoUrl: afterUrl, reply }, statusLabel.fixed);
                }}
              >
                {busy === "fixed" ? <Loader2 size={18} className="spin" aria-hidden /> : t.markFixed}
              </button>
            </div>
          )}
          {s.status === "fixed" && <p className="mt-4 rounded-2xl bg-card p-3 text-[15px] text-ink-2">{t.waitingCitizen}</p>}

          <div className="mt-4">
            <label htmlFor="reply" className="text-[15px] font-semibold">
              {t.replyLabel}
            </label>
            <textarea
              id="reply"
              rows={3}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder={t.replyPlaceholder}
              className="field mt-1.5 resize-none bg-card"
            />
            <button
              className="btn btn-sm btn-tinted mt-2"
              disabled={!!busy || reply === (s.staff_reply ?? "")}
              onClick={() => run("reply", { reply }, t.saved)}
            >
              {busy === "reply" ? <Loader2 size={16} className="spin" aria-hidden /> : t.saveReply}
            </button>
          </div>

          <div className="mt-6">
            <h3 className="text-[15px] font-semibold">{t.timeline}</h3>
            {history === null ? (
              <p className="mt-2 text-[14px] text-ink-2">{t.loading}</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {history.map((h) => (
                  <li key={h.id} className="flex items-start gap-2 text-[14px]">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: statusColor(h.to_status) }} />
                    <span>
                      <b className="font-semibold">{statusLabel[h.to_status]}</b>{" "}
                      <span className="text-ink-2">{fmtDateTime(h.created_at)}</span>
                      {h.note && h.to_status !== "new" && <span className="block text-ink-2">„{h.note}“</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link href={`/s/${s.id}`} target="_blank" className="mt-6 inline-flex min-h-[44px] items-center gap-1 text-[15px] text-accent">
            Виж като гражданин <ExternalLink size={14} aria-hidden />
          </Link>
        </div>
      </aside>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2.5">
      <dt className="text-ink-2">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );
}
