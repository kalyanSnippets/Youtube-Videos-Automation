import { randomUUID } from "node:crypto";
import { db, schema } from "@yaos/database";
import { recommendPresentationMode, type ContentType, type PresentationMode } from "@yaos/shared";
import { getCurrentUser } from "@/lib/auth";
import { startAgentStep } from "@/lib/agent-jobs";

function slugify(title: string): string {
  return `${title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")}-${randomUUID().slice(0, 6)}`;
}

export interface NewProjectInput {
  seedIdea: string;
  contentType?: ContentType;
  targetDurationMinutes?: number;
  language?: string;
  budgetTier?: string;
  evergreenOrTrend?: string;
  researchDepth?: string;
  /** Empty = the recommendation for the content type. */
  presentationMode?: PresentationMode | "";
}

/** Creates a Studio project and starts its idea research in the background. Used by the New Video form and by Hermes. */
export async function createProjectRecord(input: NewProjectInput, actor: "USER" | "AGENT" = "USER") {
  const user = await getCurrentUser();
  const seedIdea = input.seedIdea.trim();
  const contentType = input.contentType ?? ("explainer" as ContentType);
  const presentationModeIsRecommended = !input.presentationMode;
  const presentationMode: PresentationMode = input.presentationMode || recommendPresentationMode(contentType);
  const title = seedIdea || `Idea research · ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;

  const [project] = await db
    .insert(schema.projects)
    .values({
      id: randomUUID(),
      workspaceId: user.workspaceId,
      title,
      slug: slugify(title),
      contentType,
      seedIdea: seedIdea || null,
      targetDurationMinutes: input.targetDurationMinutes ?? 8,
      language: input.language ?? "en",
      budgetTier: input.budgetTier ?? "low_free_first",
      evergreenOrTrend: input.evergreenOrTrend ?? "evergreen",
      presentationMode,
      presentationModeIsRecommended,
      researchDepth: input.researchDepth ?? "standard",
      currentStage: "IDEA_RESEARCH",
    })
    .returning();

  await db.insert(schema.projectActivity).values({
    id: randomUUID(),
    projectId: project!.id,
    actorType: actor,
    action: "PROJECT_CREATED",
    summary: `Project created${seedIdea ? ` from seed idea "${seedIdea}"` : ""}${actor === "AGENT" ? " by Hermes" : ""}.`,
  });

  // The AI step runs in the background; the ideas tab refreshes itself until it's done.
  await startAgentStep(project!.id, "ideas");
  return project!;
}
