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
import { creatorReferences, topicMatcher, topicReferences, type CompetitorWatch, type CreatorReference, type WatchVideo } from "../competitor-watch";
import { loadStepRules } from "../step-rules";

/**
 * Step 1 of Start New Video: Idea & Research. Hermes reads the market (and picks the hottest topics when
 * Kalyan gives none), the site searches ALL of YouTube for the topic's best videos of the last 30 days
 * (ranked by outlier, speed, reach and engagement), and Hermes writes 3 ideas in Kalyan's style from each of
 * the top 5, plus 3 market-gap ideas. A smaller section shows what his followed creators did on it. Every AI call goes through Hermes (Settings → AI models,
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
  market?: Pick<MarketNow, "summary" | "trends"> & { gapIdeas: Suggestion[] };
  /** Older v2 runs: one card per followed creator. Topic runs leave this empty. */
  creators: CreatorCard[];
  /** Topic runs: what was researched, and the top references from all of YouTube. */
  topics?: string[];
  queries?: string[];
  references?: CreatorCard[];
  compared?: number;
  /** Topic runs: the followed creators' best video on the topic (no ideas; for context). */
  followed?: CreatorReference[];
  errors: string[];
}

/** The older Idea Lab report (projects created before Idea & Research). */
export type StoredIdeaReport = IdeaLabReport & { watch: CompetitorWatch; generatedAt: string };

export function isIdeaResearchReport(r: unknown): r is IdeaResearchReport {
  return Boolean(r && typeof r === "object" && (r as { version?: number }).version === 2);
}

const SUGGESTION_HINT = `{"title":"","hook":"","angle":"","format":"LONG","whyItWillWork":"","effort":"MEDIUM","score":0}`;
const MARKET_HINT = `{"summary":"","topics":[""],"searchQueries":[""],"trends":[{"trend":"","why":"","source":"https://..."}],"gapIdeas":[${SUGGESTION_HINT},${SUGGESTION_HINT},${SUGGESTION_HINT}]}`;
const REFERENCES = 5;
const DAYS = 30;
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
  const { competitors } = await loadStepRules(db);
  const published = await db.select({ title: schema.videos.title }).from(schema.videos).limit(60);
  const publishedList = published.length ? `\nKalyan's published videos (don't repeat these):\n${published.map((v) => `- ${v.title}`).join("\n")}` : "";
  const focusLine = focus ? `Kalyan asked to focus on: "${focus}". Lean the ideas towards it where it fits.` : "No specific focus: pick what is strongest right now.";
  const today = new Date().toISOString().slice(0, 10);

  const report: IdeaResearchReport = { version: 2, status: "running", phase: "Hermes is reading the AI market right now…", startedAt: new Date().toISOString(), focus, creators: [], errors: [] };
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

  // 1) Market now, and what to search YouTube for (the topic, or the hottest topics when there's none).
  const marketTask = `TASK: "Market now" for ${today}.
${focus ? `Kalyan's topic: "${focus}". Research THIS topic.` : "Kalyan gave no topic: find the 2-3 hottest topics in his AI lane right now (the most search and view momentum in the last 7-14 days) and research those."}
1. topics: the topic(s) researched, as short labels (${focus ? "just his topic" : "2-3"}).
2. searchQueries: ${focus ? "1-2" : "2-3"} YouTube search queries (3-6 words each, the words viewers actually type) that find the most-watched recent videos on ${focus ? "that topic" : "those topics"}.
3. summary: 2-3 sentences on what is moving on ${focus ? "this topic" : "these topics"} in the last 7-14 days.
4. trends: 3-5 specific trends (new releases, tools, workflows, debates), each with why it matters to his viewers and an official or news source URL.
5. gapIdeas: exactly 3 video ideas for Kalyan on ${focus ? "this topic" : "these topics"} that nobody has covered well yet (a real gap).${publishedList}`;
  let queries: string[] = focus ? [focus] : [];
  try {
    const market = await runCall<MarketNow>(
      "Market now",
      marketTask,
      MARKET_HINT,
      (v) => {
        const r = safeValidate(MarketNowSchema, v);
        return r.success ? { success: true } : { success: false, error: r.error };
      },
      () => ({ summary: "Demo data (no AI connected): connect Hermes to see the real market.", trends: [{ trend: "Demo trend", why: "Demo data." }], gapIdeas: mockSuggestions(focus ?? "Claude Code"), extraCreators: [], searchQueries: [focus ?? "Claude Code tutorial"], topics: [focus ?? "Claude Code"] }),
      (v) => `${v.trends.length} trends, 3 gap ideas`,
    );
    const m = MarketNowSchema.parse(market);
    report.market = { summary: m.summary, trends: m.trends, gapIdeas: m.gapIdeas };
    report.topics = m.topics.length ? m.topics : focus ? [focus] : [];
    if (m.searchQueries.length) queries = m.searchQueries;
  } catch (e) {
    report.errors.push(`Market now: ${(e as Error).message}`);
  }
  if (!queries.length) queries = ["AI tools tutorial", "AI agents"];
  report.queries = queries;
  report.topics ??= focus ? [focus] : [];

  // 2) The best references on the topic from all of YouTube, and the followed creators' take on it.
  report.phase = `Searching YouTube for the best ${DAYS}-day videos on ${report.topics.length ? report.topics.join(", ") : queries.join(", ")}…`;
  await save(db, projectId, report);
  const match = topicMatcher([...(report.topics ?? []), ...queries].join(" "));
  const [found, followed] = await Promise.all([
    topicReferences(queries, { days: DAYS, count: REFERENCES }).catch((e) => ({ available: false, note: `YouTube search failed: ${(e as Error).message}`, references: [], compared: 0 })),
    creatorReferences(competitors, Date.now(), false, { windowDays: DAYS, match }),
  ]);
  if (found.note) report.errors.push(found.note);
  report.compared = found.compared;
  report.references = found.references.map((c) => ({ ...c, suggestions: [] }));
  report.followed = followed;

  // 3) Three ideas per reference video.
  const withRef = report.references.filter((c) => c.reference);
  report.phase = `Hermes is writing 3 ideas from each of the top ${withRef.length} videos…`;
  await save(db, projectId, report);
  const chunks: CreatorCard[][] = [];
  for (let i = 0; i < withRef.length; i += CHUNK) chunks.push(withRef.slice(i, i + CHUNK));
  const keyOf = (c: CreatorCard) => c.reference!.videoId;

  await pool(chunks, PARALLEL, async (chunk) => {
    const task = `TASK: for EACH reference video below, work out why it is working and:
- whyItWorks: 1-2 lines on why it's working (topic, hook, title, thumbnail promise, timing). Use the numbers.
- suggestions: exactly 3 video ideas for Kalyan built from that video, in his style (better, simpler or more practical than the original, not a copy). Mix them (e.g. a tutorial/build, an honest test or comparison, a Short). At least one doable this week with free tools.
Return one entry per video with the exact "key" given.
${focusLine}

${chunk.map((c) => `key: ${keyOf(c)}\ncreator: ${c.channelTitle ?? c.name}${c.subscribers ? ` (${fmt(c.subscribers)} subscribers)` : ""}\nreference: ${videoLine(c.reference!)}${c.reference!.reach != null ? `\n   reach: ${c.reference!.reach}% of subscribers, engagement ${c.reference!.engagement}%` : ""}`).join("\n\n")}${publishedList}`;
    try {
      const value = await runCall<CreatorIdeas>(
        `Ideas from ${chunk.map((c) => c.name).join(", ")}`,
        task,
        CREATORS_HINT,
        (v) => {
          const r = safeValidate(CreatorIdeasSchema, v);
          if (!r.success) return { success: false, error: r.error };
          const missing = chunk.filter((c) => !v.creators.some((x) => x.key === keyOf(c)));
          return missing.length ? { success: false, error: `Missing keys: ${missing.map(keyOf).join(", ")}` } : { success: true };
        },
        () => ({ creators: chunk.map((c) => ({ key: keyOf(c), whyItWorks: `Demo data: ${c.reference!.vsNormal}x their normal views.`, suggestions: mockSuggestions(c.reference!.title.slice(0, 40)) })) }),
        (v) => `${v.creators.length} videos × 3 ideas`,
      );
      for (const entry of CreatorIdeasSchema.parse(value).creators) {
        const card = chunk.find((c) => keyOf(c) === entry.key);
        if (card) {
          card.whyItWorks = entry.whyItWorks;
          card.suggestions = entry.suggestions;
        }
      }
    } catch (e) {
      for (const c of chunk) c.error = (e as Error).message.slice(0, 300);
      report.errors.push(`Ideas: ${(e as Error).message.slice(0, 300)}`);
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
  for (const c of report.references ?? []) for (const s of c.suggestions) add(s, c.channelTitle ?? c.name, c.reference?.url ?? null);
  const inserted = rows.length ? await db.insert(schema.videoIdeas).values(rows).returning() : [];

  const ideaCount = rows.length;
  report.status = ideaCount ? "done" : "failed";
  report.phase = ideaCount ? "Done" : "No ideas came back. See the errors below.";
  report.finishedAt = new Date().toISOString();
  await save(db, projectId, report);
  await logActivity(db, projectId, "AGENT", "IDEA_RESEARCH_COMPLETED", `Idea & Research: ${ideaCount} ideas from ${(report.references ?? []).filter((c) => c.suggestions.length).length} reference videos${report.market ? " + market gaps" : ""}.`);
  if (!ideaCount) throw new Error(report.errors[0] ?? "Idea & Research produced no ideas.");
  return inserted;
}
