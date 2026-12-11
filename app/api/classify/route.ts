import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { config } from "@/lib/config";

// Photo → category suggestion. Returns JSON null when AI is unavailable or unsure;
// the UI then falls back to manual choice and never blocks sending.

const ids = config.categories.map((c) => c.id) as [string, ...string[]];
const Result = z.object({
  category: z.enum(ids),
  severity: z.number().int(),
  confidence: z.number(),
  has_people_or_plates: z.boolean(),
});

const SYSTEM = `You classify photos of city infrastructure problems for the municipality of ${config.name}.
Pick the single best category id:
${config.categories.map((c) => `- ${c.id}: ${c.name}`).join("\n")}
severity: 1 = minor, 2 = normal, 3 = urgent or dangerous (blocks traffic, flooding, live hazard).
confidence: 0..1, how sure you are about the category.
has_people_or_plates: true if a recognizable face or a readable licence plate is visible.`;

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) return Response.json(null);
  try {
    const { image } = (await req.json()) as { image?: string };
    if (!image || typeof image !== "string" || image.length > 2_000_000) return Response.json(null);
    const client = new Anthropic({ timeout: 10_000, maxRetries: 1 });
    const res = await client.messages.parse({
      model: "claude-haiku-5-5",
      max_tokens: 1024,
      output_config: { effort: "low", format: zodOutputFormat(Result) },
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
            { type: "text", text: "Classify this report photo." },
          ],
        },
      ],
    });
    const out = res.parsed_output;
    if (res.stop_reason === "refusal" || !out || out.confidence < 0.4) return Response.json(null);
    return Response.json({
      category: out.category,
      severity: Math.min(3, Math.max(1, out.severity)),
      confidence: out.confidence,
      has_people_or_plates: out.has_people_or_plates,
    });
  } catch (e) {
    console.error("classify", e instanceof Error ? e.message : e);
    return Response.json(null);
  }
}
