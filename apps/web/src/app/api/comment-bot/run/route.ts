import { NextResponse } from "next/server";
import { drainInstagramQueue, failStaleProcessing, refreshInstagramTokenIfNeeded, runYouTubePoll } from "@yaos/comment-bot";
import { isAuthorised, notAuthorised } from "@/lib/comment-bot";
import { COMMENT_RUN } from "@/lib/hosting";
import { heartbeat, recordEvent } from "@/lib/events";
import { onNetlify } from "@/lib/hosting";
import { runDuePackages } from "@/lib/packages/pipeline";
import { runDueThumbnailJobs } from "@/lib/thumbnail-studio";
import { maybeScanDrive } from "@/lib/drive-videos";

export const dynamic = "force-dynamic";

/**
 * Called every minute by netlify/functions/comment-bot-tick.mts (Netlify) or deploy/hostinger/jobs.sh (VPS). Polls YouTube (no webhooks
 * there), sends queued Instagram replies slowly and keeps the Instagram token fresh.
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
  // Instagram replies waiting in the queue: a few a minute at most, none while Meta has us paused.
  const instagramRetries = await settle(() => drainInstagramQueue({ timeBudgetMs: COMMENT_RUN.timeBudgetMs }));
  const instagramToken = await settle(() => refreshInstagramTokenIfNeeded());
  // Upload Packages that are mid-way carry on (VPS only: the steps need the video file on this server).
  const packages = onNetlify ? { skipped: "netlify" } : await settle(() => runDuePackages());
  // Thumbnail Studio jobs that are mid-way carry on (VPS only, like packages).
  const thumbnails = onNetlify ? { skipped: "netlify" } : await settle(() => runDueThumbnailJobs());
  // The Google Drive folder of finished videos: read every 12 hours (does nothing in between).
  const driveVideos = await settle(() => maybeScanDrive());
  const result = { at: new Date().toISOString(), stale, youtube, instagramRetries, instagramToken, packages, thumbnails, driveVideos };
  console.log("[comment-bot] run", JSON.stringify(result));
  const errors = [youtube, instagramRetries, instagramToken].map((r) => (r as { error?: string }).error).filter(Boolean) as string[];
  const processed = (youtube as { processed?: Record<string, number> }).processed ?? {};
  const replied = processed.REPLIED ?? 0;
  await heartbeat("comment-bot", errors.length === 0, errors[0] ?? (replied ? `Replied to ${replied} comment${replied === 1 ? "" : "s"}` : "Checked, nothing new"), result);
  if (errors.length) await recordEvent("comment-bot", `Comment bot problem: ${errors[0]}`, { level: "error" });
  return NextResponse.json(result);
}

export const GET = run;
export const POST = run;
