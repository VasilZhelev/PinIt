"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const isAdmin = (p: string | null) => !!p && p.startsWith("/admin");

/** Replays the launch splash every time the user leaves the staff area for the public app. */
export function SplashReplay() {
  const path = usePathname();
  const prev = useRef(path);

  useEffect(() => {
    const was = prev.current;
    prev.current = path;
    if (!isAdmin(was) || isAdmin(path)) return;

    // Client-side navigation: the layout stays mounted, so restart the CSS animations by hand.
    const el = document.getElementById("splash");
    if (!el) return;
    const nodes = [el, ...Array.from(el.querySelectorAll<HTMLElement>("*"))];
    nodes.forEach((n) => (n.style.animation = "none"));
    void el.offsetWidth; // force reflow so the animations start from 0
    nodes.forEach((n) => (n.style.animation = ""));
  }, [path]);

  return null;
}
