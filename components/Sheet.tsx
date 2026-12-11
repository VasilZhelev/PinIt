"use client";
import { useEffect, useRef } from "react";

/** Bottom sheet on mobile, centered card on wide screens. */
export function Sheet({
  open,
  onClose,
  children,
  label,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  label: string;
}) {
  const startY = useRef<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[1500] flex items-end justify-center sm:items-center" role="dialog" aria-modal aria-label={label}>
      <button aria-label="Затвори" className="anim-fade absolute inset-0 bg-black/30" onClick={onClose} />
      <div
        ref={panel}
        className="anim-sheet relative max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[20px] bg-card pb-safe shadow-float sm:rounded-[20px]"
        onTouchStart={(e) => {
          if ((panel.current?.scrollTop ?? 0) <= 0) startY.current = e.touches[0].clientY;
        }}
        onTouchMove={(e) => {
          if (startY.current === null || !panel.current) return;
          const dy = e.touches[0].clientY - startY.current;
          if (dy > 0) panel.current.style.transform = `translateY(${dy}px)`;
        }}
        onTouchEnd={(e) => {
          if (startY.current === null || !panel.current) return;
          const dy = e.changedTouches[0].clientY - startY.current;
          panel.current.style.transform = "";
          startY.current = null;
          if (dy > 90) onClose();
        }}
      >
        <div className="sticky top-0 z-10 flex justify-center bg-card pb-1 pt-2 sm:hidden">
          <span className="h-[5px] w-9 rounded-full bg-ink-3/60" />
        </div>
        {children}
      </div>
    </div>
  );
}
