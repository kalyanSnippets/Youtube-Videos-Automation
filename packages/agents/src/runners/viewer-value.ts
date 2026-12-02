import { eq } from "drizzle-orm";
import { schema } from "@yaos/database";
import type { Database } from "@yaos/database";
import { ViewerValueSchema, safeValidate, type ViewerValue } from "@yaos/agent-schemas";
import type { AIProviderId } from "@yaos/ai-providers";
import { parseJsonLoose } from "../parse-json";
import { runAgent, logActivity } from "../run-agent";
import type { StoredIdeaReport } from "./idea-research";

/** What projects.value_gate holds. */
export type StoredValueGate = ViewerValue & { ideaId: string; generatedAt: string; approvedAt?: string };

const SCHEMA_HINT = `{"viewer":"","problem":"","alreadyKnows":"","promise":"After this video, you will be able to ...","proof":"","takeaway":"","angle":"","returnReason":"","risks":"","resourcePlan":"","mainCta":"","scores":{"problemClarity":0,"practicalOutcome":0,"proofStrength":0,"takeaway":0,"differentiation":0,"trust":0},"score":0,"blockers":[],"decision":"APPROVE","topFixes":[]}`;

function mockValue(title: string): ViewerValue {
  return {
    viewer: "AI-curious beginner who hasn't tried it yet",
    problem: `Doesn't know where to start with ${title}.`,
    alreadyKnows: "Has used ChatGPT.",
    promise: `After this video, you will be able to set up ${title} on your own.`,
    proof: "A real screen recording of the setup (to be recorded).",
    takeaway: "A step-by-step setup guide.",
    angle: "Tested on a fresh account, including the mistakes.",
    returnReason: "Part 2: three real projects with it.",
    risks: "Demo data (no AI keys).",
    resourcePlan: "The setup guide, sent by the comment bot.",
    mainCta: "Comment GUIDE and I'll reply with the link.",
    scores: { problemClarity: 80, practicalOutcome: 82, proofStrength: 70, takeaway: 85, differentiation: 72, trust: 85 },
    score: 79,
    blockers: [],
    decision: "APPROVE",
    topFixes: ["Record the demo before scripting", "Name the one viewer in the hook", "Show the result in the first 10 seconds"],
  };
}

/** Normalise the decision against the score and blockers, so the gate can't contradict itself. */
export function settleDecision(v: ViewerValue): ViewerValue["decision"] {
  if (v.score < 50) return "DECLINE";
  if (v.decision === "APPROVE" && (v.score < 75 || v.blockers.length > 0)) return "IMPROVE";
  return v.decision;
}

export async function runViewerValueGate({ db, projectId, preferredProvider }: { db: Database; projectId: string; preferredProvider?: AIProviderId }) {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId));
  if (!project) throw new Error(`Project ${projectId} not found`);
  if (!project.selectedIdeaId) throw new Error("Pick an idea first: the Viewer Value Gate checks the chosen idea.");
  const [idea] = await db.select().from(schema.videoIdeas).where(eq(schema.videoIdeas.id, project.selectedIdeaId));
  if (!idea) throw new Error("The chosen idea was deleted. Pick another one.");
  const report = project.ideaReport as StoredIdeaReport | null;

  const userPrompt = [
    `Chosen idea: "${idea.workingTitle}"`,
    `Hook: ${idea.hook}`,
    `Viewer problem: ${idea.audienceProblem ?? ""}`,
    `Why now: ${idea.whyNow ?? ""}`,
    idea.proofRequirements?.length ? `Proof needed: ${idea.proofRequirements.join("; ")}` : "",
    report
      ? `Idea Lab recommendation: ${report.best.format} ${report.best.contentType}, ~${report.best.durationMinutes} min. Angle: ${report.best.angle}. Promise: ${report.best.promise}. Test before video: ${report.best.testBeforeVideo ? "yes" : "no"}. Demos: ${report.best.demoRequirements.join("; ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const { value } = await runAgent<ViewerValue>({
    db,
    projectId,
    agentName: "VIEWER_VALUE",
    preferredProvider,
    userPrompt,
    jsonSchemaHint: SCHEMA_HINT,
    inputSummary: `idea="${idea.workingTitle.slice(0, 80)}"`,
    build: (rawText, providerId) => (providerId === "MOCK" ? mockValue(idea.workingTitle) : (parseJsonLoose(rawText) as ViewerValue)),
    validate: (v) => {
      const r = safeValidate(ViewerValueSchema, v);
      return r.success ? { success: true } : { success: false, error: r.error };
    },
    outputSummaryOf: (v) => `${settleDecision(v)} · ${Math.round(v.score)}/100`,
  });

  const parsed = ViewerValueSchema.parse(value);
  const gate: StoredValueGate = { ...parsed, decision: settleDecision(parsed), ideaId: idea.id, generatedAt: new Date().toISOString() };
  await db.update(schema.projects).set({ valueGate: gate, updatedAt: new Date() }).where(eq(schema.projects.id, projectId));
  await logActivity(db, projectId, "AGENT", "VIEWER_VALUE_GATE", `Viewer Value Gate: ${gate.decision} (${Math.round(gate.score)}/100).`);
  return gate;
}
