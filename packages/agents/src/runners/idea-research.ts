import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { schema } from "@yaos/database";
import type { Database } from "@yaos/database";
import { IdeaLabOutputSchema, safeValidate, type IdeaCandidate, type IdeaLabOutput, type IdeaLabReport } from "@yaos/agent-schemas";
import type { AIProviderId } from "@yaos/ai-providers";
import { mockIdeaCandidates } from "../mock-fixtures";
import { parseJsonLoose } from "../parse-json";
import { runAgent, logActivity } from "../run-agent";
import { buildWebSearchContext } from "../research-context";
import { competitorWatchPrompt, runCompetitorWatch, type CompetitorWatch } from "../competitor-watch";
import { loadStepRules } from "../step-rules";

function isValidUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

export interface RunIdeaResearchInput {
  db: Database;
  projectId: string;
  topic: string;
  preferredProvider?: AIProviderId;
}

/** What the Ideas page shows above the 10 ideas. */
export type StoredIdeaReport = IdeaLabReport & { watch: CompetitorWatch; generatedAt: string };

const SCHEMA_HINT = `{"verdict":{"originalIdea":"","autoSelected":false,"decision":"MAKE_NOW","reasoning":""},"happeningNow":[{"update":"","source":""}],"competitorWatch":{"picks":[{"creator":"","title":"","url":"","numbers":"","whyItWorks":"","gapForKalyan":""}],"chosen":"","ownAngle":""},"marketGap":"","ideas":[{"workingTitle":"","hook":"","referenceCreator":"","whyNow":"","audienceProblem":"","trendScore":0,"evergreenScore":0,"clickPotential":0,"evidenceStrength":0,"novelty":0,"productionDifficulty":0,"sponsorFit":0,"overallScore":0,"proofRequirements":[""],"recommendedPresentationMode":"HYBRID"}],"best":{"ideaRank":1,"format":"LONG","contentType":"TUTORIAL","durationMinutes":8,"angle":"","promise":"","hookDirections":["","",""],"demoRequirements":[""],"testBeforeVideo":false,"followUps":["","",""]}}`;

function mockIdeaLab(topic: string): IdeaLabOutput {
  const base = mockIdeaCandidates(topic)[0]!;
  const angles = ["the free-tier reality check", "5-minute beginner setup", "I tested it for a week", "free vs paid", "3 mistakes to avoid", "build a real project", "what changed this week", "the one prompt that works", "honest comparison", "myths vs facts"];
  const ideas: IdeaCandidate[] = angles.map((a, i) => ({ ...base, workingTitle: `${topic}: ${a}`, overallScore: 90 - i * 4 }));
  return {
    verdict: { originalIdea: topic, autoSelected: false, decision: "CHANGE_ANGLE", reasoning: "Demo data (no AI keys): the topic is useful but needs a beginner-first, tested angle." },
    happeningNow: [{ update: "Demo data: connect Hermes or an AI key for real research.", source: "" }],
    competitorWatch: { picks: [], chosen: undefined, ownAngle: undefined },
    marketGap: "Demo data: beginners lack a clear, tested walkthrough.",
    ideas,
    best: {
      ideaRank: 1,
      format: "BOTH",
      contentType: "TUTORIAL",
      durationMinutes: 8,
      angle: "Show a real beginner setup end to end, including what goes wrong.",
      promise: `After this video you will be able to set up ${topic} yourself.`,
      hookDirections: ["Show the finished result first", "The mistake everyone makes", "Free vs paid in one test"],
      demoRequirements: ["Record the full setup on a clean account"],
      testBeforeVideo: true,
      followUps: [`${topic} advanced tips`, `${topic} vs the alternative`, `3 projects with ${topic}`],
    },
  };
}

export async function runIdeaResearch({ db, projectId, topic, preferredProvider }: RunIdeaResearchInput) {
  const { competitors } = await loadStepRules(db);
  const [watch, researchContext, published] = await Promise.all([
    runCompetitorWatch(competitors).catch((e): CompetitorWatch => ({ available: false, note: (e as Error).message, top: [], shorts: [], quiet: [] })),
    buildWebSearchContext(topic, "Use these to ground happeningNow, whyNow and trendScore - do not ignore them"),
    db.select({ title: schema.videos.title }).from(schema.videos).orderBy(desc(schema.videos.publishedAt)).limit(40),
  ]);

  const userPrompt = [
    `Topic / original idea: "${topic}"`,
    `Today: ${new Date().toISOString().slice(0, 10)}.`,
    published.length ? `\nKalyan's published videos (don't repeat these):\n${published.map((v) => `- ${v.title}`).join("\n")}` : "",
    competitorWatchPrompt(watch),
    researchContext,
  ]
    .filter(Boolean)
    .join("\n");

  const { value, providerUsed } = await runAgent<IdeaLabOutput>({
    db,
    projectId,
    agentName: "IDEA_RESEARCH",
    preferredProvider,
    userPrompt,
    jsonSchemaHint: SCHEMA_HINT,
    maxOutputTokens: 16_000,
    inputSummary: `topic="${topic}", ${watch.top.length} competitor videos`,
    build: (rawText, providerId) => {
      if (providerId === "MOCK") return mockIdeaLab(topic);
      const parsed = parseJsonLoose(rawText) as IdeaLabOutput;
      // Real providers sometimes put a placeholder in referenceVideoUrl instead of leaving it out.
      for (const idea of parsed.ideas ?? []) {
        if (idea.referenceVideoUrl && !isValidUrl(idea.referenceVideoUrl)) delete idea.referenceVideoUrl;
      }
      return parsed;
    },
    validate: (v) => {
      const r = safeValidate(IdeaLabOutputSchema, v);
      return r.success ? { success: true } : { success: false, error: r.error };
    },
    outputSummaryOf: (v) => `${v.verdict.decision.replace("_", " ")} · ${v.ideas.length} ideas · best: ${v.ideas[(v.best.ideaRank ?? 1) - 1]?.workingTitle ?? v.ideas[0]?.workingTitle}`,
  });

  const out = IdeaLabOutputSchema.parse(value);
  const ideas = out.ideas.slice(0, 10);
  const bestIndex = Math.min(Math.max(out.best.ideaRank - 1, 0), ideas.length - 1);

  // A re-run replaces the earlier ideas, except one Kalyan already picked.
  await db.delete(schema.videoIdeas).where(and(eq(schema.videoIdeas.projectId, projectId), eq(schema.videoIdeas.isSelected, false)));

  const rows = ideas.map((idea, i) => ({
    id: randomUUID(),
    projectId,
    workingTitle: idea.workingTitle,
    hook: idea.hook,
    referenceCreator: idea.referenceCreator,
    referenceVideoUrl: idea.referenceVideoUrl,
    whyNow: idea.whyNow,
    audienceProblem: idea.audienceProblem,
    trendScore: idea.trendScore,
    evergreenScore: idea.evergreenScore,
    clickPotential: idea.clickPotential,
    evidenceStrength: idea.evidenceStrength,
    novelty: idea.novelty,
    productionDifficulty: idea.productionDifficulty,
    sponsorFit: idea.sponsorFit,
    proofRequirements: idea.proofRequirements,
    overallScore: idea.overallScore,
    recommendedPresentationMode: idea.recommendedPresentationMode,
    // The recommended idea is always shown first.
    rank: i === bestIndex ? 1 : i < bestIndex ? i + 2 : i + 1,
    sourceProvider: providerUsed,
  }));
  const inserted = await db.insert(schema.videoIdeas).values(rows).returning();

  const { ideas: _ideas, ...report } = out;
  const stored: StoredIdeaReport = { ...report, best: { ...report.best, ideaRank: 1 }, watch, generatedAt: new Date().toISOString() };
  await db.update(schema.projects).set({ ideaReport: stored, updatedAt: new Date() }).where(eq(schema.projects.id, projectId));

  await logActivity(
    db,
    projectId,
    "AGENT",
    "IDEA_RESEARCH_COMPLETED",
    `Idea Lab: ${out.verdict.decision.replace("_", " ")} · ${inserted.length} ideas ranked · competitor watch ${watch.available ? `${watch.top.length} videos` : "skipped"}.`,
  );

  return inserted;
}
