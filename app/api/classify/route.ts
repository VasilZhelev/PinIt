import { z } from "zod";
import { config } from "@/lib/config";

// Photo → category suggestion via OpenRouter (OpenAI-compatible API).
// Returns JSON null when AI is unavailable or unsure; the UI then falls back
// to manual choice and never blocks sending.

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const MODEL = process.env.OPENROUTER_MODEL || "anthropic/claude-haiku-5.5";

const ids = config.categories.map((c) => c.id) as [string, ...string[]];
const Result = z.object({
  category: z.enum(ids),
  severity: z.coerce.number(),
  confidence: z.coerce.number(),
  has_people_or_plates: z.boolean(),
});

const SCHEMA = {
  type: "object",
  properties: {
    category: { type: "string", enum: ids },
    severity: { type: "integer", enum: [1, 2, 3] },
    confidence: { type: "number" },
    has_people_or_plates: { type: "boolean" },
  },
  required: ["category", "severity", "confidence", "has_people_or_plates"],
  additionalProperties: false,
};

const SYSTEM = `You classify photos of city infrastructure problems for the municipality of ${config.name}.
Pick the single best category id:
${config.categories.map((c) => `- ${c.id}: ${c.name}`).join("\n")}
severity: 1 = minor, 2 = normal, 3 = urgent or dangerous (blocks traffic, flooding, live hazard).
confidence: 0..1, how sure you are about the category.
has_people_or_plates: true if a recognizable face or a readable licence plate is visible.
Reply with JSON only: {"category": "...", "severity": 1, "confidence": 0.9, "has_people_or_plates": false}`;

function extractJson(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  return JSON.parse(text.slice(start, end + 1));
}

export async function POST(req: Request) {
  // Accept an OpenRouter key (sk-or-…) also when it was saved as ANTHROPIC_API_KEY.
  const legacy = process.env.ANTHROPIC_API_KEY?.startsWith("sk-or-") ? process.env.ANTHROPIC_API_KEY : undefined;
  const key = process.env.OPENROUTER_API_KEY || legacy;
  if (!key) return Response.json(null);
  try {
    const { image } = (await req.json()) as { image?: string };
    if (!image || typeof image !== "string" || image.length > 2_000_000) return Response.json(null);

    const res = await fetch(ENDPOINT, {
      method: "POST",
      signal: AbortSignal.timeout(15_000),
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "X-Title": "PinIt",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 300,
        temperature: 0,
        response_format: {
          type: "json_schema",
          json_schema: { name: "classification", strict: true, schema: SCHEMA },
        },
        messages: [
          { role: "system", content: SYSTEM },
          {
            role: "user",
            content: [
              { type: "image_url", image_url: { url: `data:image/jpeg;base64,${image}` } },
              { type: "text", text: "Classify this report photo." },
            ],
          },
        ],
      }),
    });
    if (!res.ok) {
      console.error("classify", res.status, (await res.text()).slice(0, 300));
      return Response.json(null);
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content;
    if (!text) return Response.json(null);
    const parsed = Result.safeParse(extractJson(text));
    if (!parsed.success || parsed.data.confidence < 0.4) return Response.json(null);
    const out = parsed.data;
    return Response.json({
      category: out.category,
      severity: Math.min(3, Math.max(1, Math.round(out.severity))),
      confidence: out.confidence,
      has_people_or_plates: out.has_people_or_plates,
    });
  } catch (e) {
    console.error("classify", e instanceof Error ? e.message : e);
    return Response.json(null);
  }
}
