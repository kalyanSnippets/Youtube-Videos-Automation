import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { schema } from "@yaos/database";
import type { Database } from "@yaos/database";
import {
  CreatorIdeasSchema,
  MarketNowSchema,
  safeValidate,
  type CreatorIdeas,
  type IdeaLabReport,
  type MarketNow,
  type VideoSuggestion,
} from "@yaos/agent-schemas";
import type { AIProviderId } from "@yaos/ai-providers";
import { parseJsonLoose } from "../parse-json";
import { runAgent, logActivity } from "../run-agent";
import { creatorReferences, type CompetitorWatch, type CreatorReference, type WatchVideo } from "../competitor-watch";
import { loadStepRules, type Competitor } from "../step-rules";

/**
 * Step 1 of Start New Video: Idea & Research. For each followed creator (plus a couple Hermes finds),
 * one reference video (their breakout of the last 14 days) and 3 ideas for Kalyan built from it, plus a
 * "Market now" summary with 3 gap ideas. Every AI call goes through Hermes (Settings → AI models,
 * research model) with Kalyan's rules (Settings → Step rules).
 */

export interface RunIdeaResearchInput {
  db: Database;
  projectId: string;
  topic: string;
  preferredProvider?: AIProviderId;
}

export type Suggestion = VideoSuggestion & { ideaId?: string };
export type CreatorCard = CreatorReference & { whyItWorks?: string; suggestions: Suggestion[]; error?: string };

export interface IdeaResearchReport {
  version: 2;
  status: "running" | "done" | "failed";
  phase: string;
  startedAt: string;
  finishedAt?: string;
  focus?: string | null;
  model?: string;
  market?: Omit<MarketNow, "gapIdeas" | "extraCreators"> & { gapIdeas: Suggestion[] };
  creators: CreatorCard[];
  errors: string[];
}

/** The older Idea Lab report (projects created before Idea & Research). */
export type StoredIdeaReport = IdeaLabReport & { watch: CompetitorWatch; generatedAt: string };

export function isIdeaResearchReport(r: unknown): r is IdeaResearchReport {
  return Boolean(r && typeof r === "object" && (r as { version?: number }).version === 2);
}

const SUGGESTION_HINT = `{"title":"","hook":"","angle":"","format":"LONG","whyItWillWork":"","effort":"MEDIUM","score":0}`;
const MARKET_HINT = `{"summary":"","trends":[{"trend":"","why":"","source":"https://..."}],"gapIdeas":[${SUGGESTION_HINT},${SUGGESTION_HINT},${SUGGESTION_HINT}],"extraCreators":[{"name":"","handle":"@...","why":""}]}`;
const CREATORS_HINT = `{"creators":[{"key":"<the key given>","whyItWorks":"","suggestions":[${SUGGESTION_HINT},${SUGGESTION_HINT},${SUGGESTION_HINT}]}]}`;
const CHUNK = 3;
const PARALLEL = 2;

function fmt(n: number) {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n);
}

function videoLine(v: WatchVideo) {
  return `"${v.title}" (${v.url}), ${v.isShort ? "Short" : "long video"}, published ${v.publishedAt} (${v.ageDays} days ago), ${fmt(v.views)} views, ${v.viewsPerHour}/hour = ${v.vsNormal}x the creator's normal${v.description ? `\n   Description: ${v.description.replace(/\s+/g, " ").slice(0, 300)}` : ""}`;
}

function mockSuggestions(seed: string): VideoSuggestion[] {
  return [
    { title: `I tried ${seed} as a total beginner`, hook: `Everyone's talking about ${seed}. Here's what actually happens when a beginner tries it.`, angle: "Honest first-time test, mistakes included.", format: "LONG", whyItWillWork: "Demo data: beginners search for honest first tries.", effort: "LOW", score: 78 },
    { title: `${seed}: the 5-minute setup`, hook: "Five minutes, free tools, and it's working.", angle: "Fastest working setup, step by step.", format: "LONG", whyItWillWork: "Demo data: setup tutorials keep getting searched.", effort: "MEDIUM", score: 74 },
    { title: `${seed} in 30 seconds`, hook: "Stop scrolling: this saves you an hour.", angle: "One result, one tip.", format: "SHORT", whyItWillWork: "Demo data: Shorts drive discovery for new channels.", effort: "LOW", score: 70 },
  ];
}

async function save(db: Database, projectId: string, report: IdeaResearchReport) {
  await db.update(schema.projects).set({ ideaReport: report, updatedAt: new Date() }).where(eq(schema.projects.id, projectId));
}

/** Run tasks with at most `limit` at a time. */
async function pool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift()!);
  }));
}

export async function runIdeaResearch({ db, projectId, preferredProvider }: RunIdeaResearchInput) {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId));
  if (!project) throw new Error(`Project ${projectId} not found`);
  const focus = project.seedIdea?.trim() || null;
  const { competitors, discoverExtra } = await loadStepRules(db);
  const published = await db.select({ title: schema.videos.title }).from(schema.videos).limit(60);
  const publishedList = published.length ? `\nKalyan's published videos (don't repeat these):\n${published.map((v) => `- ${v.title}`).join("\n")}` : "";
  const focusLine = focus ? `Kalyan asked to focus on: "${focus}". Lean the ideas towards it where it fits.` : "No specific focus: pick what is strongest right now.";
  const today = new Date().toISOString().slice(0, 10);

  const report: IdeaResearchReport = { version: 2, status: "running", phase: "Reading the creators' latest videos on YouTube…", startedAt: new Date().toISOString(), focus, creators: [], errors: [] };
  await save(db, projectId, report);

  // 1) Reference videos for the followed creators.
  report.creators = (await creatorReferences(competitors)).map((c) => ({ ...c, suggestions: [] }));
  report.phase = "Hermes is researching the AI market right now…";
  await save(db, projectId, report);

  const runCall = async <T,>(label: string, userPrompt: string, hint: string, check: (v: T) => { success: true } | { success: false; error: string }, mock: () => T, summary: (v: T) => string) => {
    const out = await runAgent<T>({
      db,
      projectId,
      agentName: "IDEA_RESEARCH",
      preferredProvider,
      userPrompt,
      jsonSchemaHint: hint,
      maxOutputTokens: 12_000,
      inputSummary: label,
      build: (raw, providerId) => (providerId === "MOCK" ? mock() : (parseJsonLoose(raw) as T)),
      validate: check,
      outputSummaryOf: summary,
    });
    const [run] = await db.select({ providerUsed: schema.agentRuns.providerUsed }).from(schema.agentRuns).where(eq(schema.agentRuns.id, out.agentRunId));
    if (run?.providerUsed) report.model = run.providerUsed;
    return out.value;
  };

  // 2) Market now (+ creators Hermes thinks are worth watching this week).
  const refSummary = report.creators
    .filter((c) => c.reference)
    .map((c) => `- ${c.name}: ${c.reference!.title} (${c.reference!.vsNormal}x their normal)`)
    .join("\n");
  const marketTask = `TASK: "Market now" for ${today}.
${focusLine}
1. summary: 2-3 sentences on what is moving in Kalyan's AI lane in the last 7-14 days.
2. trends: 3-5 specific trends (new releases, tools, workflows, debates), each with why it matters to his viewers and an official or news source URL.
3. gapIdeas: exactly 3 video ideas for Kalyan that NONE of these creators has covered yet (a real gap).
4. extraCreators: ${discoverExtra} more YouTube creators in this lane whose recent videos are breaking out right now, NOT in this list: ${competitors.map((c) => c.name).join(", ")}. Give their exact channel name and @handle.

What the followed creators' best recent videos are:
${refSummary || "(no YouTube data available)"}${publishedList}`;
  let extra: Competitor[] = [];
  try {
    const market = await runCall<MarketNow>(
      "Market now",
      marketTask,
      MARKET_HINT,
      (v) => {
        const r = safeValidate(MarketNowSchema, v);
        return r.success ? { success: true } : { success: false, error: r.error };
      },
      () => ({ summary: "Demo data (no AI connected): connect Hermes to see the real market.", trends: [{ trend: "Demo trend", why: "Demo data." }], gapIdeas: mockSuggestions(focus ?? "Claude Code"), extraCreators: [] }),
      (v) => `${v.trends.length} trends, 3 gap ideas`,
    );
    const m = MarketNowSchema.parse(market);
    report.market = { summary: m.summary, trends: m.trends, gapIdeas: m.gapIdeas };
    const known = new Set(competitors.map((c) => c.name.toLowerCase()));
    extra = m.extraCreators
      .filter((c) => !known.has(c.name.toLowerCase()))
      .slice(0, discoverExtra)
      .map((c) => ({ name: c.name, handle: c.handle && /^@?[\w.-]+$/.test(c.handle) ? `@${c.handle.replace(/^@/, "")}` : undefined }));
  } catch (e) {
    report.errors.push(`Market now: ${(e as Error).message}`);
  }
  if (extra.length) {
    report.phase = "Reading the new creators Hermes found…";
    await save(db, projectId, report);
    const found = await creatorReferences(extra, Date.now(), true);
    report.creators.push(...found.filter((c) => c.reference).map((c) => ({ ...c, suggestions: [] })));
  }

  // 3) Three ideas per creator, from their reference video.
  const withRef = report.creators.filter((c) => c.reference);
  report.phase = `Hermes is writing 3 ideas for each of ${withRef.length} creators…`;
  await save(db, projectId, report);
  const chunks: CreatorCard[][] = [];
  for (let i = 0; i < withRef.length; i += CHUNK) chunks.push(withRef.slice(i, i + CHUNK));
  const keyOf = (c: CreatorCard) => c.channelId ?? c.name;

  await pool(chunks, PARALLEL, async (chunk) => {
    const task = `TASK: for EACH creator below, look at their reference video and:
- whyItWorks: 1-2 lines on why it's working (topic, hook, format, timing).
- suggestions: exactly 3 video ideas for Kalyan built from that video, in his style. Mix them (e.g. a tutorial/build, an honest test or comparison, a Short). At least one doable this week with free tools.
Return one entry per creator with the exact "key" given.
${focusLine}

${chunk.map((c) => `key: ${keyOf(c)}\ncreator: ${c.channelTitle ?? c.name}${c.subscribers ? ` (${fmt(c.subscribers)} subscribers)` : ""}\nreference: ${videoLine(c.reference!)}`).join("\n\n")}${publishedList}`;
    try {
      const value = await runCall<CreatorIdeas>(
        `Ideas from ${chunk.map((c) => c.name).join(", ")}`,
        task,
        CREATORS_HINT,
        (v) => {
          const r = safeValidate(CreatorIdeasSchema, v);
          if (!r.success) return { success: false, error: r.error };
          const missing = chunk.filter((c) => !v.creators.some((x) => x.key === keyOf(c) || x.key === c.name));
          return missing.length ? { success: false, error: `Missing creators: ${missing.map(keyOf).join(", ")}` } : { success: true };
        },
        () => ({ creators: chunk.map((c) => ({ key: keyOf(c), whyItWorks: `Demo data: ${c.reference!.vsNormal}x their normal views.`, suggestions: mockSuggestions(c.reference!.title.slice(0, 40)) })) }),
        (v) => `${v.creators.length} creators × 3 ideas`,
      );
      for (const entry of CreatorIdeasSchema.parse(value).creators) {
        const card = chunk.find((c) => keyOf(c) === entry.key || c.name === entry.key);
        if (card) {
          card.whyItWorks = entry.whyItWorks;
          card.suggestions = entry.suggestions;
        }
      }
    } catch (e) {
      for (const c of chunk) c.error = (e as Error).message.slice(0, 200);
      report.errors.push(`${chunk.map((c) => c.name).join(", ")}: ${(e as Error).message.slice(0, 200)}`);
    }
    await save(db, projectId, report);
  });

  // 4) Every suggestion becomes a pickable idea.
  await db.delete(schema.videoIdeas).where(and(eq(schema.videoIdeas.projectId, projectId), eq(schema.videoIdeas.isSelected, false)));
  let rank = 1;
  const rows: (typeof schema.videoIdeas.$inferInsert)[] = [];
  const add = (s: Suggestion, creator: string | null, refUrl: string | null) => {
    const id = randomUUID();
    s.ideaId = id;
    rows.push({
      id,
      projectId,
      workingTitle: s.title.slice(0, 300),
      hook: s.hook,
      referenceCreator: creator?.slice(0, 200) ?? null,
      referenceVideoUrl: refUrl,
      whyNow: s.whyItWillWork,
      audienceProblem: s.angle,
      overallScore: Math.round(s.score),
      productionDifficulty: s.effort === "LOW" ? 25 : s.effort === "HIGH" ? 80 : 50,
      rank: rank++,
      sourceProvider: report.model?.slice(0, 50) ?? "HERMES",
    });
  };
  for (const s of report.market?.gapIdeas ?? []) add(s, null, null);
  for (const c of report.creators) for (const s of c.suggestions) add(s, c.channelTitle ?? c.name, c.reference?.url ?? null);
  const inserted = rows.length ? await db.insert(schema.videoIdeas).values(rows).returning() : [];

  const ideaCount = rows.length;
  report.status = ideaCount ? "done" : "failed";
  report.phase = ideaCount ? "Done" : "No ideas came back. See the errors below.";
  report.finishedAt = new Date().toISOString();
  await save(db, projectId, report);
  await logActivity(db, projectId, "AGENT", "IDEA_RESEARCH_COMPLETED", `Idea & Research: ${ideaCount} ideas from ${report.creators.filter((c) => c.suggestions.length).length} creators${report.market ? " + market gaps" : ""}.`);
  if (!ideaCount) throw new Error(report.errors[0] ?? "Idea & Research produced no ideas.");
  return inserted;
}
