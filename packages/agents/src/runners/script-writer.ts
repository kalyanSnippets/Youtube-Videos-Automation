import { randomUUID } from "node:crypto";
import { and, desc, eq, ne } from "drizzle-orm";
import { schema } from "@yaos/database";
import type { Database } from "@yaos/database";
import {
  ScriptDraftSchema,
  ScriptPartRewriteSchema,
  ScriptResearchSchema,
  VIDEO_TYPES,
  safeValidate,
  type ReferenceStudy,
  type ScriptDraft,
  type ScriptPart,
  type ScriptPartRewrite,
  type ScriptResearch,
  type VideoType,
} from "@yaos/agent-schemas";
import type { AIProviderId } from "@yaos/ai-providers";
import { STAGES } from "@yaos/shared";
import { parseJsonLoose } from "../parse-json";
import { runAgent, logActivity } from "../run-agent";
import { isIdeaResearchReport, type CreatorCard } from "./idea-research";

/**
 * Step 2 of Start New Video: Script.
 * 1. Research: Hermes (research model, web search) checks the facts and the exact steps, and picks the
 *    video type unless Kalyan chose one.
 * 2. Write: Hermes studies the reference videos (hook, middle hook, CTA, retention) and writes a detailed
 *    teleprompter script, like Kalyan talking to a friend, using only the checked facts. The story is
 *    told the way that video type needs.
 * The script is split into parts so Kalyan can rewrite one part at a time. Every version is its own
 * scripts row; the row's `plan` holds the request, the research, the study and the parts.
 */

export const SCRIPT_FORMATS = ["LONG", "SHORT", "REEL"] as const;
export type ScriptFormat = (typeof SCRIPT_FORMATS)[number];
export const SCRIPT_LANGUAGES = ["en", "te-en", "te"] as const;
export type ScriptLanguage = (typeof SCRIPT_LANGUAGES)[number];
export { VIDEO_TYPES, type VideoType };

export const FORMAT_LABELS: Record<ScriptFormat, string> = { LONG: "Long YouTube video", SHORT: "YouTube Short", REEL: "Instagram Reel" };
export const LANGUAGE_LABELS: Record<ScriptLanguage, string> = { en: "English", "te-en": "Telugu + English mix", te: "Telugu" };
export const VIDEO_TYPE_LABELS: Record<VideoType, string> = {
  TUTORIAL: "Tutorial (step by step)",
  TEST: "Honest test / experiment",
  NEWS: "News / update",
  COMPARISON: "Comparison",
  EXPLAINER: "Explainer",
  LIST: "List (tools / tips)",
  GITHUB: "GitHub Goldmine",
  CHALLENGE: "Build challenge",
};

export interface ScriptRequest {
  kind: "full" | "part";
  format: ScriptFormat;
  language: ScriptLanguage;
  /** A chosen video type, or AUTO to let Hermes pick in the research. Older versions have none (AUTO). */
  videoType?: VideoType | "AUTO";
  /** Kalyan's notes for a full write, or what to change in a part. */
  feedback?: string;
  /** kind "part": which part, and the version it is changed from. */
  partId?: string;
  fromScriptId?: string;
}

export type StoredScriptPart = ScriptPart & { id: string };

export interface ScriptPlan {
  v: 1;
  status: "writing" | "done" | "failed";
  /** While writing: what Hermes is doing right now. */
  phase?: string;
  request: ScriptRequest;
  startedAt: string;
  finishedAt?: string;
  title?: string;
  keyword?: string;
  videoType?: VideoType;
  research?: ScriptResearch & { model?: string };
  study?: ReferenceStudy;
  concept?: ScriptDraft["concept"];
  cueSheet?: string[];
  production?: string[];
  resources?: ScriptDraft["resources"];
  parts: StoredScriptPart[];
  references?: { title: string; url: string; creator: string }[];
  model?: string;
  error?: string;
}

export function isScriptPlan(p: unknown): p is ScriptPlan {
  return Boolean(p && typeof p === "object" && (p as { v?: number }).v === 1 && Array.isArray((p as { parts?: unknown }).parts));
}

export function isScriptFormat(v: unknown): v is ScriptFormat {
  return typeof v === "string" && (SCRIPT_FORMATS as readonly string[]).includes(v);
}

export function isScriptLanguage(v: unknown): v is ScriptLanguage {
  return typeof v === "string" && (SCRIPT_LANGUAGES as readonly string[]).includes(v);
}

export function isVideoType(v: unknown): v is VideoType {
  return typeof v === "string" && (VIDEO_TYPES as readonly string[]).includes(v);
}

/** Words per minute when Kalyan reads at his pace, fillers included. */
const WPM = 150;
/** Below this many spoken words the script is too bare ("point to point"), so Hermes is asked again. */
const MIN_WORDS: Record<ScriptFormat, number> = { LONG: 850, SHORT: 70, REEL: 70 };

export function partsToText(parts: Pick<ScriptPart, "label" | "text">[]): string {
  return parts.map((p) => `## ${p.label}\n\n${p.text.trim()}`).join("\n\n");
}

/** Only the spoken words: cues in [brackets] aren't read out. */
export function spokenWords(text: string): number {
  return text.replace(/\[[^\]]*\]/g, " ").split(/\s+/).filter(Boolean).length;
}

const LENGTH: Record<ScriptFormat, string> = {
  LONG: "a long YouTube video of 6-10 minutes by default (about 900-1500 spoken words). Go longer only when the real steps of a tutorial or GitHub walkthrough need it; never pad, never cut a needed step",
  SHORT: "a YouTube Short of 40-60 seconds (about 100-150 spoken words)",
  REEL: "an Instagram Reel of 40-60 seconds (about 100-150 spoken words)",
};

/** How each video type tells its story (from Kalyan's Script Director guide, docs/SCRIPT_DIRECTOR.md). */
const STORY: Record<VideoType, string> = {
  TUTORIAL: `TUTORIAL: one useful goal, following the actual workflow. Explain the task, show the setup, walk through every
step in order like you're sitting next to your friend (where to click, what to type, what they'll see, what to do if it goes
wrong, and why each step matters), inspect the result, and explain what they can reuse. Verified commands and prompts only.`,
  TEST: `TEST: an honest experiment. The question and why it matters, fair rules that are the same for everything, the test
as it happens, the real results only (unrecorded results stay as [after recording: …] cues), what surprised you, and an
honest verdict: who it's for and who it isn't.`,
  NEWS: `NEWS: what happened, as a discovery worth exploring, then why it matters to the viewer, the key details explained
simply with one developing example, what people are getting wrong, how to try it or what to do now, and Kalyan's honest take.
Separate confirmed facts from developer claims and predictions.`,
  COMPARISON: `COMPARISON: the decision the viewer is stuck on, clear evaluation criteria, then the SAME task for each tool,
round by round, with what each did well and badly, then "pick this if…, pick that if…". Never call a winner the facts don't
support.`,
  EXPLAINER: `EXPLAINER: start from a relatable situation or real-world mystery, then gradually reveal how the technology works:
what it is (with an everyday analogy), how it works step by step, a real example, why it matters, and how they can use it.`,
  LIST: `LIST: the promise, then each item as a connected mini-story (what it is, a real example, who it's for, one tip),
linked by one developing example where possible. Save the best for last and hint at it early. Never a dry feature list.`,
  GITHUB: `GITHUB GOLDMINE: discovery-first. Open with curiosity about what the project can do, then reveal the repo naturally.
One, three or five repositories, depending on the story. For each: its most useful capabilities, a practical example or
demo, who it's for, and a reason to explore it. Call it rare, underrated or overlooked only if the research supports it.
Offer setup steps, prompts or repo links as resources, and connect it to the GitHub Goldmine series.`,
  CHALLENGE: `BUILD CHALLENGE: the goal and the rules, then the build as a story of progression (plan, first attempt, problems,
fixes, final result), with the real outcome only (unrecorded results stay as [after recording: …] cues), and what viewers can
take from it.`,
};

const SHAPE: Record<ScriptFormat, string> = {
  LONG: `Parts, in this order (adapt the middle to the topic):
1. HOOK (0:00-0:30): open immediately with something worth exploring (a discovery, a demo, a relatable problem, a surprising question). Quickly why viewers should care. No greeting.
2. INTRO (0:30-1:15, the background): the situation or technology and the main question this video explores, so the viewer knows what they'll get by the end. Natural, never a robotic agenda.
3. Main story: about four to six connected ideas as STEP / DEMO / VALUE / STORY parts, told the way this video type needs (see STORY STYLE). Each: an interesting question, a simple explanation, the developing example, a useful insight or demo, a natural transition.
4. MIDDLE_HOOK: around the middle, new curiosity: a surprising capability, a real demo, an unexpected result, a new question, a particularly useful application.
5. CTA: a brief, natural mid-video subscribe moment (and the comment KEYWORD for the resource, if there is one), where it fits the conversation.
6. More main-story parts as needed.
7. PAYOFF: answer the opening question with a specific insight, takeaway or demonstrated result, connected to the viewer's situation.
8. END_CTA: a natural comment question, a compelling reason to subscribe that connects to the story, and a tease of the next related video when it fits. Short.`,
  SHORT: `Parts, in this order:
1. HOOK (first 1-3 seconds): a scroll-stopper about the topic.
2. VALUE / STEP: the one idea, fast, with one example or the key steps.
3. MIDDLE_HOOK: a one-line twist around the middle ("but wait…").
4. PAYOFF: the result or the answer.
5. CTA: "Comment KEYWORD and I'll reply with the link" and "subscribe for more", in one or two quick lines.`,
  REEL: `Parts, in this order:
1. HOOK (first 1-3 seconds): a scroll-stopper about the topic.
2. VALUE / STEP: the one idea, fast, with one example or the key steps.
3. MIDDLE_HOOK: a one-line twist around the middle ("but wait…").
4. PAYOFF: the result or the answer.
5. CTA: "Comment KEYWORD and I'll DM you the link" and "follow for more", in one or two quick lines.`,
};

const LANGUAGE: Record<ScriptLanguage, string> = {
  en: "Write in simple, natural spoken English.",
  "te-en":
    "Write in Telugu + English mix, the way young Telugu people actually talk (Telugu sentences with English tech words and common English phrases). Write it in English (Roman) letters so it reads easily on the teleprompter. This choice wins over any 'English only' rule.",
  te: "Write in simple, spoken Telugu in Telugu script. Keep tech words (app names, 'prompt', 'AI agent') in English. This choice wins over any 'English only' rule.",
};

const RESEARCH_SYSTEM = `You are Kalyan's research assistant for the "AI with Kalyan" YouTube channel. Before a script is
written, you check the facts on the web. Use primary sources first: official docs, changelogs, release notes, pricing pages,
official blogs and repositories. Check today's state of things (features, versions, prices, limits, availability, the
exact steps and menu names, install commands, compatibility and hardware requirements, performance claims, security and
privacy points). Never guess. Mark each fact VERIFIED (confirmed by a reliable or official source), CLAIM (only the
developer's own claim, not independently confirmed) or UNSURE. Anything outdated or wrong goes in "avoid". Answer with
valid JSON only.`;

const PART_HINT = `{"kind":"HOOK","label":"Hook","purpose":"","seconds":0,"text":"","visual":""}`;
const DRAFT_HINT = `{"title":"","keyword":"","concept":{"topic":"","audience":"","value":"","angle":""},"study":{"hook":"","middleHook":"","cta":"","retention":[""],"story":""},"parts":[${PART_HINT},${PART_HINT}],"cueSheet":[""],"production":[""],"resources":[{"label":"","detail":""}]}`;
const REWRITE_HINT = `{"part":${PART_HINT}}`;
const RESEARCH_HINT = `{"videoType":"TUTORIAL","videoTypeWhy":"","summary":"","facts":[{"fact":"","source":"https://...","status":"VERIFIED"}],"steps":[""],"avoid":[""]}`;

function fmt(n: number) {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n);
}

function referenceBlock(c: CreatorCard, main: boolean) {
  const v = c.reference!;
  return `${main ? "MAIN REFERENCE (the idea is built from this one)" : "Other top video on the topic"}: "${v.title}" by ${c.channelTitle ?? c.name}
   ${v.url} · ${v.isShort ? "Short" : "long video"} · ${fmt(v.views)} views in ${Math.max(1, Math.round(v.ageDays))} days · ${v.vsNormal}x the creator's normal${v.engagement != null ? ` · engagement ${v.engagement}%` : ""}
   ${v.description ? `Description: ${v.description.replace(/\s+/g, " ").slice(0, main ? 700 : 250)}` : ""}${c.whyItWorks ? `\n   Why it worked: ${c.whyItWorks}` : ""}`;
}

function researchBlock(r: ScriptResearch) {
  return `CHECKED FACTS (use only these for anything factual. VERIFIED: say it plainly. CLAIM: say it as the developer's claim. UNSURE: leave it out, or say clearly it's not confirmed):
${r.summary}
${r.facts.map((f) => `- [${f.status}] ${f.fact}${f.source ? ` (${f.source})` : ""}`).join("\n")}${
    r.steps.length ? `\n\nTHE EXACT STEPS (explain every one of them in the script, in this order):\n${r.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}` : ""
  }${r.avoid.length ? `\n\nDON'T SAY (outdated, wrong or unconfirmed):\n${r.avoid.map((a) => `- ${a}`).join("\n")}` : ""}`;
}

/** Start a new script version (the background step then writes it). Throws if one is already being written. */
export async function requestScript(db: Database, projectId: string, request: ScriptRequest): Promise<string> {
  const rows = await db.select().from(schema.scripts).where(eq(schema.scripts.projectId, projectId)).orderBy(desc(schema.scripts.version));
  const busy = rows.find((r) => isScriptPlan(r.plan) && r.plan.status === "writing" && Date.now() - new Date(r.plan.startedAt).getTime() < 15 * 60_000);
  if (busy) throw new Error("Hermes is already writing this script. Give it a minute.");
  if (request.kind === "part") {
    const from = rows.find((r) => r.id === request.fromScriptId);
    if (!from || !isScriptPlan(from.plan) || !from.plan.parts.some((p) => p.id === request.partId)) throw new Error("That part of the script wasn't found.");
  }
  const plan: ScriptPlan = { v: 1, status: "writing", phase: request.kind === "part" ? "Rewriting that part…" : "Checking the facts on the web…", request, startedAt: new Date().toISOString(), parts: [] };
  const [row] = await db
    .insert(schema.scripts)
    .values({ id: randomUUID(), projectId, version: (rows[0]?.version ?? 0) + 1, status: "DRAFT", narrationMarkdown: "", plan })
    .returning();
  return row.id;
}

export interface RunScriptWriterInput {
  db: Database;
  projectId: string;
  preferredProvider?: AIProviderId;
}

/** Writes the newest requested script version (a full script, or one part of an existing one). */
export async function runScriptWriter({ db, projectId, preferredProvider }: RunScriptWriterInput) {
  const rows = await db.select().from(schema.scripts).where(eq(schema.scripts.projectId, projectId)).orderBy(desc(schema.scripts.version));
  let row = rows.find((r) => isScriptPlan(r.plan) && r.plan.status === "writing");
  if (!row) {
    // Started without a request (e.g. run_studio_step "script"): a full script with the last choices.
    const last = rows.find((r) => isScriptPlan(r.plan))?.plan as ScriptPlan | undefined;
    const id = await requestScript(db, projectId, {
      kind: "full",
      format: last?.request.format ?? "LONG",
      language: last?.request.language ?? "en",
      videoType: last?.videoType ?? "AUTO",
    });
    [row] = await db.select().from(schema.scripts).where(eq(schema.scripts.id, id));
  }
  const plan = row!.plan as ScriptPlan;
  const req = plan.request;
  const scriptId = row!.id;

  const savePlan = async (p: ScriptPlan, extra: Partial<typeof schema.scripts.$inferInsert> = {}) => {
    await db.update(schema.scripts).set({ plan: p, updatedAt: new Date(), ...extra }).where(eq(schema.scripts.id, scriptId));
  };

  try {
    const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId));
    if (!project) throw new Error(`Project ${projectId} not found`);
    const [idea] = await db
      .select()
      .from(schema.videoIdeas)
      .where(and(eq(schema.videoIdeas.projectId, projectId), eq(schema.videoIdeas.isSelected, true)));
    if (!idea) throw new Error("Pick an idea in Step 1 first.");

    const report = isIdeaResearchReport(project.ideaReport) ? project.ideaReport : null;
    const refs = (report?.references ?? []).filter((c) => c.reference);
    const main = refs.find((c) => c.reference!.url === idea.referenceVideoUrl) ?? null;
    const others = refs.filter((c) => c !== main).slice(0, main ? 3 : 4);
    const studied = [...(main ? [main] : []), ...others];
    plan.references = studied.map((c) => ({ title: c.reference!.title, url: c.reference!.url, creator: c.channelTitle ?? c.name }));

    const ideaBlock = `KALYAN'S PICKED IDEA
Title: ${idea.workingTitle}
Hook idea: ${idea.hook ?? ""}
Angle: ${idea.audienceProblem ?? ""}
Why it will work: ${idea.whyNow ?? ""}`;
    const refsBlock = studied.length
      ? `REFERENCE VIDEOS TO STUDY\n${studied.map((c) => referenceBlock(c, c === main)).join("\n\n")}`
      : "REFERENCE VIDEOS: none were found. Use what you know works for this kind of video.";
    const market = report?.market ? `WHAT'S MOVING ON THIS TOPIC NOW\n${report.market.summary}\n${report.market.trends.map((t) => `- ${t.trend}: ${t.why}`).join("\n")}` : "";
    const setup = `FORMAT: ${FORMAT_LABELS[req.format]}, ${LENGTH[req.format]}.\nLANGUAGE: ${LANGUAGE[req.language]}\nKalyan's format, length and language here win over any length or language rule.`;
    const today = new Date().toISOString().slice(0, 10);

    const modelOf = async (agentRunId: string) => {
      const [run] = await db.select({ providerUsed: schema.agentRuns.providerUsed }).from(schema.agentRuns).where(eq(schema.agentRuns.id, agentRunId));
      return run?.providerUsed ?? undefined;
    };

    let next: ScriptPlan;
    if (req.kind === "part") {
      const [from] = await db.select().from(schema.scripts).where(eq(schema.scripts.id, req.fromScriptId!));
      const fromPlan = from?.plan as ScriptPlan | undefined;
      const target = fromPlan?.parts.find((p) => p.id === req.partId);
      if (!fromPlan || !target) throw new Error("That part of the script wasn't found.");
      const type = fromPlan.videoType;
      const task = `TASK: rewrite ONE part of Kalyan's teleprompter script. Keep everything else as it is.

${ideaBlock}

${setup}
${type ? `VIDEO TYPE: ${VIDEO_TYPE_LABELS[type]}. STORY STYLE: ${STORY[type]}` : ""}

${fromPlan.research ? researchBlock(fromPlan.research) : "Don't add any new facts you can't be sure of."}

THE WHOLE SCRIPT (for context; the part to rewrite is marked >>>):
${fromPlan.parts.map((p) => `${p.id === target.id ? ">>> " : ""}[${p.kind}] ${p.label}${p.visual ? ` (visual: ${p.visual})` : ""}\n${p.text}`).join("\n\n")}

PART TO REWRITE: "${target.label}" (${target.kind})
KALYAN'S FEEDBACK: ${req.feedback?.trim() || "Make it stronger, more engaging and more natural."}

Rewrite only this part so it follows his feedback, still flows from the part before it into the part after it, and keeps
the same casual, talking-to-a-friend style, detail, energy and language. Keep the same kind. Spoken words only in "text";
the editing note in "visual". Return it as "part".`;
      const out = await runAgent<ScriptPartRewrite>({
        db,
        projectId,
        agentName: "STORY_WRITER",
        preferredProvider,
        userPrompt: task,
        jsonSchemaHint: REWRITE_HINT,
        maxOutputTokens: 8000,
        inputSummary: `Rewrite "${target.label}" (v${from!.version})`,
        build: (raw, providerId) => (providerId === "MOCK" ? { part: mockPart(target, req.feedback) } : (parseJsonLoose(raw) as ScriptPartRewrite)),
        validate: (v) => {
          const r = safeValidate(ScriptPartRewriteSchema, v);
          return r.success ? { success: true } : { success: false, error: r.error };
        },
        outputSummaryOf: (v) => `Rewrote "${v.part.label}"`,
      });
      const part = ScriptPartRewriteSchema.parse(out.value).part;
      next = {
        ...fromPlan,
        status: "done",
        phase: undefined,
        request: req,
        startedAt: plan.startedAt,
        finishedAt: new Date().toISOString(),
        parts: fromPlan.parts.map((p) => (p.id === target.id ? { ...part, visual: part.visual || target.visual, kind: target.kind, id: target.id } : p)),
        model: await modelOf(out.agentRunId),
        error: undefined,
      };
    } else {
      // 1) Research: the facts and steps, checked on the web, and the video type.
      const chosen = isVideoType(req.videoType) ? req.videoType : null;
      const researchTask = `TASK: research the facts for Kalyan's next video, today ${today}, before the script is written.

${ideaBlock}

${refsBlock}
${req.feedback?.trim() ? `\nKALYAN'S NOTES: ${req.feedback.trim()}\n` : ""}
1. videoType: ${chosen ? `Kalyan chose ${chosen}. Return "${chosen}".` : `pick the best type for this idea: ${VIDEO_TYPES.join(", ")} (TUTORIAL = step-by-step how-to, TEST = honest test or experiment, NEWS = news or update, COMPARISON = X vs Y, EXPLAINER = how/why something works, LIST = several tools or tips, GITHUB = GitHub Goldmine: 1, 3 or 5 GitHub repositories, CHALLENGE = a build or project challenge).`} videoTypeWhy: one line on why.
2. summary: 2-3 sentences on the current state of this topic (what's true today).
3. facts: 6-20 facts the script will need (what the tool is, who made it, what it can and can't do, versions, prices / free
   limits, availability, install commands, hardware and compatibility, performance, security and privacy, dates; for GitHub
   repos: stars, licence, last activity, what it really does). Each with its source URL and status VERIFIED, CLAIM or UNSURE.
4. steps: if the video shows how to do something, the exact, current steps in order (sign-up, settings, menu names, what to
   type or click, what appears). Otherwise an empty list.
5. avoid: claims people often make about this that are outdated, wrong or unconfirmed.`;
      const researched = await runAgent<ScriptResearch>({
        db,
        projectId,
        agentName: "STORY_WRITER",
        taskKind: "research",
        systemPrompt: RESEARCH_SYSTEM,
        preferredProvider,
        userPrompt: researchTask,
        jsonSchemaHint: RESEARCH_HINT,
        maxOutputTokens: 8000,
        inputSummary: `Fact check for "${idea.workingTitle.slice(0, 80)}"`,
        build: (raw, providerId) => (providerId === "MOCK" ? mockResearch(chosen) : (parseJsonLoose(raw) as ScriptResearch)),
        validate: (v) => {
          const r = safeValidate(ScriptResearchSchema, v);
          return r.success ? { success: true } : { success: false, error: r.error };
        },
        outputSummaryOf: (v) => `${v.facts.length} facts, ${v.steps.length} steps`,
      });
      const research = ScriptResearchSchema.parse(researched.value);
      const videoType: VideoType = chosen ?? research.videoType;
      plan.research = { ...research, videoType, model: await modelOf(researched.agentRunId) };
      plan.videoType = videoType;
      plan.phase = `Facts checked (${research.facts.length}). Writing your ${VIDEO_TYPE_LABELS[videoType].toLowerCase()} script…`;
      await savePlan(plan);

      // 2) Write, using only the checked facts.
      const task = `TASK: write Kalyan's teleprompter script for this video.

${ideaBlock}

${setup}

VIDEO TYPE: ${VIDEO_TYPE_LABELS[videoType]}
STORY STYLE: ${STORY[videoType]}

${researchBlock(research)}

${refsBlock}

${market}
${req.feedback?.trim() ? `\nKALYAN'S NOTES FOR THIS SCRIPT (follow these): ${req.feedback.trim()}\n` : ""}
STEP 1, "study": from the reference videos, write in plain words
- hook: the hook pattern that works here and the hook you chose for Kalyan, and why.
- middleHook: where the middle hook lands and what it does.
- cta: how and where the comment + subscribe CTA and the ending CTA go so they feel natural.
- retention: 3-6 retention techniques you used (open loops, pattern breaks, stakes, examples, payoffs…).
- story: the story line of this script in one or two sentences.

STEP 2, "parts": the full script.
${SHAPE[req.format]}
Each part: kind, a short label, purpose (one line: what it does for the viewer), seconds (rough length), text (ONLY the
exact words Kalyan says, as connected conversational paragraphs; a [cue] only where the tone really shifts) and visual
(the editing note for this part: talking head, screen recording of…, GitHub demo, diagram, motion graphic, B-roll,
on-screen text; mark conceptual visuals vs real results).

THE MOST IMPORTANT RULE: it must sound like Kalyan casually talking to a friend, NOT a list of points: full, connected
sentences, one developing example, Question → Explanation → Example → Consequence → Next question. Explain properly and
in detail, including the small steps; never a bare summary line.

Also give:
- title: the working video title. keyword: one short CAPITAL word viewers comment to get the resource ("" if none).
- concept: topic, target audience, viewer value, recommended angle.
- cueSheet: the Freestyle Cue Sheet, 5-8 key talking points in order.
- production: 3-8 lines of overall editing direction.
- resources: what viewers can get (GitHub links, prompts, setup steps, guides), each with a label and detail.`;
      const out = await runAgent<ScriptDraft>({
        db,
        projectId,
        agentName: "STORY_WRITER",
        preferredProvider,
        userPrompt: task,
        jsonSchemaHint: DRAFT_HINT,
        maxOutputTokens: req.format === "LONG" ? 24_000 : 6000,
        inputSummary: `${FORMAT_LABELS[req.format]} · ${VIDEO_TYPE_LABELS[videoType]} · ${LANGUAGE_LABELS[req.language]}${req.feedback ? " · with notes" : ""}`,
        build: (raw, providerId) => (providerId === "MOCK" ? mockDraft(idea.workingTitle, req.format) : (parseJsonLoose(raw) as ScriptDraft)),
        validate: (v) => {
          const r = safeValidate(ScriptDraftSchema, v);
          if (!r.success) return { success: false, error: r.error };
          const kinds = new Set(r.data.parts.map((p) => p.kind));
          const need = req.format === "LONG" ? (["HOOK", "INTRO", "MIDDLE_HOOK", "CTA", "END_CTA"] as const) : (["HOOK", "CTA"] as const);
          const missing = need.filter((k) => !kinds.has(k));
          if (missing.length) return { success: false, error: `The script is missing these parts: ${missing.join(", ")}.` };
          const words = r.data.parts.reduce((n, p) => n + spokenWords(p.text), 0);
          // Telugu script packs more meaning per word: only the length check for English letters.
          if (req.language !== "te" && words < MIN_WORDS[req.format])
            return {
              success: false,
              error: `The script is only ${words} spoken words: too short and too point-to-point. Write at least ${MIN_WORDS[req.format]} words, explaining every step in detail like Kalyan talking to a friend.`,
            };
          return { success: true };
        },
        outputSummaryOf: (v) => `Script: ${v.parts.length} parts`,
      });
      const draft = ScriptDraftSchema.parse(out.value);
      next = {
        ...plan,
        status: "done",
        phase: undefined,
        finishedAt: new Date().toISOString(),
        title: draft.title,
        keyword: draft.keyword.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || undefined,
        study: draft.study,
        concept: draft.concept,
        cueSheet: draft.cueSheet,
        production: draft.production,
        resources: draft.resources,
        parts: draft.parts.map((p) => ({ ...p, id: randomUUID().slice(0, 8) })),
        model: await modelOf(out.agentRunId),
      };
    }

    const words = next.parts.reduce((n, p) => n + spokenWords(p.text), 0);
    await savePlan(next, {
      narrationMarkdown: partsToText(next.parts),
      estimatedWordCount: words,
      estimatedDurationSeconds: Math.max(1, Math.round((words / WPM) * 60)),
    });
    // The new version is the one to read; older drafts stay as history.
    await db
      .update(schema.scripts)
      .set({ status: "SUPERSEDED", updatedAt: new Date() })
      .where(and(eq(schema.scripts.projectId, projectId), eq(schema.scripts.status, "DRAFT"), ne(schema.scripts.id, scriptId)));
    await logActivity(
      db,
      projectId,
      "AGENT",
      "SCRIPT_DRAFTED",
      req.kind === "part"
        ? `Script v${row!.version}: rewrote one part.`
        : `Script v${row!.version} written (${FORMAT_LABELS[req.format]}, ${next.videoType ? VIDEO_TYPE_LABELS[next.videoType] : ""}, ${LANGUAGE_LABELS[req.language]}).`,
    );
    return next;
  } catch (e) {
    await savePlan({ ...plan, status: "failed", phase: undefined, finishedAt: new Date().toISOString(), error: (e as Error).message.slice(0, 1000) }, { status: "SUPERSEDED" });
    throw e;
  }
}

/** Approve one script version (Step 2 done). Doesn't start any later step: Kalyan goes one step at a time. */
export async function approveScriptVersion(db: Database, projectId: string, scriptId: string, approvedBy = "Kalyan") {
  const [row] = await db.select().from(schema.scripts).where(and(eq(schema.scripts.id, scriptId), eq(schema.scripts.projectId, projectId)));
  if (!row) throw new Error("Script not found.");
  if (isScriptPlan(row.plan) && row.plan.status !== "done") throw new Error("This script version isn't finished.");
  await db
    .update(schema.scripts)
    .set({ status: "SUPERSEDED", updatedAt: new Date() })
    .where(and(eq(schema.scripts.projectId, projectId), eq(schema.scripts.status, "APPROVED"), ne(schema.scripts.id, scriptId)));
  await db.update(schema.scripts).set({ status: "APPROVED", approvedAt: new Date(), approvedBy, updatedAt: new Date() }).where(eq(schema.scripts.id, scriptId));
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId));
  // The hidden steps between the idea and the script (value gate, references, claims) are skipped in this flow.
  if (project && STAGES.indexOf(project.currentStage) < STAGES.indexOf("SCRIPT_APPROVED")) {
    await db.update(schema.projects).set({ currentStage: "SCRIPT_APPROVED", updatedAt: new Date() }).where(eq(schema.projects.id, projectId));
    await db.insert(schema.projectStageHistory).values({ id: randomUUID(), projectId, fromStage: project.currentStage, toStage: "SCRIPT_APPROVED", actorType: "USER", actorLabel: approvedBy, note: "Step 2 · Script approved." });
  }
  await logActivity(db, projectId, "USER", "SCRIPT_APPROVED", `Script v${row.version} approved by ${approvedBy}.`);
}

function mockPart(p: ScriptPart, feedback?: string): ScriptPart {
  return { ...p, text: `[smiles] Okay, new take. ${feedback ? `(${feedback.slice(0, 60)}) ` : ""}${p.text}`.slice(0, 4000) };
}

function mockResearch(chosen: VideoType | null): ScriptResearch {
  return {
    videoType: chosen ?? "TUTORIAL",
    videoTypeWhy: "Demo data (no AI connected).",
    summary: "Demo data: connect Hermes to check the real facts.",
    facts: [
      { fact: "Demo fact one.", source: "", status: "UNSURE" },
      { fact: "Demo fact two.", source: "", status: "UNSURE" },
      { fact: "Demo fact three.", source: "", status: "UNSURE" },
    ],
    steps: ["Demo step one", "Demo step two"],
    avoid: [],
  };
}

function mockDraft(title: string, format: ScriptFormat): ScriptDraft {
  const short = format !== "LONG";
  return {
    title,
    keyword: "DEMO",
    study: {
      hook: "Demo data (no AI connected): open with the result first, then the question.",
      middleHook: "Demo data: a 'but here's the problem' twist halfway through.",
      cta: "Demo data: comment keyword right after the payoff.",
      retention: ["Open loop in the hook", "Everyday example", "Pattern break at the middle"],
      story: "Demo data: a beginner tries it, hits a wall, finds the trick.",
    },
    concept: { topic: title, audience: "Beginners", value: "Demo data.", angle: "Demo data." },
    cueSheet: ["Demo: the surprising result", "Demo: the setup", "Demo: the twist", "Demo: the payoff", "Demo: what to try next"],
    production: ["Demo data: talking head for the hook, screen recording for the steps."],
    resources: [{ label: "Demo prompt", detail: "Demo data." }],
    parts: [
      { kind: "HOOK", label: "Hook", purpose: "Stop the scroll.", seconds: short ? 3 : 15, text: `[excited] Okay so… this honestly blew my mind. ${title}. And no, you don't need to be a coder. [pause] Let me show you.` },
      { kind: "INTRO", label: "What I'll cover", purpose: "The roadmap.", seconds: short ? 5 : 30, text: "So in this video, I'll show you exactly how to set it up, step by step, and by the end you'll have it working yourself." },
      { kind: "STEP", label: "Step 1", purpose: "The first step.", seconds: short ? 20 : 120, text: "Imagine you've got fifty emails sitting there at 9am, right? [laughs] We've all been there. So first, open the app and…" },
      { kind: "MIDDLE_HOOK", label: "Middle hook", purpose: "A new reason to stay.", seconds: short ? 4 : 15, text: "[lean in] But wait. This is where most people get it wrong." },
      { kind: "CTA", label: "Comment + subscribe", purpose: "One honest ask.", seconds: short ? 5 : 15, text: "Comment DEMO and I'll send you the exact prompt. And if this is helping, subscribe, because every week I test one AI tool like this. [smiles]" },
      { kind: "PAYOFF", label: "Payoff", purpose: "The answer.", seconds: short ? 10 : 60, text: "[smiles] And that's it. Five minutes, and it just works." },
      { kind: "END_CTA", label: "Ending", purpose: "Wrap up.", seconds: short ? 3 : 15, text: "So go try it, tell me in the comments how it went, and I'll see you in the next one." },
    ],
  };
}
