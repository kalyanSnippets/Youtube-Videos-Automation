import { describe, expect, it } from "vitest";
import { InstagramRateLimitError, isInstagramRateLimit, regainMinutes } from "./instagram";
import { processComment, type ProcessDeps } from "./processor";
import { cooldownMinutes } from "./store";
import { RATE_LIMIT_NOTE } from "./limits";
import type { CommentPatch, CommentRow } from "./store";

describe("Instagram spam limit", () => {
  it("recognises Meta's limit answers", () => {
    expect(isInstagramRateLimit({ status: 400, message: "We limit how often you can post, comment or do other things in a given amount of time" })).toBe(true);
    expect(isInstagramRateLimit({ status: 400, code: 4, message: "Application request limit reached" })).toBe(true);
    expect(isInstagramRateLimit({ status: 400, subcode: 2207051, message: "x" })).toBe(true);
    expect(isInstagramRateLimit({ status: 429 })).toBe(true);
    expect(isInstagramRateLimit({ status: 403, message: "(#4) Application request limit reached" })).toBe(true);
    expect(isInstagramRateLimit({ status: 400, code: 100, message: "Invalid comment id" })).toBe(false);
  });

  it("reads Meta's own wait time from the usage headers", () => {
    const h = new Headers({ "x-business-use-case-usage": JSON.stringify({ "178": [{ type: "instagram", call_count: 100, estimated_time_to_regain_access: 47 }] }) });
    expect(regainMinutes(h)).toBe(47);
    expect(regainMinutes(new Headers())).toBeUndefined();
  });

  it("waits 30 minutes, then longer for repeat hits, up to 6 hours", () => {
    expect([1, 2, 3, 4, 5, 9].map(cooldownMinutes)).toEqual([30, 60, 120, 240, 360, 360]);
  });

  it("pauses and keeps the comment queued instead of failing it", async () => {
    const row = { commentId: "c1", status: "PROCESSING", attempts: 1, privateReply: null, publicReply: null } as unknown as CommentRow;
    let paused = 0;
    const deps: ProcessDeps = {
      store: {
        claim: async () => ({ ...row }),
        update: async (_p: string, _id: string, patch: CommentPatch) => void Object.assign(row, patch),
        settledIds: async () => new Set(),
        alreadyDelivered: async () => false,
        retryable: async () => [],
      },
      library: { about: "", warnings: [], entries: [{ keyword: "FABLE", keywords: ["FABLE"], title: "Fable", message: "PROMPT" }] },
      llm: null,
      onRateLimit: async () => {
        paused++;
        return new Date("2026-12-30T10:00:00Z");
      },
      senders: {
        privateReply: async () => {
          throw new InstagramRateLimitError("Instagram private reply failed (400): We limit how often you can post");
        },
        publicReply: async () => undefined,
      },
    };
    expect(await processComment(deps, { platform: "INSTAGRAM", commentId: "c1", text: "FABLE", authorId: "u1", mediaId: "m1" })).toBe("FAILED");
    expect(paused).toBe(1);
    expect(row.error?.startsWith(RATE_LIMIT_NOTE)).toBe(true);
    expect(row.error).toMatch(/3:30 pm/i);
  });
});
