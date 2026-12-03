import { randomUUID } from "node:crypto";
import { db as defaultDb, schema } from "@yaos/database";
import type { Database } from "@yaos/database";
import { generateRouted, resolveAIProvider } from "@yaos/ai-providers";
import { loadRoutes, routeForAgent, type TaskKind } from "./routes";
import { rulesPromptFor } from "./step-rules";
import type { AIProviderId } from "@yaos/ai-providers";
import { getPromptForAgent } from "@yaos/prompts";
import type { AgentName } from "@yaos/shared";
import { eq } from "drizzle-orm";

export interface AgentRunContext<T> {
  db: Database;
  projectId: string;
  agentName: AgentName;
  preferredProvider?: AIProviderId;
  userPrompt: string;
  jsonSchemaHint?: string;
  /** Defaults to 8192. Raise for agents whose output is a large array of detailed objects
   * (e.g. 20-30 idea candidates) - the default is enough for a handful of objects but a real
   * model's response silently truncates mid-JSON past its token budget, which surfaces as a
   * confusing "Unexpected end of JSON input" parse error rather than an obvious length error. */
  maxOutputTokens?: number;
  /** Use this task kind's model (Settings → AI models) instead of the agent's usual one, e.g. "research" for a web-search step. */
  taskKind?: TaskKind;
  /** Replace the agent's registered system prompt (Kalyan's rules are still added). */
  systemPrompt?: string;
  /** Builds the final structured result. Receives the raw provider text - MOCK's rawText carries a `_mock` flag your builder can ignore, since MOCK runners should build fixtures directly rather than parse it. */
  build: (rawText: string, providerId: AIProviderId) => T;
  /** Validates the built object; return {success:false} to trigger a retry-with-repair (real providers only - MOCK never fails validation). */
  validate: (value: T) => { success: true } | { success: false; error: string };
  inputSummary: string;
  outputSummaryOf: (value: T) => string;
}

export interface AgentRunOutcome<T> {
  agentRunId: string;
  providerUsed: AIProviderId;
  value: T;
}

/**
 * Shared harness every specialized agent runner goes through: resolves the
 * provider (falling back to MOCK if the preferred one isn't configured),
 * calls it, validates structured output, retries once with a repair prompt
 * on validation failure, and records the whole attempt as an agent_run row
 * with agent_messages for traceability. Never persists a result that failed
 * validation twice - it throws so the caller can surface the failure instead
 * of writing malformed data into the project.
 */
export async function runAgent<T>(ctx: AgentRunContext<T>): Promise<AgentRunOutcome<T>> {
  const db = ctx.db ?? defaultDb;
  const provider = resolveAIProvider(ctx.preferredProvider);
  const registered = getPromptForAgent(ctx.agentName);
  const basePrompt = ctx.systemPrompt ? { ...registered, systemPrompt: ctx.systemPrompt } : registered;
  // Settings → Step rules: Kalyan's channel rules and this step's rules ride along every time.
  const rules = await rulesPromptFor(db, ctx.agentName).catch(() => "");
  const prompt = { ...basePrompt, systemPrompt: basePrompt.systemPrompt + rules };
  // Settings → AI models decides which model does this task (through Hermes when it's set up).
  const route = await (ctx.taskKind ? loadRoutes(db).then((r) => r[ctx.taskKind!]) : routeForAgent(db, ctx.agentName)).catch(() => undefined);
  const usesHermes = Boolean(route && process.env.HERMES_API_KEY);

  const [run] = await db
    .insert(schema.agentRuns)
    .values({
      id: randomUUID(),
      projectId: ctx.projectId,
      agentName: ctx.agentName,
      status: "RUNNING",
      providerUsed: usesHermes && route ? `Hermes · ${route.provider} · ${route.model}` : provider.id,
      inputSummary: ctx.inputSummary,
      startedAt: new Date(),
    })
    .returning();

  await db.insert(schema.agentMessages).values([
    { agentRunId: run.id, role: "system", content: prompt.systemPrompt },
    { agentRunId: run.id, role: "user", content: ctx.userPrompt },
  ]);

  let lastError: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await generateRouted({
        route,
        task: ctx.agentName,
        systemPrompt: prompt.systemPrompt,
        userPrompt: attempt === 0 ? ctx.userPrompt : `${ctx.userPrompt}\n\nYour previous output failed validation: ${lastError}\nFix it and respond again with valid JSON only.`,
        jsonSchemaHint: ctx.jsonSchemaHint,
        maxOutputTokens: ctx.maxOutputTokens ?? 8192,
      }, ctx.preferredProvider);
      const value = ctx.build(result.rawText, result.provider);
      const validation = ctx.validate(value);
      if (!validation.success) {
        lastError = validation.error;
        await db.insert(schema.agentMessages).values({
          agentRunId: run.id,
          role: "tool",
          content: `Validation failed (attempt ${attempt + 1}): ${validation.error}`,
        });
        continue;
      }
      await db
        .update(schema.agentRuns)
        .set({
          status: "COMPLETED",
          outputSummary: ctx.outputSummaryOf(value),
          tokensUsed: result.tokensUsed,
          costUsd: result.costUsd,
          providerUsed: result.label ?? result.provider,
          retries: attempt,
          finishedAt: new Date(),
        })
        .where(eq(schema.agentRuns.id, run.id));
      return { agentRunId: run.id, providerUsed: result.provider, value };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      // Every model was out of quota: asking again straight away won't help.
      if (/usage limit/i.test(lastError)) break;
    }
  }

  await db
    .update(schema.agentRuns)
    .set({ status: "FAILED", errorDetails: lastError, retries: 1, finishedAt: new Date() })
    .where(eq(schema.agentRuns.id, run.id));
  throw new Error(`Agent ${ctx.agentName} failed after retry: ${lastError}`);
}

export async function logActivity(
  db: Database,
  projectId: string,
  actorType: "USER" | "AGENT" | "SYSTEM" | "LOCAL_WORKER",
  action: string,
  summary: string,
  metadata: Record<string, unknown> = {},
) {
  await db.insert(schema.projectActivity).values({
    id: randomUUID(),
    projectId,
    actorType,
    action,
    summary,
    metadata,
  });
}
