/**
 * Wording the comment bot uses, editable on the admin "Reply messages" page.
 * Pure functions only (no database), so the admin page can preview them in the browser.
 *
 * Placeholders:
 *   {name}    the viewer's username, e.g. @ravi
 *   {title}   the resource or video title
 *   {keyword} the keyword they commented, e.g. FABLE
 *   {kind}    "prompt" or "resource" (a guide, file, template), set per video
 *   {prompt}  the prompt or resource itself (a download link for uploaded files)
 *   {link}    the page on your site where they can copy it
 *   {video}   the YouTube/Instagram link (or a resource's extra link)
 * A line whose {link}, {video} or {keyword} is empty is left out entirely.
 */

export interface ReplyTemplates {
  /** Public replies under an Instagram keyword comment; one is picked at random each time. */
  igPublicReplies: string[];
  /** The Instagram DM with the prompt. */
  igDm: string;
  /**
   * The public YouTube reply for a keyword (YouTube has no DMs). By default a short note with {link},
   * the prompt's page on the site. If the site address isn't known, the prompt itself is posted instead.
   */
  youtubeKeywordReply: string;
  /** How the AI should sound when it answers questions. */
  aiStyle: string;
  /**
   * General comments with no keyword and no question ("nice content!"):
   *  "ai"    the AI writes a short, specific thank-you
   *  "fixed" pick one of generalReplies at random
   *  "off"   don't reply
   */
  generalMode: GeneralMode;
  /** Thank-you lines for generalMode "fixed". */
  generalReplies: string[];
  /** ManyChat-style DM: a hello with a button first, the link only after the tap (and the follow check). */
  igButton: IgButtonFlow;
}

/**
 * The button DM. Instagram's spam check mostly reacts to automatic DMs with links, so the first DM has
 * no link: the person taps the button, and the link comes back as an answer to their tap.
 */
export interface IgButtonFlow {
  /** Off = the old way: the link is in the first DM. */
  enabled: boolean;
  /** Only people who follow the account get the link. */
  followGate: boolean;
  /** The first DM (no link). {name}, {keyword}, {account}. */
  opener: string;
  /** The button under it (Instagram allows 20 characters). */
  buttonLabel: string;
  /** When the person doesn't follow yet. {name}, {account}. */
  followAsk: string;
  /** The button under followAsk. */
  followedLabel: string;
  /** The second button under followAsk, which opens the Instagram profile. */
  profileLabel: string;
  /** The message with the link (the link itself is a button under it). {name}, {account}. */
  linkText: string;
  /** The button that opens the link. */
  linkLabel: string;
}

export const DEFAULT_IG_BUTTON: IgButtonFlow = {
  enabled: true,
  followGate: true,
  opener: "Hey {name}! 👋 Thanks for the comment. Tap the button below and I'll send it to you right away.",
  buttonLabel: "Send me the access",
  followAsk: "Almost there, {name}! 🙌 This one is for my followers. Visit my profile, tap Follow, then tap \"I'm following\" below.",
  followedLabel: "I'm following ✅",
  profileLabel: "Visit Profile",
  linkText: "Here you go, {name}! 🙌 Thanks for following. Here's the promised link ⬇️",
  linkLabel: "Open it here",
};

/** Sent when they tap "I followed" but Instagram doesn't show the follow yet. */
export const FOLLOW_NOT_SEEN = "Hmm, I can't see your follow yet 👀 Please follow {account} and tap the button again.";

/** Fills {name}, {keyword} and {account} in the button DM texts. */
export function fillButtonText(template: string, vars: { name?: string; keyword?: string; account?: string }): string {
  const name = vars.name ? (vars.name.startsWith("@") ? vars.name : `@${vars.name}`) : "there";
  const account = vars.account ? (vars.account.startsWith("@") ? vars.account : `@${vars.account}`) : "my account";
  return template.replaceAll("{name}", name).replaceAll("{keyword}", vars.keyword ?? "").replaceAll("{account}", account).replace(/ {2,}/g, " ").trim();
}

function normaliseButton(raw: unknown): IgButtonFlow {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof IgButtonFlow, unknown>>;
  const text = (v: unknown, d: string, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : d);
  return {
    enabled: typeof r.enabled === "boolean" ? r.enabled : DEFAULT_IG_BUTTON.enabled,
    followGate: typeof r.followGate === "boolean" ? r.followGate : DEFAULT_IG_BUTTON.followGate,
    opener: text(r.opener, DEFAULT_IG_BUTTON.opener, 600),
    buttonLabel: text(r.buttonLabel, DEFAULT_IG_BUTTON.buttonLabel, 20),
    followAsk: text(r.followAsk, DEFAULT_IG_BUTTON.followAsk, 600),
    followedLabel: text(r.followedLabel, DEFAULT_IG_BUTTON.followedLabel, 20),
    profileLabel: text(r.profileLabel, DEFAULT_IG_BUTTON.profileLabel, 20),
    linkText: text(r.linkText, DEFAULT_IG_BUTTON.linkText, 600),
    linkLabel: text(r.linkLabel, DEFAULT_IG_BUTTON.linkLabel, 20),
  };
}

export type GeneralMode = "ai" | "fixed" | "off";

export const PLACEHOLDERS: { token: string; meaning: string }[] = [
  { token: "{name}", meaning: "viewer's username, e.g. @ravi" },
  { token: "{title}", meaning: "resource or video title" },
  { token: "{keyword}", meaning: "the word they commented, e.g. FABLE" },
  { token: "{kind}", meaning: "\"prompt\" or \"resource\" (set on each video)" },
  { token: "{prompt}", meaning: "the prompt or resource itself" },
  { token: "{link}", meaning: "page on your site to copy it" },
  { token: "{video}", meaning: "YouTube / Instagram link" },
  { token: "{site}", meaning: "your website's home page" },
];

const DEFAULT_TEMPLATES_GENERAL = [
  "Thank you so much, {name}! 🙌",
  "Thank you so much, {name}! Glad you liked it 😊",
  "Thank you so much, {name}! More coming soon 🚀",
];

/** The DM: a hello and the link to the resource's page on the site (read it and download it there). */
const DEFAULT_IG_DM = "Hey {name}! 👋 Here's the {kind} you asked for 👇\n\n{link}\n\nOpen the link to read it and download it.\n🌐 More free resources: {site}";

export const DEFAULT_TEMPLATES: ReplyTemplates = {
  igPublicReplies: [
    "Sent! Check your DMs 📩",
    "Just sent it to your DMs, {name} 🙌",
    "Done! The {kind} is in your DMs 📬",
    "Check your DMs, {name}! Sent it over 🚀",
    "It's in your DMs ✅ Enjoy!",
  ],
  igDm: DEFAULT_IG_DM,
  youtubeKeywordReply: "Here you go {name} 👇 You can find the {kind} here:\n{link}",
  aiStyle: "Warm, casual and helpful, like a friendly creator. 1-3 short sentences. At most one emoji.",
  generalMode: "fixed",
  generalReplies: DEFAULT_TEMPLATES_GENERAL,
  igButton: DEFAULT_IG_BUTTON,
};

export const TEMPLATE_PRESETS: { id: string; label: string; description: string; templates: ReplyTemplates }[] = [
  { id: "friendly", label: "Friendly (default)", description: "Warm and casual, varied replies with emojis.", templates: DEFAULT_TEMPLATES },
  {
    id: "short",
    label: "Short & sweet",
    description: "Minimal wording, link-first. Good for big comment volumes.",
    templates: {
      igButton: DEFAULT_IG_BUTTON,
      igPublicReplies: ["Sent 📩", "Check your DMs ✅", "In your inbox, {name} 🙌"],
      igDm: "{title} 👇\n\n{link}\n\n{site}",
      youtubeKeywordReply: "{title} 👉 {link}",
      aiStyle: "Very short and friendly. One sentence where possible. No emojis.",
      generalMode: "fixed",
      generalReplies: ["Thanks!", "Thank you, {name}!", "Glad you liked it!"],
    },
  },
  {
    id: "teacher",
    label: "Helpful teacher",
    description: "Explains how to use the prompt. Good for tutorials.",
    templates: {
      igButton: DEFAULT_IG_BUTTON,
      igPublicReplies: ["Sent you the {title} 📩 Tip: swap the [brackets] for your own details!", "Check your DMs, {name}. It's all there with tips 👍"],
      igDm: "Hi {name}! Here's the {title} 👇\n\n{link}\n\nOpen it to read it, copy it or download it. Tip: replace anything in [brackets] with your own details.\n🌐 More free resources: {site}",
      youtubeKeywordReply: "Hi {name}! The {title} is here, with the full {kind} to copy:\n{link}\nTip: replace anything in [brackets] with your own details.",
      aiStyle: "Patient and clear, like a teacher. Explain briefly in 2-3 sentences. Use simple words. At most one emoji.",
      generalMode: "ai",
      generalReplies: DEFAULT_TEMPLATES_GENERAL,
    },
  },
  {
    id: "hype",
    label: "High energy",
    description: "Excited, emoji-rich creator voice.",
    templates: {
      igButton: DEFAULT_IG_BUTTON,
      igPublicReplies: ["🚀 Sent! Go check your DMs!", "Boom 💥 it's in your DMs, {name}!", "Done ✅🔥 Enjoy the {title}!"],
      igDm: "Yooo {name} 🔥 here's the {title}!\n\n👉 {link}\n\nOpen it to read and download it.\n🌐 More: {site}",
      youtubeKeywordReply: "🔥 {name}, grab the {title} here 👉 {link}",
      aiStyle: "Energetic and upbeat, 1-2 short sentences, 1-2 emojis.",
      generalMode: "fixed",
      generalReplies: ["🔥🔥 Thanks {name}!", "Let's gooo 🚀 Thanks for watching!", "You're awesome, {name} 🙌"],
    },
  },
];

const MAX_TEMPLATE = 2000;

const OLD_DEFAULT_IG_PUBLIC = [
  "Sent! Check your DMs 📩",
  "Just sent it to your DMs, {name} 🙌",
  "Done! The {title} is in your DMs 📬",
  "Check your inbox, {name}! Sent it over 🚀",
  "It's in your DMs ✅ Enjoy!",
];

/** The default list before it said "{kind}". */
const PROMPT_ONLY_IG_PUBLIC = [
  "Sent! Check your DMs 📩",
  "Just sent it to your DMs, {name} 🙌",
  "Done! The prompt is in your DMs 📬",
  "Check your DMs, {name}! Sent it over 🚀",
  "It's in your DMs ✅ Enjoy!",
];

/** Earlier built-in wording; a saved copy of one is upgraded to the current version. Custom wording is kept. */
const LINK_ONLY_DM = DEFAULT_IG_DM;
/** Built-in DMs that pasted the whole resource. A saved copy of one moves to the link-only version. */
const PASTED_DMS = [
  "Hey {name}! 👋 Here's the {kind} you asked for 👇\n\n{prompt}\n\n📄 Copy it here: {link}\n🌐 More free prompts and resources: {site}",
  "{title} 👇\n\n{prompt}\n\n{link}\n{site}",
  "Hi {name}! Here's the {title} 👇\n\n{prompt}\n\nHow to use it: copy it into ChatGPT, Claude or Gemini and replace anything in [brackets] with your own details.\n\n📄 Easy-copy version: {link}\n🌐 More free prompts and resources: {site}",
  "Yooo {name} 🔥 here's the {title}!\n\n{prompt}\n\n📄 Copy it here: {link}\n🌐 More: {site}",
];
const LEGACY_IG_DMS: Record<string, string> = {
  ["Hey {name}! 👋 Here's the prompt you asked for 👇\n\n{prompt}\n\n📄 Copy it here: {link}\n🌐 More free prompts and videos: {site}"]: "Hey {name}! 👋 Here's the {kind} you asked for 👇\n\n{prompt}\n\n📄 Copy it here: {link}\n🌐 More free prompts and resources: {site}",
  ["Hi {name}! Here's the {title} 👇\n\n{prompt}\n\nHow to use it: copy it into ChatGPT, Claude or Gemini and replace anything in [brackets] with your own details.\n\n📄 Easy-copy version: {link}\n🌐 More free prompts and videos: {site}"]:
    "Hi {name}! Here's the {title} 👇\n\n{prompt}\n\nHow to use it: copy it into ChatGPT, Claude or Gemini and replace anything in [brackets] with your own details.\n\n📄 Easy-copy version: {link}\n🌐 More free prompts and resources: {site}",
  ["Hey {name}! Here's the {title} you asked for 👇\n\n{prompt}\n\n📄 Copy it here: {link}\n🌐 More free prompts and videos: {site}"]: "Hey {name}! 👋 Here's the {kind} you asked for 👇\n\n{prompt}\n\n📄 Copy it here: {link}\n🌐 More free prompts and resources: {site}",
  ["Hey {name}! Here's the {title} you asked for 👇\n\n{prompt}\n\n📄 Copy it here: {link}\n🔗 {video}"]: "Hey {name}! 👋 Here's the {kind} you asked for 👇\n\n{prompt}\n\n📄 Copy it here: {link}\n🌐 More free prompts and resources: {site}",
  ["Hi {name}! Here's the {title} 👇\n\n{prompt}\n\nHow to use it: copy it into ChatGPT, Claude or Gemini and replace anything in [brackets] with your own details.\n\n📄 Easy-copy version: {link}\n▶️ Rewatch the video: {video}"]:
    "Hi {name}! Here's the {title} 👇\n\n{prompt}\n\nHow to use it: copy it into ChatGPT, Claude or Gemini and replace anything in [brackets] with your own details.\n\n📄 Easy-copy version: {link}\n🌐 More free prompts and resources: {site}",
};
const LEGACY_YOUTUBE_REPLIES: Record<string, string> = {
  ["Here you go {name} 👇 You can find the prompt here:\n{link}"]: "Here you go {name} 👇 You can find the {kind} here:\n{link}",
  ["Hi {name}! The {title} is here, with the full prompt to copy:\n{link}\nTip: replace anything in [brackets] with your own details."]: "Hi {name}! The {title} is here, with the full {kind} to copy:\n{link}\nTip: replace anything in [brackets] with your own details.",
  ["Here you go {name} 👇 The {title} is ready to copy on my site:\n{link}"]: "Here you go {name} 👇 You can find the {kind} here:\n{link}",
  ["Here you go {name} 👇 {title}\n\n{prompt}\n\n📄 Copy it here: {link}\n🔗 {video}"]: "Here you go {name} 👇 You can find the {kind} here:\n{link}",
  ["{title} 👇\n\n{prompt}\n\n{link}"]: "{title} 👉 {link}",
  ["Hi {name}! Here's the {title} 👇\n\n{prompt}\n\nTip: replace anything in [brackets] with your own details.\n📄 Easy-copy version: {link}"]: "Hi {name}! The {title} is here, with the full {kind} to copy:\n{link}\nTip: replace anything in [brackets] with your own details.",
  ["🔥 {name}, here's the {title}!\n\n{prompt}\n\n📄 {link}"]: "🔥 {name}, grab the {title} here 👉 {link}",
};

/** Keyword set on a video whose prompt isn't added yet: point them at the page anyway. */
export const COMING_SOON_REPLY = "Thanks {name}! 🙌 The {kind} for this video is coming soon. It'll be here:\n{link}";

/** Used for YouTube when there's no site link to send (SITE_URL / URL not set). */
export const YOUTUBE_PROMPT_FALLBACK = "Here you go {name} 👇 {title}\n\n{prompt}";

function cleanString(v: unknown, fallback: string): string {
  return typeof v === "string" && v.trim() ? v.replace(/\r\n?/g, "\n").slice(0, MAX_TEMPLATE) : fallback;
}

/** Accepts whatever is stored (or posted from the form) and returns a complete, safe template set. */
export function normaliseTemplates(raw: unknown): ReplyTemplates {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof ReplyTemplates, unknown>>;
  const lines = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((x) => x.trim()).filter(Boolean).slice(0, 20).map((x) => x.slice(0, 300)) : [];
  const savedReplies = lines(r.igPublicReplies);
  // The earlier built-in list used {title}, which reads badly with long video titles: upgrade it.
  const replies = [OLD_DEFAULT_IG_PUBLIC, PROMPT_ONLY_IG_PUBLIC].some((old) => JSON.stringify(savedReplies) === JSON.stringify(old))
    ? DEFAULT_TEMPLATES.igPublicReplies
    : savedReplies;
  const general = lines(r.generalReplies);
  const mode = r.generalMode === "ai" || r.generalMode === "off" || r.generalMode === "fixed" ? r.generalMode : DEFAULT_TEMPLATES.generalMode;
  return {
    igPublicReplies: replies.length ? replies : DEFAULT_TEMPLATES.igPublicReplies,
    igDm: (() => {
      const dm = cleanString(r.igDm, DEFAULT_TEMPLATES.igDm);
      const upgraded = LEGACY_IG_DMS[dm] ?? dm;
      return PASTED_DMS.includes(upgraded) ? LINK_ONLY_DM : upgraded;
    })(),
    youtubeKeywordReply: (() => {
      const yt = cleanString(r.youtubeKeywordReply, DEFAULT_TEMPLATES.youtubeKeywordReply);
      return LEGACY_YOUTUBE_REPLIES[yt] ?? yt;
    })(),
    aiStyle: cleanString(r.aiStyle, DEFAULT_TEMPLATES.aiStyle).slice(0, 500),
    generalMode: mode,
    generalReplies: general.length ? general : DEFAULT_TEMPLATES.generalReplies,
    igButton: normaliseButton(r.igButton),
  };
}

export interface TemplateVars {
  name?: string;
  title: string;
  keyword?: string;
  prompt?: string;
  /** "prompt" or "resource"; defaults to "prompt". */
  kind?: "prompt" | "resource";
  link?: string;
  video?: string;
  /** Home page of the site. */
  site?: string;
}

/** Fills placeholders. Lines that depend on a missing link/video/keyword are dropped. */
export function fillTemplate(template: string, vars: TemplateVars): string {
  const values: Record<string, string> = {
    name: vars.name ? (vars.name.startsWith("@") ? vars.name : `@${vars.name}`) : "friend",
    title: vars.title,
    keyword: vars.keyword ?? "",
    prompt: vars.prompt ?? "",
    kind: vars.kind ?? "prompt",
    link: vars.link ?? "",
    video: vars.video && vars.video !== vars.link ? vars.video : "",
    site: vars.site ?? "",
  };
  const optional = ["link", "video", "keyword", "site"];
  return template
    .split("\n")
    .filter((line) => !optional.some((k) => line.includes(`{${k}}`) && !values[k]))
    .join("\n")
    .replace(/\{(name|title|keyword|prompt|kind|link|video|site)\}/g, (_, k: string) => values[k] ?? "")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

/**
 * Fills a delivery template within a character limit. If the prompt makes it too long, the prompt is
 * cut short and the reader is pointed at the full version on the site.
 */
export function renderDelivery(template: string, vars: TemplateVars, limit: number): string {
  const full = fillTemplate(template, vars);
  if (full.length <= limit) return full;
  const marker = "\u0000PROMPT\u0000";
  const shell = fillTemplate(template, { ...vars, prompt: marker });
  const fullLink = vars.link || vars.video;
  const extra = fullLink && !shell.includes(fullLink) ? `\n\n📄 Full ${vars.kind ?? "prompt"} here 👉 ${fullLink}` : "";
  const room = limit - (shell.length - marker.length) - extra.length - 1;
  const cut = `${(vars.prompt ?? "").slice(0, Math.max(0, room)).trimEnd()}…`;
  const out = `${shell.replace(marker, cut)}${extra}`;
  return out.length <= limit ? out : `${out.slice(0, limit - 1)}…`;
}
