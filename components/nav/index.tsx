"use client";
import dynamic from "next/dynamic";

/** Full-screen street route + turn-by-turn navigation to a point (client-only: MapLibre + GPS). */
export const NavigationView = dynamic(() => import("./NavigationInner"), { ssr: false });
