import { hermesImage } from "./hermes-provider";

/**
 * Picture making with backups (Settings → AI models → Pictures). The first route is Hermes's
 * image tool on Kalyan's ChatGPT subscription; when it fails (no credit, limit, wrong tool setting)
 * the next route is tried: OpenAI's image API or Google's Gemini image model, with the keys on the
 * server. Routes without a key are skipped.
 */

export type ImageVia = "hermes" | "openai" | "gemini";

export interface ImageRoute {
  via: ImageVia;
  /** Hermes: the model that drives the tool (its provider is HERMES_IMAGE_PROVIDER, default openai-codex). Direct: the image model. */
  model: string;
}

export const IMAGE_VIAS: { id: ImageVia; label: string; defaultModel: string; key?: string }[] = [
  { id: "hermes", label: "Hermes · ChatGPT images", defaultModel: "gpt-6-astra" },
  { id: "openai", label: "OpenAI images (API key)", defaultModel: "gpt-image-1", key: "OPENAI_API_KEY" },
  { id: "gemini", label: "Google Gemini images (API key)", defaultModel: "gemini-2.5-flash-image", key: "GEMINI_API_KEY" },
];

/**
 * Kalyan's choice: pictures come only from his ChatGPT subscription (Hermes's image tool with Codex auth; OpenAI picks
 * the newest GPT Image engine behind it). The paid API routes stay available in Settings but are off by default.
 */
export const DEFAULT_IMAGE_ROUTES: ImageRoute[] = IMAGE_VIAS.filter((v) => v.id === "hermes").map((v) => ({ via: v.id, model: v.defaultModel }));

export function normaliseImageRoutes(raw: unknown): ImageRoute[] {
  if (!Array.isArray(raw)) return DEFAULT_IMAGE_ROUTES;
  const out: ImageRoute[] = [];
  for (const r of raw) {
    const o = (r && typeof r === "object" ? r : {}) as Partial<ImageRoute>;
    const via = IMAGE_VIAS.find((v) => v.id === o.via);
    if (!via) continue;
    const model = typeof o.model === "string" && o.model.trim() ? o.model.trim() : via.defaultModel;
    out.push({ via: via.id, model });
  }
  return out.length ? out.slice(0, 4) : DEFAULT_IMAGE_ROUTES;
}

export interface ImageRequest {
  prompt: string;
  aspect: "landscape" | "portrait" | "square";
  /** data: URLs passed as reference pictures (e.g. a video frame). */
  references?: string[];
}

function splitDataUrl(dataUrl: string): { mime: string; b64: string } | null {
  const m = dataUrl.match(/^data:([^;,]+);base64,(.*)$/s);
  return m ? { mime: m[1]!, b64: m[2]! } : null;
}

/** Hermes's image tool failed because of how the tool is set up (not a passing error): say how to fix it. */
export function explainHermesImageError(message: string): string {
  if (/krea/i.test(message) || /\b402\b|payment required|charge authori[sz]ation|billing|insufficient (credit|fund)/i.test(message)) {
    return `${message} → Hermes's image tool is using a paid image service with no credit. On the VPS run \`hermes tools\` → Image Generation → OpenAI (Codex auth) so it uses your ChatGPT subscription.`;
  }
  return message;
}

async function openaiImage(model: string, req: ImageRequest): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error("OPENAI_API_KEY isn't set");
  const size = req.aspect === "landscape" ? "1536x1024" : req.aspect === "portrait" ? "1024x1536" : "1024x1024";
  const refs = (req.references ?? []).map(splitDataUrl).filter((x): x is { mime: string; b64: string } => Boolean(x));
  let res: Response;
  if (refs.length) {
    const form = new FormData();
    form.set("model", model);
    form.set("prompt", req.prompt);
    form.set("size", size);
    refs.slice(0, 4).forEach((r, i) => form.append("image[]", new Blob([Buffer.from(r.b64, "base64")], { type: r.mime }), `ref-${i}.${r.mime.split("/")[1] ?? "png"}`));
    res = await fetch("https://api.openai.com/v1/images/edits", { method: "POST", headers: { authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(180_000) });
  } else {
    res = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model, prompt: req.prompt, size, n: 1 }),
      signal: AbortSignal.timeout(180_000),
    });
  }
  const text = await res.text();
  if (!res.ok) throw new Error(`OpenAI images ${res.status}: ${text.slice(0, 200)}`);
  const b64 = (JSON.parse(text) as { data?: { b64_json?: string }[] }).data?.[0]?.b64_json;
  if (!b64) throw new Error("OpenAI images answered without a picture");
  return `data:image/png;base64,${b64}`;
}

async function geminiImage(model: string, req: ImageRequest): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY isn't set");
  const refs = (req.references ?? []).map(splitDataUrl).filter((x): x is { mime: string; b64: string } => Boolean(x));
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: req.prompt }, ...refs.slice(0, 3).map((r) => ({ inline_data: { mime_type: r.mime, data: r.b64 } }))] }],
      generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: req.aspect === "landscape" ? "16:9" : req.aspect === "portrait" ? "9:16" : "1:1" } },
    }),
    signal: AbortSignal.timeout(180_000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Gemini images ${res.status}: ${text.slice(0, 200)}`);
  const parts = (JSON.parse(text) as { candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string }; inline_data?: { mime_type?: string; data?: string } }[] } }[] }).candidates?.[0]?.content?.parts ?? [];
  for (const p of parts) {
    const d = p.inlineData ?? (p.inline_data ? { mimeType: p.inline_data.mime_type, data: p.inline_data.data } : undefined);
    if (d?.data) return `data:${d.mimeType ?? "image/png"};base64,${d.data}`;
  }
  throw new Error("Gemini answered without a picture");
}

/** Try each picture route in order. Returns the first picture, or throws with every route's reason. */
export async function generateImageRouted(routes: ImageRoute[], req: ImageRequest): Promise<{ dataUrl: string; label: string; failures: string[] }> {
  const failures: string[] = [];
  for (const route of routes) {
    const via = IMAGE_VIAS.find((v) => v.id === route.via)!;
    if (via.key && !process.env[via.key]) {
      failures.push(`${via.label}: ${via.key} isn't set`);
      continue;
    }
    try {
      if (route.via === "hermes") {
        const r = await hermesImage({ prompt: req.prompt, aspect: req.aspect, references: req.references, route: { provider: process.env.HERMES_IMAGE_PROVIDER || "openai-codex", model: route.model } });
        return { ...r, failures };
      }
      const dataUrl = route.via === "openai" ? await openaiImage(route.model, req) : await geminiImage(route.model, req);
      return { dataUrl, label: `${via.label} · ${route.model}${failures.length ? " (backup)" : ""}`, failures };
    } catch (error) {
      const msg = (error as Error).message;
      failures.push(`${via.label}: ${route.via === "hermes" ? explainHermesImageError(msg) : msg}`.slice(0, 500));
    }
  }
  throw new Error(failures.join(" | ") || "No picture routes are set up");
}
