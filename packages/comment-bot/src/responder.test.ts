import { describe, expect, it } from "vitest";
import type { LLM } from "./llm";
import { buildInstagramDM, INSTAGRAM_DM_LIMIT, parseAIDecision, planReply, sanitiseAIReply } from "./responder";
import { DEFAULT_TEMPLATES } from "./templates";
import type { IncomingComment, PromptLibrary } from "./types";

const library: PromptLibrary = {
  about: "AI tutorials channel.",
  warnings: [],
  entries: [{ keyword: "FABLE", keywords: ["FABLE"], title: "Fable prompts", link: "https://ex.com/f", message: "Do the thing.", url: "https://site.example/r/fable" }],
  siteUrl: "https://site.example",
};

function fakeLLM(response: object | string): LLM & { calls: number } {
  const llm = {
    name: "fake",
    calls: 0,
    async complete() {
      llm.calls++;
      return typeof response === "string" ? response : JSON.stringify(response);
    },
  };
  return llm;
}

const ig = (text: string, extra: Partial<IncomingComment> = {}): IncomingComment => ({ platform: "INSTAGRAM", commentId: "c1", text, authorName: "ravi", ...extra });
const yt = (text: string): IncomingComment => ({ platform: "YOUTUBE", commentId: "y1", text, authorName: "@ravi" });

describe("planReply", () => {
  it("Instagram keyword: DM with the link to the resource plus a public note, no AI call", async () => {
    const llm = fakeLLM({ action: "reply", reply: "x" });
    const plan = await planReply({ comment: ig("FABLE"), library, llm, pick: () => 0 });
    expect(plan.action).toBe("KEYWORD");
    expect(plan.privateReply).toBe(
      "Hey @ravi! 👋 Here's the prompt you asked for 👇\n\nhttps://site.example/r/fable\n\nOpen the link to read it and download it.\n🌐 More free resources: https://site.example",
    );
    expect(plan.privateReply).not.toContain("Do the thing.");
    expect(plan.publicReply).toBe("Sent! Check your DMs 📩");
    expect(llm.calls).toBe(0);
  });

  it("YouTube keyword: a short public reply with the link to the prompt's page", async () => {
    const plan = await planReply({ comment: yt("fable!"), library, llm: null });
    expect(plan.action).toBe("KEYWORD");
    expect(plan.privateReply).toBeUndefined();
    expect(plan.publicReply).toBe("Here you go @ravi 👇 You can find the prompt here:\nhttps://site.example/r/fable");
    expect(plan.publicReply).not.toContain("Do the thing.");
  });

  it("YouTube keyword without a site address falls back to posting the prompt", async () => {
    const noUrl = { ...library, entries: [{ ...library.entries[0]!, url: undefined }] };
    const plan = await planReply({ comment: yt("FABLE"), library: noUrl, llm: null });
    expect(plan.publicReply).toContain("Do the thing.");
  });

  it("Instagram keyword: the DM has the link, not the pasted prompt", async () => {
    const plan = await planReply({ comment: ig("FABLE"), library, llm: null, pick: () => 0 });
    expect(plan.privateReply).toContain("https://site.example/r/fable");
    expect(plan.privateReply).not.toContain("Do the thing.");
    expect(plan.privateReply).toContain("https://site.example/r/fable");
    expect(plan.publicReply).toBe("Sent! Check your DMs 📩");
  });

  it("keyword plus a question: answers and delivers", async () => {
    const plan = await planReply({ comment: ig("FABLE does it work on windows?"), library, llm: fakeLLM({ action: "reply", reply: "Yes, works on Windows too!" }), pick: () => 0 });
    expect(plan.action).toBe("KEYWORD_AND_ANSWER");
    expect(plan.publicReply).toBe("Yes, works on Windows too!\n\nSent! Check your DMs 📩");
    expect(plan.privateReply).toContain("https://site.example/r/fable");
    expect(plan.privateReply).not.toContain("Do the thing.");
  });

  it("plain question: AI answer only", async () => {
    const plan = await planReply({ comment: yt("what mic do you use?"), library, llm: fakeLLM({ action: "reply", reply: "A Shure MV7!" }) });
    expect(plan).toEqual({ action: "AI_ANSWER", publicReply: "A Shure MV7!" });
  });

  it("AI can route a request to a library keyword", async () => {
    const plan = await planReply({ comment: ig("can I get the prompts from this reel"), library, llm: fakeLLM({ action: "reply", reply: "Of course!", keyword: "fable" }), pick: () => 0 });
    expect(plan.matchedKeyword).toBe("FABLE");
    expect(plan.privateReply).toContain("https://site.example/r/fable");
    expect(plan.privateReply).not.toContain("Do the thing.");
  });

  it("AI skip is respected", async () => {
    const plan = await planReply({ comment: yt("check my channel!!! sub4sub"), library, llm: fakeLLM({ action: "skip", reason: "self promo" }) });
    expect(plan.action).toBe("NONE");
    expect(plan.skipReason).toMatch(/self promo/);
  });

  it("by default a general comment gets 'Thank you so much, @name!'", async () => {
    const plan = await planReply({ comment: yt("nice content"), library, llm: null, pick: () => 0 });
    expect(plan).toEqual({ action: "GENERAL", publicReply: "Thank you so much, @ravi! 🙌" });
  });

  it("a keyword whose prompt isn't added yet still gets the page link", async () => {
    const soon = { ...library, entries: [{ keyword: "GAME", keywords: ["GAME"], title: "Game", message: "", url: "https://site.example/v/game", comingSoon: true }] };
    const plan = await planReply({ comment: yt("Game"), library: soon, llm: null });
    expect(plan.action).toBe("KEYWORD");
    expect(plan.matchedKeyword).toBe("GAME");
    expect(plan.publicReply).toContain("https://site.example/v/game");
    expect(plan.privateReply).toBeUndefined();
  });

  it("without an AI key and with AI thank-yous chosen, general comments are skipped with a reason", async () => {
    const aiMode = { ...library, templates: { ...DEFAULT_TEMPLATES, generalMode: "ai" as const } };
    const plan = await planReply({ comment: yt("great video"), library: aiMode, llm: null });
    expect(plan.action).toBe("NONE");
    expect(plan.skipReason).toMatch(/GEMINI_API_KEY/);
  });

  it("garbage AI output is skipped, not posted", async () => {
    const plan = await planReply({ comment: yt("nice"), library, llm: fakeLLM("Sure! Here's a reply") });
    expect(plan.action).toBe("NONE");
  });
});

describe("safety helpers", () => {
  it("strips links and blocks leaked-instruction replies", () => {
    expect(sanitiseAIReply("Check https://evil.example now")).toBe("Check  now");
    expect(sanitiseAIReply("As an AI language model I can't")).toBeNull();
  });
  it("parses JSON wrapped in code fences", () => {
    expect(parseAIDecision('```json\n{"action":"reply","reply":"hi"}\n```')).toMatchObject({ action: "reply", reply: "hi" });
  });
  it("without a link (no site address), the DM carries the prompt itself, inside Instagram's limit", () => {
    const dm = buildInstagramDM({ keyword: "X", keywords: ["X"], title: "Big", message: "a".repeat(5000) }, "ravi");
    expect(dm.length).toBeLessThanOrEqual(INSTAGRAM_DM_LIMIT);
    expect(dm).toContain("aaaa");
    expect(dm).toContain("…");
  });
  it("a long prompt with a link: the DM is just the link", () => {
    const dm = buildInstagramDM({ keyword: "X", keywords: ["X"], title: "Big", message: "a".repeat(5000), url: "https://site.example/r/big" }, "ravi");
    expect(dm).toContain("https://site.example/r/big");
    expect(dm).not.toContain("aaaa");
  });
  it("an uploaded document: the DM links to its page (view and download there), not the pasted text", () => {
    const dm = buildInstagramDM(
      {
        keyword: "GAME",
        keywords: ["GAME"],
        title: "Game prompt",
        message: "SECRET PROMPT TEXT",
        url: "https://site.example/v/game",
        file: { name: "Game prompt.docx", url: "https://site.example/v/game/file" },
      },
      "kavya",
    );
    expect(dm).toContain("Hey @kavya!");
    expect(dm).toContain("https://site.example/v/game");
    expect(dm).not.toContain("SECRET PROMPT TEXT");
  });
});

describe("posts that send to every comment or emoji-only comments", () => {
  const lib = (sendTo: "all" | "emoji"): PromptLibrary => ({
    about: "",
    warnings: [],
    siteUrl: "https://site.example",
    entries: [
      { keyword: sendTo === "all" ? "ANY COMMENT" : "ANY EMOJI", keywords: [], title: "Skydive guide", message: "Steps.", url: "https://site.example/v/sky", mediaIds: ["m1"], sendTo, kind: "resource" },
    ],
  });
  it("emoji-only: an emoji comment gets the DM link, with no AI call", async () => {
    const llm = fakeLLM({ action: "skip" });
    const plan = await planReply({ comment: ig("🔥🔥", { mediaId: "m1" }), library: lib("emoji"), llm, pick: () => 0 });
    expect(plan.action).toBe("KEYWORD");
    expect(plan.privateReply).toContain("https://site.example/v/sky");
    expect(plan.publicReply).toContain("DM");
    expect(llm.calls).toBe(0);
  });
  it("emoji-only: a text comment does not get it", async () => {
    const plan = await planReply({ comment: ig("great video", { mediaId: "m1" }), library: lib("emoji"), llm: fakeLLM({ action: "reply", reply: "Thanks!" }), pick: () => 0 });
    expect(plan.privateReply).toBeUndefined();
  });
  it("every comment: any text gets it, but only on that post", async () => {
    const on = await planReply({ comment: ig("nice", { mediaId: "m1" }), library: lib("all"), llm: null, pick: () => 0 });
    expect(on.privateReply).toContain("https://site.example/v/sky");
    const other = await planReply({ comment: ig("nice", { mediaId: "m2" }), library: lib("all"), llm: fakeLLM({ action: "skip", reason: "x" }), pick: () => 0 });
    expect(other.privateReply).toBeUndefined();
  });
  it("every comment: a question is answered and the resource still sent", async () => {
    const plan = await planReply({ comment: ig("🔥 does this work on Mac?", { mediaId: "m1" }), library: lib("all"), llm: fakeLLM({ action: "reply", reply: "Yes, it works on Mac." }), pick: () => 0 });
    expect(plan.action).toBe("KEYWORD_AND_ANSWER");
    expect(plan.publicReply).toContain("Yes, it works on Mac.");
    expect(plan.privateReply).toContain("https://site.example/v/sky");
  });
  it("YouTube: replies under the comment with the link", async () => {
    const plan = await planReply({ comment: { ...yt("😍"), mediaId: "m1" }, library: lib("emoji"), llm: null, pick: () => 0 });
    expect(plan.publicReply).toContain("https://site.example/v/sky");
  });
  it("the AI is never told about the no-keyword entries", async () => {
    const { buildSystemPrompt } = await import("./responder");
    expect(buildSystemPrompt("INSTAGRAM", lib("all"))).not.toContain("ANY COMMENT");
  });
});
