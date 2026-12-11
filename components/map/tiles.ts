"use client";
// OpenStreetMap standard tiles (no key). Dark mode is done with a CSS filter on the tile pane.
export function tileUrl() {
  return "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
}
export const TILE_ATTR = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
