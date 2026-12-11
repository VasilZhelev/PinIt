import "server-only";
import { config, MUNI } from "./config";
import type { Outage, WeatherWarning } from "./types";

// Live public sources for Dobrich, fetched server-side (no CORS on the utility sites) and cached.
// Every fetch fails soft: a broken source just returns [] and the app keeps working.
const REVALIDATE = 1800; // 30 min — be gentle with the utilities' servers
const UA = "PinIt civic app (hackathon demo)";

export const SOURCE_URL = {
  erp: "https://www.erpsever.bg/bg/prekysvanija",
  vik: "https://www.vikdobrich.bg/Info/BreakdownIndex",
  meteo: "https://meteo.bg",
};

/** Date/time in Europe/Sofia → ISO string (handles summer/winter offset). */
function sofiaIso(day: string, time = "00:00") {
  const [d, m, y] = day.split(".").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const off = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Sofia", timeZoneName: "shortOffset" })
    .formatToParts(new Date(guess))
    .find((p) => p.type === "timeZoneName")?.value; // "GMT+2"
  const hours = Number(off?.replace("GMT", "") || 2);
  return new Date(guess - hours * 3600000).toISOString();
}

const stripHtml = (s: string) =>
  s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();

function matchHoods(text: string) {
  const low = text.toLowerCase();
  return config.neighborhoods.filter((n) => low.includes(n.toLowerCase()));
}

const IN_CITY = /(гр\.|град)\s*добрич|околовръстен път добрич/i;

// ── Power: ЕРП Север (ex Energo-Pro), planned interruptions, region 4 = Добрич ──
type ErpRow = { id: number; from: string; to: string; hours: { array: [string, string][] }; main: string };

export async function fetchPowerOutages(): Promise<Outage[]> {
  try {
    const url =
      "https://www.erpsever.bg/bg/profil/xhr/?method=get_interruptions&region_id=4&type=all_active&offset=0&archive_from_date=&archive_to_date=";
    const res = await fetch(url, {
      headers: { "X-Requested-With": "XMLHttpRequest", "User-Agent": UA, Accept: "application/json" },
      next: { revalidate: REVALIDATE },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { total_location_result_rows_all_active?: ErpRow[] }[];
    const rows = (data ?? []).flatMap((a) => a.total_location_result_rows_all_active ?? []);
    return rows
      .filter((r) => IN_CITY.test(r.main))
      .map((r) => {
        const [start, end] = r.hours?.array?.[0] ?? ["00:00", "23:59"];
        const text = stripHtml(r.main);
        // Drop the boilerplate lead-in ("Поради ... в районите на:").
        const body = text.includes(":") ? text.slice(text.indexOf(":") + 1).trim() : text;
        return {
          id: `erp-${r.id}`,
          municipality_id: MUNI,
          type: "power" as const,
          neighborhoods: matchHoods(body),
          description: body.length > 400 ? `${body.slice(0, 400)}…` : body,
          starts_at: sofiaIso(r.from, start),
          ends_at: sofiaIso(r.to, end),
          planned: true,
          source: `erp-sever|${SOURCE_URL.erp}`,
          created_at: new Date().toISOString(),
        };
      });
  } catch {
    return [];
  }
}

// ── Water: ВиК Добрич daily bulletin ("без водоподаване ще бъдат"), "Район Добрич" only ──
export async function fetchWaterOutages(): Promise<Outage[]> {
  try {
    const res = await fetch(SOURCE_URL.vik, {
      headers: { "User-Agent": UA },
      next: { revalidate: REVALIDATE },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const box = html.split('class="news-box"')[1];
    if (!box) return [];
    const day = box.match(/(\d{2}\.\d{2}\.\d{4})/)?.[1];
    if (!day) return [];
    // Only today's bulletin is "now"; older ones are history.
    const today = new Intl.DateTimeFormat("bg-BG", { timeZone: "Europe/Sofia", day: "2-digit", month: "2-digit", year: "numeric" })
      .format(new Date())
      .replace(/\s*г\.?$/, "");
    if (day !== today) return [];
    const paras = [...box.matchAll(/<p class="simplep">([\s\S]*?)(?=<p class="simplep">|<\/td>)/g)].map((m) => stripHtml(m[1]));
    const city = paras
      .filter((p) => /Район Добрич\s*:/i.test(p))
      .map((p) => p.replace(/^-?\s*Район Добрич\s*:\s*/i, "").replace(/;\s*$/, ""));
    return city.map((text, i) => ({
      id: `vik-${day}-${i}`,
      municipality_id: MUNI,
      type: "water" as const,
      neighborhoods: matchHoods(text),
      description: text,
      starts_at: sofiaIso(day, "00:00"),
      ends_at: null,
      planned: false,
      source: `vik-dobrich|${SOURCE_URL.vik}`,
      created_at: new Date().toISOString(),
    }));
  } catch {
    return [];
  }
}

// ── Weather warnings: MeteoAlarm (НИМХ), NUTS3 BG332 = Добрич ──

type CapInfo = {
  language: string;
  event: string;
  description?: string;
  expires: string;
  onset: string;
  area: { geocode?: { value: string }[] }[];
  parameter?: { valueName: string; value: string }[];
};

export async function fetchWeatherWarnings(): Promise<WeatherWarning[]> {
  try {
    const res = await fetch("https://feeds.meteoalarm.org/api/v1/warnings/feeds-bulgaria", {
      headers: { "User-Agent": UA },
      next: { revalidate: REVALIDATE },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return [];
    const j = (await res.json()) as { warnings: { uuid?: string; alert: { identifier?: string; info: CapInfo[] } }[] };
    const now = Date.now();
    const out: WeatherWarning[] = [];
    for (const w of j.warnings ?? []) {
      for (const inf of w.alert.info) {
        if (!inf.language?.startsWith("bg")) continue;
        if (!inf.area.some((a) => a.geocode?.some((g) => g.value === "BG332"))) continue;
        if (new Date(inf.expires).getTime() < now || new Date(inf.onset).getTime() > now + 36 * 3600000) continue;
        const lvl = inf.parameter?.find((p) => p.valueName === "awareness_level")?.value ?? "";
        const level = /red/.test(lvl) ? "red" : /orange/.test(lvl) ? "orange" : /yellow/.test(lvl) ? "yellow" : null;
        if (!level) continue;
        out.push({
          id: `${w.alert.identifier ?? w.uuid ?? out.length}-${inf.event}`,
          level,
          event: inf.event,
          text: (inf.description ?? "").trim(),
          until: inf.expires,
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}
