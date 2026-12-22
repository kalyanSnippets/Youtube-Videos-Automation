import type { AIGenerateRequest, AIGenerateResult, AIProvider } from "./types";

/**
 * Sends AI work to Hermes (the user's own agent on the VPS) through its OpenAI-compatible API
 * server, so it runs on the subscriptions connected there (Nous Portal, ChatGPT) with the model
 * chosen per task. Hermes runs its full agent for each request, including web search when the
 * route asks for research mode.
 *
 * Env: HERMES_API_URL (default http://127.0.0.1:8642) and HERMES_API_KEY (Hermes's API_SERVER_KEY).
 */
export const HERMES_TIMEOUT_MS = Number(process.env.HERMES_TIMEOUT_MS ?? 10 * 60_000);

export function hermesBaseUrl(): string {
  return (process.env.HERMES_API_URL || "http://127.0.0.1:8642").replace(/\/$/, "");
}

const LIMIT_RE = /(hit|reached|exceeded|used up)[^.]{0,60}(limit|quota|cap)|rate.?limit|usage limit|too many requests|insufficient (credits|quota)|out of credits|limit (resets|will reset)/i;

/** The model behind Hermes ran out of quota: try the next model instead of repairing the answer. */
export class HermesLimitError extends Error {
  readonly limit = true;
}

export class HermesProvider implements AIProvider {
  readonly id = "HERMES" as const;
  readonly label = "Hermes";

  isAvailable(): boolean {
    return Boolean(process.env.HERMES_API_KEY);
  }

  async generate(request: AIGenerateRequest): Promise<AIGenerateResult> {
    if (!this.isAvailable()) throw new Error("HERMES_API_KEY is not set.");
    if (!request.route) throw new Error("No model route given for Hermes.");
    const { provider, model, webSearch } = request.route;
    const instructions = [
      request.systemPrompt,
      webSearch
        ? "Research mode: search the web for current, specific information before answering, and prefer recent primary sources."
        : "",
      request.jsonSchemaHint ? `Respond ONLY with JSON matching this shape (no prose, no code fences):\n${request.jsonSchemaHint}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");
    const res = await fetch(`${hermesBaseUrl()}/v1/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.HERMES_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        model,
        provider,
        stream: false,
        messages: [
          { role: "system", content: instructions },
          {
            role: "user",
            content: request.images?.length
              ? [{ type: "text", text: request.userPrompt }, ...request.images.map((url) => ({ type: "image_url", image_url: { url } }))]
              : request.userPrompt,
          },
        ],
      }),
      signal: AbortSignal.timeout(HERMES_TIMEOUT_MS),
    });
    const text = await res.text();
    if (res.status === 429 || (!res.ok && LIMIT_RE.test(text))) throw new HermesLimitError(`${provider} · ${model} hit its usage limit: ${text.slice(0, 200)}`);
    if (!res.ok) throw new Error(`Hermes request failed (${res.status}): ${text.slice(0, 300)}`);
    const json = JSON.parse(text) as { choices?: { message?: { content?: string } }[]; usage?: { total_tokens?: number } };
    const content = json.choices?.[0]?.message?.content ?? "";
    if (!content.trim()) throw new Error("Hermes returned an empty answer.");
    // A subscription that ran out answers in prose ("You've hit your limit…") instead of the JSON asked for.
    if (request.jsonSchemaHint && !/^\s*(```|[{[])/.test(content) && LIMIT_RE.test(content.slice(0, 400))) {
      throw new HermesLimitError(`${provider} · ${model} hit its usage limit: “${content.trim().slice(0, 160)}”`);
    }
    return { provider: "HERMES", rawText: content, tokensUsed: json.usage?.total_tokens, label: `Hermes · ${provider} · ${model}` };
  }
}

/** Quick check for Settings: is the Hermes API server reachable with this key, and which models does it offer? */
export async function checkHermes(): Promise<{ ok: boolean; message: string }> {
  if (!process.env.HERMES_API_KEY) return { ok: false, message: "HERMES_API_KEY isn't set on the server." };
  try {
    const res = await fetch(`${hermesBaseUrl()}/v1/models`, {
      headers: { authorization: `Bearer ${process.env.HERMES_API_KEY}` },
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 401) return { ok: false, message: "Hermes refused the key (401). HERMES_API_KEY must equal Hermes's API_SERVER_KEY." };
    if (!res.ok) return { ok: false, message: `Hermes answered ${res.status}.` };
    return { ok: true, message: `Connected to Hermes at ${hermesBaseUrl()}.` };
  } catch (error) {
    return { ok: false, message: `Can't reach Hermes at ${hermesBaseUrl()}: ${(error as Error).message}` };
  }
}

/**
 * Make one image with Hermes's image tool (Hermes config: image_gen.provider openai-codex, i.e. the
 * ChatGPT subscription's GPT Image). Hermes saves the picture and, when its answer carries a
 * MEDIA:<path> tag, its API server swaps that for an inline data: URL, which is what we read back.
 * Reference pictures (face photos, video frames) go along as image parts.
 */
/** The ChatGPT route Hermes uses for pictures: it makes them, and it can also look at them. */
export function hermesImageRoute(): { provider: string; model: string } {
  return { provider: process.env.HERMES_IMAGE_PROVIDER || "openai-codex", model: process.env.HERMES_IMAGE_MODEL || "gpt-6-astra" };
}

export async function hermesImage(p: {
  prompt: string;
  aspect: "landscape" | "portrait" | "square";
  references?: string[];
  route?: { provider: string; model: string };
}): Promise<{ dataUrl: string; label: string }> {
  if (!process.env.HERMES_API_KEY) throw new Error("HERMES_API_KEY is not set, so Hermes can't make images.");
  const route = p.route ?? hermesImageRoute();
  const instructions = [
    "You make pictures for YouTube thumbnails and Instagram covers.",
    "Use the OpenAI / ChatGPT (Codex auth) image backend: Kalyan's ChatGPT subscription. If your image tool lets you choose a provider or model, choose openai-codex with the newest GPT Image model at the highest quality. Never use Krea, FAL or any paid image service.",
    `Call your image_generate tool exactly once with aspect_ratio "${p.aspect}". Pass the attached pictures as reference images when the tool accepts them (they show the creator's face and the video).`,
    "When the image is saved, answer with ONLY one line: MEDIA:<the absolute path or URL the tool returned>. No other text.",
    "If the tool fails, answer with one line starting with ERROR: and the reason.",
  ].join("\n");
  const res = await fetch(`${hermesBaseUrl()}/v1/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.HERMES_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: route.model,
      provider: route.provider,
      stream: false,
      messages: [
        { role: "system", content: instructions },
        {
          role: "user",
          content: [{ type: "text", text: p.prompt }, ...(p.references ?? []).map((url) => ({ type: "image_url", image_url: { url } }))],
        },
      ],
    }),
    signal: AbortSignal.timeout(HERMES_TIMEOUT_MS),
  });
  const text = await res.text();
  if (res.status === 429 || (!res.ok && LIMIT_RE.test(text))) throw new HermesLimitError(`${route.provider} · ${route.model} hit its usage limit: ${text.slice(0, 200)}`);
  if (!res.ok) throw new Error(`Hermes image request failed (${res.status}): ${text.slice(0, 300)}`);
  const json = JSON.parse(text) as { choices?: { message?: { content?: string } }[] };
  const content = json.choices?.[0]?.message?.content ?? "";
  const dataUrl = content.match(/data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/=]+/)?.[0];
  if (dataUrl) return { dataUrl, label: `Hermes · ${route.provider} · ${route.model}` };
  const remote = content.match(/MEDIA:\s*(https:\/\/\S+)/)?.[1];
  if (remote) {
    const img = await fetch(remote, { signal: AbortSignal.timeout(60_000) });
    if (img.ok) {
      const type = img.headers.get("content-type") ?? "image/png";
      return { dataUrl: `data:${type};base64,${Buffer.from(await img.arrayBuffer()).toString("base64")}`, label: `Hermes · ${route.provider} · ${route.model}` };
    }
  }
  if (LIMIT_RE.test(content.slice(0, 400))) throw new HermesLimitError(`${route.provider} · ${route.model} hit its usage limit: “${content.trim().slice(0, 160)}”`);
  throw new Error(
    /^\s*ERROR:/m.test(content)
      ? `Hermes couldn't make the image: ${content.replace(/^[\s\S]*?ERROR:\s*/, "").slice(0, 300)}`
      : `Hermes answered without an image (is image_gen.provider set to openai-codex on Hermes?): “${content.trim().slice(0, 200)}”`,
  );
}
