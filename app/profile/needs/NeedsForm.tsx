"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Car, Check, Footprints, Loader2, Lock, ShieldAlert, Sparkles, X } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { config } from "@/lib/config";
import { tNeeds } from "@/lib/strings.bg";
import { saveNeeds, skipNeeds, suggestNeeds } from "./actions";

type Init = { text: string; summary: string; avoid: string[]; avoidAll: boolean; preferMode: "car" | "foot" | null };

export default function NeedsForm({ initial, first, next }: { initial: Init; first: boolean; next: string }) {
  const [text, setText] = useState(initial.text);
  const [summary, setSummary] = useState(initial.summary);
  const [avoid, setAvoid] = useState<string[]>(initial.avoid);
  const [avoidAll, setAvoidAll] = useState(initial.avoidAll);
  const [mode, setMode] = useState<"car" | "foot" | null>(initial.preferMode);
  const [fromAi, setFromAi] = useState<boolean | null>(initial.summary ? true : null);
  const [error, setError] = useState("");
  const [analyzing, startAnalyze] = useTransition();
  const [saving, startSave] = useTransition();

  const addChip = (c: string) => setText((t) => (t.trim() ? `${t.trim().replace(/[.,]$/, "")}, ${c.toLowerCase()}` : c));
  const toggle = (id: string) => setAvoid((a) => (a.includes(id) ? a.filter((x) => x !== id) : [...a, id]));

  const analyze = () => {
    setError("");
    if (!text.trim()) return setError(tNeeds.emptyText);
    startAnalyze(async () => {
      const r = await suggestNeeds(text);
      if ("error" in r) return setError(r.error === "empty" ? tNeeds.emptyText : tNeeds.error);
      setSummary(r.summary);
      setAvoid(r.avoid);
      if (r.preferMode) setMode(r.preferMode);
      setFromAi(r.ai);
    });
  };

  const save = () =>
    startSave(async () => {
      const r = await saveNeeds({ text, summary, avoid, avoidAll, preferMode: mode, next });
      if (r?.error) setError(tNeeds.error);
    });

  return (
    <main className="theme-night anim-screen min-h-dvh px-5 pb-10 pt-safe">
      <div className="mx-auto max-w-md">
        <div className="flex h-14 items-center justify-between">
          {first ? (
            <span className="text-[13px] font-semibold uppercase tracking-[0.05em] text-accent">{tNeeds.step}</span>
          ) : (
            <span />
          )}
          {!first && (
            <Link href={next} aria-label={tNeeds.close} className="flex h-11 w-11 items-center justify-center rounded-full bg-fill">
              <X size={20} aria-hidden />
            </Link>
          )}
        </div>

        <h1 className="text-[28px] font-bold leading-tight tracking-[-0.02em]">{tNeeds.title}</h1>
        <p className="mt-2 text-[15px] leading-snug text-ink-2">{tNeeds.subtitle}</p>

        {/* Description */}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={tNeeds.placeholder}
          rows={4}
          maxLength={1500}
          aria-label={tNeeds.title}
          className="mt-5 w-full resize-none rounded-[12px] bg-card px-4 py-3 text-[16px] leading-snug text-ink outline-none placeholder:text-ink-3 focus:shadow-[inset_0_0_0_1.5px_var(--accent)] focus-visible:outline-none"
        />
        <div className="no-scrollbar -mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1">
          {tNeeds.chips.map((c) => (
            <button key={c} type="button" onClick={() => addChip(c)} className="h-9 shrink-0 rounded-full bg-fill px-3.5 text-[14px] font-medium text-ink-2">
              + {c}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={analyze}
          disabled={analyzing}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-accent/15 text-[16px] font-semibold text-accent disabled:opacity-60"
        >
          {analyzing ? <Loader2 size={19} className="spin" aria-hidden /> : <Sparkles size={19} aria-hidden />}
          {analyzing ? tNeeds.analyzing : tNeeds.analyze}
        </button>

        {summary && (
          <div className="anim-screen mt-3 flex gap-3 rounded-[12px] bg-card p-3.5">
            <Sparkles size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.05em] text-ink-2">{fromAi === false ? tNeeds.keywordResult : tNeeds.aiResult}</p>
              <p className="mt-0.5 text-[15px] leading-snug">{summary}</p>
            </div>
          </div>
        )}

        {/* What to avoid */}
        <h2 className="mt-7 text-[17px] font-semibold">{tNeeds.avoidTitle}</h2>
        <p className="mt-0.5 text-[13px] text-ink-2">{tNeeds.avoidHint}</p>
        <ul className="mt-3 overflow-hidden rounded-[12px] bg-card">
          {config.categories.map((c, i) => {
            const on = avoidAll || avoid.includes(c.id);
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => toggle(c.id)}
                  disabled={avoidAll}
                  aria-pressed={on}
                  className={`flex min-h-[50px] w-full items-center gap-3 px-4 text-left text-[15px] disabled:opacity-70 ${i ? "border-t border-hair" : ""}`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-fill text-ink-2">
                    <CategoryIcon name={c.icon} size={17} />
                  </span>
                  <span className="flex-1">{c.name}</span>
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-[6px] ${on ? "bg-accent text-white" : "shadow-[inset_0_0_0_1.5px_var(--ink-3)]"}`}
                    aria-hidden
                  >
                    {on && <Check size={15} strokeWidth={3} />}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          onClick={() => setAvoidAll((v) => !v)}
          role="switch"
          aria-checked={avoidAll}
          className="mt-3 flex w-full items-center gap-3 rounded-[12px] bg-card px-4 py-3 text-left"
        >
          <ShieldAlert size={20} className="shrink-0 text-[#ff9f0a]" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">{tNeeds.avoidAll}</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-ink-2">{tNeeds.avoidAllHint}</span>
          </span>
          <span className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors ${avoidAll ? "bg-[#30d158]" : "bg-fill"}`} aria-hidden>
            <span
              className="absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow transition-transform"
              style={{ transform: `translateX(${avoidAll ? 22 : 2}px)` }}
            />
          </span>
        </button>

        {/* Preferred mode */}
        <h2 className="mt-7 text-[17px] font-semibold">{tNeeds.preferMode}</h2>
        <div className="mt-3 flex rounded-[10px] bg-fill p-0.5" role="radiogroup" aria-label={tNeeds.preferMode}>
          {(
            [
              ["foot", tNeeds.modeFoot, Footprints],
              ["car", tNeeds.modeCar, Car],
              [null, tNeeds.modeAny, null],
            ] as const
          ).map(([m, label, Icon]) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[8px] text-[14px] font-semibold ${
                mode === m ? "bg-card-2 text-ink shadow-sm" : "text-ink-2"
              }`}
            >
              {Icon && <Icon size={16} aria-hidden />} {label}
            </button>
          ))}
        </div>

        <p className="mt-6 flex items-start gap-2 text-[12px] leading-snug text-ink-3">
          <Lock size={13} className="mt-0.5 shrink-0" aria-hidden /> {tNeeds.privacy}
        </p>

        {error && (
          <p role="alert" className="mt-3 rounded-[10px] bg-[#ff453a]/15 px-3.5 py-2.5 text-[14px] font-medium text-[#ff6b61]">
            {error}
          </p>
        )}

        <button type="button" onClick={save} disabled={saving} className="btn btn-primary mt-4 w-full rounded-[12px]">
          {saving && <Loader2 size={19} className="spin" aria-hidden />}
          {tNeeds.save}
        </button>
        {first && (
          <button type="button" onClick={() => startSave(() => skipNeeds(next))} disabled={saving} className="mt-2 flex h-12 w-full items-center justify-center text-[15px] font-semibold text-ink-2">
            {tNeeds.skip}
          </button>
        )}
      </div>
    </main>
  );
}
