"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LngLatBounds, Marker, type GeoJSONSource, type Map as MLMap } from "maplibre-gl";
import {
  ArrowUp,
  ArrowUpLeft,
  ArrowUpRight,
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  CornerUpLeft,
  CornerUpRight,
  ExternalLink,
  Flag,
  Footprints,
  Loader2,
  LocateFixed,
  MapPinOff,
  Navigation,
  RotateCw,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Undo2,
  Volume2,
  VolumeX,
  X,
  type LucideIcon,
} from "lucide-react";
import { useMaplibre } from "@/components/map/useMaplibre";
import { getCategory, inRegion, regionName } from "@/lib/config";
import { fmtAgo, statusLabel, tGo, tNav2 } from "@/lib/strings.bg";
import { CategoryIcon } from "@/components/CategoryIcon";
import type { Status } from "@/lib/types";
import {
  arrowKind,
  bearing,
  dist,
  fmtDist,
  fmtDuration,
  instruction,
  snap,
  type LngLat,
  type NavRoute,
  type Obstacle,
  type TravelMode,
} from "@/lib/nav";

type Phase = "preview" | "nav" | "arrived";
type AvoidInfo = { categories: string[]; avoided: number; onRoute: Obstacle[]; nearby: Obstacle[] };
type GeoErr = "denied" | "unavailable" | null;

const ROUTE_COLOR = "#0a84ff";
const OFF_ROUTE_M = 40; // farther than this from the line → reroute
const ARRIVE_M = 25;

const ARROW: Record<ReturnType<typeof arrowKind>, LucideIcon> = {
  left: CornerUpLeft,
  right: CornerUpRight,
  "slight-left": ArrowUpLeft,
  "slight-right": ArrowUpRight,
  uturn: Undo2,
  straight: ArrowUp,
  roundabout: RotateCw,
  arrive: Flag,
};

function speak(text: string) {
  try {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "bg-BG";
    const v = window.speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith("bg"));
    if (v) u.voice = v;
    window.speechSynthesis.speak(u);
  } catch {}
}

const hhmm = (ms: number) => new Date(ms).toLocaleTimeString("bg-BG", { hour: "2-digit", minute: "2-digit" });

export default function NavigationInner({
  dest,
  title,
  defaultMode = "car",
  avoid = true,
  onClose,
}: {
  /** [lat, lng] of the destination. */
  dest: [number, number];
  title: string;
  defaultMode?: TravelMode;
  /** Route around the obstacles from the user's profile needs (server decides what counts). */
  avoid?: boolean;
  onClose: () => void;
}) {
  const destLL: LngLat = useMemo(() => [dest[1], dest[0]], [dest]);
  const { ref, map } = useMaplibre({ center: destLL, zoom: 15, maxPitch: 60, minZoom: 10, maxZoom: 19 });

  const [mode, setMode] = useState<TravelMode>(defaultMode);
  const [pos, setPos] = useState<LngLat | null>(null);
  const [geoErr, setGeoErr] = useState<GeoErr>(() => ("geolocation" in navigator ? null : "unavailable"));
  // Clock for the arrival time; ticks so the ETA stays current.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 20000);
    return () => clearInterval(id);
  }, []);
  const [route, setRoute] = useState<NavRoute | null>(null);
  const [avoidInfo, setAvoidInfo] = useState<AvoidInfo | null>(null);
  // Obstacle card: which obstacle is open (id), so a tap on the map or the warning line shows what it is.
  const [openObs, setOpenObs] = useState<string | null>(null);
  const [routing, setRouting] = useState(false);
  const [routeErr, setRouteErr] = useState(false);
  const [phase, setPhase] = useState<Phase>("preview");
  const [follow, setFollow] = useState(true);
  const [voice, setVoice] = useState(true);
  const [stepIdx, setStepIdx] = useState(1);
  const [geoTry, setGeoTry] = useState(0);

  const offCount = useRef(0);
  const lastReroute = useRef(0);
  const spoken = useRef<{ step: number; near: boolean }>({ step: -1, near: false });

  // ── GPS ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setGeoErr(null);
        setPos([p.coords.longitude, p.coords.latitude]);
      },
      (e) => setGeoErr(e.code === e.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [geoTry]);

  // ── Routing ──────────────────────────────────────────────────────────
  const fetchRoute = useCallback(
    async (from: LngLat, m: TravelMode) => {
      setRouting(true);
      setRouteErr(false);
      try {
        const q = new URLSearchParams({
          fromLng: String(from[0]),
          fromLat: String(from[1]),
          toLng: String(destLL[0]),
          toLat: String(destLL[1]),
          mode: m,
          avoid: avoid ? "1" : "0",
        });
        const res = await fetch(`/api/route?${q}`);
        if (!res.ok) throw new Error("route");
        const r = (await res.json()) as NavRoute & { avoid?: AvoidInfo | null };
        setRoute(r);
        setAvoidInfo(r.avoid ?? null);
        setStepIdx(Math.min(1, r.steps.length - 1));
        spoken.current = { step: -1, near: false };
      } catch {
        setRouteErr(true);
      } finally {
        setRouting(false);
      }
    },
    [destLL, avoid],
  );

  // First route as soon as we know where the user is; again when the travel mode changes.
  const havePos = pos != null;
  // Navigation is only for people inside the served region (the route API enforces it too).
  const outside = pos != null && !inRegion(pos[1], pos[0]);
  useEffect(() => {
    if (!havePos || !pos || outside) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- network fetch on mode/first fix
    void fetchRoute(pos, mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on first fix and mode change
  }, [havePos, outside, mode, fetchRoute]);

  // Index of the route vertex closest to each maneuver, to know which ones are behind us.
  const stepCoordIdx = useMemo(
    () => route?.steps.map((s) => snap(s.at, route.coords).i) ?? [],
    [route],
  );

  // ── Map layers ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!map) return;
    let alive = true;
    const ensure = () => {
      if (!alive) return;
      // Still loading tiles/style: try again once the map is idle, so the route is never left undrawn.
      if (!map.isStyleLoaded()) {
        map.once("idle", ensure);
        return;
      }
      if (!map.getSource("nav-route")) {
        map.addSource("nav-route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        map.addLayer({
          id: "nav-route-casing",
          type: "line",
          source: "nav-route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": "#ffffff", "line-width": 11, "line-opacity": 0.9 },
        });
        map.addLayer({
          id: "nav-route-line",
          type: "line",
          source: "nav-route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": ROUTE_COLOR, "line-width": 7 },
        });
      }
      // Walking: round blue dots along the path (like Google Maps); driving: solid line with a white casing.
      if (!map.hasImage("nav-dot")) {
        const px = Math.max(2, window.devicePixelRatio || 1);
        const size = 13 * px;
        const c = document.createElement("canvas");
        c.width = c.height = size;
        const g = c.getContext("2d")!;
        g.beginPath();
        g.arc(size / 2, size / 2, size / 2 - 2.2 * px, 0, Math.PI * 2);
        g.fillStyle = ROUTE_COLOR;
        g.fill();
        g.lineWidth = 2 * px;
        g.strokeStyle = "#ffffff";
        g.stroke();
        map.addImage("nav-dot", g.getImageData(0, 0, size, size), { pixelRatio: px });
      }
      if (!map.getLayer("nav-route-dots")) {
        map.addLayer({
          id: "nav-route-dots",
          type: "symbol",
          source: "nav-route",
          layout: {
            "symbol-placement": "line",
            "symbol-spacing": 14,
            "icon-image": "nav-dot",
            "icon-allow-overlap": true,
            "icon-ignore-placement": true,
            "icon-rotation-alignment": "map",
          },
        });
      }
      const walk = mode === "foot";
      map.setLayoutProperty("nav-route-casing", "visibility", walk ? "none" : "visible");
      map.setLayoutProperty("nav-route-line", "visibility", walk ? "none" : "visible");
      map.setLayoutProperty("nav-route-dots", "visibility", walk ? "visible" : "none");
      (map.getSource("nav-route") as GeoJSONSource).setData({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: route?.coords ?? [] },
      });
    };
    ensure();
    map.on("styledata", ensure);
    return () => {
      alive = false;
      map.off("styledata", ensure);
    };
  }, [map, route, mode]);

  // Reported obstacles near the way: red on the route (could not avoid), orange the rest.
  useEffect(() => {
    if (!map || !avoidInfo) return;
    const on = new Set(avoidInfo.onRoute.map((o) => o.id));
    const markers = avoidInfo.nearby.map((o) => {
      const el = document.createElement("div");
      el.className = `nav-obstacle${on.has(o.id) ? " nav-obstacle-hit" : ""}`;
      el.innerHTML = "!";
      el.title = getCategory(o.category)?.name ?? "";
      el.setAttribute("role", "button");
      el.setAttribute("aria-label", `${tGo.obstacle}: ${getCategory(o.category)?.name ?? ""}`);
      el.tabIndex = 0;
      const open = (e: Event) => {
        e.stopPropagation();
        setOpenObs(o.id);
      };
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => (e.key === "Enter" || e.key === " ") && open(e));
      return new Marker({ element: el }).setLngLat([o.lng, o.lat]).addTo(map);
    });
    return () => markers.forEach((m) => m.remove());
  }, [map, avoidInfo]);

  // Destination flag.
  useEffect(() => {
    if (!map) return;
    const el = document.createElement("div");
    el.className = "nav-dest";
    el.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.3 2a6 6 0 0 0 4.3-1.6 1 1 0 0 1 1.4.6V15a1 1 0 0 1-.4.8A6 6 0 0 1 16 17c-3 0-5-2-8-2a6 6 0 0 0-4 1.5"/></svg>';
    const m = new Marker({ element: el, anchor: "bottom" }).setLngLat(destLL).addTo(map);
    return () => {
      m.remove();
    };
  }, [map, destLL]);

  // User location puck.
  const puck = useRef<Marker | null>(null);
  useEffect(() => {
    if (!map || !pos) return;
    if (!puck.current) {
      const el = document.createElement("div");
      el.className = "nav-puck";
      el.innerHTML = '<span class="nav-puck-cone"></span><span class="nav-puck-dot"></span>';
      puck.current = new Marker({ element: el, rotationAlignment: "map", pitchAlignment: "map" }).setLngLat(pos).addTo(map);
    } else puck.current.setLngLat(pos);
  }, [map, pos]);
  useEffect(
    () => () => {
      puck.current?.remove();
      puck.current = null;
    },
    [],
  );

  // ── Progress along the route ────────────────────────────────────────
  const progress = useMemo(() => {
    if (!route || !pos) return null;
    const sn = snap(pos, route.coords);
    const seg = Math.min(sn.i, route.coords.length - 2);
    const heading = bearing(route.coords[seg], route.coords[seg + 1]);
    return { off: sn.d, seg, heading, point: sn.point };
  }, [route, pos]);

  // Advance through maneuvers, detect arrival, reroute when off the line.
  useEffect(() => {
    if (phase !== "nav" || !route || !pos || !progress) return;
    if (dist(pos, destLL) < ARRIVE_M) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reacting to a new GPS fix
      setPhase("arrived");
      if (voice) speak(tNav2.arrived);
      return;
    }
    let next = stepIdx;
    while (next < route.steps.length - 1 && (stepCoordIdx[next] <= progress.seg || dist(pos, route.steps[next].at) < 15)) next++;
    if (next !== stepIdx) setStepIdx(next);

    if (progress.off > OFF_ROUTE_M) offCount.current += 1;
    else offCount.current = 0;
    if (offCount.current >= 2 && Date.now() - lastReroute.current > 8000 && !routing && inRegion(pos[1], pos[0])) {
      lastReroute.current = Date.now();
      offCount.current = 0;
      void fetchRoute(pos, mode);
    }
  }, [phase, route, pos, progress, stepIdx, stepCoordIdx, destLL, voice, routing, fetchRoute, mode]);

  const step = route?.steps[stepIdx];
  const nextStep = route?.steps[stepIdx + 1];
  const toManeuver = step && pos ? dist(pos, step.at) : 0;
  const remaining = route && step ? toManeuver + route.steps.slice(stepIdx).reduce((a, s) => a + s.distance, 0) : route?.distance ?? 0;
  const remainingTime = route ? (route.duration * remaining) / Math.max(1, route.distance) : 0;

  // Voice: announce each maneuver once when it becomes next, and again when close.
  useEffect(() => {
    if (phase !== "nav" || !voice || !step) return;
    if (spoken.current.step !== stepIdx) {
      spoken.current = { step: stepIdx, near: false };
      speak(`${tNav2.inMeters(fmtDist(toManeuver))}, ${instruction(step)}`);
    } else if (!spoken.current.near && toManeuver < 50) {
      spoken.current.near = true;
      speak(instruction(step));
    }
  }, [phase, voice, step, stepIdx, toManeuver]);

  // ── Camera ──────────────────────────────────────────────────────────
  const fitRoute = useCallback(
    (m: MLMap, r: NavRoute) => {
      const b = new LngLatBounds(r.coords[0], r.coords[0]);
      r.coords.forEach((c) => b.extend(c));
      m.fitBounds(b, { padding: { top: 90, bottom: 340, left: 50, right: 50 }, pitch: 0, bearing: 0, duration: 700, maxZoom: 17 });
    },
    [],
  );
  useEffect(() => {
    if (map && route && phase === "preview") fitRoute(map, route);
  }, [map, route, phase, fitRoute]);

  useEffect(() => {
    if (!map || phase !== "nav" || !follow || !pos || !progress) return;
    map.easeTo({ center: pos, bearing: progress.heading, pitch: 55, zoom: 17.2, duration: 900, padding: { top: 160, bottom: 140, left: 0, right: 0 } });
    puck.current?.setRotation(progress.heading);
  }, [map, phase, follow, pos, progress]);

  useEffect(() => {
    if (!map) return;
    const stop = () => setFollow(false);
    map.on("dragstart", stop);
    return () => {
      map.off("dragstart", stop);
    };
  }, [map]);

  const start = () => {
    setPhase("nav");
    setFollow(true);
    spoken.current = { step: -1, near: false };
  };
  const end = () => {
    try {
      window.speechSynthesis?.cancel();
    } catch {}
    onClose();
  };

  // Close with Escape; stop speech on unmount.
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && end();
    window.addEventListener("keydown", k);
    return () => {
      window.removeEventListener("keydown", k);
      try {
        window.speechSynthesis?.cancel();
      } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const google = `https://www.google.com/maps/dir/?api=1&destination=${dest[0]},${dest[1]}&travelmode=${mode === "foot" ? "walking" : "driving"}`;
  const Arrow = step ? ARROW[arrowKind(step)] : Navigation;
  const status = geoErr ? (geoErr === "denied" ? tNav2.geoDenied : tNav2.geoUnavailable) : !pos ? tNav2.locating : outside ? tNav2.outside(regionName) : routeErr ? tNav2.noRoute : null;

  return createPortal(
    <div className="theme-night fixed inset-0 z-[3000] bg-bg" role="dialog" aria-modal aria-label={`${tNav2.route}: ${title}`}>
      {/* MapLibre forces position:relative on its container, so it lives inside a positioned wrapper. */}
      <div className="absolute inset-0">
        <div ref={ref} className="h-full w-full" />
      </div>

      {/* ── Top ── */}
      {phase === "nav" && step ? (
        <div className="anim-sheet absolute inset-x-0 top-0 z-10 px-3 pt-safe">
          <div className="mt-2 overflow-hidden rounded-[16px] bg-[#0a84ff] text-white shadow-float">
            <div className="flex items-center gap-3 px-4 py-3.5">
              <Arrow size={40} strokeWidth={2.6} className="shrink-0" aria-hidden />
              <div className="min-w-0">
                <p className="text-[30px] font-bold leading-none tracking-[-0.02em]">{fmtDist(toManeuver)}</p>
                <p className="mt-1 line-clamp-2 text-[17px] font-semibold leading-snug">{instruction(step)}</p>
              </div>
            </div>
            {nextStep && (
              <p className="truncate bg-black/20 px-4 py-2 text-[14px] font-medium">
                {tNav2.then}: {instruction(nextStep)}
              </p>
            )}
          </div>
          {routing && (
            <p className="mx-auto mt-2 flex w-fit items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-[13px] font-medium text-white">
              <Loader2 size={14} className="spin" aria-hidden /> {tNav2.rerouting}
            </p>
          )}
        </div>
      ) : (
        <div className="absolute left-3 top-0 z-10 pt-safe">
          <button onClick={end} aria-label={tNav2.close} className="glass-night mt-2 flex h-11 w-11 items-center justify-center rounded-full text-white">
            <X size={22} aria-hidden />
          </button>
        </div>
      )}

      {phase === "nav" && !follow && (
        <button
          onClick={() => setFollow(true)}
          className="glass-night absolute bottom-[calc(150px+env(safe-area-inset-bottom))] right-3 z-10 flex h-11 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold text-white"
        >
          <LocateFixed size={18} aria-hidden /> {tNav2.recenter}
        </button>
      )}

      {/* ── Bottom ── */}
      <div className="absolute inset-x-0 bottom-0 z-10 px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        {phase === "arrived" ? (
          <div className="anim-sheet rounded-[16px] bg-card p-4 text-center shadow-float">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#30d158] text-white">
              <Check size={26} strokeWidth={3} aria-hidden />
            </span>
            <p className="mt-2 text-[22px] font-bold">{tNav2.arrived}</p>
            <p className="text-[15px] text-ink-2">{tNav2.arrivedHint}</p>
            <button onClick={end} className="btn btn-primary mt-4 w-full rounded-[12px]">
              {tNav2.done}
            </button>
          </div>
        ) : phase === "nav" ? (
          <div className="anim-sheet flex items-center gap-3 rounded-[16px] bg-card px-4 py-3 shadow-float">
            <div className="min-w-0 flex-1">
              <p className="text-[24px] font-bold leading-none text-[#30d158]">{fmtDuration(remainingTime)}</p>
              <p className="mt-1 text-[14px] text-ink-2">
                {fmtDist(remaining)} · {tNav2.arrival(hhmm(now + remainingTime * 1000))}
              </p>
            </div>
            <button
              onClick={() => setVoice((v) => !v)}
              aria-label={voice ? tNav2.voiceOn : tNav2.voiceOff}
              aria-pressed={voice}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-fill text-ink"
            >
              {voice ? <Volume2 size={20} aria-hidden /> : <VolumeX size={20} aria-hidden />}
            </button>
            <button onClick={end} className="h-11 rounded-full bg-[#ff453a] px-5 text-[16px] font-semibold text-white">
              {tNav2.end}
            </button>
          </div>
        ) : (
          <div className="anim-sheet rounded-[16px] bg-card p-4 shadow-float">
            <p className="truncate text-[13px] font-medium text-ink-2">{tNav2.route}</p>
            <h2 className="truncate text-[20px] font-bold leading-tight">{title}</h2>

            <div className="mt-3 flex rounded-[10px] bg-fill p-0.5" role="tablist" aria-label={tNav2.route}>
              {(
                [
                  ["car", tNav2.car, Car],
                  ["foot", tNav2.foot, Footprints],
                ] as const
              ).map(([m, label, Icon]) => (
                <button
                  key={m}
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => setMode(m)}
                  className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[8px] text-[14px] font-semibold ${
                    mode === m ? "bg-card-2 text-ink shadow-sm" : "text-ink-2"
                  }`}
                >
                  <Icon size={16} aria-hidden /> {label}
                </button>
              ))}
            </div>

            <div className="mt-3 min-h-[52px]">
              {status ? (
                <div className="flex items-center gap-2 text-[15px] text-ink-2">
                  {outside ? (
                    <MapPinOff size={18} className="shrink-0 text-[#ff9f0a]" aria-hidden />
                  ) : (
                    !geoErr && !routeErr && <Loader2 size={18} className="spin shrink-0" aria-hidden />
                  )}
                  <span>{status}</span>
                </div>
              ) : routing || !route ? (
                <div className="flex items-center gap-2 text-[15px] text-ink-2">
                  <Loader2 size={18} className="spin shrink-0" aria-hidden /> {tNav2.routing}
                </div>
              ) : (
                <div>
                  <p className="text-[28px] font-bold leading-none text-[#30d158]">{fmtDuration(route.duration)}</p>
                  <p className="mt-1 text-[14px] text-ink-2">
                    {fmtDist(route.distance)} · {tNav2.arrival(hhmm(now + route.duration * 1000))}
                  </p>
                  {avoidInfo &&
                    (avoidInfo.onRoute.length ? (
                      <>
                      <button
                        type="button"
                        onClick={() => setOpenObs(avoidInfo.onRoute[0].id)}
                        className="mt-2 flex w-full items-center gap-2 rounded-[10px] bg-[#ff9f0a]/15 px-3 py-2 text-left text-[13px] font-semibold text-[#ff9f0a]"
                      >
                        <TriangleAlert size={16} className="shrink-0" aria-hidden />
                        <span className="min-w-0 flex-1">{tGo.blocked(avoidInfo.onRoute.length)}</span>
                        <span className="flex shrink-0 items-center gap-0.5 underline-offset-2">
                          {tGo.seeObstacle} <ChevronRight size={15} aria-hidden />
                        </span>
                      </button>
                      {(() => {
                        const judged = avoidInfo.onRoute.filter((o) => o.pass && o.pass.level !== "unknown");
                        if (!judged.length) return null;
                        const ok = judged.filter((o) => o.pass!.level !== "no").length;
                        return (
                          <p className="mt-1.5 flex items-center gap-1.5 px-1 text-[12px] font-medium text-ink-2">
                            <Sparkles size={13} className="text-accent" aria-hidden />
                            {tGo.passAi}: {tGo.passSummary(ok, judged.length - ok)}
                          </p>
                        );
                      })()}
                      </>
                    ) : (
                      <p className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-[#30d158]">
                        <ShieldCheck size={15} aria-hidden />
                        {avoidInfo.avoided ? tGo.avoided(avoidInfo.avoided) : tGo.clear}
                      </p>
                    ))}
                </div>
              )}
            </div>

            {outside ? null : geoErr || routeErr ? (
              <button
                onClick={() => (geoErr ? setGeoTry((n) => n + 1) : pos && fetchRoute(pos, mode))}
                className="btn btn-tinted mt-3 w-full rounded-[12px]"
              >
                {tNav2.retry}
              </button>
            ) : (
              <button onClick={start} disabled={!route || routing || outside} className="btn btn-primary mt-3 w-full rounded-[12px]">
                <Navigation size={19} aria-hidden /> {tNav2.start}
              </button>
            )}
            {!outside && (
            <a href={google} target="_blank" rel="noreferrer" className="mt-2 flex min-h-[44px] items-center justify-center gap-1.5 text-[15px] font-medium text-accent">
              {tNav2.google} <ExternalLink size={14} aria-hidden />
            </a>
            )}
          </div>
        )}
      </div>
      {openObs && avoidInfo && (
        <ObstacleCard
          avoidInfo={avoidInfo}
          id={openObs}
          pos={pos}
          onPick={setOpenObs}
          onClose={() => setOpenObs(null)}
          onShow={(o) => map?.easeTo({ center: [o.lng, o.lat], zoom: Math.max(map.getZoom(), 16.5), duration: 500 })}
        />
      )}
    </div>,
    document.body,
  );
}

const PASS_STYLE: Record<string, string> = {
  yes: "bg-[#30d158]/15 text-[#30d158]",
  careful: "bg-[#ff9f0a]/15 text-[#ff9f0a]",
  no: "bg-[#ff453a]/15 text-[#ff6b61]",
  unknown: "bg-fill text-ink-2",
};

/** AI verdict: can this person get past the obstacle, judged from the report's photos. */
function PassVerdict({ pass, hasPhotos }: { pass: Obstacle["pass"] | null; hasPhotos: boolean }) {
  const level = pass?.level ?? "unknown";
  return (
    <div className={`mt-3 rounded-[12px] p-3 ${PASS_STYLE[level]}`}>
      <p className="flex items-center gap-1.5 text-[14px] font-bold">
        <Sparkles size={15} aria-hidden />
        {tGo.passLevel[level]}
        {pass && <span className="font-medium opacity-80">· {tGo.passWho[pass.who]}</span>}
      </p>
      <p className="mt-1 text-[14px] leading-snug text-ink">
        {pass?.note || (hasPhotos ? tGo.passLevel.unknown : tGo.passNoPhotos)}
      </p>
    </div>
  );
}

/** What is this obstacle? Photo, type, status and how far it is; blocked ones can be paged through. */
function ObstacleCard({
  avoidInfo,
  id,
  pos,
  onPick,
  onClose,
  onShow,
}: {
  avoidInfo: AvoidInfo;
  id: string;
  pos: LngLat | null;
  onPick: (id: string) => void;
  onClose: () => void;
  onShow: (o: Obstacle) => void;
}) {
  // On-route entries carry the AI verdict, so prefer them.
  const o = avoidInfo.onRoute.find((x) => x.id === id) ?? avoidInfo.nearby.find((x) => x.id === id);
  const blocked = avoidInfo.onRoute;
  const idx = blocked.findIndex((x) => x.id === id);
  useEffect(() => {
    if (o) onShow(o);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fly once per opened obstacle
  }, [id]);
  if (!o) return null;
  const cat = getCategory(o.category);
  const onWay = idx >= 0;
  const photos = [o.photo, ...(o.extraPhotos ?? [])].filter((u): u is string => !!u);
  const away = pos ? dist(pos, [o.lng, o.lat]) : null;
  return (
    <div className="absolute inset-x-0 bottom-0 z-30 px-3 pb-[max(12px,env(safe-area-inset-bottom))]" role="dialog" aria-label={cat?.name ?? tGo.obstacle}>
      <div className="anim-sheet max-h-[78dvh] overflow-y-auto rounded-[16px] bg-card shadow-float">
        {photos.length > 0 && (
          <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto">
            {photos.map((src, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={src}
                src={src}
                alt={i ? `${tGo.obstacle} · ${i + 1}` : cat?.name ?? ""}
                className={`aspect-[16/9] shrink-0 snap-start bg-fill object-cover ${photos.length > 1 ? "w-[86%]" : "w-full"} ${i ? "ml-1" : ""}`}
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
            ))}
          </div>
        )}
        <div className="p-4">
          <div className="flex items-start gap-3">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${onWay ? "bg-[#ff453a] text-white" : "bg-[#ff9f0a]/20 text-[#ff9f0a]"}`}
            >
              <CategoryIcon name={cat?.icon} size={20} />
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-[12px] font-semibold uppercase tracking-[0.05em] ${onWay ? "text-[#ff6b61]" : "text-[#ff9f0a]"}`}>
                {onWay ? tGo.onTheWay : tGo.nearTheWay}
              </p>
              <h3 className="text-[19px] font-bold leading-tight">{cat?.name ?? tGo.obstacle}</h3>
              <p className="mt-0.5 text-[13px] text-ink-2">
                {[o.status ? statusLabel[o.status as Status] : null, away != null ? tGo.fromYou(fmtDist(away)) : null, o.createdAt ? `${tGo.reported} ${fmtAgo(o.createdAt)}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <button onClick={onClose} aria-label={tNav2.close} className="-mr-1 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-fill">
              <X size={18} aria-hidden />
            </button>
          </div>
          {o.description && <p className="mt-3 text-[15px] leading-snug">{o.description}</p>}
          {onWay && <PassVerdict pass={o.pass ?? null} hasPhotos={photos.length > 1} />}

          <div className="mt-4 flex items-center gap-2">
            {onWay && blocked.length > 1 && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onPick(blocked[(idx - 1 + blocked.length) % blocked.length].id)}
                  aria-label={tGo.prev}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-fill"
                >
                  <ChevronLeft size={19} aria-hidden />
                </button>
                <span className="min-w-[44px] text-center text-[13px] font-semibold text-ink-2">{tGo.of(idx + 1, blocked.length)}</span>
                <button
                  onClick={() => onPick(blocked[(idx + 1) % blocked.length].id)}
                  aria-label={tGo.next}
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-fill"
                >
                  <ChevronRight size={19} aria-hidden />
                </button>
              </div>
            )}
            <a href={`/s/${o.id}`} target="_blank" rel="noreferrer" className="btn btn-tinted ml-auto h-11 min-h-0 rounded-[12px] px-4 text-[15px]">
              {tGo.details} <ExternalLink size={15} aria-hidden />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
