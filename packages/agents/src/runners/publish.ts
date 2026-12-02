import { and, desc, eq, inArray, isNotNull } from "drizzle-orm";
import { schema } from "@yaos/database";
import type { Database } from "@yaos/database";
import { ReadyToPostSchema, safeValidate, type ReadyToPost } from "@yaos/agent-schemas";
import type { AIProviderId } from "@yaos/ai-providers";
import { parseJsonLoose } from "../parse-json";
import { runAgent, logActivity } from "../run-agent";

export interface RunPublishingInput {
  db: Database;
  projectId: string;
  topic: string;
  preferredProvider?: AIProviderId;
}

const SCRIPT_LIMIT = 24_000;

/** A believable package for MOCK runs (no AI keys), so the page and the bot hand-off can be tried. */
export function mockReadyToPost(topic: string): ReadyToPost {
  const kw = "GUIDE";
  return {
    titleOptions: [
      { title: `${topic}: the 5-minute setup`, score: 82, rationale: "Clear payoff and a short time promise." },
      { title: `I tried ${topic} so you don't have to`, score: 76, rationale: "Curiosity, personal test." },
      { title: `${topic} for complete beginners`, score: 70, rationale: "Search-friendly." },
    ],
    thumbnailConcepts: [
      { concept: "Kalyan pointing at the result on screen, big arrow", text: "IT WORKS" },
      { concept: "Before / after split screen", text: "5 MIN SETUP" },
    ],
    description: `Here's exactly how to set up ${topic}, step by step, even if you've never done it before.\n\nComment ${kw} and I'll send you the full step-by-step guide.\n\nWhat you'll learn:\n- What it is and why it matters\n- The setup, click by click\n- The mistakes to avoid`,
    chapters: [
      { label: "Intro", startSeconds: 0 },
      { label: "Setup", startSeconds: 45 },
      { label: "Result", startSeconds: 240 },
    ],
    hashtags: ["#AI", "#AITools", "#AIwithKalyan", "#Tutorial", "#Productivity"],
    keywords: [topic, `${topic} tutorial`, `${topic} setup`, "AI tools for beginners"],
    pinnedComment: `Comment ${kw} and I'll send you the step-by-step guide 👇 What should I test next?`,
    instagramCaption: `${topic} in 5 minutes.\n\nSave this and try it today.\n\nComment ${kw} and I'll DM you the full guide.\n\n#AI #AITools #AIwithKalyan`,
    commentKeyword: kw,
    resource: {
      name: `${topic} setup guide`,
      kind: "resource",
      text: `# ${topic} setup guide\n\n1. Open the tool and sign in.\n2. Follow the setup steps shown in the video.\n3. Test it with a small example first.\n\n(Demo content: real runs write the full guide from your script.)`,
    },
    shortsIdeas: [{ title: `${topic} in 30 seconds`, hook: "Stop doing this the slow way.", script: "Show the result first, then the one setting that makes it work." }],
    checklist: ["Upload the video", "Paste the title and description", "Add the thumbnail", "Pin the comment", "Post the Reel with the caption", "Check the comment bot is on for this video"],
  };
}

export async function runPublishingStrategist({ db, projectId, topic, preferredProvider }: RunPublishingInput) {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId));
  if (!project) throw new Error(`Project ${projectId} not found`);

  const [idea] = project.selectedIdeaId ? await db.select().from(schema.videoIdeas).where(eq(schema.videoIdeas.id, project.selectedIdeaId)) : [];
  const scripts = await db.select().from(schema.scripts).where(eq(schema.scripts.projectId, projectId)).orderBy(desc(schema.scripts.version));
  const script = scripts.find((s) => s.status === "APPROVED") ?? scripts.find((s) => s.status === "DRAFT") ?? scripts[0];
  if (!script) throw new Error("Write the script first: the package is built from it.");

  const claimRows = await db.select({ id: schema.claims.id }).from(schema.claims).where(eq(schema.claims.projectId, projectId));
  const sources = claimRows.length
    ? await db
        .select({ title: schema.claimSources.title, url: schema.claimSources.url })
        .from(schema.claimSources)
        .where(and(inArray(schema.claimSources.claimId, claimRows.map((c) => c.id)), isNotNull(schema.claimSources.url)))
    : [];
  const uniqueSources = [...new Map(sources.map((s) => [s.url, s])).values()].slice(0, 15);

  const used = await db.select({ keyword: schema.videos.keyword }).from(schema.videos).where(isNotNull(schema.videos.keyword));
  const usedKeywords = [...new Set(used.flatMap((v) => (v.keyword ?? "").split(",").map((k) => k.trim().toUpperCase()).filter(Boolean)))].slice(0, 150);

  const userPrompt = [
    `Video: "${idea?.workingTitle ?? project.title}"`,
    idea?.hook ? `Hook: ${idea.hook}` : "",
    idea?.audienceProblem ? `Viewer problem: ${idea.audienceProblem}` : "",
    `Topic: ${topic}`,
    `\nScript (version ${script.version}, ${script.status.toLowerCase()}):\n${script.narrationMarkdown.slice(0, SCRIPT_LIMIT)}`,
    uniqueSources.length ? `\nVerified sources you may cite:\n${uniqueSources.map((s) => `- ${s.title}: ${s.url}`).join("\n")}` : "\nNo verified sources: don't list any.",
    usedKeywords.length ? `\nComment keywords already used on other videos (pick a different one): ${usedKeywords.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const { value } = await runAgent<ReadyToPost>({
    db,
    projectId,
    agentName: "PUBLISHING_STRATEGIST",
    preferredProvider,
    userPrompt,
    maxOutputTokens: 12_000,
    inputSummary: `script v${script.version}, ${uniqueSources.length} sources`,
    build: (rawText, providerId) => (providerId === "MOCK" ? mockReadyToPost(topic) : (parseJsonLoose(rawText) as ReadyToPost)),
    validate: (v) => {
      const r = safeValidate(ReadyToPostSchema, v);
      return r.success ? { success: true } : { success: false, error: r.error };
    },
    outputSummaryOf: (v) => `${v.titleOptions.length} titles, keyword ${v.commentKeyword.toUpperCase()}, ${v.checklist.length}-step checklist`,
  });

  const pkg = ReadyToPostSchema.parse(value);
  const keyword = pkg.commentKeyword.trim().replace(/\s+/g, "").toUpperCase();
  const titles = [...pkg.titleOptions].sort((a, b) => b.score - a.score);
  const hashtags = pkg.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`));

  const [existing] = await db.select().from(schema.publishPackages).where(eq(schema.publishPackages.projectId, projectId));
  const selectedTitle = existing?.selectedTitle && titles.some((t) => t.title === existing.selectedTitle) ? existing.selectedTitle : titles[0]!.title;

  // Hand-off to the comment bot: a planned post, matched to the real video by title when it goes live.
  const planned = {
    label: project.title.slice(0, 300),
    youtubeTitle: selectedTitle.slice(0, 300),
    instagramCaption: pkg.instagramCaption,
    keywords: keyword,
    promptName: pkg.resource.name.slice(0, 200),
    prompt: pkg.resource.text,
    updatedAt: new Date(),
  };
  let plannedPostId = existing?.plannedPostId ?? null;
  const [stillThere] = plannedPostId ? await db.select({ id: schema.plannedPosts.id }).from(schema.plannedPosts).where(eq(schema.plannedPosts.id, plannedPostId)) : [];
  if (stillThere) await db.update(schema.plannedPosts).set(planned).where(eq(schema.plannedPosts.id, stillThere.id));
  else plannedPostId = (await db.insert(schema.plannedPosts).values(planned).returning({ id: schema.plannedPosts.id }))[0]!.id;

  const values = {
    projectId,
    titleOptions: titles,
    selectedTitle,
    thumbnailConcepts: pkg.thumbnailConcepts,
    description: pkg.description,
    chapters: pkg.chapters,
    sourceList: uniqueSources.map((s) => ({ title: s.title, url: s.url! })),
    disclosures: pkg.disclosures ?? null,
    pinnedComment: pkg.pinnedComment,
    keywords: pkg.keywords,
    communityPost: pkg.communityPost ?? null,
    hashtags,
    instagramCaption: pkg.instagramCaption,
    commentKeyword: keyword,
    resourceName: pkg.resource.name.slice(0, 200),
    resourceKind: pkg.resource.kind,
    resourceText: pkg.resource.text,
    shortsIdeas: pkg.shortsIdeas,
    checklist: pkg.checklist,
    plannedPostId,
    updatedAt: new Date(),
  };
  if (existing) await db.update(schema.publishPackages).set(values).where(eq(schema.publishPackages.id, existing.id));
  else await db.insert(schema.publishPackages).values(values);

  await logActivity(db, projectId, "AGENT", "PUBLISH_PACKAGE_READY", `Ready-to-post package written. Comment keyword ${keyword}; the bot switches on when the video goes live.`);
  return { keyword, selectedTitle };
}
