"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Accessibility, Baby, Car, Check, ChevronRight, Clock, Footprints, Loader2, MapPin, Pencil, Search, ShieldCheck, Sparkles, X } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { NavigationView } from "@/components/nav";
import { config, getCategory } from "@/lib/config";
import { tGo } from "@/lib/strings.bg";
import { TAB_BAR_SPACE } from "./TabBar";

export type NeedsInfo = { summary: string; avoid: string[]; avoidAll: boolean; preferMode: "car" | "foot" | null } | null;
type Place = { name: string; address: string; lat: number; lng: number };

const RECENT_KEY = "pinit_nav_recent";
const readRecent = (): Place[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]").slice(0, 5);
  } catch {
    return [];
  }
};

/** "Навигация" tab: search a place in the region and get a route that avoids the obstacles this person cares about. */
export function NavigateTab({ needs, staff = false }: { needs: NeedsInfo; staff?: boolean }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Place[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [recent, setRecent] = useState<Place[]>([]);
  const [avoid, setAvoid] = useState(true);
  const [dest, setDest] = useState<Place | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read localStorage after mount
    setRecent(readRecent());
  }, []);

  // Debounced search (Nominatim asks for light use).
  useEffect(() => {
    const term = q.trim();
    if (term.length < 3) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear results for short input
      setResults(null);
      return;
    }
    const id = ++seq.current;
    const tm = setTimeout(async () => {
      setLoading(true);
      setFailed(false);
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(term)}`);
        const data = (await res.json()) as Place[];
        if (id !== seq.current) return;
        if (!res.ok) setFailed(true);
        setResults(Array.isArray(data) ? data : []);
      } catch {
        if (id === seq.current) setFailed(true);
      } finally {
        if (id === seq.current) setLoading(false);
      }
    }, 450);
    return () => clearTimeout(tm);
  }, [q]);

  const go = (p: Place) => {
    const next = [p, ...recent.filter((r) => r.lat !== p.lat || r.lng !== p.lng)].slice(0, 5);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {}
    setDest(p);
  };

  const hasNeeds = !!needs && (needs.avoidAll || needs.avoid.length > 0);
  const needsHref = `/profile/needs?next=${encodeURIComponent("/#navigate")}`;
  const list = results ?? (q.trim().length < 3 ? null : []);

  return (
    <div className={`anim-tab h-full overflow-y-auto pt-safe ${TAB_BAR_SPACE}`}>
      <div className="mx-auto max-w-xl px-4">
        <header className="pt-5">
          <p className="text-[13px] font-medium text-ink-2">{config.name}</p>
          <h1 className="text-[32px] font-bold leading-tight tracking-[-0.02em]">{tGo.title}</h1>
          <p className="mt-1 text-[15px] leading-snug text-ink-2">{tGo.subtitle}</p>
        </header>

        {/* Needs (citizens only; staff profiles have no mobility-needs page) */}
        {staff ? null : hasNeeds ? (
          <section className="mt-5 overflow-hidden rounded-[14px] bg-card">
            <div className="flex items-center gap-3 px-4 pt-4">
              <span className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#30d158] text-black">
                <Accessibility size={22} strokeWidth={2.2} aria-hidden />
                <span className="absolute -bottom-0.5 -right-0.5 flex h-[18px] w-[18px] items-center justify-center rounded-full bg-card">
                  <Check size={12} strokeWidth={3.2} className="text-[#30d158]" aria-hidden />
                </span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] font-semibold uppercase tracking-[0.05em] text-[#30d158]">{tGo.needsOn}</p>
                <p className="text-[17px] font-semibold leading-tight">{tGo.needsTitle}</p>
              </div>
              <Link
                href={needsHref}
                aria-label={tGo.edit}
                className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-fill px-3 text-[14px] font-semibold text-ink"
              >
                <Pencil size={14} aria-hidden /> {tGo.edit}
              </Link>
            </div>
            {needs!.summary && <p className="px-4 pt-3 text-[15px] leading-snug text-ink-2">{needs!.summary}</p>}
            <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto border-t border-hair px-4 py-3">
              {needs!.avoidAll ? (
                <span className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-fill px-3 text-[13px] font-medium">
                  <ShieldCheck size={14} className="text-[#30d158]" aria-hidden /> {tGo.needsAll}
                </span>
              ) : (
                needs!.avoid.map((id) => {
                  const c = getCategory(id);
                  return (
                    <span key={id} className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-fill pl-2 pr-3 text-[13px] font-medium">
                      <CategoryIcon name={c?.icon} size={14} className="text-ink-2" />
                      {c?.name ?? id}
                    </span>
                  );
                })
              )}
            </div>
          </section>
        ) : (
          <section className="mt-5 rounded-[14px] bg-card p-4">
            <div className="flex items-center gap-1.5" aria-hidden>
              {[Accessibility, Baby, Footprints, Car].map((Icon, i) => (
                <span key={i} className="flex h-10 w-10 items-center justify-center rounded-full bg-fill text-ink-2">
                  <Icon size={19} />
                </span>
              ))}
            </div>
            <p className="mt-4 text-[20px] font-bold leading-tight tracking-[-0.01em]">{tGo.needsPitch}</p>
            <p className="mt-1.5 text-[14px] leading-snug text-ink-2">{tGo.needsNone}</p>
            <Link
              href={needsHref}
              className="mt-4 flex h-12 items-center justify-center gap-2 rounded-[12px] bg-accent text-[16px] font-semibold text-white"
            >
              <Sparkles size={18} aria-hidden /> {tGo.describe}
            </Link>
          </section>
        )}

        {/* Trip toggle */}
        <button
          type="button"
          role="switch"
          aria-checked={avoid}
          onClick={() => setAvoid((v) => !v)}
          className="mt-3 flex w-full items-center gap-3 rounded-[12px] bg-card px-4 py-3 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">{tGo.avoidTrip}</span>
            <span className="block text-[13px] text-ink-2">{tGo.avoidTripHint}</span>
          </span>
          <span className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${avoid ? "bg-[#30d158]" : "bg-fill"}`} aria-hidden>
            <span className="absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform" style={{ transform: `translateX(${avoid ? 22 : 2}px)` }} />
          </span>
        </button>

        {/* Destination search */}
        <label className="mt-6 flex h-[52px] items-center gap-3 rounded-[12px] bg-card px-4 focus-within:shadow-[inset_0_0_0_1.5px_var(--accent)]">
          <Search size={19} className="shrink-0 text-ink-3" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tGo.search}
            aria-label={tGo.search}
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent text-[17px] text-ink outline-none placeholder:text-ink-3 focus-visible:outline-none"
          />
          {loading ? (
            <Loader2 size={18} className="spin shrink-0 text-ink-3" aria-hidden />
          ) : (
            q && (
              <button type="button" onClick={() => setQ("")} aria-label="Изчисти" className="-mr-2 flex h-11 w-11 items-center justify-center text-ink-3">
                <X size={18} aria-hidden />
              </button>
            )
          )}
        </label>

        {list ? (
          list.length === 0 ? (
            !loading && <p className="mt-3 px-1 text-[14px] text-ink-2">{failed ? tGo.searchError : tGo.noResults}</p>
          ) : (
            <PlaceList places={list} onPick={go} Icon={MapPin} />
          )
        ) : (
          recent.length > 0 && (
            <>
              <h2 className="mt-6 px-1 text-[13px] font-semibold uppercase tracking-[0.04em] text-ink-2">{tGo.recent}</h2>
              <PlaceList places={recent} onPick={go} Icon={Clock} />
            </>
          )
        )}
      </div>

      {dest && (
        <NavigationView
          dest={[dest.lat, dest.lng]}
          title={dest.name}
          defaultMode={needs?.preferMode ?? "foot"}
          avoid={avoid}
          onClose={() => setDest(null)}
        />
      )}
    </div>
  );
}

function PlaceList({ places, onPick, Icon }: { places: Place[]; onPick: (p: Place) => void; Icon: typeof MapPin }) {
  return (
    <ul className="stagger mt-2 overflow-hidden rounded-[12px] bg-card">
      {places.map((p, i) => (
        <li key={`${p.lat},${p.lng},${i}`}>
          <button onClick={() => onPick(p)} className={`flex min-h-[56px] w-full items-center gap-3 px-4 py-2.5 text-left ${i ? "border-t border-hair" : ""}`}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fill text-ink-2">
              <Icon size={16} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-medium">{p.name}</span>
              {p.address && <span className="block truncate text-[13px] text-ink-2">{p.address}</span>}
            </span>
            <ChevronRight size={18} className="shrink-0 text-ink-3" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
