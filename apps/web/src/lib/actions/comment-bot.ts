"use server";

import { revalidatePath } from "next/cache";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { drainInstagramQueue, mergeInstagramMeta, resetInstagramLimitCache, clearPromptLibraryCache, loadPromptLibrary, normaliseTemplates, planReply, processStoredComment, queueStoredComments, getConnection, instagramAuth, resetFailedComments, resolveLLM, type Platform, type ProcessNowResult, type ReplyPlan } from "@yaos/comment-bot";
import { requireAdmin } from "@/lib/admin";

export interface TestReplyState {
  error?: string;
  plan?: ReplyPlan;
  platform?: Platform;
}

/** Preview what the bot would post for a comment. Posts nothing. Owner only, so strangers can't spend AI credits. */
export async function testReply(_prev: TestReplyState, form: FormData): Promise<TestReplyState> {
  try {
    await requireAdmin();
  } catch {
    return { error: "You've been signed out. Reload the page and sign in again." };
  }
  const text = String(form.get("comment") ?? "").trim();
  const platform = (form.get("platform") === "YOUTUBE" ? "YOUTUBE" : "INSTAGRAM") as Platform;
  if (!text) return { error: "Type a comment to test." };
  try {
    const library = await loadPromptLibrary({ force: true });
    const plan = await planReply({
      comment: { platform, commentId: "preview", text, authorName: "viewer" },
      library,
      llm: resolveLLM(),
      media: { title: String(form.get("title") ?? "") || undefined },
    });
    return { plan, platform };
  } catch (error) {
    console.error("[comment-bot] action failed", error);
    return { error: (error as Error).message };
  }
}

/** "Retry failed" button: failed comments get picked up again by the next run (about a minute). */
export async function retryFailedComments(): Promise<void> {
  await requireAdmin();
  await resetFailedComments();
  revalidatePath("/comment-bot");
}

/**
 * Process one stored comment right now (used by the progress bar on the Comment Bot page, which
 * calls this once per comment so each result can be shown as it happens).
 */
export async function processCommentNow(id: string): Promise<ProcessNowResult> {
  try {
    await requireAdmin();
    return await processStoredComment(id);
  } catch (error) {
    return { outcome: "FAILED", error: (error as Error).message };
  }
}

/**
 * "Send all" for Instagram: the comments go in the queue on the server, and the minute tick sends them
 * one at a time at a pace Meta allows (never a burst from the browser). Returns how many were queued.
 */
export async function queueCommentsNow(ids: string[]): Promise<{ queued: number; error?: string }> {
  try {
    await requireAdmin();
    const queued = await queueStoredComments(ids.slice(0, 500));
    revalidatePath("/comment-bot");
    return { queued };
  } catch (error) {
    return { queued: 0, error: (error as Error).message };
  }
}

/** "Check again": look for the Facebook Page linked to Instagram right now (no reconnect needed). */
export async function recheckInstagramPage(): Promise<void> {
  await requireAdmin();
  const conn = await getConnection("INSTAGRAM");
  if (conn?.accessToken) await instagramAuth(conn, true);
  revalidatePath("/comment-bot");
}

/**
 * "Send now" on Activity: ends the Instagram pause early and starts sending the queue straight away,
 * at the normal pace and hourly cap. If Instagram still refuses, it simply pauses again.
 */
export async function sendQueuedInstagramNow(): Promise<void> {
  await requireAdmin();
  // Ending the pause "now" (not clearing it) also makes old usage readings count as stale.
  await mergeInstagramMeta({ rateLimitedUntil: new Date().toISOString() });
  resetInstagramLimitCache();
  await drainInstagramQueue({ timeBudgetMs: 45_000 }).catch((e) => console.error("[comment-bot] send now failed", e));
  revalidatePath("/comment-bot");
}

export interface TemplatesFormState {
  error?: string;
  saved?: boolean;
}

/** Saves the reply wording from the "Reply messages" page. */
export async function saveTemplates(_prev: TemplatesFormState, form: FormData): Promise<TemplatesFormState> {
  try {
    await requireAdmin();
    const templates = normaliseTemplates({
      igPublicReplies: String(form.get("igPublicReplies") ?? "").split("\n"),
      igDm: String(form.get("igDm") ?? ""),
      youtubeKeywordReply: String(form.get("youtubeKeywordReply") ?? ""),
      aiStyle: String(form.get("aiStyle") ?? ""),
      generalMode: String(form.get("generalMode") ?? "ai"),
      generalReplies: String(form.get("generalReplies") ?? "").split("\n"),
      igButton: {
        enabled: form.get("igButtonEnabled") === "on",
        followGate: form.get("igFollowGate") === "on",
        opener: String(form.get("igOpener") ?? ""),
        buttonLabel: String(form.get("igButtonLabel") ?? ""),
        followAsk: String(form.get("igFollowAsk") ?? ""),
        followedLabel: String(form.get("igFollowedLabel") ?? ""),
        profileLabel: String(form.get("igProfileLabel") ?? ""),
        linkText: String(form.get("igLinkText") ?? ""),
        linkLabel: String(form.get("igLinkLabel") ?? ""),
      },
    });
    if (!templates.igDm.includes("{prompt}")) {
      return { error: "The Instagram DM must contain {prompt}, or viewers won't get the prompt." };
    }
    if (!templates.youtubeKeywordReply.includes("{link}") && !templates.youtubeKeywordReply.includes("{prompt}")) {
      return { error: "The YouTube reply must contain {link} (the prompt's page) or {prompt}, or viewers won't get the prompt." };
    }
    await ensureSchemaPatches();
    await db
      .insert(schema.siteSettings)
      .values({ id: 1, botTemplates: templates as unknown as Record<string, unknown> })
      .onConflictDoUpdate({ target: schema.siteSettings.id, set: { botTemplates: templates as unknown as Record<string, unknown>, updatedAt: new Date() } });
    clearPromptLibraryCache();
    revalidatePath("/comment-bot");
    return { saved: true };
  } catch (error) {
    console.error("[comment-bot] action failed", error);
    return { error: (error as Error).message };
  }
}
