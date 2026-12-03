import { z } from "zod";

/**
 * Structured output contracts for every agent that produces machine-critical
 * data. Agent runners validate raw model output against these schemas before
 * writing to the database; a failed parse triggers a repair-prompt retry
 * rather than silently persisting malformed data (see packages/agents).
 */

export const IdeaCandidateSchema = z.object({
  workingTitle: z.string().min(3),
  hook: z.string().min(3),
  referenceCreator: z.string().optional(),
  referenceVideoUrl: z.string().url().optional(),
  whyNow: z.string(),
  audienceProblem: z.string(),
  trendScore: z.number().int().min(0).max(100),
  evergreenScore: z.number().int().min(0).max(100),
  clickPotential: z.number().int().min(0).max(100),
  evidenceStrength: z.number().int().min(0).max(100),
  novelty: z.number().int().min(0).max(100),
  productionDifficulty: z.number().int().min(0).max(100),
  sponsorFit: z.number().int().min(0).max(100),
  proofRequirements: z.array(z.string()).default([]),
  overallScore: z.number().int().min(0).max(100),
  /** A recommendation only - based on how personality-driven this idea's angle is, never a requirement. */
  recommendedPresentationMode: z.enum(["FACE_LED", "HYBRID", "FACELESS"]),
});
export type IdeaCandidate = z.infer<typeof IdeaCandidateSchema>;

export const IdeaResearchOutputSchema = z.object({
  ideas: z.array(IdeaCandidateSchema).min(1),
});
export type IdeaResearchOutput = z.infer<typeof IdeaResearchOutputSchema>;

/** Idea Lab (v3): a verdict, the competitor watch, 10 ranked ideas and the recommendation for the best one. */
export const IdeaLabReportSchema = z.object({
  verdict: z.object({
    originalIdea: z.string(),
    autoSelected: z.boolean().default(false),
    decision: z.enum(["MAKE_NOW", "CHANGE_ANGLE", "WAIT", "SKIP"]),
    reasoning: z.string(),
  }),
  happeningNow: z.array(z.object({ update: z.string(), source: z.string().optional() })).default([]),
  competitorWatch: z
    .object({
      picks: z.array(z.object({ creator: z.string(), title: z.string(), url: z.string().optional(), numbers: z.string().optional(), whyItWorks: z.string(), gapForKalyan: z.string() })).max(3).default([]),
      chosen: z.string().optional(),
      ownAngle: z.string().optional(),
    })
    .default({ picks: [] }),
  marketGap: z.string(),
  best: z.object({
    ideaRank: z.number().int().min(1).max(12),
    format: z.enum(["LONG", "SHORT", "BOTH"]),
    contentType: z.enum(["UPDATE", "EXPLANATION", "TUTORIAL", "EXPLANATION_DEMO", "COMPARISON", "EXPERIMENT"]),
    durationMinutes: z.number().min(0.25).max(30),
    angle: z.string(),
    promise: z.string(),
    hookDirections: z.array(z.string()).min(2).max(3),
    demoRequirements: z.array(z.string()).default([]),
    testBeforeVideo: z.boolean().default(false),
    followUps: z.array(z.string()).max(3).default([]),
  }),
});
export type IdeaLabReport = z.infer<typeof IdeaLabReportSchema>;

export const IdeaLabOutputSchema = IdeaLabReportSchema.extend({
  ideas: z.array(IdeaCandidateSchema).min(8).max(12),
});
export type IdeaLabOutput = z.infer<typeof IdeaLabOutputSchema>;

/** Idea & Research: one video idea for Kalyan. */
export const VideoSuggestionSchema = z.object({
  title: z.string().min(5).max(110),
  hook: z.string().min(5),
  angle: z.string().min(5),
  format: z.enum(["LONG", "SHORT"]),
  whyItWillWork: z.string().min(5),
  effort: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
  score: z.number().min(0).max(100),
});
export type VideoSuggestion = z.infer<typeof VideoSuggestionSchema>;

export const MarketNowSchema = z.object({
  summary: z.string().min(20),
  trends: z.array(z.object({ trend: z.string(), why: z.string(), source: z.string().optional() })).min(1).max(6),
  gapIdeas: z.array(VideoSuggestionSchema).min(3).max(3),
  extraCreators: z.array(z.object({ name: z.string(), handle: z.string().optional(), why: z.string().optional() })).max(4).default([]),
  /** 1-3 YouTube searches for finding the reference videos (the topic, or the hottest topics now). */
  searchQueries: z.array(z.string().min(2).max(100)).max(3).default([]),
  /** The topic(s) researched, as short labels. */
  topics: z.array(z.string().max(80)).max(3).default([]),
});
export type MarketNow = z.infer<typeof MarketNowSchema>;

export const CreatorIdeasSchema = z.object({
  creators: z
    .array(z.object({ key: z.string(), whyItWorks: z.string().min(5), suggestions: z.array(VideoSuggestionSchema).min(3).max(3) }))
    .min(1),
});
export type CreatorIdeas = z.infer<typeof CreatorIdeasSchema>;

/** Viewer Value Gate: is this idea worth a viewer's time, and can Kalyan honestly deliver it? */
export const ViewerValueSchema = z.object({
  viewer: z.string(),
  problem: z.string(),
  alreadyKnows: z.string().default(""),
  promise: z.string(),
  proof: z.string(),
  takeaway: z.string(),
  angle: z.string(),
  returnReason: z.string(),
  risks: z.string().default(""),
  resourcePlan: z.string(),
  mainCta: z.string(),
  scores: z.object({
    problemClarity: z.number().min(0).max(100),
    practicalOutcome: z.number().min(0).max(100),
    proofStrength: z.number().min(0).max(100),
    takeaway: z.number().min(0).max(100),
    differentiation: z.number().min(0).max(100),
    trust: z.number().min(0).max(100),
  }),
  score: z.number().min(0).max(100),
  blockers: z.array(z.string()).default([]),
  decision: z.enum(["APPROVE", "IMPROVE", "DECLINE"]),
  topFixes: z.array(z.string()).max(3).default([]),
});
export type ViewerValue = z.infer<typeof ViewerValueSchema>;

export const ReferenceAnalysisSchema = z.object({
  url: z.string(),
  title: z.string(),
  channelName: z.string().optional(),
  role: z.enum(["MASTER_REFERENCE", "SUPPORTING"]),
  /** The reference video's own observed presentation mode - informs but never dictates this project's mode. */
  presentationMode: z.enum(["FACE_LED", "HYBRID", "FACELESS"]),
  /** Reverse-engineered timeline of where and why the face appears (e.g. hook, reaction, verdict). Empty for a faceless reference. */
  onCameraSegments: z.array(z.object({ startSeconds: z.number(), endSeconds: z.number(), purpose: z.string() })).default([]),
  titleLogic: z.string(),
  thumbnailLogic: z.string(),
  hookAnalysis: z.string(),
  first30sAnalysis: z.string(),
  chapterStructure: z.array(z.object({ label: z.string(), startSeconds: z.number() })).default([]),
  pacingNotes: z.string(),
  tensionNotes: z.string(),
  proofSequenceNotes: z.string(),
  payoffNotes: z.string(),
  ctaNotes: z.string(),
  visualNotes: z.string(),
  whyItWorked: z.string(),
});
export type ReferenceAnalysis = z.infer<typeof ReferenceAnalysisSchema>;

export const ClaimSourceSchema = z.object({
  kind: z.enum(["OFFICIAL", "INDEPENDENT", "COMMUNITY", "OUR_TEST"]),
  title: z.string(),
  publisher: z.string().optional(),
  url: z.string().optional(),
  publishedDate: z.string().optional(),
  relevance: z.string().optional(),
});

export const ClaimSchema = z.object({
  claimText: z.string().min(3),
  claimType: z.enum(["FACT", "OUR_TEST", "COMMUNITY", "OPINION", "UNVERIFIED"]),
  confidence: z.number().int().min(0).max(100),
  safeWording: z.string().optional(),
  forbiddenWording: z.string().optional(),
  contraryEvidence: z.string().optional(),
  proofAssetRequired: z.boolean().default(false),
  sourceFreshness: z.string().optional(),
  sources: z.array(ClaimSourceSchema).default([]),
});
export type Claim = z.infer<typeof ClaimSchema>;

export const MethodologySchema = z.object({
  samePromptOrInput: z.string(),
  numberOfAttempts: z.number().int().min(1),
  accountTier: z.string(),
  locationRegion: z.string(),
  durationNotes: z.string(),
  resolutionNotes: z.string(),
  scoringMetrics: z.array(z.object({ metric: z.string(), weight: z.number() })).min(1),
  inclusionRules: z.string(),
  exclusionRules: z.string(),
  tierDefinitions: z.string(),
});
export type Methodology = z.infer<typeof MethodologySchema>;

export const ScriptVersionSchema = z.object({
  narrationMarkdown: z.string().min(10),
  estimatedWordCount: z.number().int().positive(),
  estimatedDurationSeconds: z.number().int().positive(),
  claimIds: z.array(z.string()).default([]),
});
export type ScriptVersion = z.infer<typeof ScriptVersionSchema>;

/** Step 2 · Script: one part of the teleprompter script (hook, story, middle hook, CTA...). */
/** HOOK, INTRO ("what I'll cover"), the main parts, MIDDLE_HOOK, CTA (comment + subscribe), END_CTA (the ending call to action). */
export const SCRIPT_PART_KINDS = ["HOOK", "INTRO", "STORY", "VALUE", "STEP", "DEMO", "MIDDLE_HOOK", "PAYOFF", "CTA", "END_CTA", "OUTRO"] as const;
export const ScriptPartSchema = z.object({
  kind: z.preprocess((v) => (typeof v === "string" ? v.toUpperCase().replace(/[\s-]+/g, "_") : v), z.enum(SCRIPT_PART_KINDS).catch("VALUE")),
  label: z.string().min(1).max(80),
  /** What this part does for the viewer and for retention, in one line. */
  purpose: z.string().default(""),
  /** The exact words Kalyan reads, with [emotion / pause] cues in square brackets. */
  text: z.string().min(10),
  seconds: z.coerce.number().int().nonnegative().optional(),
  /** Editing / production note, kept apart from the spoken words: talking head, screen recording, B-roll, graphic… */
  visual: z.string().optional(),
});
export type ScriptPart = z.infer<typeof ScriptPartSchema>;

/** What Hermes learned from the reference videos before writing. */
export const ReferenceStudySchema = z.object({
  hook: z.string().min(5),
  middleHook: z.string().min(5),
  cta: z.string().min(5),
  retention: z.array(z.string()).min(1).max(8),
  story: z.string().default(""),
});
export type ReferenceStudy = z.infer<typeof ReferenceStudySchema>;

/** The video types; each one tells its story differently. */
export const VIDEO_TYPES = ["TUTORIAL", "TEST", "NEWS", "COMPARISON", "EXPLAINER", "LIST", "GITHUB", "CHALLENGE"] as const;
export type VideoType = (typeof VIDEO_TYPES)[number];

/** Step 2 · Script, part 1: the facts Hermes checked on the web before writing. */
export const ScriptResearchSchema = z.object({
  videoType: z.preprocess((v) => (typeof v === "string" ? v.toUpperCase().trim() : v), z.enum(VIDEO_TYPES)),
  videoTypeWhy: z.string().default(""),
  summary: z.string().min(10),
  facts: z
    .array(
      z.object({
        fact: z.string().min(5),
        source: z.string().default(""),
        status: z.preprocess((v) => (typeof v === "string" ? v.toUpperCase().trim() : v), z.enum(["VERIFIED", "CLAIM", "UNSURE"]).catch("UNSURE")),
      }),
    )
    .min(3)
    .max(25),
  /** The exact steps the viewer follows (tutorials and demos), in order. */
  steps: z.array(z.string()).max(30).default([]),
  /** Things NOT to say: outdated, wrong or unconfirmed claims. */
  avoid: z.array(z.string()).max(15).default([]),
});
export type ScriptResearch = z.infer<typeof ScriptResearchSchema>;

export const ScriptDraftSchema = z.object({
  title: z.string().min(3).max(150),
  keyword: z.string().max(40).default(""),
  /** Video concept: topic, target audience, viewer value, recommended angle. */
  concept: z
    .object({ topic: z.string().default(""), audience: z.string().default(""), value: z.string().default(""), angle: z.string().default("") })
    .optional(),
  study: ReferenceStudySchema,
  parts: z.array(ScriptPartSchema).min(3).max(18),
  /** Freestyle Cue Sheet: 5-8 key talking points so Kalyan can record naturally. */
  cueSheet: z.array(z.string()).max(10).default([]),
  /** Overall editing direction (talking head, screen recordings, diagrams, motion graphics). */
  production: z.array(z.string()).max(12).default([]),
  /** What viewers get: GitHub links, prompts, setup steps, guides. */
  resources: z.array(z.object({ label: z.string(), detail: z.string().default("") })).max(10).default([]),
});
export type ScriptDraft = z.infer<typeof ScriptDraftSchema>;

export const ScriptPartRewriteSchema = z.object({ part: ScriptPartSchema });
export type ScriptPartRewrite = z.infer<typeof ScriptPartRewriteSchema>;

export const SegmentTypeSchema = z.enum([
  "ON_CAMERA",
  "VOICEOVER",
  "SCREEN_RECORDING",
  "PRODUCT_RESULT",
  "B_ROLL",
  "MOTION_GRAPHIC",
  "SCREENSHOT",
]);

export const ProductionSceneSchema = z.object({
  sceneNumber: z.number().int().positive(),
  /** What this beat actually is. Only ON_CAMERA scenes get a matching A-roll shot; every other type is planned like before. */
  segmentType: SegmentTypeSchema,
  timeEstimateSeconds: z.number().int().positive(),
  narration: z.string(),
  storyPurpose: z.string(),
  viewerMustSee: z.string(),
  whyThisVisual: z.string(),
  claimIds: z.array(z.string()).default([]),
  proofRequired: z.string().optional(),
  assetType: z.string(),
  assetFilename: z.string(),
  toolToUse: z.string(),
  captureOrGenerationSteps: z.string(),
  exactGenerationPrompt: z.string().optional(),
  screenRecordingInstructions: z.string().optional(),
  privacyWarnings: z.string().optional(),
  motionComponent: z.string(),
  motionIntensity: z.enum(["LOW", "MEDIUM", "HIGH"]),
  onScreenText: z.string().optional(),
  captionEmphasis: z.string().optional(),
  sfx: z.string().optional(),
  transition: z.string().optional(),
  editorInstruction: z.string().optional(),
  fallbackIfAssetMissing: z.string(),
  /** True when this beat should interrupt/cut away from a preceding ON_CAMERA shot rather than run after it in sequence. */
  screenInsertInterrupts: z.boolean().default(false),
  /** True when the edit should punch in on the creator's face rather than cut away, for emphasis on an otherwise-static on-camera shot. */
  punchIn: z.boolean().default(false),
  pictureInPictureLayout: z.enum(["face_over_screen", "screen_next_to_face", "full_screen_demo", "reaction_bubble", "split_screen"]).optional(),
});
export type ProductionScene = z.infer<typeof ProductionSceneSchema>;

/**
 * On-camera shot instructions for a single A-roll beat, generated by the
 * Production Director for FACE_LED and HYBRID projects only - see the
 * A-ROLL 001 example in the product spec this is modeled on.
 */
export const ArollShotSchema = z.object({
  shotNumber: z.number().int().positive(),
  narration: z.string().min(3),
  shotType: z.string(),
  cameraPosition: z.string(),
  framing: z.string(),
  energy: z.string(),
  durationMinSeconds: z.number().int().positive(),
  durationMaxSeconds: z.number().int().positive(),
  delivery: z.string(),
  standingOrSeated: z.enum(["standing", "seated"]),
  backgroundSuggestion: z.string(),
  props: z.string().optional(),
  screenInsertInterrupts: z.boolean().default(false),
  punchIn: z.boolean().default(false),
  captionsOnScreen: z.boolean().default(true),
  cameraGuidance: z.string().optional(),
  filename: z.string(),
});
export type ArollShot = z.infer<typeof ArollShotSchema>;

export const AssetRequirementSchema = z.object({
  expectedFilename: z.string(),
  category: z.string(),
  instructions: z.string(),
  shotType: z.enum(["SCREEN_RECORDING", "GENERATIVE"]),
  software: z.string().optional(),
  shortcut: z.string().optional(),
  windowSetup: z.string().optional(),
  exactSequence: z.string().optional(),
  cursorBehavior: z.string().optional(),
  durationSeconds: z.number().optional(),
  exportFormat: z.string().optional(),
  toolOrModel: z.string().optional(),
  prompt: z.string().optional(),
  negativePrompt: z.string().optional(),
  aspectRatio: z.string().optional(),
  maxAttempts: z.number().optional(),
  acceptanceCriteria: z.string().optional(),
});
export type AssetRequirement = z.infer<typeof AssetRequirementSchema>;

export const EditSceneSchema = z.object({
  sceneOrder: z.number().int(),
  startMs: z.number().int(),
  endMs: z.number().int(),
  storyFunction: z.string(),
  intensity: z.enum(["LOW", "MEDIUM", "HIGH"]),
  primaryAssetFilename: z.string().optional(),
  backupAssetFilename: z.string().optional(),
  component: z.string(),
  onScreenText: z.string().optional(),
  captionEmphasis: z.string().optional(),
  cameraMotion: z.string().optional(),
  transition: z.string().optional(),
  sfx: z.string().optional(),
  proofOverlay: z.string().optional(),
  claimIds: z.array(z.string()).default([]),
});
export type EditScene = z.infer<typeof EditSceneSchema>;

export const QAIssueSchema = z.object({
  timeCodeMs: z.number().int().optional(),
  severity: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
  problem: z.string(),
  whyItHurts: z.string(),
  fix: z.string(),
  assetOrComponentNeeded: z.string().optional(),
});
export type QAIssue = z.infer<typeof QAIssueSchema>;

export const PublishPackageSchema = z.object({
  titleOptions: z.array(z.object({ title: z.string(), score: z.number(), rationale: z.string().optional() })).min(1),
  thumbnailConcepts: z.array(z.object({ concept: z.string(), text: z.string() })).min(1),
  description: z.string(),
  chapters: z.array(z.object({ label: z.string(), startSeconds: z.number() })),
  sourceList: z.array(z.object({ title: z.string(), url: z.string() })),
  disclosures: z.string().optional(),
  pinnedComment: z.string(),
  keywords: z.array(z.string()),
  communityPost: z.string(),
});
export type PublishPackage = z.infer<typeof PublishPackageSchema>;

/** The last Start New Video step: everything Kalyan needs to post, in one place. */
export const ReadyToPostSchema = z.object({
  titleOptions: z.array(z.object({ title: z.string().min(5).max(100), score: z.number().min(0).max(100), rationale: z.string().optional() })).min(3).max(5),
  thumbnailConcepts: z.array(z.object({ concept: z.string(), text: z.string().max(40) })).min(2).max(4),
  description: z.string().min(80),
  chapters: z.array(z.object({ label: z.string(), startSeconds: z.number().min(0) })).default([]),
  hashtags: z.array(z.string()).min(3).max(15),
  keywords: z.array(z.string()).default([]),
  pinnedComment: z.string().min(10),
  instagramCaption: z.string().min(20),
  commentKeyword: z.string().min(2).max(30),
  resource: z.object({ name: z.string().min(2).max(120), kind: z.enum(["prompt", "resource"]), text: z.string().min(40) }),
  shortsIdeas: z.array(z.object({ title: z.string(), hook: z.string(), script: z.string() })).max(5).default([]),
  checklist: z.array(z.string()).min(3).max(15),
  disclosures: z.string().optional(),
  communityPost: z.string().optional(),
});
export type ReadyToPost = z.infer<typeof ReadyToPostSchema>;

export const AnalyticsReviewSchema = z.object({
  postmortem: z.string(),
  whatToRepeat: z.array(z.string()),
  whatToChange: z.array(z.string()),
  ideaPatternLearnings: z.array(z.string()),
});
export type AnalyticsReview = z.infer<typeof AnalyticsReviewSchema>;

export const CommunityConsensusSchema = z.object({
  topic: z.string(),
  commonPraise: z.array(z.string()),
  commonCriticism: z.array(z.string()),
  disagreement: z.string(),
  frequencyNotes: z.string(),
  sentiment: z.enum(["STRONGLY_POSITIVE", "MOSTLY_POSITIVE", "MIXED", "MOSTLY_NEGATIVE", "WEAK_CONSENSUS"]),
  confidence: z.number().int().min(0).max(100),
  sourceCount: z.number().int().min(0),
});
export type CommunityConsensus = z.infer<typeof CommunityConsensusSchema>;

/** Validate `raw` against `schema`; never throws - callers use the discriminated result to decide whether to retry with a repair prompt. */
export function safeValidate<T>(schema: z.ZodType<T>, raw: unknown): { success: true; data: T } | { success: false; error: string } {
  const result = schema.safeParse(raw);
  if (result.success) return { success: true, data: result.data };
  return { success: false, error: result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
}
