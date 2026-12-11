"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Camera, CheckCircle2, Share2, Users } from "lucide-react";
import { SatSnippet } from "@/components/map/SatSnippet";
import { CategoryIcon } from "@/components/CategoryIcon";
import { statusColor } from "@/components/StatusPill";
import { useToast } from "@/components/Toast";
import { getCategory } from "@/lib/config";
import { hideOnError } from "@/lib/img";
import { fmtAgo, fmtAgoShort, statusLabel, t, tFeed } from "@/lib/strings.bg";
import { OPEN_STATUSES, type RankedSignal } from "@/lib/types";
import { TAB_BAR_SPACE } from "./TabBar";

type Filter = "all" | "open" | "fixed" | "overdue";
const FILTERS: [Filter, string][] = [
  ["all", tFeed.all],
  ["open", tFeed.open],
  ["overdue", tFeed.overdue],
  ["fixed", tFeed.fixed],
];
const PAGE = 20;
const DAY = 86400000;

const isOverdue = (s: RankedSignal) => s.overdue && OPEN_STATUSES.includes(s.status);
const pinColor = (s: RankedSignal) => (isOverdue(s) ? "var(--s-reopened)" : statusColor(s.status));

export function FeedTab({ signals, loadError }: { signals: RankedSignal[]; loadError: string | null }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE);
  const list = useMemo(
    () =>
      signals.filter((s) =>
        filter === "all"
          ? true
          : filter === "open"
            ? OPEN_STATUSES.includes(s.status)
            : filter === "overdue"
              ? isOverdue(s)
              : s.status === "fixed" || s.status === "confirmed",
      ),
    [signals, filter],
  );

  return (
    <div className={`anim-screen h-full overflow-y-auto pt-safe ${TAB_BAR_SPACE}`}>
      <div className="mx-auto max-w-xl">
        <header className="px-5 pb-3 pt-6">
          <h1 className="text-[34px] font-bold leading-tight tracking-tight">{tFeed.title}</h1>
          <p className="mt-0.5 text-[15px] text-ink-2">{tFeed.subtitle}</p>
        </header>

        <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 pb-4" role="tablist">
          {FILTERS.map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={filter === id}
              onClick={() => {
                setFilter(id);
                setLimit(PAGE);
              }}
              className={`h-11 shrink-0 rounded-full px-4 text-[15px] font-semibold transition-colors ${
                filter === id ? "bg-white text-black" : "bg-fill text-ink-2"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loadError ? (
          <p className="px-5 py-16 text-center text-ink-2">{loadError === "config" ? t.notConfigured : t.offline}</p>
        ) : list.length === 0 ? (
          <p className="px-5 py-16 text-center text-ink-2">{tFeed.empty}</p>
        ) : (
          <>
            <div className="stagger">
              {list.slice(0, limit).map((s) => (
                <FeedCard key={s.id} s={s} />
              ))}
            </div>
            {list.length > limit && (
              <div className="px-5 py-4">
                <button className="btn btn-tinted w-full" onClick={() => setLimit((l) => l + PAGE)}>
                  {tFeed.more}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Badge({ s }: { s: RankedSignal }) {
  // eslint-disable-next-line react-hooks/purity -- time-relative label
  const late = Math.ceil((Date.now() - new Date(s.deadline).getTime()) / DAY);
  if (isOverdue(s))
    return (
      <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#ff453a] px-3.5 text-[15px] font-semibold text-white">
        <AlertTriangle size={16} aria-hidden /> {tFeed.overdueBy(Math.max(1, late))}
      </span>
    );
  if (s.status === "fixed" || s.status === "confirmed")
    return (
      <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#ffd60a] px-3.5 text-[15px] font-semibold text-black">
        <CheckCircle2 size={16} aria-hidden /> {statusLabel[s.status]}
      </span>
    );
  if (s.source === "camera" && s.confirmations_count === 0)
    return (
      <span className="glass-night inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[15px] font-semibold text-white">
        <Camera size={16} aria-hidden /> {tFeed.cameraUnverified}
      </span>
    );
  const c = statusColor(s.status);
  return (
    <span className="glass-night inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-[15px] font-semibold text-white">
      <span className="h-2 w-2 rounded-full" style={{ background: c }} /> {statusLabel[s.status]}
    </span>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[14px] font-medium text-white/80">{label}</div>
      <div className="num mt-1 truncate text-[40px] text-white">{value}</div>
    </div>
  );
}

function deadlineValue(s: RankedSignal) {
  if (s.status === "fixed" || s.status === "confirmed") return "✓";
  const d = Math.ceil((new Date(s.deadline).getTime() - Date.now()) / DAY);
  return `${d < 0 ? "−" : ""}${Math.abs(d)} ${tFeed.dayShort}`;
}

function FeedCard({ s }: { s: RankedSignal }) {
  const cat = getCategory(s.category_id);
  const color = pinColor(s);
  const toast = useToast();
  const share = async () => {
    const url = `${location.origin}/s/${s.id}`;
    try {
      if (navigator.share) await navigator.share({ title: s.category_name, url });
      else {
        await navigator.clipboard.writeText(url);
        toast({ text: tFeed.linkCopied, tone: "ok" });
      }
    } catch {}
  };

  return (
    <article className="border-b border-hair pb-2 pt-4">
      <Link href={`/s/${s.id}`} className="block">
        <div className="flex items-center gap-3 px-5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white"
            style={{ background: `linear-gradient(145deg, color-mix(in srgb, ${color} 85%, white), ${color})` }}
          >
            <CategoryIcon name={cat?.icon} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[18px] font-semibold">{s.category_name}</div>
            <div className="truncate text-[14px] text-ink-2">
              {[fmtAgo(s.created_at), s.neighborhood].filter(Boolean).join(" · ")}
            </div>
          </div>
        </div>
        {s.description && <p className="px-5 pt-3 text-[17px] leading-snug">{s.description}</p>}

        <div className="relative mt-3">
          <SatSnippet lat={s.lat} lng={s.lng} color={color} className="h-[300px] w-full" />
          <div className="absolute left-5 top-4">
            <Badge s={s} />
          </div>
          {s.photo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={s.photo_url}
              alt={s.category_name}
              onError={hideOnError}
              className="absolute right-4 top-4 h-20 w-20 rounded-2xl object-cover shadow-float ring-2 ring-white/80"
            />
          )}
          <div className="map-fade-bottom absolute inset-x-0 bottom-0 grid grid-cols-3 gap-3 px-5 pb-4 pt-14">
            <Stat label={tFeed.deadline} value={deadlineValue(s)} />
            <Stat label={tFeed.confirmed} value={String(s.confirmations_count)} />
            <Stat label={tFeed.reported} value={fmtAgoShort(s.created_at)} />
          </div>
        </div>
      </Link>

      <div className="flex items-center justify-between px-3 pt-1">
        <Link href={`/s/${s.id}`} className="flex min-h-[44px] items-center gap-2 px-2 text-[17px] font-medium">
          <Users size={22} aria-hidden /> {s.confirmations_count}
          <span className="sr-only">{t.confirmations(s.confirmations_count)}</span>
        </Link>
        <button onClick={share} aria-label={tFeed.share} className="flex h-11 w-11 items-center justify-center rounded-full">
          <Share2 size={22} aria-hidden />
        </button>
      </div>
    </article>
  );
}
