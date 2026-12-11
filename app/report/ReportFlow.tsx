"use client";
import { hideOnError } from "@/lib/img";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Camera, Check, ChevronLeft, ImageIcon, LocateFixed, Loader2, Sparkles, Users } from "lucide-react";
import { PickMap } from "@/components/map";
import { Sheet } from "@/components/Sheet";
import { CategoryIcon } from "@/components/CategoryIcon";
import { StatusPill } from "@/components/StatusPill";
import { useToast } from "@/components/Toast";
import { config, getCategory, getDepartment, inBounds, MUNI } from "@/lib/config";
import { fmtAgo, fmtDate, t } from "@/lib/strings.bg";
import { blobToBase64, resizeImage, uploadPhoto } from "@/lib/photo";
import { addPlusOne, getReporterToken, setMine } from "@/lib/reporter";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { createSignal } from "@/app/actions";
import type { Signal } from "@/lib/types";

type Step = 1 | 2 | 3 | "done";
type Upload = { state: "idle" | "uploading" | "done" | "error"; url: string | null };
type Suggestion = {
  valid: boolean;
  description: string;
  category?: string | null;
  severity?: number;
  has_people_or_plates?: boolean;
} | null;

function distM(a: [number, number], b: [number, number]) {
  const toR = (d: number) => (d * Math.PI) / 180;
  const x = toR(b[1] - a[1]) * Math.cos(toR((a[0] + b[0]) / 2));
  const y = toR(b[0] - a[0]);
  return Math.sqrt(x * x + y * y) * 6371000;
}

export default function ReportFlow() {
  const router = useRouter();
  const toast = useToast();
  const [step, setStep] = useState<Step>(1);

  // step 1
  const [preview, setPreview] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const [upload, setUpload] = useState<Upload>({ state: "idle", url: null });
  const uploadPromise = useRef<Promise<string | null> | null>(null);
  const blobRef = useRef<Blob | null>(null);
  const [suggestion, setSuggestion] = useState<Suggestion>(null);
  const [classifying, setClassifying] = useState(false);
  const aiNote = useRef("");

  // step 2
  const [center, setCenter] = useState<[number, number]>(config.map.center);
  const [pos, setPos] = useState<[number, number]>(config.map.center);
  const [locMsg, setLocMsg] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const askedGps = useRef(false);

  // step 3
  const [category, setCategory] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [catErr, setCatErr] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState<string | null>(null);
  const [dups, setDups] = useState<Signal[]>([]);

  // done
  const [created, setCreated] = useState<{ id: string; createdAt: string } | null>(null);

  const startUpload = useCallback((blob: Blob) => {
    setUpload({ state: "uploading", url: null });
    const p = uploadPhoto(blob, "signals")
      .then((url) => {
        setUpload({ state: "done", url });
        return url;
      })
      .catch(() => {
        setUpload({ state: "error", url: null });
        return null;
      });
    uploadPromise.current = p;
    return p;
  }, []);

  const classify = useCallback(async (blob: Blob) => {
    setClassifying(true);
    try {
      const image = await blobToBase64(blob);
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image }),
        signal: AbortSignal.timeout(12000),
      });
      const j = (await res.json()) as Suggestion;
      if (!j || typeof j.valid !== "boolean") return;
      setSuggestion(j);
      if (!j.valid) {
        const prev = aiNote.current;
        aiNote.current = "";
        if (prev) setNote((n) => (n === prev ? "" : n));
        return;
      }
      const cat = j.category && getCategory(j.category) ? j.category : null;
      if (cat) setCategory((c) => c ?? cat);
      // Prefill the note with the AI description unless the user typed their own.
      const prev = aiNote.current;
      aiNote.current = j.description;
      if (j.description) setNote((n) => (!n || n === prev ? j.description : n));
    } catch {
      /* AI is optional */
    } finally {
      setClassifying(false);
    }
  }, []);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setPhotoErr(null);
    setProcessing(true);
    try {
      const blob = await resizeImage(f);
      blobRef.current = blob;
      setPreview((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(blob);
      });
      setSuggestion(null);
      if (supabaseConfigured()) startUpload(blob);
      classify(blob);
    } catch {
      setPhotoErr(t.photoError);
    } finally {
      setProcessing(false);
    }
  }

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setLocMsg(t.locDenied);
      return;
    }
    setLocating(true);
    setLocMsg(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        const { latitude: la, longitude: ln } = p.coords;
        if (inBounds(la, ln)) {
          setCenter([la, ln]);
          setPos([la, ln]);
        } else {
          setLocMsg(t.locOutside);
        }
      },
      () => {
        setLocating(false);
        setLocMsg(t.locDenied);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }, []);

  useEffect(() => {
    if (step === 2 && !askedGps.current) {
      askedGps.current = true;
      locate();
    }
  }, [step, locate]);

  async function ensurePhotoUrl(): Promise<string | null> {
    if (!blobRef.current) return null;
    if (upload.state === "done") return upload.url;
    if (upload.state === "uploading" && uploadPromise.current) return uploadPromise.current;
    return startUpload(blobRef.current);
  }

  async function submit(force = false) {
    if (!category) {
      setCatErr(true);
      return;
    }
    setSending(true);
    setSendErr(null);
    try {
      if (!force && supabaseConfigured()) {
        const { data } = await getSupabase().rpc("nearby_signals", {
          p_lat: pos[0],
          p_lng: pos[1],
          p_category: category,
          p_muni: MUNI,
          p_radius: 50,
        });
        const open = ((data ?? []) as Signal[]).filter((s) => s.status !== "confirmed" && s.status !== "fixed");
        if (open.length) {
          setDups(open);
          setSending(false);
          return;
        }
      }
      const photoUrl = await ensurePhotoUrl();
      if (blobRef.current && !photoUrl) {
        setSendErr(t.uploadError);
        setSending(false);
        return;
      }
      const res = await createSignal({
        category,
        description: note,
        photoUrl,
        lat: pos[0],
        lng: pos[1],
        token: getReporterToken(),
        severity: suggestion?.valid ? suggestion.severity : undefined,
      });
      if (!res.ok) {
        setSendErr(res.error === "config" ? t.notConfigured : t.sendError);
        setSending(false);
        return;
      }
      setMine(res.data.id, "new");
      setCreated(res.data);
      setDups([]);
      setStep("done");
    } catch {
      setSendErr(t.sendError);
    }
    setSending(false);
  }

  async function plusOne(s: Signal) {
    setSending(true);
    const { error } = await getSupabase()
      .from("confirmations")
      .insert({ signal_id: s.id, reporter_token: getReporterToken() });
    setSending(false);
    if (error && error.code !== "23505") {
      setSendErr(t.sendError);
      setDups([]);
      return;
    }
    addPlusOne(s.id);
    setMine(s.id, s.status);
    toast({ text: t.dupThanks, tone: "ok" });
    router.push(`/s/${s.id}`);
  }

  // Each step gets a history entry, so the phone's back gesture goes to the previous step, not off the page.
  const go = (n: 2 | 3) => {
    history.pushState({ pinitStep: n }, "");
    setStep(n);
  };
  // Re-open the location step where the user left the pin.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only on step change
    if (step === 2) setCenter(pos);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run only when the step changes
  }, [step]);
  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const n = (e.state?.pinitStep as number | undefined) ?? 1;
      setStep((cur) => (cur === "done" ? cur : (n as Step)));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const back = () => {
    if (step === 1 || step === "done") router.push("/");
    else history.back();
  };

  if (step === "done" && created) {
    const cat = getCategory(category)!;
    const dept = getDepartment(cat.department);
    const deadline = new Date(new Date(created.createdAt).getTime() + cat.slaDays * 86400000);
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-6 pb-safe pt-safe text-center">
        <div className="anim-pin mb-6 flex h-24 w-24 items-center justify-center rounded-full" style={{ background: "color-mix(in srgb, var(--s-fixed) 16%, transparent)" }}>
          <Check size={48} strokeWidth={2.6} style={{ color: "var(--s-fixed)" }} aria-hidden />
        </div>
        <h1 className="text-[30px] font-bold leading-tight">{t.successTitle}</h1>
        <p className="mt-3 max-w-xs text-[17px] text-ink-2">{t.successBody(dept?.name ?? "Общината", fmtDate(deadline))}</p>
        <p className="mt-2 max-w-xs text-[15px] text-ink-2">{t.successNotify}</p>
        <div className="mt-10 flex w-full max-w-sm flex-col gap-3">
          <Link href={`/s/${created.id}`} className="btn btn-primary w-full">
            {t.successTrack}
          </Link>
          <Link href="/" className="btn btn-plain w-full">
            {t.successHome}
          </Link>
        </div>
      </main>
    );
  }

  const stepNum = step as number;
  return (
    <main className="flex h-dvh flex-col bg-bg">
      <header className="relative z-[1001] flex items-center justify-between bg-bg px-2 pt-safe pb-2">
        <button onClick={back} className="flex min-h-[44px] min-w-[44px] items-center gap-0.5 rounded-xl pr-2 text-[17px] text-accent" aria-label={t.back}>
          <ChevronLeft size={28} aria-hidden /> {t.back}
        </button>
        <div className="flex items-center gap-1.5" aria-label={t.step(stepNum, 3)}>
          {[1, 2, 3].map((n) => (
            <span key={n} className="h-1.5 rounded-full transition-all" style={{ width: n === stepNum ? 22 : 8, background: n <= stepNum ? "var(--accent)" : "var(--ink-3)" }} />
          ))}
        </div>
        <span className="min-w-[72px] pr-3 text-right text-[15px] text-ink-2">{t.step(stepNum, 3)}</span>
      </header>

      {step === 1 && (
        <section className="flex flex-1 flex-col overflow-y-auto px-5">
          <h1 className="text-[30px] font-bold leading-tight">{t.photoTitle}</h1>
          <p className="mt-1 text-[17px] text-ink-2">{t.photoHint}</p>
          <label className="relative mt-5 flex min-h-[260px] flex-1 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-3xl bg-card shadow-sm">
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={onFile} />
            {preview ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview} alt="" className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-glass px-4 py-2 text-[15px] font-semibold backdrop-blur-xl">
                  {t.retake}
                </span>
                {upload.state === "uploading" && (
                  <span className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-glass backdrop-blur-xl">
                    <Loader2 size={18} className="spin" aria-hidden />
                  </span>
                )}
              </>
            ) : processing ? (
              <span className="flex items-center gap-2 text-ink-2">
                <Loader2 className="spin" size={20} aria-hidden /> {t.photoProcessing}
              </span>
            ) : (
              <>
                <span className="flex h-20 w-20 items-center justify-center rounded-full bg-accent text-white shadow-float">
                  <Camera size={36} aria-hidden />
                </span>
                <span className="mt-4 text-[19px] font-semibold">{t.takePhoto}</span>
              </>
            )}
          </label>
          {!preview && (
            <label className="btn btn-plain mt-3 w-full cursor-pointer">
              <input type="file" accept="image/*" className="sr-only" onChange={onFile} />
              <ImageIcon size={20} aria-hidden /> {t.choosePhoto}
            </label>
          )}
          {classifying ? (
            <div className="mt-3 flex min-h-[44px] items-center gap-2 rounded-2xl bg-card px-4 py-2 text-[15px]">
              <Sparkles size={18} className="text-accent" aria-hidden />
              <span className="text-ink-2">{t.aiThinking}</span>
            </div>
          ) : suggestion?.valid === false ? (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2.5 rounded-2xl px-4 py-3 text-[15px]"
              style={{ background: "color-mix(in srgb, var(--danger) 12%, var(--card))" }}
            >
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden />
              <span>
                <b className="font-semibold">{t.aiNotIssue}</b>
                {suggestion.description && (
                  <span className="block text-ink-2">
                    {t.aiSeen}: {suggestion.description}
                  </span>
                )}
                <span className="block text-ink-2">{t.aiNotIssueHint}</span>
              </span>
            </div>
          ) : suggestion?.valid ? (
            <div className="mt-3 flex min-h-[44px] items-start gap-2.5 rounded-2xl bg-card px-4 py-2.5 text-[15px]">
              <Sparkles size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
              <span>
                {suggestion.description && <span className="block font-semibold">{suggestion.description}</span>}
                {suggestion.category && getCategory(suggestion.category) && (
                  <span className="block text-ink-2">
                    {t.aiSuggest}: {getCategory(suggestion.category)?.name}
                  </span>
                )}
              </span>
            </div>
          ) : null}
          {suggestion?.has_people_or_plates && <p className="mt-2 text-[14px] text-ink-2">{t.aiPeopleHint}</p>}
          {photoErr && <p className="mt-3 text-[15px] text-danger">{photoErr}</p>}
          <div className="sticky bottom-0 mt-4 bg-bg pb-safe pt-2">
            <button
              className="btn btn-primary w-full"
              disabled={!preview || processing || suggestion?.valid === false}
              onClick={() => go(2)}
            >
              {t.next}
            </button>
            {suggestion?.valid === false && (
              <button className="btn btn-plain mt-2 w-full" onClick={() => go(2)}>
                {t.continueAnyway}
              </button>
            )}
            {!preview && <p className="mt-2 text-center text-[13px] text-ink-2">{t.photoRequired}</p>}
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="relative flex flex-1 flex-col">
          <div className="px-5 pb-3">
            <h1 className="text-[30px] font-bold leading-tight">{t.locTitle}</h1>
            <p className="mt-1 text-[15px] text-ink-2">{locating ? t.locFinding : locMsg ?? t.locHint}</p>
          </div>
          <div className="relative flex-1 overflow-hidden">
            <PickMap center={center} onMove={(la, ln) => setPos([la, ln])} />
            <button
              onClick={locate}
              className="absolute bottom-4 right-4 z-[600] flex h-12 w-12 items-center justify-center rounded-full bg-glass shadow-float backdrop-blur-xl"
              aria-label={t.locMe}
            >
              {locating ? <Loader2 size={22} className="spin" aria-hidden /> : <LocateFixed size={22} className="text-accent" aria-hidden />}
            </button>
          </div>
          <div className="bg-bg px-5 pb-safe pt-3">
            <button className="btn btn-primary w-full" onClick={() => go(3)}>
              {t.locConfirm}
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="flex flex-1 flex-col overflow-y-auto px-5">
          <h1 className="text-[30px] font-bold leading-tight">{t.catTitle}</h1>
          <div className="mt-4 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label={t.catTitle}>
            {config.categories.map((c) => {
              const on = category === c.id;
              return (
                <button
                  key={c.id}
                  role="radio"
                  aria-checked={on}
                  aria-label={c.name}
                  onClick={() => {
                    setCategory(c.id);
                    setCatErr(false);
                  }}
                  className="relative flex min-h-[84px] flex-col items-start justify-between gap-2 rounded-2xl p-3 text-left transition-colors"
                  style={{
                    background: on ? "color-mix(in srgb, var(--accent) 14%, var(--card))" : "var(--card)",
                    boxShadow: on ? "inset 0 0 0 2px var(--accent)" : "none",
                  }}
                >
                  <CategoryIcon name={c.icon} className={on ? "text-accent" : "text-ink-2"} />
                  <span className="text-[15px] font-semibold leading-tight">{c.name}</span>
                  {suggestion?.category === c.id && (
                    <Sparkles size={14} className="absolute right-3 top-3 text-accent" aria-label={t.aiSuggest} />
                  )}
                </button>
              );
            })}
          </div>
          {catErr && <p className="mt-2 text-[15px] text-danger">{t.catRequired}</p>}
          <label className="mt-5 block text-[15px] font-medium text-ink-2" htmlFor="note">
            {t.noteLabel}
          </label>
          <textarea
            id="note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder={t.notePlaceholder}
            className="field mt-1.5 resize-none bg-card"
          />
          {sendErr && <p className="mt-3 text-[15px] text-danger">{sendErr}</p>}
          <div className="sticky bottom-0 mt-auto bg-bg pb-safe pt-4">
            <button className="btn btn-primary w-full" disabled={sending} onClick={() => submit(false)}>
              {sending ? (
                <>
                  <Loader2 size={20} className="spin" aria-hidden /> {t.sending}
                </>
              ) : (
                t.send
              )}
            </button>
          </div>
        </section>
      )}

      <Sheet open={dups.length > 0} onClose={() => setDups([])} label={t.dupTitle}>
        {dups[0] && (
          <div className="px-5 pb-2 pt-1">
            <h2 className="text-[24px] font-bold leading-tight">{t.dupTitle}</h2>
            <p className="mt-1 text-[15px] text-ink-2">{t.dupBody}</p>
            {dups[0].photo_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img onError={hideOnError} src={dups[0].photo_url} alt="" className="mt-4 aspect-[4/3] w-full rounded-2xl bg-fill object-cover" />
            )}
            <p className="mt-3 text-[17px] font-semibold">
              {getCategory(dups[0].category_id)?.name}, {t.metersAway(Math.max(1, Math.round(distM(pos, [dups[0].lat, dups[0].lng]))))}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[14px] text-ink-2">
              <StatusPill status={dups[0].status} />
              <span>{fmtAgo(dups[0].created_at)}</span>
              <span className="flex items-center gap-1">
                <Users size={15} aria-hidden /> {t.peopleSee(dups[0].confirmations_count + 1)}
              </span>
            </div>
            {dups[0].description && <p className="mt-2 text-[16px]">{dups[0].description}</p>}
            <div className="mt-5 flex flex-col gap-2.5">
              <button className="btn btn-primary w-full" disabled={sending} onClick={() => plusOne(dups[0])}>
                {t.dupConfirm}
              </button>
              <button className="btn btn-plain w-full" disabled={sending} onClick={() => submit(true)}>
                {t.dupNew}
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </main>
  );
}
