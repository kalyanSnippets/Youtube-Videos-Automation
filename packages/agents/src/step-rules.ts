import { eq } from "drizzle-orm";
import { schema, type Database } from "@yaos/database";

/**
 * Settings → Step rules. Kalyan's own rules, added to every AI step's instructions: channel rules for
 * all steps plus one set per step. They win over the step's built-in instructions when they conflict.
 * The suggested defaults come from his AI with Kalyan skills (Idea Lab, Viewer Value, Scriptwriter,
 * Asset Producer).
 */

export const RULE_KEYS = ["channel", "ideas", "value", "references", "claims", "methodology", "script", "production", "assets", "publish"] as const;
export type RuleKey = (typeof RULE_KEYS)[number];

export const RULE_LABELS: Record<RuleKey, { label: string; description: string }> = {
  channel: { label: "Channel rules", description: "Apply to every step." },
  ideas: { label: "1. Ideas (Idea Lab)", description: "Competitor watch, verdict, 10 ranked ideas." },
  value: { label: "2. Viewer Value Gate", description: "Brief, score out of 100, approve / improve / decline." },
  references: { label: "3. References", description: "Competitor videos: structure, not wording." },
  claims: { label: "4. Claims & fact check", description: "Every claim verified or marked." },
  methodology: { label: "5. Methodology", description: "Only for tests and comparisons." },
  script: { label: "6. Script", description: "Teleprompter-ready narration." },
  production: { label: "7. Production plan", description: "Scene-by-scene recording plan." },
  assets: { label: "8. Shot list & assets", description: "What to record, find or make." },
  publish: { label: "9. Ready to post", description: "Titles, description, CTA, resource." },
};

export const AGENT_RULE_KEY: Record<string, RuleKey> = {
  IDEA_RESEARCH: "ideas",
  VIEWER_VALUE: "value",
  COMPETITOR_ANALYST: "references",
  TRUST_CLAIMS_RESEARCHER: "claims",
  EXPERIMENT_DESIGNER: "methodology",
  STORY_WRITER: "script",
  PRODUCTION_DIRECTOR: "production",
  ASSET_PLANNER: "assets",
  PUBLISHING_STRATEGIST: "publish",
};

export const SUGGESTED_RULES: Record<RuleKey, string> = {
  channel: `- Channel: AI with Kalyan (YouTube) and @ai_with_kalyan (Instagram). English only, for a global audience.
- Promise: "I test AI tools, explain them simply, and show you how to actually use them."
- Audience: AI-curious beginners, students, professionals, creators and developers. Pick ONE main viewer per video and explain specialist words in plain English.
- Voice: curious, practical, approachable, confident but not arrogant, honest about limits. No hype, no corporate jargon.
- Never invent tests, results, screenshots, prices, dates, links, view counts, metrics, quotes or experiences. Mark anything unconfirmed NOT VERIFIED. A planned demo is not a tested demo.
- Use primary sources first (official docs, changelogs, release notes, repositories) for anything that changes: features, pricing, availability.
- Never copy another creator's title, thumbnail, script wording or distinctive structure.
- Every video must help the viewer do something useful, save time or money, avoid a mistake, or make a better decision.`,
  ideas: `- For each creator's reference video: explain in 1-2 lines why it's working (topic, hook, format, timing), then give 3 video ideas for Kalyan built from it: his own angle, his own test or demo, beginner-first, his own title. Never copy the title, thumbnail or wording.
- Mix the 3 ideas: e.g. one tutorial/build, one honest test or comparison, one quick Short. At least one must be doable this week with free tools.
- Research window: the last 14 days, extra weight on the last 7. Anything older is EVERGREEN REFERENCE, not a trend.
- Lane: Claude and Claude Code, ChatGPT and Codex, AI agents, MCP and automation, beginner-friendly AI coding, free AI alternatives, productivity workflows.
- Start from the COMPETITOR WATCH data you are given: a followed creator's video beating that creator's own normal views is a signal; a big channel's raw views are not. Turn the best one into Kalyan's own angle (his own test or demo, his own title, aimed at beginners).
- Kalyan is a new creator: ideas must not depend on being famous. Prefer specific, searchable problems, tutorials, honest experiments, comparisons and meaningful updates.
- Give a verdict on the original idea: MAKE NOW, CHANGE ANGLE, WAIT or SKIP, with the reasoning.
- Rank exactly 10 ideas. Scores are editorial estimates, never view predictions. Never promise virality.
- For the best idea choose the FORMAT (long-form 6-10 min, Short, or both) and the CONTENT TYPE (update, explanation, tutorial, explanation + demo, comparison, test/experiment). Mark TEST BEFORE VIDEO when results depend on a real test.
- Don't repeat videos Kalyan already published (listed for you).`,
  value: `- Write the one-page brief: target viewer and their problem, what they already know, the one-sentence promise ("After this video, you will be able to ..."), proof or demo source, concrete takeaway, distinctive angle, reason to come back, costs/access/risks, and the resource plus single CTA.
- Score 0-100 on: viewer problem clarity, practical outcome, proof/demo strength, takeaway, differentiation, trust.
- Trust blockers (decision cannot be APPROVE): the promise can't be shown or verified, a resource is promised that won't exist, or the idea depends on unverified claims.
- APPROVE at 75+ with no blockers, IMPROVE at 50-74 or with fixable blockers, DECLINE below 50.
- Give the top 3 fixes, specific and doable.
- Value before CTA. No engagement bait.`,
  references: `- Pick 3-5 relevant recent videos (last 14 days preferred); prefer the competitor-watch winner as the MASTER_REFERENCE.
- Extract reusable structure only: title logic, thumbnail logic, hook, first 30 seconds, pacing, proof sequence, payoff, CTA.
- Never reproduce lines, jokes or distinctive phrasing. Describe patterns, not text.
- Never invent a video URL; leave it out if you're not sure it exists.`,
  claims: `- Extract every factual or evaluative statement the video needs: features, versions, prices, dates, numbers, names, benchmark results.
- Verify against authoritative sources (official docs, changelogs, release notes, repos). Record the source and the date checked.
- One blog post is never enough for a strong factual claim.
- Anything you can't verify stays UNVERIFIED, with safe wording and the wording to avoid. Wrong or unsupported claims: say REMOVE or REWRITE.`,
  methodology: `- Only for tests, experiments and comparisons.
- Lock the rules before any result: same input/prompt for every tool, number of attempts, account tier and why, scoring and weights, what counts as free, trial and paid.
- Never imply a winner.`,
  script: `- Follow the AI with Kalyan Script Director guide (docs/SCRIPT_DIRECTOR.md): Kalyan explaining something fascinating to a friend. Natural, curious, useful; excitement through real discoveries, not forced hype.
- Facts first: use only facts checked in the research. Say developer claims as claims. Never invent tests, results or personal experiences; unrecorded demo results stay as [after recording: …] cues.
- Long videos: opening hook (0-30 s, no greeting) → background and the main question → 4-6 connected ideas with one developing example → mid-video rehook → one natural mid-video subscribe moment → payoff that answers the opening → ending CTA (comment question, reason to subscribe, tease the next video). 6-10 minutes unless the steps need more.
- Each video type tells its story its own way: tutorial, test, news, comparison, explainer, list, GitHub Goldmine (1, 3 or 5 repos), build challenge.
- Spoken words only in the script text; editing notes go in the visual notes. Few stage cues, no excessive fillers, varied rhythm.
- Also give a Freestyle Cue Sheet (5-8 talking points), production notes and viewer resources.
- Language: what Kalyan picks for each script (English by default).
- Comment CTA must be true: "Comment <KEYWORD> and I'll reply with the link" on YouTube. Never promise automatic DMs unless they're set up.`,
  production: `- Real screen recordings and real results over generic stock footage.
- Every demo beat: exact steps, commands or prompts, window and zoom, and the expected result to confirm on screen.
- Privacy: close unrelated tabs, blur emails, keys and personal info.
- High motion only on the hook, reveals and big transitions.
- Free tools only. Never plan paid generation.`,
  assets: `- Free assets only: Kalyan's own recordings, official brand assets within the owner's guidelines (logos from official press kits only), clearly free-licensed media, and self-built graphics.
- Every AI-generated image is marked "ask Kalyan first". Never plan paid generation.
- Not allowed: other creators' footage, news screenshots, copyrighted characters, anything with unclear licence.
- Filenames sort by beat: B03_0215_screenshot_short-description.png (beat, timestamp, type, description).
- Each asset: where it's used, source, licence, attribution text if needed.`,
  publish: `- Titles: truthful, under 70 characters; curiosity is fine, but never promise what the video doesn't deliver.
- One honest CTA. YouTube: "Comment <KEYWORD> and I'll reply with the link." Instagram: "Comment <KEYWORD> and I'll DM you the link."
- The resource must be complete and usable by a beginner, not a summary of the video.
- Description: first two lines say what they'll learn; include only verified sources.
- 2-3 Shorts/Reels, each standalone with its own hook and payoff.`,
};

export interface Competitor {
  name: string;
  /** YouTube channel id (UC...). Either this or the handle is enough. */
  channelId?: string;
  /** "@handle" */
  handle?: string;
}

export const DEFAULT_COMPETITORS: Competitor[] = [
  { name: "Nate Herk", handle: "@nateherk", channelId: "UC2ojq-nuP8ceeHqiroeKhBA" },
  { name: "Outskill", handle: "@outskillai", channelId: "UCNssyoLJiA2oB5xM7XjxmJA" },
  { name: "Sharbel", handle: "@sharbelxyz", channelId: "UCxLzvFAUbpdNUIh0hGsEH0w" },
  { name: "Riley Brown", handle: "@rileybrownai", channelId: "UCMcoud_ZW7cfxeIugBflSBw" },
  { name: "Greg Isenberg", handle: "@GregIsenberg", channelId: "UCPjNBjflYl0-HQtUvOx0Ibw" },
  { name: "Matt Wolfe", handle: "@mreflow", channelId: "UChpleBmo18P08aKCIgti38g" },
  { name: "AI Jason", handle: "@AIJasonZ", channelId: "UCrXSVX9a1mj8l0CMLwKgMVw" },
];

export interface StepRules {
  rules: Record<RuleKey, string>;
  /** Run the next steps by itself, stopping at the 3 gates (idea, script, package). */
  autopilot: boolean;
  competitors: Competitor[];
  /** How many extra creators Hermes finds each run (trending in Kalyan's lane right now). */
  discoverExtra: number;
}

export function normaliseStepRules(raw: unknown): StepRules {
  const o = (raw && typeof raw === "object" ? raw : {}) as Partial<StepRules> & { rules?: Record<string, unknown> };
  const rules = {} as Record<RuleKey, string>;
  for (const k of RULE_KEYS) {
    const v = o.rules?.[k];
    rules[k] = typeof v === "string" ? v : SUGGESTED_RULES[k];
  }
  const valid = (c: Competitor | null | undefined): c is Competitor =>
    // A name alone is fine too: the watch then searches YouTube for it.
    Boolean(c && typeof c.name === "string" && c.name.trim() && (c.channelId === undefined || (typeof c.channelId === "string" && c.channelId.startsWith("UC"))));
  const saved = Array.isArray(o.competitors) ? o.competitors.filter(valid).slice(0, 12) : null;
  // The first watch list (Nas, Ken Kai, Nate) predates the Idea & Research step: replace it with the new default.
  const legacy = saved && saved.length <= 3 && saved.some((c) => c.channelId === "UCKicxEde4D9n6yhntZy_EDw");
  const competitors = saved && saved.length && !legacy ? saved : DEFAULT_COMPETITORS;
  const discoverExtra = typeof o.discoverExtra === "number" ? Math.max(0, Math.min(4, Math.round(o.discoverExtra))) : 2;
  return { rules, autopilot: typeof o.autopilot === "boolean" ? o.autopilot : true, competitors, discoverExtra };
}

export async function loadStepRules(db: Database): Promise<StepRules> {
  const [row] = await db.select({ stepRules: schema.siteSettings.stepRules }).from(schema.siteSettings).where(eq(schema.siteSettings.id, 1)).catch(() => []);
  return normaliseStepRules(row?.stepRules);
}

/** The text added to an agent's system prompt, or "" when there's nothing to add. */
export async function rulesPromptFor(db: Database, agentName: string): Promise<string> {
  const { rules } = await loadStepRules(db);
  const key = AGENT_RULE_KEY[agentName];
  const parts = [rules.channel.trim() && `CHANNEL RULES (always):\n${rules.channel.trim()}`, key && rules[key].trim() && `RULES FOR THIS STEP:\n${rules[key].trim()}`].filter(Boolean);
  if (!parts.length) return "";
  return `\n\n=== Kalyan's rules: follow these. If they conflict with anything above, these win (but always keep the required JSON output format). ===\n${parts.join("\n\n")}`;
}
