// MapLibre v6 resolves its worker relative to the bundle URL, which Next/Turbopack
// does not emit. Copy the self-contained worker to /public and set it via setWorkerUrl.
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/maplibre-gl-worker.mjs");
