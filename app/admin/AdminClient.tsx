"use client";
import { hideOnError } from "@/lib/img";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Camera, ExternalLink, List, Loader2, LogOut, Map as MapIcon, Navigation, Users, Video, X } from "lucide-react";
import { NavigationView } from "@/components/nav";
import { SignalsMap } from "@/components/map";
import { DeadlineBadge, StatusPill, statusColor } from "@/components/StatusPill";
import { CategoryIcon } from "@/components/CategoryIcon";
import { useLiveSignals } from "@/components/useLiveSignals";
import { useToast } from "@/components/Toast";
import { config, getCategory } from "@/lib/config";
import { fmtAgo, fmtDateTime, statusLabel, t } from "@/lib/strings.bg";
import { resizeImage, uploadPhoto } from "@/lib/photo";
import { OPEN_STATUSES, STATUSES, type HistoryRow, type RankedSignal, type Status } from "@/lib/types";
import { loadHistory, updateSignal } from "./actions";
import { signOut } from "@/app/login/actions";
import OutagesPanel from "./OutagesPanel";
import { DeadlineTag, StatusTag } from "./StatusTags";
import { tNav2, tOut } from "@/lib/strings.bg";

type Filters = { dept: string; hood: string; cat: string; status: string };

function sortRanked(a: RankedSignal, b: RankedSignal) {
  const ao = a.overdue ? 1 : 0;
  const bo = b.overdue ? 1 : 0;
  if (ao !== bo) return bo - ao;
  const aOpen = OPEN_STATUSES.includes(a.status) ? 1 : 0;
  const bOpen = OPEN_STATUSES.includes(b.status) ? 1 : 0;
  if (aOpen !== bOpen) return bOpen - aOpen;
  return Number(b.priority) - Number(a.priority);
}

export default function AdminClient({
  initial,
  loadError,
}: {
  initial: RankedSignal[];
  loadError: "config" | "network" | null;
}) {
  const toast = useToast();
  const { signals, refetch, error } = useLiveSignals(initial, "admin-signals");
  const [f, setF] = useState<Filters>({ dept: "", hood: "", cat: "", status: "open" });
  const [selected, setSelected] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"list" | "map">("list");
  const [tab, setTab] = useState<"signals" | "outages">("signals");
  const [alertCount, setAlertCount] = useState(0);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const known = useRef(new Set(initial.map((s) => s.id)));

  // Highlight and announce new signals arriving in realtime.
  useEffect(() => {
    const added = signals.filter((s) => !known.current.has(s.id));
    if (!added.length) return;
    added.forEach((s) => known.current.add(s.id));
    setFresh((prev) => new Set([...prev, ...added.map((s) => s.id)]));
    toast({ text: `Нов сигнал: ${added[0].category_name}`, tone: "info" });
    const tm = setTimeout(() => setFresh(new Set()), 8000);
    return () => clearTimeout(tm);
  }, [signals, toast]);

  const hoods = useMemo(() => {
    const extra = signals.map((s) => s.neighborhood).filter((n): n is string => !!n && !config.neighborhoods.includes(n));
    return [...config.neighborhoods, ...Array.from(new Set(extra)).sort()];
  }, [signals]);

  const list = useMemo(
    () =>
      signals
        .filter((s) => !f.dept || s.department_id === f.dept)
        .filter((s) => !f.hood || s.neighborhood === f.hood)
        .filter((s) => !f.cat || s.category_id === f.cat)
        .filter((s) =>
          f.status === "open" ? OPEN_STATUSES.includes(s.status) : f.status === "overdue" ? s.overdue : !f.status || s.status === f.status,
        )
        .sort(sortRanked),
    [signals, f],
  );

  const stats = useMemo(() => {
    const open = signals.filter((s) => OPEN_STATUSES.includes(s.status));
    const overdue = signals.filter((s) => s.overdue).length;
    const today = signals.filter((s) => new Date(s.created_at).toDateString() === new Date().toDateString()).length;
    const done = signals.filter((s) => s.fixed_at);
    const avgH = done.length
      ? done.reduce((a, s) => a + (new Date(s.fixed_at!).getTime() - new Date(s.created_at).getTime()), 0) / done.length / 3600000
      : null;
    return { open: open.length, overdue, today, avg: avgH === null ? "—" : avgH < 48 ? `${Math.round(avgH)} ч` : `${Math.round(avgH / 24)} дни` };
  }, [signals]);

  const sel = signals.find((s) => s.id === selected) ?? null;
  const set = (k: keyof Filters) => (e: React.ChangeEvent<HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  return (
    <main className="anim-tab flex h-dvh flex-col bg-bg pb-[calc(96px+env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between gap-3 border-b border-hair bg-card px-4 py-2 pt-safe lg:px-5">
        <Link href="/" className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/mark-128.png" alt="" width={30} height={30} className="rounded-lg" />
          <div className="leading-tight">
            <div className="text-[16px] font-bold">{t.adminTitle}</div>
            <div className="text-[12px] text-ink-2">{config.name}</div>
          </div>
        </Link>
        <div className="flex items-center gap-1">
          <div className="flex rounded-xl bg-fill p-1 lg:hidden">
            {(["list", "map"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setMobileView(v)}
                className={`flex h-9 w-11 items-center justify-center rounded-lg ${mobileView === v ? "bg-card shadow-sm" : ""}`}
                aria-label={v === "list" ? "Списък" : "Карта"}
                aria-pressed={mobileView === v}
              >
                {v === "list" ? <List size={18} aria-hidden /> : <MapIcon size={18} aria-hidden />}
              </button>
            ))}
          </div>
          <form action={signOut}>
            <button className="flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-[15px] text-ink-2" aria-label={t.logout}>
              <LogOut size={18} aria-hidden /> <span className="hidden sm:inline">{t.logout}</span>
            </button>
          </form>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Left: stats, filters, list */}
        <section className={`flex min-h-0 w-full flex-col lg:w-[460px] lg:shrink-0 lg:border-r lg:border-hair ${mobileView === "map" ? "hidden lg:flex" : "flex"}`}>
          <div className="flex gap-1 border-b border-hair bg-card p-2" role="tablist">
            {(["signals", "outages"] as const).map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl text-[15px] font-semibold ${tab === k ? "bg-fill" : "text-ink-2"}`}
              >
                {k === "signals" ? tOut.tabSignals : tOut.tabOutages}
                {k === "outages" && alertCount > 0 && (
                  <span className="rounded-full bg-danger px-1.5 text-[12px] font-bold text-white">{alertCount}</span>
                )}
              </button>
            ))}
          </div>
          <div className={tab === "outages" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
            <OutagesPanel onAlerts={setAlertCount} />
          </div>
          <div className={tab === "signals" ? "flex min-h-0 flex-1 flex-col" : "hidden"}>
          <div className="grid grid-cols-4 gap-px border-b border-hair bg-hair">
            <Stat label={t.stats.open} value={stats.open} />
            <Stat label={t.stats.overdue} value={stats.overdue} danger={stats.overdue > 0} onClick={() => setF((x) => ({ ...x, status: "overdue" }))} />
            <Stat label={t.stats.today} value={stats.today} />
            <Stat label={t.stats.avgResponse} value={stats.avg} />
          </div>
          <div className="grid grid-cols-2 gap-2 border-b border-hair bg-card p-3">
            <select className={`field text-[15px] ${f.status !== "open" ? "is-set" : ""}`} value={f.status} onChange={set("status")} aria-label="Статус">
              <option value="open">{t.openOnly}</option>
              <option value="overdue">Просрочени</option>
              <option value="">{t.allStatuses}</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {statusLabel[s]}
                </option>
              ))}
            </select>
            <select className={`field text-[15px] ${f.dept !== "" ? "is-set" : ""}`} value={f.dept} onChange={set("dept")} aria-label="Отдел">
              <option value="">{t.allDepartments}</option>
              {config.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select className={`field text-[15px] ${f.cat !== "" ? "is-set" : ""}`} value={f.cat} onChange={set("cat")} aria-label="Категория">
              <option value="">{t.allCategories}</option>
              {config.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select className={`field text-[15px] ${f.hood !== "" ? "is-set" : ""}`} value={f.hood} onChange={set("hood")} aria-label="Квартал">
              <option value="">{t.allNeighborhoods}</option>
              {hoods.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {(loadError || error) && (
              <p className="m-3 rounded-xl bg-card p-3 text-[15px] text-danger">
                {loadError === "config" ? t.notConfigured : t.offline}{" "}
                <button onClick={refetch} className="font-semibold text-accent">
                  {t.retry}
                </button>
              </p>
            )}
            {list.length === 0 ? (
              <p className="p-8 text-center text-[15px] text-ink-2">{t.listEmpty}</p>
            ) : (
              <ul className="divide-y divide-hair bg-card">
                {list.map((s) => (
                  <li key={s.id}>
                    <button
                      onClick={() => setSelected(s.id)}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-fill/50"
                      style={{
                        background: s.id === selected ? "color-mix(in srgb, var(--accent) 10%, transparent)" : fresh.has(s.id) ? "color-mix(in srgb, var(--s-in_progress) 14%, transparent)" : undefined,
                      }}
                    >
                      <span className="h-10 w-1 shrink-0 rounded-full" style={{ background: s.overdue ? "var(--danger)" : statusColor(s.status) }} />
                      {s.photo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img onError={hideOnError} src={s.photo_url} alt="" className="h-12 w-12 shrink-0 rounded-xl bg-fill object-cover" loading="lazy" />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-fill text-ink-2">
                          <CategoryIcon name={getCategory(s.category_id)?.icon} />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 truncate text-[15px] font-semibold">
                          {s.source === "camera" && <Video size={14} className="shrink-0 text-ink-2" aria-label={t.camera} />}
                          {s.category_name}
                        </span>
                        <span className="block truncate text-[13px] text-ink-2">
                          {[s.neighborhood, s.department_name, fmtAgo(s.created_at)].filter(Boolean).join(", ")}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-1.5">
                          <StatusTag status={s.status} />
                          <DeadlineTag deadline={s.deadline} overdue={s.overdue} status={s.status} />
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-[17px] font-bold leading-none tabular-nums">{Number(s.priority).toFixed(1)}</span>
                        <span className="text-[11px] text-ink-2">{t.priority}</span>
                        {s.confirmations_count > 0 && (
                          <span className="flex items-center gap-0.5 text-[12px] text-ink-2">
                            <Users size={12} aria-hidden /> +{s.confirmations_count}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          </div>
        </section>

        {/* Right: map */}
        <section className={`relative min-h-0 flex-1 ${mobileView === "list" ? "hidden lg:block" : "block"}`}>
          <SignalsMap signals={list} selectedId={selected} onSelect={setSelected} flyTo={sel ? [sel.lat, sel.lng] : null} zoomControl />
        </section>
      </div>

      {sel && <Drawer key={sel.id} s={sel} onClose={() => setSelected(null)} onChanged={refetch} />}
    </main>
  );
}

function Stat({ label, value, danger, onClick }: { label: string; value: number | string; danger?: boolean; onClick?: () => void }) {
  const C = onClick ? "button" : "div";
  return (
    <C onClick={onClick} className="bg-card px-3 py-2.5 text-left">
      <div className="text-[22px] font-bold tabular-nums leading-tight" style={{ color: danger ? "var(--danger)" : undefined }}>
        {value}
      </div>
      <div className="truncate text-[12px] text-ink-2">{label}</div>
    </C>
  );
}

function Drawer({ s, onClose, onChanged }: { s: RankedSignal; onClose: () => void; onChanged: () => void }) {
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
