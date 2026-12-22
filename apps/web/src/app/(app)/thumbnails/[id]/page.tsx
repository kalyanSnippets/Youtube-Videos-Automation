import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getJob, jobImages, JOB_STATUS } from "@/lib/thumbnail-studio";
import { AutoRefresh } from "@/components/auto-refresh";
import { indiaTime } from "@/lib/utils";
import { StatusBadge } from "../../packages/status-badge";
import { JobView } from "./job-view";

export const dynamic = "force-dynamic";
export const metadata = { title: "Thumbnail Studio" };

export default async function ThumbnailJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = await getJob(id);
  if (!job) notFound();
  const images = await jobImages(id);
  const working = ["queued", "thinking", "drawing"].includes(job.status);
  // Newest set first, best first inside a set.
  const shown = images.slice().reverse();
  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-6xl">
      {working && <AutoRefresh intervalMs={6000} />}
      <Link href="/thumbnails" className="inline-flex items-center gap-1 text-sm text-text-dim hover:text-text">
        <ArrowLeft size={14} /> Thumbnail Studio
      </Link>
      <div className="flex flex-wrap items-start gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={job.video?.currentThumb ?? `https://i.ytimg.com/vi/${job.youtubeId}/mqdefault.jpg`} alt="The video's current thumbnail" className="h-20 w-36 rounded object-cover bg-bg-raised" />
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="text-xl font-semibold">{job.title || `youtu.be/${job.youtubeId}`}</h1>
          <p className="text-xs text-text-dim">
            <a href={`https://youtu.be/${job.youtubeId}`} target="_blank" rel="noreferrer" className="underline">
              Open on YouTube
            </a>
            {job.video ? ` · ${job.video.channel}` : ""} · started {indiaTime(job.createdAt)}
            {job.video ? ` · ${job.video.transcriptFrom === "captions" ? "read the captions" : "no captions (worked from the title, description and notes)"}` : ""}
          </p>
          {job.notes && <p className="text-sm text-text-dim">Your notes: {job.notes}</p>}
        </div>
        <StatusBadge status={job.status} label={JOB_STATUS[job.status] ?? job.status} />
      </div>
      {job.error && <p className="panel p-3 text-sm text-status-danger">{job.error}</p>}
      {job.analysis && <p className="text-sm text-text-dim">What the video is about: {job.analysis.summary}</p>}
      <JobView
        id={job.id}
        working={working}
        appliedImageId={job.appliedImageId}
        images={shown.map((i) => ({ id: i.id, number: i.number, chosen: i.chosen, score: i.score, notes: i.notes, prompt: i.prompt, data: i.data }))}
      />
      <details className="panel p-4">
        <summary className="cursor-pointer text-sm font-medium">What happened</summary>
        <ul className="mt-3 space-y-1 text-xs text-text-dim">
          {job.log.map((l, i) => (
            <li key={i} className={l.ok ? "" : "text-status-warning"}>
              {indiaTime(new Date(l.at))} · {l.message}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
