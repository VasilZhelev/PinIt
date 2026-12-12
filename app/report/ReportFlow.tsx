"use client";
import { hideOnError } from "@/lib/img";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Camera, Check, ChevronLeft, ImageIcon, ImagePlus, LocateFixed, Loader2, PenLine, Send, Sparkles, Users, X } from "lucide-react";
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

type Step = 1 | 2 | "done";
type Upload = { state: "idle" | "uploading" | "done" | "error"; url: string | null };
type Extra = { id: string; preview: string; promise: Promise<string | null>; state: "uploading" | "done" | "error" };
const MAX_EXTRA = 3;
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
  const [noteOpen, setNoteOpen] = useState(false);
  const [catErr, setCatErr] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState<string | null>(null);
  const [dups, setDups] = useState<Signal[]>([]);

  // Photos of the surroundings (optional): help the AI judge whether people can pass the obstacle.
  const [extras, setExtras] = useState<Extra[]>([]);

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

  async function onExtraFile(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, MAX_EXTRA - extras.length);
    e.target.value = "";
    for (const f of files) {
      try {
        const blob = await resizeImage(f);
        const id = crypto.randomUUID();
        const promise = supabaseConfigured()
          ? uploadPhoto(blob, "signals")
              .then((url) => {
                setExtras((xs) => xs.map((x) => (x.id === id ? { ...x, state: "done" } : x)));
                return url;
              })
              .catch(() => {
                setExtras((xs) => xs.map((x) => (x.id === id ? { ...x, state: "error" } : x)));
                return null;
              })
          : Promise.resolve(null);
        setExtras((xs) => (xs.length >= MAX_EXTRA ? xs : [...xs, { id, preview: URL.createObjectURL(blob), promise, state: "uploading" }]));
      } catch {
        setPhotoErr(t.photoError);
      }
    }
  }
  const removeExtra = (id: string) =>
    setExtras((xs) => {
      const x = xs.find((y) => y.id === id);
      if (x) URL.revokeObjectURL(x.preview);
      return xs.filter((y) => y.id !== id);
    });

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) await takePhoto(f);
  }

  // ── In-app camera (step 1): live preview inside the viewfinder, so iOS does not jump to its Camera app.
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cam, setCam] = useState<"off" | "starting" | "live" | "denied" | "unsupported">("off");
  const [flash, setFlash] = useState(false);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCam((c) => (c === "live" || c === "starting" ? "off" : c));
  }, []);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCam("unsupported");
      return;
    }
    setCam("starting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false,
      });
      streamRef.current = stream;
      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        await v.play().catch(() => {});
      }
      setCam("live");
    } catch (err) {
      const name = (err as DOMException)?.name;
      setCam(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unsupported");
    }
  }, []);

  // Camera runs only while the photo step is on screen and no photo is chosen yet.
  useEffect(() => {
    if (step !== 1 || preview) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starts an external device
    void startCamera();
    return stopCamera;
  }, [step, preview, startCamera, stopCamera]);

  async function shoot() {
    const v = videoRef.current;
    if (!v || cam !== "live" || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    setFlash(true);
    setTimeout(() => setFlash(false), 180);
    try {
      navigator.vibrate?.(15);
    } catch {}
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
    if (!blob) return setPhotoErr(t.photoError);
    stopCamera();
    await takePhoto(new File([blob], "photo.jpg", { type: "image/jpeg" }));
  }

  async function takePhoto(f: File) {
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
      // One less tap: go straight to place + type; AI and upload finish in the background.
      if (step === 1) go(2);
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
      const extraPhotos = (await Promise.all(extras.map((x) => x.promise))).filter((u): u is string => !!u);
      const res = await createSignal({
        extraPhotos,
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
      // AI "can people pass this?" check runs in the background; the report never waits for it.
      void fetch("/api/assess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: res.data.id }),
        keepalive: true,
      }).catch(() => {});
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
  function go(n: 2) {
    history.pushState({ pinitStep: n }, "");
    setStep(n);
  }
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


  const blocked = suggestion?.valid === false;

  if (step === "done" && created) {
    const cat = getCategory(category)!;
    const dept = getDepartment(cat.department);
    const deadline = new Date(new Date(created.createdAt).getTime() + cat.slaDays * 86400000);
    return (
      <main className="theme-night flex min-h-dvh flex-col items-center justify-center px-6 pb-safe pt-safe text-center">
        <div className="anim-pin mb-8 flex h-28 w-28 items-center justify-center rounded-full bg-[#30d158] shadow-[0_0_60px_rgba(48,209,88,0.45)]">
          <Check size={56} strokeWidth={3} className="text-black" aria-hidden />
        </div>
        <h1 className="text-[34px] font-bold leading-tight tracking-tight">{t.successTitle}</h1>
        <p className="mt-3 max-w-xs text-[17px] text-ink-2">{t.successBody(dept?.name ?? "Общината", fmtDate(deadline))}</p>
        <p className="mt-2 max-w-xs text-[15px] text-ink-3">{t.successNotify}</p>
        <div className="mt-10 flex w-full max-w-sm flex-col gap-3">
          <Link href={`/s/${created.id}`} className="btn btn-primary h-[60px] w-full rounded-[22px] text-[18px]">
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
  const dots = (
    <div className="flex items-center gap-1.5" role="img" aria-label={t.step(stepNum, 2)}>
      {[1, 2].map((n) => (
        <span
          key={n}
          className="h-1.5 rounded-full transition-all"
          style={{ width: n === stepNum ? 22 : 8, background: n <= stepNum ? "var(--accent)" : "rgba(255,255,255,0.3)" }}
        />
      ))}
    </div>
  );
  const backBtn = (
    <button
      onClick={back}
      aria-label={t.back}
      className="glass-night flex h-11 w-11 items-center justify-center rounded-full text-white"
    >
      <ChevronLeft size={26} aria-hidden />
    </button>
  );

  return (
    <main className="theme-night fixed inset-0 flex flex-col overflow-hidden">
      {step === 1 && (
        <section className="flex flex-1 flex-col px-5 pb-safe pt-safe">
          <header className="flex items-center justify-between pt-1">
            {backBtn}
            {dots}
            <span className="w-11" />
          </header>
          <h1 className="mt-5 text-[34px] font-bold leading-tight tracking-[-0.02em]">{t.photoTitle}</h1>
          <p className="mt-1 text-[16px] leading-snug text-ink-2">{t.photoFirstHint}</p>

          {/* Viewfinder: live camera inside the app (falls back to the system camera) */}
          <div className="relative mt-5 flex flex-1 flex-col items-center justify-center overflow-hidden rounded-[24px] bg-card-2">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              aria-hidden
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${cam === "live" && !preview ? "opacity-100" : "opacity-0"}`}
            />
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <>
                {["left-4 top-4 border-l-[3px] border-t-[3px] rounded-tl-[14px]", "right-4 top-4 border-r-[3px] border-t-[3px] rounded-tr-[14px]", "bottom-4 left-4 border-b-[3px] border-l-[3px] rounded-bl-[14px]", "bottom-4 right-4 border-b-[3px] border-r-[3px] rounded-br-[14px]"].map((c) => (
                  <span key={c} aria-hidden className={`absolute h-9 w-9 border-white/80 ${c}`} />
                ))}
                {cam === "live" ? (
                  <span className="relative h-16 w-16 rounded-full border-2 border-white/50" aria-hidden />
                ) : cam === "denied" || cam === "unsupported" ? (
                  <label className="relative flex cursor-pointer flex-col items-center px-8 text-center">
                    <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={onFile} />
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-white">
                      <Camera size={28} aria-hidden />
                    </span>
                    <span className="mt-3 text-[16px] font-semibold text-white/90">{cam === "denied" ? t.camDenied : t.camUnsupported}</span>
                    {cam === "denied" && (
                      <span className="mt-1 text-[13px] leading-snug text-white/60">{t.camDeniedHint}</span>
                    )}
                  </label>
                ) : (
                  <span className="relative flex flex-col items-center">
                    <span className="viewfinder-pulse flex h-20 w-20 items-center justify-center rounded-full border-2 border-white/25" aria-hidden>
                      <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                    </span>
                    <span className="mt-4 text-[17px] font-semibold text-white/90">{cam === "starting" ? t.camStarting : t.aimHint}</span>
                  </span>
                )}
                <div className="absolute inset-x-0 bottom-8 flex flex-wrap justify-center gap-1.5 px-6">
                  {t.photoTips.map((tip, i) => (
                    <span key={tip} className="flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1.5 text-[13px] font-medium text-white/90 backdrop-blur">
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold">{i + 1}</span>
                      {tip}
                    </span>
                  ))}
                </div>
              </>
            )}
            {flash && <span className="absolute inset-0 bg-white" aria-hidden />}
            {processing && (
              <span className="absolute inset-0 flex items-center justify-center gap-2 bg-black/55 text-[15px] font-medium text-white">
                <Loader2 className="spin" size={22} aria-hidden /> {t.photoProcessing}
              </span>
            )}
          </div>
          {photoErr && <p className="mt-3 text-[15px] text-danger">{photoErr}</p>}

          {/* Camera controls */}
          {preview ? (
            <div className="flex gap-2 pb-2 pt-4">
              <button
                className="btn btn-plain h-[56px] shrink-0 rounded-[16px] px-5 text-[16px]"
                onClick={() => {
                  setPreview((old) => {
                    if (old) URL.revokeObjectURL(old);
                    return null;
                  });
                  blobRef.current = null;
                  setUpload({ state: "idle", url: null });
                  setSuggestion(null);
                }}
              >
                {t.retakeShort}
              </button>
              <button className="btn btn-primary h-[56px] flex-1 rounded-[16px] text-[18px]" onClick={() => go(2)}>
                {t.next}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 items-center pb-3 pt-5">
              <label className="flex cursor-pointer flex-col items-center gap-1 justify-self-start" aria-label={t.choosePhoto}>
                <input type="file" accept="image/*" className="sr-only" onChange={onFile} />
                <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-card-2 text-white">
                  <ImageIcon size={22} aria-hidden />
                </span>
                <span className="text-[12px] font-medium text-ink-2">{t.gallery}</span>
              </label>
              {cam === "live" || cam === "starting" ? (
                <button
                  type="button"
                  onClick={shoot}
                  disabled={cam !== "live" || processing}
                  aria-label={t.takePhoto}
                  className="flex flex-col items-center gap-1.5 justify-self-center disabled:opacity-60"
                >
                  <span className="flex h-[78px] w-[78px] items-center justify-center rounded-full border-[4px] border-white">
                  <span className="flex h-[62px] w-[62px] items-center justify-center rounded-full bg-accent text-white shadow-[0_8px_30px_rgba(62,166,255,0.45)]">
                    <Camera size={28} aria-hidden />
                  </span>
                </span>
                <span className="text-[13px] font-semibold">{t.takePhoto}</span>
                </button>
              ) : (
                <label className="flex cursor-pointer flex-col items-center gap-1.5 justify-self-center" aria-label={t.takePhoto}>
                  <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={onFile} />
                  <span className="flex h-[78px] w-[78px] items-center justify-center rounded-full border-[4px] border-white">
                  <span className="flex h-[62px] w-[62px] items-center justify-center rounded-full bg-accent text-white shadow-[0_8px_30px_rgba(62,166,255,0.45)]">
                    <Camera size={28} aria-hidden />
                  </span>
                </span>
                <span className="text-[13px] font-semibold">{t.takePhoto}</span>
                </label>
              )}
              <span />
            </div>
          )}
        </section>
      )}

      {step === 2 && (
        <section className="flex flex-1 flex-col">
          {/* Map: the pin stays centered, the map moves */}
          <div className="relative -mb-6 flex-1">
            <PickMap
              center={center}
              onMove={(la, ln) => setPos([la, ln])}
              toggleClassName="right-4 bottom-[100px]"
            />
            <div className="map-fade-top pointer-events-none absolute inset-x-0 top-0 z-[900] h-40" />
            <header className="absolute inset-x-0 top-0 z-[1000] px-4 pt-safe">
              <div className="flex items-center justify-between pt-1">
                {backBtn}
                {dots}
                <span className="w-11" />
              </div>
              <h1 className="mt-3 text-[28px] font-bold leading-tight text-white drop-shadow">{t.locTitle}</h1>
              <p className="text-[14px] text-white/80 drop-shadow">{locating ? t.locFinding : locMsg ?? t.whereWhat}</p>
            </header>
            <button
              onClick={locate}
              className="glass-night absolute bottom-10 right-4 z-[600] flex h-12 w-12 items-center justify-center rounded-full text-white"
              aria-label={t.locMe}
            >
              {locating ? <Loader2 size={22} className="spin" aria-hidden /> : <LocateFixed size={22} className="text-accent" aria-hidden />}
            </button>
          </div>

          {/* Sheet: photo + AI, type, note, send */}
          <div className="relative z-[1000] rounded-t-[28px] bg-bg px-4 pb-safe pt-4 shadow-[0_-12px_40px_rgba(0,0,0,0.5)]">
            <div className="flex items-center gap-3">
              <label className="relative h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-2xl bg-card-2" aria-label={t.retake}>
                <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={onFile} />
                {preview && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="" className="h-full w-full object-cover" />
                )}
                {upload.state === "uploading" && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                    <Loader2 size={18} className="spin text-white" aria-hidden />
                  </span>
                )}
              </label>
              <div className="min-w-0 flex-1 text-[14px] leading-snug">
                {classifying ? (
                  <span className="flex items-center gap-1.5 text-ink-2">
                    <Sparkles size={16} className="text-accent" aria-hidden /> {t.aiThinking}
                  </span>
                ) : blocked ? (
                  <span role="alert" className="flex items-start gap-1.5">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0 text-danger" aria-hidden />
                    <span>
                      <b className="font-semibold text-danger">{t.aiNotIssue}</b>
                      <span className="block text-ink-2">{t.aiNotIssueHint}</span>
                    </span>
                  </span>
                ) : suggestion?.valid && suggestion.description ? (
                  <span className="flex items-start gap-1.5">
                    <Sparkles size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                    <span className="line-clamp-2">{suggestion.description}</span>
                  </span>
                ) : (
                  <span className="text-ink-2">{t.retake}</span>
                )}
                {suggestion?.has_people_or_plates && <span className="block text-ink-3">{t.aiPeopleHint}</span>}
              </div>
            </div>

            {/* Surroundings photos (optional) */}
            <div className="mt-4">
              <div className="caps flex items-baseline gap-1.5 text-ink-2">
                {t.extraTitle} <span className="normal-case tracking-normal text-ink-3">· {t.extraOptional}</span>
              </div>
              <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1">
                {extras.map((x) => (
                  <div key={x.id} className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[12px] bg-card-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={x.preview} alt="" className="h-full w-full object-cover" />
                    {x.state === "uploading" && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/40">
                        <Loader2 size={16} className="spin text-white" aria-hidden />
                      </span>
                    )}
                    {x.state === "error" && (
                      <span className="absolute inset-0 flex items-center justify-center bg-black/50">
                        <AlertTriangle size={16} className="text-danger" aria-hidden />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeExtra(x.id)}
                      aria-label={t.extraRemove}
                      className="absolute right-0.5 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"
                    >
                      <X size={13} aria-hidden />
                    </button>
                  </div>
                ))}
                {extras.length < MAX_EXTRA && (
                  <label
                    className="flex h-16 w-16 shrink-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[12px] border border-dashed border-ink-3/60 text-ink-2"
                    aria-label={t.extraAdd}
                  >
                    <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={onExtraFile} />
                    <ImagePlus size={20} aria-hidden />
                    <span className="text-[11px] font-semibold">{extras.length}/{MAX_EXTRA}</span>
                  </label>
                )}
                {extras.length === 0 && <p className="self-center pl-1 text-[13px] leading-snug text-ink-3">{t.extraHint}</p>}
              </div>
            </div>

            <div className="caps mt-4 text-ink-2">{t.catTitle}</div>
            <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1" role="radiogroup" aria-label={t.catTitle}>
              {[...config.categories]
                .sort((a, b) => Number(b.id === suggestion?.category) - Number(a.id === suggestion?.category))
                .map((c) => {
                  const on = category === c.id;
                  return (
                    <button
                      key={c.id}
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        setCategory(c.id);
                        setCatErr(false);
                      }}
                      className={`flex h-12 shrink-0 items-center gap-2 rounded-full pl-3 pr-4 text-[15px] font-semibold transition-colors ${
                        on ? "bg-white text-black" : "bg-fill text-ink"
                      }`}
                    >
                      <CategoryIcon name={c.icon} className={on ? "text-black" : "text-ink-2"} />
                      {c.name}
                      {suggestion?.category === c.id && <Sparkles size={14} className="text-accent" aria-label={t.aiSuggest} />}
                    </button>
                  );
                })}
            </div>
            {catErr && <p className="mt-1 text-[14px] text-danger">{t.catRequired}</p>}

            {noteOpen ? (
              <textarea
                id="note"
                autoFocus
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={500}
                rows={2}
                aria-label={t.noteLabel}
                placeholder={t.notePlaceholder}
                className="field mt-3 resize-none bg-card-2"
              />
            ) : (
              <button
                onClick={() => setNoteOpen(true)}
                className="mt-2 flex min-h-[44px] w-full items-center gap-2 text-left text-[15px] text-ink-2"
              >
                <PenLine size={16} aria-hidden />
                <span className="truncate">{note || t.addNote}</span>
              </button>
            )}

            {sendErr && <p className="mt-2 text-[15px] text-danger">{sendErr}</p>}
            <button
              className="btn btn-primary mt-2 h-[60px] w-full rounded-[22px] text-[18px]"
              disabled={sending}
              onClick={() => submit(false)}
            >
              {sending ? (
                <>
                  <Loader2 size={20} className="spin" aria-hidden /> {t.sending}
                </>
              ) : (
                <>
                  <Send size={20} aria-hidden /> {blocked ? t.sendAnyway : t.send}
                </>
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
