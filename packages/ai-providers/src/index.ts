export * from "./types";
export * from "./mock-provider";
export * from "./openai-provider";
export * from "./anthropic-provider";
export * from "./hermes-provider";
export * from "./image-providers";

import type { AIGenerateRequest, AIGenerateResult, AIProvider, AIProviderId } from "./types";
import { MockAIProvider } from "./mock-provider";
import { OpenAIProvider } from "./openai-provider";
import { AnthropicProvider } from "./anthropic-provider";
import { HermesProvider } from "./hermes-provider";

const providers: Record<AIProviderId, AIProvider> = {
  MOCK: new MockAIProvider(),
  OPENAI: new OpenAIProvider(),
  ANTHROPIC: new AnthropicProvider(),
  HERMES: new HermesProvider(),
};

/**
 * Resolve the provider to use: the requested one if configured; otherwise the first
 * configured real provider (Anthropic, then OpenAI); otherwise MOCK. A configured API
 * key is meant to be used automatically - nothing in the app lets a user pick a
 * "preferred provider" per call, so defaulting to MOCK whenever one isn't explicitly
 * requested would silently ignore a real key. MOCK is the true no-op fallback, only
 * reached when no real provider is configured at all.
 */
export function resolveAIProvider(preferred?: AIProviderId): AIProvider {
  if (preferred && providers[preferred].isAvailable()) {
    return providers[preferred];
  }
  // Direct API providers only: Hermes needs a route per task and is used through generateRouted().
  const fallbackOrder: AIProviderId[] = ["ANTHROPIC", "OPENAI"];
  const firstAvailable = fallbackOrder.find((id) => providers[id].isAvailable());
  return firstAvailable ? providers[firstAvailable] : providers.MOCK;
}

export function getAllProviders(): AIProvider[] {
  return Object.values(providers);
}

/**
 * The main entry point for routed AI work: send it to Hermes with the task's model when Hermes is
 * set up; if Hermes is unreachable or errors, fall back to the direct providers (Anthropic, then
 * OpenAI, else MOCK) so the portal never stops. The result's label says which one answered.
 */
export async function generateRouted(request: AIGenerateRequest, preferred?: AIProviderId): Promise<AIGenerateResult> {
  const hermes = providers.HERMES;
  if (request.route && hermes.isAvailable()) {
    const { backups = [], ...main } = request.route;
    // The task's model, then its backups (Settings → AI models), all through Hermes.
    const chain = [main, ...backups.filter((b) => b.provider && b.model).map((b) => ({ ...main, ...b }))];
    const failures: string[] = [];
    for (const [i, route] of chain.entries()) {
      try {
        const result = await hermes.generate({ ...request, route });
        return i === 0 ? result : { ...result, label: `${result.label} (backup: ${failures.join("; ").slice(0, 160)})` };
      } catch (error) {
        failures.push(`${route.provider}/${route.model}: ${(error as Error).message.slice(0, 200)}`);
      }
    }
    const direct = resolveAIProvider(preferred);
    // No direct API key either: say what went wrong instead of quietly using demo data.
    if (direct.id === "MOCK") throw new Error(failures.join(" | "));
    const result = await direct.generate(request);
    return { ...result, label: `${direct.label} (Hermes failed: ${failures.join("; ").slice(0, 160)})` };
  }
  const direct = resolveAIProvider(preferred);
  const result = await direct.generate(request);
  return { ...result, label: result.label ?? direct.label };
}
