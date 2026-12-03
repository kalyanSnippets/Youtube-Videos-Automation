import { randomUUID } from "node:crypto";
import { and, desc, eq, ne } from "drizzle-orm";
import { schema } from "@yaos/database";
import type { Database } from "@yaos/database";
import {
  ScriptDraftSchema,
  ScriptPartRewriteSchema,
  safeValidate,
  type ReferenceStudy,
  type ScriptDraft,
  type ScriptPart,
  type ScriptPartRewrite,
} from "@yaos/agent-schemas";
import type { AIProviderId } from "@yaos/ai-providers";
import { STAGES } from "@yaos/shared";
import { parseJsonLoose } from "../parse-json";
import { runAgent, logActivity } from "../run-agent";
import { isIdeaResearchReport, type CreatorCard } from "./idea-research";

/**
 * Step 2 of Start New Video: Script. Hermes studies the reference video(s) behind the picked idea (hook,
 * middle hook, CTA, retention tricks), then writes a teleprompter script in Kalyan's free-talking style,
 * split into parts so he can rewrite one part at a time. Every version is kept as its own scripts row;
 * the row's `plan` holds the request, the study and the parts.
 */

export const SCRIPT_FORMATS = ["LONG", "SHORT", "REEL"] as const;
export type ScriptFormat = (typeof SCRIPT_FORMATS)[number];
export const SCRIPT_LANGUAGES = ["en", "te-en", "te"] as const;
export type ScriptLanguage = (typeof SCRIPT_LANGUAGES)[number];

export const FORMAT_LABELS: Record<ScriptFormat, string> = { LONG: "Long YouTube video", SHORT: "YouTube Short", REEL: "Instagram Reel" };
export const LANGUAGE_LABELS: Record<ScriptLanguage, string> = { en: "English", "te-en": "Telugu + English mix", te: "Telugu" };

export interface ScriptRequest {
  kind: "full" | "part";
  format: ScriptFormat;
  language: ScriptLanguage;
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
  request: ScriptRequest;
  startedAt: string;
  finishedAt?: string;
  title?: string;
  keyword?: string;
  study?: ReferenceStudy;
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

/** Words per minute when Kalyan reads at his pace, fillers included. */
const WPM = 150;

export function partsToText(parts: Pick<ScriptPart, "label" | "text">[]): string {
  return parts.map((p) => `## ${p.label}\n\n${p.text.trim()}`).join("\n\n");
}

/** Only the spoken words: cues in [brackets] aren't read out. */
export function spokenWords(text: string): number {
  return text.replace(/\[[^\]]*\]/g, " ").split(/\s+/).filter(Boolean).length;
}

const LENGTH: Record<ScriptFormat, string> = {
  LONG: "a long YouTube video of 8-10 minutes (about 1200-1500 spoken words)",
  SHORT: "a YouTube Short of 35-55 seconds (about 90-130 spoken words)",
  REEL: "an Instagram Reel of 35-55 seconds (about 90-130 spoken words)",
};

const SHAPE: Record<ScriptFormat, string> = {
  LONG: `Parts, in this order (6-10 parts in total):
1. HOOK (first 10-15 seconds): the strongest hook for this video type. No greeting.
2. INTRO: the lock-in. What they'll get by the end, why it matters to them, an open question.
3. STORY / VALUE / DEMO parts (2-4): the main content, with everyday examples. Mark DEMO when Kalyan shows his screen.
4. MIDDLE_HOOK: near the middle, a fresh reason to keep watching (a surprise, a "but here's the problem", what's coming next).
5. More VALUE / DEMO as needed.
6. PAYOFF: the satisfying answer to the hook's promise.
7. CTA: one honest call to action, after the value.
8. OUTRO: a short, warm close that points to what's next (no long goodbye).`,
  SHORT: `Parts, in this order (4-5 parts in total):
1. HOOK (first 1-3 seconds): a scroll-stopper that fits the topic.
2. VALUE / STORY: one idea, fast, with one example.
3. MIDDLE_HOOK: a one-line twist around the middle ("but wait…").
4. PAYOFF: the result or the answer.
5. CTA: "Comment KEYWORD and I'll reply with the link" style, or a loop back to the start.`,
  REEL: `Parts, in this order (4-5 parts in total):
1. HOOK (first 1-3 seconds): a scroll-stopper that fits the topic.
2. VALUE / STORY: one idea, fast, with one example.
3. MIDDLE_HOOK: a one-line twist around the middle ("but wait…").
4. PAYOFF: the result or the answer.
5. CTA: "Comment KEYWORD and I'll DM you the link" style, or a loop back to the start.`,
};

const LANGUAGE: Record<ScriptLanguage, string> = {
  en: "Write in simple, natural spoken English.",
  "te-en":
    "Write in Telugu + English mix, the way young Telugu people actually talk (Telugu sentences with English tech words and common English phrases). Write it in English (Roman) letters so it reads easily on the teleprompter. This choice wins over any 'English only' rule.",
  te: "Write in simple, spoken Telugu in Telugu script. Keep tech words (app names, 'prompt', 'AI agent') in English. This choice wins over any 'English only' rule.",
};

const PART_HINT = `{"kind":"HOOK","label":"Hook","purpose":"","seconds":0,"text":""}`;
const DRAFT_HINT = `{"title":"","keyword":"","study":{"hook":"","middleHook":"","cta":"","retention":[""],"story":""},"parts":[${PART_HINT},${PART_HINT}]}`;
const REWRITE_HINT = `{"part":${PART_HINT}}`;

function fmt(n: number) {
  return n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `${Math.round(n / 1000)}K` : String(n);
}

function referenceBlock(c: CreatorCard, main: boolean) {
  const v = c.reference!;
  return `${main ? "MAIN REFERENCE (the idea is built from this one)" : "Other top video on the topic"}: "${v.title}" by ${c.channelTitle ?? c.name}
   ${v.url} · ${v.isShort ? "Short" : "long video"} · ${fmt(v.views)} views in ${Math.max(1, Math.round(v.ageDays))} days · ${v.vsNormal}x the creator's normal${v.engagement != null ? ` · engagement ${v.engagement}%` : ""}
   ${v.description ? `Description: ${v.description.replace(/\s+/g, " ").slice(0, main ? 700 : 250)}` : ""}${c.whyItWorks ? `\n   Why it worked: ${c.whyItWorks}` : ""}`;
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
  const plan: ScriptPlan = { v: 1, status: "writing", request, startedAt: new Date().toISOString(), parts: [] };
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
    const id = await requestScript(db, projectId, { kind: "full", format: last?.request.format ?? "LONG", language: last?.request.language ?? "en" });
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
    const setup = `FORMAT: ${FORMAT_LABELS[req.format]}, ${LENGTH[req.format]}.\nLANGUAGE: ${LANGUAGE[req.language]}`;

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
      const task = `TASK: rewrite ONE part of Kalyan's teleprompter script. Keep everything else as it is.

${ideaBlock}

${setup}

THE WHOLE SCRIPT (for context; the part to rewrite is marked >>>):
${fromPlan.parts.map((p) => `${p.id === target.id ? ">>> " : ""}[${p.kind}] ${p.label}\n${p.text}`).join("\n\n")}

PART TO REWRITE: "${target.label}" (${target.kind})
KALYAN'S FEEDBACK: ${req.feedback?.trim() || "Make it stronger, more engaging and more natural."}

Rewrite only this part so it follows his feedback, still flows from the part before it into the part after it,
and keeps the same style, energy and language. Keep the same kind. Return it as "part".`;
      const out = await runAgent<ScriptPartRewrite>({
        db,
        projectId,
        agentName: "STORY_WRITER",
        preferredProvider,
        userPrompt: task,
        jsonSchemaHint: REWRITE_HINT,
        maxOutputTokens: 6000,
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
        request: req,
        startedAt: plan.startedAt,
        finishedAt: new Date().toISOString(),
        parts: fromPlan.parts.map((p) => (p.id === target.id ? { ...part, kind: target.kind, id: target.id } : p)),
        model: await modelOf(out.agentRunId),
        error: undefined,
      };
    } else {
      const task = `TASK: write Kalyan's teleprompter script for this video.

${ideaBlock}

${setup}

${refsBlock}

${market}
${req.feedback?.trim() ? `\nKALYAN'S NOTES FOR THIS SCRIPT (follow these): ${req.feedback.trim()}\n` : ""}
STEP 1, "study": from the reference videos, write in plain words
- hook: the hook pattern that works here and the hook you chose for Kalyan, and why.
- middleHook: where the middle hook lands and what it does.
- cta: how and where the CTA should go so it feels natural.
- retention: 3-6 retention techniques you used (open loops, pattern breaks, stakes, examples, payoffs…).
- story: the story line of this script in one or two sentences.

STEP 2, "parts": the full script.
${SHAPE[req.format]}
Each part: kind, a short label, purpose (one line: what it does for the viewer), seconds (rough length), and text:
the exact words Kalyan reads, with [cues] in square brackets.

Also give: title (the working video title) and keyword (one short CAPITAL word for the comment CTA, or "" if the CTA isn't a comment keyword).`;
      const out = await runAgent<ScriptDraft>({
        db,
        projectId,
        agentName: "STORY_WRITER",
        preferredProvider,
        userPrompt: task,
        jsonSchemaHint: DRAFT_HINT,
        maxOutputTokens: req.format === "LONG" ? 16_000 : 6000,
        inputSummary: `${FORMAT_LABELS[req.format]} · ${LANGUAGE_LABELS[req.language]}${req.feedback ? " · with notes" : ""}`,
        build: (raw, providerId) => (providerId === "MOCK" ? mockDraft(idea.workingTitle, req.format) : (parseJsonLoose(raw) as ScriptDraft)),
        validate: (v) => {
          const r = safeValidate(ScriptDraftSchema, v);
          if (!r.success) return { success: false, error: r.error };
          if (!r.data.parts.some((p) => p.kind === "HOOK")) return { success: false, error: "The script needs a HOOK part first." };
          return { success: true };
        },
        outputSummaryOf: (v) => `Script: ${v.parts.length} parts`,
      });
      const draft = ScriptDraftSchema.parse(out.value);
      next = {
        ...plan,
        status: "done",
        finishedAt: new Date().toISOString(),
        title: draft.title,
        keyword: draft.keyword.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || undefined,
        study: draft.study,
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
      req.kind === "part" ? `Script v${row!.version}: rewrote one part.` : `Script v${row!.version} written (${FORMAT_LABELS[req.format]}, ${LANGUAGE_LABELS[req.language]}).`,
    );
    return next;
  } catch (e) {
    await savePlan({ ...plan, status: "failed", finishedAt: new Date().toISOString(), error: (e as Error).message.slice(0, 1000) }, { status: "SUPERSEDED" });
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
    parts: [
      { kind: "HOOK", label: "Hook", purpose: "Stop the scroll.", seconds: short ? 3 : 12, text: `[excited] Okay so… this honestly blew my mind. ${title}. And no, you don't need to be a coder. [pause] Let me show you.` },
      { kind: "VALUE", label: "The idea", purpose: "One clear idea with an example.", seconds: short ? 20 : 120, text: "Imagine you've got fifty emails sitting there at 9am, right? [laughs] We've all been there. Here's the thing…" },
      { kind: "MIDDLE_HOOK", label: "Middle hook", purpose: "A new reason to stay.", seconds: short ? 4 : 15, text: "[lean in] But wait. This is where most people get it wrong." },
      { kind: "PAYOFF", label: "Payoff", purpose: "The answer.", seconds: short ? 10 : 60, text: "[smiles] And that's it. Five minutes, and it just works." },
      { kind: "CTA", label: "CTA", purpose: "One honest ask.", seconds: short ? 5 : 15, text: "Comment DEMO and I'll send you the exact prompt. [smiles]" },
    ],
  };
}
