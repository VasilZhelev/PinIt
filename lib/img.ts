import type { SyntheticEvent } from "react";

/** Hide a photo that failed to load (e.g. demo photo not added yet) instead of showing a broken icon. */
export function hideOnError(e: SyntheticEvent<HTMLImageElement>) {
  e.currentTarget.style.display = "none";
}
