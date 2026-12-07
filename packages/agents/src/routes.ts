import { eq } from "drizzle-orm";
import { schema, type Database } from "@yaos/database";
import { normaliseImageRoutes, type AIRoute, type ImageRoute } from "@yaos/ai-providers";

/**
 * Which model does what (Settings → AI models). Every task kind runs through Hermes on the model
 * set here; if Hermes is unreachable the direct API keys are used instead.
 */
export type TaskKind = "research" | "writing" | "coding" | "quick";

export const TASK_KINDS: { id: TaskKind; label: string; description: string }[] = [
  { id: "research", label: "Research", description: "Idea research, competitor videos, fact checks: searches the web first." },
  { id: "writing", label: "Writing", description: "Scripts, production plans, shot lists, titles, descriptions." },
  { id: "coding", label: "Coding & technical", description: "Code, setups, technical steps." },
  { id: "quick", label: "Quick jobs", description: "Hashtags, short summaries, checks." },
];

// Backups run when the main model fails or hits its usage limit: another Nous model first (helps when
// the limit is per model), then the ChatGPT subscription (helps when the whole Nous plan is used up).
const NOUS_BACKUP = { provider: "nous", model: "anthropic/claude-fable-5.2" };
const CHATGPT_BACKUP = { provider: "openai-codex", model: "gpt-6-astra" };

export const DEFAULT_ROUTES: Record<TaskKind, AIRoute> = {
  research: { provider: "nous", model: "anthropic/claude-opus-5.5", webSearch: true, backups: [NOUS_BACKUP, CHATGPT_BACKUP] },
  writing: { provider: "nous", model: "anthropic/claude-opus-5.5", backups: [NOUS_BACKUP, CHATGPT_BACKUP] },
  coding: { provider: "openai-codex", model: "gpt-6-astra", backups: [{ provider: "nous", model: "anthropic/claude-opus-5.5" }] },
  quick: { provider: "nous", model: "anthropic/claude-haiku-5.5", backups: [CHATGPT_BACKUP] },
};

/** The task kind each Studio agent belongs to. */
export const AGENT_TASK: Record<string, TaskKind> = {
  IDEA_RESEARCH: "research",
  VIEWER_VALUE: "writing",
  COMPETITOR_ANALYST: "research",
  TRUST_CLAIMS_RESEARCHER: "research",
  EXPERIMENT_DESIGNER: "writing",
  STORY_WRITER: "writing",
  PRODUCTION_DIRECTOR: "writing",
  ASSET_PLANNER: "writing",
  PUBLISHING_STRATEGIST: "writing",
};

function clean(r: unknown, fallback: AIRoute): AIRoute {
  const o = (r && typeof r === "object" ? r : {}) as Partial<AIRoute>;
  const provider = typeof o.provider === "string" && o.provider.trim() ? o.provider.trim() : fallback.provider;
  const model = typeof o.model === "string" && o.model.trim() ? o.model.trim() : fallback.model;
  // Saved before backups existed → use the default backups; saved empty on purpose → none.
  const backups = Array.isArray(o.backups)
    ? o.backups
        .filter((b): b is { provider: string; model: string } => Boolean(b && typeof b.provider === "string" && typeof b.model === "string" && b.provider.trim() && b.model.trim()))
        .map((b) => ({ provider: b.provider.trim(), model: b.model.trim() }))
        .slice(0, 3)
    : (fallback.backups ?? []);
  return { provider, model, webSearch: typeof o.webSearch === "boolean" ? o.webSearch : fallback.webSearch, backups };
}

export function normaliseRoutes(raw: unknown): Record<TaskKind, AIRoute> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    research: clean(r.research, DEFAULT_ROUTES.research),
    writing: clean(r.writing, DEFAULT_ROUTES.writing),
    coding: clean(r.coding, DEFAULT_ROUTES.coding),
    quick: clean(r.quick, DEFAULT_ROUTES.quick),
  };
}

export async function loadRoutes(db: Database): Promise<Record<TaskKind, AIRoute>> {
  const [row] = await db.select({ aiRoutes: schema.siteSettings.aiRoutes }).from(schema.siteSettings).where(eq(schema.siteSettings.id, 1)).catch(() => []);
  return normaliseRoutes(row?.aiRoutes);
}

/** Settings → AI models → Pictures: the picture routes in order (stored as aiRoutes.images). */
export async function loadImageRoutes(db: Database): Promise<ImageRoute[]> {
  const [row] = await db.select({ aiRoutes: schema.siteSettings.aiRoutes }).from(schema.siteSettings).where(eq(schema.siteSettings.id, 1)).catch(() => []);
  return normaliseImageRoutes((row?.aiRoutes as { images?: unknown } | null)?.images);
}

export async function routeForAgent(db: Database, agentName: string): Promise<AIRoute> {
  const routes = await loadRoutes(db);
  return routes[AGENT_TASK[agentName] ?? "writing"];
}
