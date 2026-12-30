import { afterEach, describe, expect, it, vi } from "vitest";
import { configureInstagramGate, igFetch, InstagramRateLimitError, isInstagramRateLimit, parseUsageHeaders, usagePercent } from "./ig-gate";
import { processComment, type ProcessDeps } from "./processor";
import { paceFor } from "./runner";
import { cooldownMinutes, type CommentPatch, type CommentRow } from "./store";

afterEach(() => {
  configureInstagramGate(null);
  vi.unstubAllGlobals();
});

describe("Meta's request limit", () => {
  it("recognises the limit answers (codes 4, 17, 613, 80002 and the spam message)", () => {
    expect(isInstagramRateLimit({ status: 403, code: 4, message: "(#4) Application request limit reached" })).toBe(true);
    expect(isInstagramRateLimit({ status: 400, code: 17 })).toBe(true);
    expect(isInstagramRateLimit({ status: 400, code: 613 })).toBe(true);
    expect(isInstagramRateLimit({ status: 400, code: 80002 })).toBe(true);
    expect(isInstagramRateLimit({ status: 400, message: "We limit how often you can post, comment or do other things" })).toBe(true);
    expect(isInstagramRateLimit({ status: 400, code: 100, message: "Invalid comment id" })).toBe(false);
  });

  it("reads X-App-Usage and X-Business-Use-Case-Usage", () => {
    const h = new Headers({
      "x-app-usage": JSON.stringify({ call_count: 28, total_time: 12, total_cputime: 9 }),
      "x-business-use-case-usage": JSON.stringify({ "1784": [{ type: "instagram", call_count: 81, total_cputime: 30, total_time: 40, estimated_time_to_regain_access: 0 }] }),
    });
    const u = parseUsageHeaders(h)!;
    expect([u.callCount, u.cpuTime, u.totalTime, u.regainMinutes]).toEqual([81, 30, 40, undefined]);
    expect(usagePercent(u)).toBe(81);
    expect(parseUsageHeaders(new Headers({ "x-business-use-case-usage": JSON.stringify({ a: [{ call_count: 100, estimated_time_to_regain_access: 47 }] }) }))?.regainMinutes).toBe(47);
    expect(parseUsageHeaders(new Headers())).toBeNull();
  });

  it("igFetch: refuses every call while paused, and pauses on a limit answer with Meta's wait time", async () => {
    const calls: string[] = [];
    let paused: Date | null = null;
    const limits: (number | undefined)[] = [];
    configureInstagramGate({
      pausedUntil: async () => paused,
      onLimit: async (m) => {
        limits.push(m);
        paused = new Date(Date.now() + (m ?? 60) * 60_000);
        return paused;
      },
      onUsage: () => undefined,
    });
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(url);
      return new Response(JSON.stringify({ error: { message: "(#4) Application request limit reached", code: 4 } }), {
        status: 403,
        headers: { "x-business-use-case-usage": JSON.stringify({ x: [{ call_count: 100, estimated_time_to_regain_access: 38 }] }) },
      });
    });
    await expect(igFetch("https://graph.instagram.com/v24.0/1/messages")).rejects.toBeInstanceOf(InstagramRateLimitError);
    expect(limits).toEqual([38]);
    // Paused now: reads and writes both stop before reaching Meta.
    const second = await igFetch("https://graph.instagram.com/v24.0/2?fields=caption").catch((e: InstagramRateLimitError) => e);
    expect((second as InstagramRateLimitError).alreadyPaused).toBe(true);
    expect(calls).toHaveLength(1);
  });

  it("waits 60 minutes when Meta doesn't say, longer for repeat hits, up to 6 hours", () => {
    expect([1, 2, 3, 4, 9].map(cooldownMinutes)).toEqual([60, 120, 240, 360, 360]);
  });

  it("paces replies by Meta's usage numbers", () => {
    expect(paceFor(null)).toMatchObject({ perRun: 2 });
    expect(paceFor(60)).toMatchObject({ perRun: 1, everyMinutes: 1 });
    expect(paceFor(80)).toMatchObject({ perRun: 1, everyMinutes: 5 });
    expect(paceFor(97)).toMatchObject({ perRun: 0 });
  });

  it("a comment that hits the limit goes back in the queue, not to failed, and its DM is never sent twice", async () => {
    const row = { commentId: "c1", status: "PROCESSING", attempts: 2, privateReply: null, publicReply: null } as unknown as CommentRow;
    let paused = 0;
    let dms = 0;
    let fail = true;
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
        return new Date();
      },
      senders: {
        privateReply: async () => {
          dms++;
        },
        publicReply: async () => {
          if (fail) throw new InstagramRateLimitError("Instagram request failed (403): (#4) Application request limit reached");
        },
      },
    };
    const comment = { platform: "INSTAGRAM" as const, commentId: "c1", text: "FABLE", authorId: "u1", mediaId: "m1" };
    expect(await processComment(deps, comment)).toBe("QUEUED");
    expect([row.status, row.error, row.attempts, paused]).toEqual(["QUEUED", null, 0, 1]);
    expect(row.privateReply).toBeTruthy(); // the DM went out before the limit hit
    fail = false;
    expect(await processComment(deps, comment)).toBe("REPLIED");
    expect(dms).toBe(1); // not sent again
  });
});
