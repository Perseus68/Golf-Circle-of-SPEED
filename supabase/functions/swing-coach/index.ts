// Circle of Speed: Claude proxy for the swing trainer page.
// Runs as a Supabase Edge Function. The Anthropic API key lives only in the
// function's secrets (ANTHROPIC_API_KEY); the page never sees it.
//
// Secrets (set in Supabase > Edge Functions > Secrets):
//   ANTHROPIC_API_KEY  required. Your key from console.anthropic.com
//   COACH_PASSCODE     required. A passcode you type once in the page
//   ALLOWED_ORIGINS    optional. Comma list; default is the GitHub Pages site
//   CLAUDE_MODEL       optional. Default claude-opus-5-5
import Anthropic from "npm:@anthropic-ai/sdk@1.17.0";

const MODEL = Deno.env.get("CLAUDE_MODEL") || "claude-opus-5-5";
const ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") || "https://perseus68.github.io")
  .split(",").map((s) => s.trim()).filter(Boolean);
const PASSCODE = Deno.env.get("COACH_PASSCODE") || "";

const MAX_TOKENS = 4000;          // hard cap on each answer
const MAX_PROMPT_CHARS = 12000;   // the page's prompts are ~2,500 chars
const MAX_IMAGES = 4;
const MAX_IMAGE_B64 = 400_000;    // ~300 KB per keyframe
const RATE_PER_HOUR = 20;         // per visitor IP, per running copy

const SYSTEM = `You are the swing coach inside Circle of Speed, a golf swing trainer for adult golfers.
The app teaches an arms-led swing: a low-and-back takeaway with the trail arm extending early, the arms starting the downswing on an inside-out path while the body follows as a stabiliser, and clubhead speed created by the trail hand overtaking the lead hand through impact, releasing up over the lead shoulder.
Coach within that model; do not switch to ground-force, straight-lead-arm or hip-first instruction.
Help only with golf swing technique, practice drills and golf fitness. If asked about anything else, say briefly that you only help with golf swings.
Be practical and concise. Camera-based numbers are estimates; say so when it matters. You do not diagnose injuries; suggest a medical professional for pain or suspected injury.`;

const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now(), hour = 3_600_000;
  const list = (hits.get(ip) || []).filter((t) => now - t < hour);
  if (list.length >= RATE_PER_HOUR) { hits.set(ip, list); return true; }
  list.push(now); hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return false;
}

function cors(origin: string | null): Record<string, string> {
  const ok = origin && ORIGINS.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin! : ORIGINS[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "content-type, x-coach-passcode, authorization, apikey",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function fail(status: number, code: string, headers: Record<string, string>) {
  return new Response(JSON.stringify({ error: code }), {
    status, headers: { ...headers, "content-type": "application/json" },
  });
}

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the secrets

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  const h = cors(origin);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "POST") return fail(405, "method_not_allowed", h);
  if (!origin || !ORIGINS.includes(origin)) return fail(403, "origin_not_allowed", h);
  if (!PASSCODE || req.headers.get("x-coach-passcode") !== PASSCODE) return fail(401, "bad_passcode", h);

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return fail(429, "rate_limited", h);

  let body: { prompt?: unknown; images?: unknown };
  try { body = await req.json(); } catch { return fail(400, "bad_json", h); }
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt || prompt.length > MAX_PROMPT_CHARS) return fail(400, "bad_prompt", h);
  const images = Array.isArray(body.images) ? body.images : [];
  if (images.length > MAX_IMAGES) return fail(400, "too_many_images", h);
  for (const img of images) {
    if (typeof img !== "string" || img.length > MAX_IMAGE_B64 || !/^[A-Za-z0-9+/=]+$/.test(img)) {
      return fail(400, "bad_image", h);
    }
  }

  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...images.map((data) => ({
      type: "image" as const,
      source: { type: "base64" as const, media_type: "image/jpeg" as const, data: data as string },
    })),
    { type: "text" as const, text: prompt },
  ];

  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    output_config: { effort: "medium" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: SYSTEM,
    messages: [{ role: "user", content }],
  });

  // Stream plain text back so the page can show the answer as it is written.
  const enc = new TextEncoder();
  const out = new ReadableStream({
    async start(ctrl) {
      stream.on("text", (t) => ctrl.enqueue(enc.encode(t)));
      try {
        const msg = await stream.finalMessage();
        if (msg.stop_reason === "refusal") ctrl.enqueue(enc.encode("\n\n[Claude declined this request.]"));
        else if (msg.stop_reason === "max_tokens") ctrl.enqueue(enc.encode("\n\n[Answer cut off at the length limit.]"));
      } catch (e) {
        console.error(e);
        const status = e instanceof Anthropic.APIError ? e.status : undefined;
        ctrl.enqueue(enc.encode(`\n\n[Could not reach Claude${status ? ` (error ${status})` : ""}. Try again in a minute.]`));
      }
      ctrl.close();
    },
    cancel() { stream.abort(); },
  });
  return new Response(out, {
    headers: { ...h, "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
});
