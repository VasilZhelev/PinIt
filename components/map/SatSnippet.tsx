"use client";
import { rasterTile } from "./tiles";

const TILE = 256;

/** Lightweight static map: a 3×3 tile mosaic centered on a point, with a pin. No WebGL. */
export function SatSnippet({
  lat,
  lng,
  color,
  zoom = 17,
  className = "",
}: {
  lat: number;
  lng: number;
  color: string;
  zoom?: number;
  className?: string;
}) {
  const n = 2 ** zoom;
  const fx = ((lng + 180) / 360) * n;
  const r = (lat * Math.PI) / 180;
  const fy = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n;
  const tx = Math.floor(fx);
  const ty = Math.floor(fy);
  // Offset of the point inside the 3×3 mosaic (center tile is at 256,256).
  const px = TILE + (fx - tx) * TILE;
  const py = TILE + (fy - ty) * TILE;
  const tiles: { x: number; y: number; i: number; j: number }[] = [];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) tiles.push({ x: tx + i, y: ty + j, i: i + 1, j: j + 1 });

  return (
    <div className={`relative overflow-hidden bg-[#1b1f1a] ${className}`} aria-hidden>
      <div className="absolute left-1/2 top-[46%]" style={{ transform: `translate(${-px}px, ${-py}px)` }}>
        {tiles.map((t) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${t.i}-${t.j}`}
            src={rasterTile(zoom, t.x, t.y)}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            className="absolute max-w-none select-none"
            style={{ left: t.i * TILE, top: t.j * TILE, width: TILE, height: TILE }}
          />
        ))}
      </div>
      <div className="absolute left-1/2 top-[46%] -translate-x-1/2 -translate-y-full">
        <svg width="34" height="43" viewBox="0 0 44 56" className="drop-shadow-[0_4px_8px_rgba(0,0,0,0.5)]">
          <path d="M22 2C11 2 2 10.7 2 21.6 2 36 22 54 22 54s20-18 20-32.4C42 10.7 33 2 22 2z" fill={color} stroke="#fff" strokeWidth="3" />
          <circle cx="22" cy="21" r="7" fill="#fff" />
        </svg>
      </div>
    </div>
  );
}
