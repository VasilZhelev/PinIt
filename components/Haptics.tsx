"use client";
import { useEffect } from "react";

const TAPPABLE = 'button, a[href], [role="button"], summary, input[type="checkbox"], input[type="radio"], label';

/** A tiny vibration on every tap (Android; iOS Safari ignores it). One global listener, no per-button code. */
export function Haptics() {
  useEffect(() => {
    if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      const el = (e.target as Element | null)?.closest(TAPPABLE) as HTMLElement | null;
      if (!el || (el as HTMLButtonElement).disabled || el.getAttribute("aria-disabled") === "true") return;
      try {
        navigator.vibrate(8);
      } catch {}
    };
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
  return null;
}
