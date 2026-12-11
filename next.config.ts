import type { NextConfig } from "next";
import fs from "node:fs";
import path from "node:path";

// The active city is chosen by NEXT_PUBLIC_MUNICIPALITY. Its JSON config is
// inlined at build time, so a new city = a new JSON file + seed, no code changes.
const muni = process.env.NEXT_PUBLIC_MUNICIPALITY || "dobrich";
const muniConfig = fs.readFileSync(
  path.join(process.cwd(), "config", "municipalities", `${muni}.json`),
  "utf8",
);

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_MUNI_CONFIG: JSON.stringify(JSON.parse(muniConfig)),
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
