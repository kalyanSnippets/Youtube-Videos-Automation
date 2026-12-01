import { NextResponse } from "next/server";
import { failStaleProcessing, refreshInstagramTokenIfNeeded, retryInstagramFailures, runYouTubePoll } from "@yaos/comment-bot";
import { isAuthorised, notAuthorised } from "@/lib/comment-bot";
import { COMMENT_RUN } from "@/lib/hosting";

export const dynamic = "force-dynamic";

/**
 * Called every minute by netlify/functions/comment-bot-tick.mts (Netlify) or deploy/hostinger/jobs.sh (VPS). Polls YouTube (no webhooks
 * there), retries failed Instagram replies and keeps the Instagram token fresh.
 * You can also open /api/comment-bot/run while signed in to run it by hand.
 */
async function run(request: Request) {
  if (!(await isAuthorised(request))) return notAuthorised();
  const settle = async <T,>(fn: () => Promise<T>) => {
    try {
      return await fn();
    } catch (error) {
      return { error: (error as Error).message };
    }
  };
  // On Netlify (10s per request) only a few replies per minute; on our own server many more.
  const stale = await settle(() => failStaleProcessing());
  const youtube = await settle(() => runYouTubePoll({ timeBudgetMs: COMMENT_RUN.timeBudgetMs, maxComments: COMMENT_RUN.maxComments }));
  const instagramRetries = await settle(() => retryInstagramFailures(COMMENT_RUN.instagramRetries));
  const instagramToken = await settle(() => refreshInstagramTokenIfNeeded());
  const result = { at: new Date().toISOString(), stale, youtube, instagramRetries, instagramToken };
  console.log("[comment-bot] run", JSON.stringify(result));
  return NextResponse.json(result);
}

export const GET = run;
export const POST = run;
