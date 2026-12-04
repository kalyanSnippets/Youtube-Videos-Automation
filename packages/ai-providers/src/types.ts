export type AIProviderId = "MOCK" | "OPENAI" | "ANTHROPIC" | "HERMES";

/** Which model a task should use when it goes through Hermes (Settings → AI models). */
export interface AIRoute {
  /** Hermes provider id, e.g. "nous" (Nous Portal) or "openai-codex" (ChatGPT subscription). */
  provider: string;
  /** Model id within that provider, e.g. "anthropic/claude-opus-5.5" or "gpt-6-astra". */
  model: string;
  /** Research mode: tell Hermes to search the web before answering. */
  webSearch?: boolean;
  /** Tried in order when this model fails or hits its usage limit (e.g. another Nous model, then ChatGPT). */
  backups?: { provider: string; model: string }[];
}

export interface AIGenerateRequest {
  /** Agent/task identifier, used by the MOCK provider to pick canned fixtures and for logging. */
  task: string;
  systemPrompt: string;
  userPrompt: string;
  /** JSON schema (as text) the model is asked to conform to. Providers that support native structured output should use it directly. */
  jsonSchemaHint?: string;
  temperature?: number;
  maxOutputTokens?: number;
  /** Send this request to Hermes with this model (falls back to the direct providers if Hermes is unreachable). */
  route?: AIRoute;
  /** Pictures sent with the user message (data: or https URLs). Only Hermes uses them; other providers ignore them. */
  images?: string[];
}

export interface AIGenerateResult {
  provider: AIProviderId;
  rawText: string;
  tokensUsed?: number;
  costUsd?: number;
  /** Human-readable "which model answered", e.g. "Hermes · nous · anthropic/claude-opus-5.5". */
  label?: string;
}

/**
 * Every LLM call in the system goes through this interface. Business logic
 * (agents) never imports an SDK directly - it depends on AIProvider so the
 * MOCK provider is a drop-in replacement when no API key is configured.
 */
export interface AIProvider {
  readonly id: AIProviderId;
  readonly label: string;
  isAvailable(): boolean;
  generate(request: AIGenerateRequest): Promise<AIGenerateResult>;
}
