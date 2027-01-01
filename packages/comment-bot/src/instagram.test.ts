import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { FB_GRAPH, instagramGraphBase, parseInstagramWebhook, unifiedAuthUrl, verifyMetaSignature } from "./instagram";
import { createOAuthState, verifyOAuthState } from "./oauth-state";

describe("verifyMetaSignature", () => {
  const body = '{"object":"instagram"}';
  const good = "sha256=" + createHmac("sha256", "s3cret").update(body).digest("hex");
  it("accepts a valid signature", () => expect(verifyMetaSignature(body, good, "s3cret")).toBe(true));
  it("rejects a wrong secret, tampered body or missing header", () => {
    expect(verifyMetaSignature(body, good, "other")).toBe(false);
    expect(verifyMetaSignature(body + " ", good, "s3cret")).toBe(false);
    expect(verifyMetaSignature(body, null, "s3cret")).toBe(false);
  });
});

describe("parseInstagramWebhook", () => {
  const payload = {
    object: "instagram",
    entry: [
      {
        id: "IG_ME",
        time: 1_700_000_000,
        changes: [
          { field: "comments", value: { id: "c1", text: "FABLE", from: { id: "u1", username: "ravi" }, media: { id: "m1" } } },
          { field: "comments", value: { id: "c2", text: "Sent! Check your DMs", from: { id: "IG_ME", username: "me" }, media: { id: "m1" }, parent_id: "c1" } },
          { field: "messages", value: {} },
        ],
      },
    ],
  };
  it("returns other people's comments and drops the account's own replies", () => {
    const events = parseInstagramWebhook(payload);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ accountId: "IG_ME", comment: { commentId: "c1", authorName: "ravi", mediaId: "m1", text: "FABLE" } });
  });
  it("ignores non-instagram payloads", () => expect(parseInstagramWebhook({ object: "page" })).toEqual([]));
});

describe("OAuth state", () => {
  it("round-trips and rejects tampering, wrong platform and old states", () => {
    const now = 1_000_000;
    const s = createOAuthState("YOUTUBE", "k", now);
    expect(verifyOAuthState(s, "YOUTUBE", "k", now + 1000)).toBe(true);
    expect(verifyOAuthState(s, "INSTAGRAM", "k", now)).toBe(false);
    expect(verifyOAuthState(s, "YOUTUBE", "other", now)).toBe(false);
    expect(verifyOAuthState(s, "YOUTUBE", "k", now + 16 * 60 * 1000)).toBe(false);
  });
});

describe("Unified login", () => {
  it("uses graph.facebook.com for unified connections and graph.instagram.com otherwise", () => {
    expect(instagramGraphBase("unified")).toBe(FB_GRAPH);
    expect(FB_GRAPH).toMatch(/^https:\/\/graph\.facebook\.com\/v\d+\.0$/);
    expect(instagramGraphBase(undefined)).toMatch(/^https:\/\/graph\.instagram\.com\//);
  });
  it("builds the Facebook Login for Business dialog URL with the configuration id", () => {
    const url = new URL(unifiedAuthUrl({ appId: "123", configId: "cfg9", redirectUri: "https://s/cb", state: "st" }));
    expect(url.hostname).toBe("www.facebook.com");
    expect(url.pathname).toMatch(/\/dialog\/oauth$/);
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ client_id: "123", config_id: "cfg9", redirect_uri: "https://s/cb", state: "st", response_type: "code" });
  });
});

describe("parseInstagramButtonTaps", () => {
  it("reads postbacks and quick replies, passes short words on, ignores echoes and other payloads", async () => {
    const { parseInstagramButtonTaps } = await import("./instagram");
    const taps = parseInstagramButtonTaps({
      object: "instagram",
      entry: [{ id: "acct", messaging: [
        { sender: { id: "u1" }, postback: { payload: "YAOS_GET:c1" } },
        { sender: { id: "u2" }, message: { quick_reply: { payload: "YAOS_CHECK:c2" } } },
        { sender: { id: "acct" }, message: { is_echo: true, quick_reply: { payload: "YAOS_GET:c3" } } },
        { sender: { id: "u3" }, message: { text: "hello" } },
        { sender: { id: "u4" }, postback: { payload: "SOMETHING_ELSE" } },
      ] }],
    });
    expect(taps).toEqual([
      { accountId: "acct", userId: "u1", payload: "YAOS_GET:c1" },
      { accountId: "acct", userId: "u2", payload: "YAOS_CHECK:c2" },
      { accountId: "acct", userId: "u3", payload: "YAOS_TEXT:hello" },
    ]);
  });
});

describe("button taps in other shapes", () => {
  it("reads taps sent as changes, and typed button words", async () => {
    const { parseInstagramButtonTaps, summariseDmWebhook } = await import("./instagram");
    const body = {
      object: "instagram",
      entry: [{ id: "acct", changes: [{ field: "messaging_postbacks", value: { sender: { id: "u1" }, postback: { payload: "YAOS_GET:c1" } } }], messaging: [{ sender: { id: "u2" }, message: { text: "Send me the access" } }] }],
    };
    expect(parseInstagramButtonTaps(body)).toEqual([
      { accountId: "acct", userId: "u2", payload: "YAOS_TEXT:Send me the access" },
      { accountId: "acct", userId: "u1", payload: "YAOS_GET:c1" },
    ]);
    expect(summariseDmWebhook(body)).toBe('instagram: message "Send me the access", button tap');
    expect(summariseDmWebhook({ object: "instagram", entry: [{ id: "acct", changes: [{ field: "comments", value: {} }] }] })).toBeNull();
  });
});
