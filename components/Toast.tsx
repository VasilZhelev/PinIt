"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";

type ToastMsg = { id: number; text: string; href?: string; tone?: "ok" | "info" | "error" };
const Ctx = createContext<(m: Omit<ToastMsg, "id">) => void>(() => {});

export function useToast() {
  return useContext(Ctx);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: Omit<ToastMsg, "id">) => {
    setMsg({ ...m, id: Date.now() });
  }, []);
  useEffect(() => {
    if (!msg) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), msg.href ? 6000 : 3000);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [msg]);

  const dot =
    msg?.tone === "error" ? "var(--danger)" : msg?.tone === "ok" ? "var(--s-fixed)" : "var(--accent)";
  return (
    <Ctx.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[2000] flex justify-center pt-safe px-3" aria-live="polite">
        {msg && (
          <div
            key={msg.id}
            className="anim-toast pointer-events-auto mt-1 flex w-full max-w-md items-center gap-3 rounded-2xl bg-glass px-4 py-3 shadow-float backdrop-blur-xl"
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: dot }} />
            <span className="flex-1 text-[15px] font-medium">{msg.text}</span>
            {msg.href && (
              <Link href={msg.href} onClick={() => setMsg(null)} className="text-[15px] font-semibold text-accent">
                Виж
              </Link>
            )}
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}
