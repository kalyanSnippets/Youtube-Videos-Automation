import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, Circle, ExternalLink, Loader2, XCircle } from "lucide-react";
import { getPackage, packageImages } from "@/lib/packages/core";
import { STATUS_LABEL, WORKING } from "@/lib/packages/pipeline";
import { instagramConnected, youtubeConnected } from "@/lib/packages/platforms";
import { deleteAction } from "@/lib/actions/upload-package";
import { AutoRefresh } from "@/components/auto-refresh";
import { ConfirmForm } from "@/components/confirm-form";
import { cn, indiaTime } from "@/lib/utils";
import { StatusBadge } from "../status-badge";
import { ApproveBar, ImagesSection, InstagramSection, PostInstagramButton, ResourcesSection, RetryButton, ReviewChips, YouTubeSection } from "./package-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Upload package" };

const FLOW = ["upload", "transcribing", "analysing", "writing", "thumbnails", "ready"] as const;
const FLOW_LABEL: Record<(typeof FLOW)[number], string> = {
  upload: "Video received",
  transcribing: "Transcript (ElevenLabs)",
  analysing: "Hermes watches the video",
  writing: "Title, description, tags, caption, resources (each must score 90+)",
  thumbnails: "Thumbnails and covers (must score 90+)",
  ready: "Ready for your OK (nothing is uploaded until you approve)",
};

function flowIndex(status: string): number {
  if (status === "waiting_file" || status === "downloading" || status === "queued") return 0;
  if (status === "reviewing" || status === "review") return FLOW.indexOf("writing");
  if (status === "drafting") return FLOW.indexOf("ready");
  const i = FLOW.indexOf(status as (typeof FLOW)[number]);
  return i === -1 ? FLOW.length : i;
}

function clock(sec: number) {
  const s = Math.round(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default async function PackagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const row = await getPackage(id);
  if (!row) notFound();
  const [images, ytOn, igOn] = await Promise.all([packageImages(id), youtubeConnected(), instagramConnected()]);
  const working = (WORKING as readonly string[]).includes(row.status) || row.status === "waiting_file";
  const redoing = Boolean(row.lockedUntil && row.lockedUntil > new Date() && !working);
  const done = row.status === "ready" || row.status === "published" || (row.status === "failed" && row.content);
  const failedAt = row.status === "failed" ? [...row.log].reverse().find((l) => l.ok === false)?.step : null;
  const step = flowIndex(row.status === "failed" ? (failedAt ?? "queued") : row.status);
  const pics = images.filter((i) => i.kind !== "frame");
  const log = [...row.log].reverse();

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-5xl">
      {(working || redoing) && <AutoRefresh intervalMs={5000} />}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link href="/packages" className="text-sm text-text-dim hover:text-text">← Upload Packages</Link>
          <h1 className="mt-2 text-xl font-semibold break-words">{row.title}</h1>
          <p className="mt-1 text-sm text-text-dim">
            {row.format === "short" ? "Short / Reel" : row.format === "long" ? "Long video" : "Video"}
            {row.durationSec ? ` · ${clock(row.durationSec)}` : ""} · {row.platforms.map((p) => (p === "youtube" ? "YouTube" : "Instagram")).join(" + ") || "platforms decided after upload"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={row.status} label={STATUS_LABEL[row.status] ?? row.status} />
          {row.status !== "publishing" && <ConfirmForm action={deleteAction} fields={{ id }} confirm="Delete this package and its video file? (Anything already on YouTube or Instagram stays there.)" />}
        </div>
      </div>

      {row.status === "failed" && (
        <div className="panel border-status-danger/40 p-5 space-y-3">
          <p className="font-medium text-status-danger">It stopped</p>
          <p className="text-sm">{row.error}</p>
          <RetryButton id={id} />
        </div>
      )}

      {!done && (
        <section className="panel p-5">
          <ol className="space-y-3">
            {FLOW.map((s, i) => {
              const state = i < step ? "done" : i === step ? (row.status === "failed" ? "failed" : "now") : "todo";
              return (
                <li key={s} className="flex items-center gap-3 text-sm">
                  {state === "done" ? (
                    <CheckCircle2 size={18} className="text-status-success" />
                  ) : state === "now" ? (
                    <Loader2 size={18} className="animate-spin text-accent-cyan" />
                  ) : state === "failed" ? (
                    <XCircle size={18} className="text-status-danger" />
                  ) : (
                    <Circle size={18} className="text-text-faint" />
                  )}
                  <span className={cn(state === "todo" && "text-text-faint", state === "now" && "font-medium")}>
                    {FLOW_LABEL[s]}
                    {s === "upload" && row.status === "waiting_file" && row.sizeBytes ? ` (${Math.round((row.receivedBytes / row.sizeBytes) * 100)}% uploaded)` : ""}
                    {s === "upload" && row.status === "downloading" ? ` (from Drive: ${Math.round(row.receivedBytes / 1e6)} MB so far)` : ""}
                  </span>
                </li>
              );
            })}
          </ol>
          {row.status === "waiting_file" && row.source === "upload" && (
            <p className="mt-4 text-xs text-text-dim">If the upload page was closed before it finished, delete this and upload again.</p>
          )}
          {log[0] && <p className="mt-4 text-xs text-text-dim">Latest: {log[0].message}</p>}
        </section>
      )}

      {done && row.content && (
        <>
          <ApproveBar
            id={id}
            status={row.status}
            platforms={row.platforms}
            youtubeConnected={ytOn}
            instagramConnected={igOn}
            hasDraft={Boolean(row.youtubeVideoId)}
            needsYou={Object.entries(row.reviews).filter(([, r]) => r && (r.verdict === "needs_you" || r.score < 90)).map(([k]) => k)}
            redoing={redoing}
            draftMode={row.publishMode === "draft"}
          />

          {row.status === "published" && (
            <section className="panel p-5 space-y-2">
              <p className="font-medium text-status-success">{row.publishMode ? "Saved as drafts" : "Published"}</p>
              {row.youtubeVideoId && (
                <a className="flex items-center gap-1.5 text-sm text-accent-cyan hover:underline" href={`https://youtu.be/${row.youtubeVideoId}`} target="_blank" rel="noopener">
                  YouTube ({row.youtubePrivacy}) <ExternalLink size={13} />
                </a>
              )}
              {row.youtubeVideoId && row.youtubePrivacy === "private" && row.publishMode && (
                <p className="text-xs text-text-dim">
                  It&apos;s a Private draft on YouTube with the title, description and tags filled in. When you&apos;re ready, open it in{" "}
                  <a className="text-accent-cyan hover:underline" href={`https://studio.youtube.com/video/${row.youtubeVideoId}/edit`} target="_blank" rel="noopener">
                    YouTube Studio
                  </a>{" "}
                  and set it to Public (or schedule it there).
                </p>
              )}
              {row.youtubeVideoId && row.youtubePrivacy === "private" && !row.publishMode && (
                <p className="text-xs text-text-dim">
                  YouTube kept it private. Apps that Google hasn&apos;t audited yet can only upload private videos: open it in{" "}
                  <a className="text-accent-cyan hover:underline" href={`https://studio.youtube.com/video/${row.youtubeVideoId}/edit`} target="_blank" rel="noopener">
                    YouTube Studio
                  </a>{" "}
                  and set it to Public (everything else is already filled in).
                </p>
              )}
              {row.instagramPermalink && (
                <a className="flex items-center gap-1.5 text-sm text-accent-cyan hover:underline" href={row.instagramPermalink} target="_blank" rel="noopener">
                  Instagram Reel <ExternalLink size={13} />
                </a>
              )}
              {row.publishMode === "draft" && !row.instagramMediaId && row.platforms.includes("instagram") && (
                <div className="space-y-2 border-t border-border pt-3">
                  <p className="text-sm">The Instagram Reel is waiting. Press when you want it live (cover, caption and hashtags are ready below).</p>
                  <PostInstagramButton id={id} connected={igOn} />
                </div>
              )}
              {row.plannedPostId && <p className="text-xs text-text-dim">The resource is saved: the comment bot turns on for this video within the hour, and it shows on aiwithkalyan.com.</p>}
            </section>
          )}

          <ReviewChips reviews={row.reviews} />

          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="space-y-6 min-w-0">
              <ImagesSection
                id={id}
                editable={row.status === "ready" || row.status === "failed"}
                instagram={row.platforms.includes("instagram")}
                images={pics.map((p) => ({ id: p.id, kind: p.kind as "thumbnail" | "cover", chosen: p.chosen, score: p.review?.score ?? null, notes: p.review?.notes ?? [], text: p.prompt?.split("\n")[0] ?? "" }))}
                review={row.reviews.thumbnails}
              />
              <YouTubeSection id={id} editable={row.status === "ready" || row.status === "failed"} content={row.content.youtube} review={row.reviews.youtube} short={row.format === "short"} />
              <InstagramSection id={id} editable={row.status === "ready" || row.status === "failed"} content={row.content.instagram} review={row.reviews.instagram} />
              <ResourcesSection id={id} editable={row.status === "ready" || row.status === "failed"} resources={row.content.resources} review={row.reviews.resources} />
            </div>

            <aside className="space-y-6 min-w-0">
              {row.filePath && (
                <section className="panel overflow-hidden">
                  <video controls preload="metadata" className="w-full bg-black" src={`/api/package-media/${id}?kind=video`} />
                </section>
              )}
              {row.analysis && (
                <section className="panel p-5 space-y-3 text-sm">
                  <h2 className="font-semibold">What Hermes understood</h2>
                  <p className="text-text-dim">{row.analysis.summary}</p>
                  {row.analysis.promises.length > 0 && (
                    <div>
                      <p className="font-medium">Promises in the video</p>
                      <ul className="mt-1 space-y-1">
                        {row.analysis.promises.map((p) => (
                          <li key={p.keyword} className="text-text-dim">
                            <span className="font-medium text-accent-cyan">{p.keyword}</span> at {clock(p.at)}: &ldquo;{p.promised}&rdquo;
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {row.content.checks.length > 0 && (
                    <div>
                      <p className="font-medium">Double-check before posting</p>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-text-dim">
                        {row.content.checks.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              )}
              {row.transcript && (
                <details className="panel p-5 text-sm">
                  <summary className="cursor-pointer font-semibold">Transcript</summary>
                  <div className="mt-3 max-h-96 space-y-1.5 overflow-y-auto text-text-dim">
                    {row.transcript.segments.map((s, i) => (
                      <p key={i}>
                        <span className="mr-2 font-mono text-xs text-text-faint">{clock(s.start)}</span>
                        {s.text}
                      </p>
                    ))}
                  </div>
                </details>
              )}
            </aside>
          </div>
        </>
      )}

      <details className="panel p-5 text-sm" open={!done}>
        <summary className="cursor-pointer font-semibold">Activity</summary>
        <ul className="mt-3 space-y-1.5">
          {log.slice(0, 40).map((l, i) => (
            <li key={i} className={cn("flex gap-3", l.ok === false ? "text-status-danger" : "text-text-dim")}>
              <span className="shrink-0 font-mono text-xs text-text-faint">{indiaTime(l.at)}</span>
              <span>{l.message}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
