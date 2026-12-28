import type { Metadata, Viewport } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";
import { getAttachmentHtml, getPublicSettings, getPublicVideo, getTextResourceHtml } from "@/lib/public-data";
import { FollowCta } from "@/components/public/follow-cta";
import { PublicFooter, PublicHeader, PublicShell } from "@/components/public/site-chrome";
import { NewsletterForm } from "@/components/public/newsletter-form";
import { ResourceViewer } from "@/components/public/resource-viewer";
import { ViewPing } from "@/components/public/view-ping";
import { videoDetailParts, videoKind } from "@/lib/video-details";
import { zipSizeText } from "@/lib/zip-sizes";

export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#f9f4ee" };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const v = await getPublicVideo((await params).slug).catch(() => null);
  return v ? { title: v.title, description: v.description?.slice(0, 160) ?? undefined } : { title: "Not found" };
}

function fileSize(bytes: number | null): string | null {
  if (!bytes) return null;
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** The full description, with links made clickable. */
function Description({ text }: { text: string }) {
  const parts = text.trim().split(/(https?:\/\/[^\s]+)/g);
  return (
    <p className="bl-body whitespace-pre-wrap break-words text-[0.9375rem] leading-relaxed">
      {parts.map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a key={i} href={part} target="_blank" rel="noopener nofollow" className="bl-link font-normal">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  );
}

export default async function VideoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  // Both cached (lib/public-data.ts): no database trip unless something changed.
  const [video, settings] = await Promise.all([getPublicVideo(slug), getPublicSettings()]);
  if (!video) notFound();
  const watchLabel = video.platform === "YOUTUBE" ? "Watch on YouTube" : "View on Instagram";
  const details = videoDetailParts(video);
  const portrait = video.format === "SHORT" || video.format === "REEL";

  // What to show: the uploaded document as it looks (PDF drawn page by page, Word/Markdown formatted),
  // a pasted resource laid out as a document, or a prompt in a copy box.
  const name = video.resourceTitle || video.attachment?.name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ") || "Resource from this video";
  let viewer: React.ReactNode = null;
  if (video.attachment) {
    const url = `/v/${video.slug}/file`;
    const download = { url, name: video.attachment.name, size: fileSize(video.attachment.size) };
    if (video.attachment.name.toLowerCase().endsWith(".pdf")) {
      viewer = <ResourceViewer title={name} kind={video.kind} body={{ type: "pdf", url }} download={download} />;
    } else {
      const html = await getAttachmentHtml(video.id).catch(() => null);
      viewer = html ? (
        <ResourceViewer title={name} kind={video.kind} body={{ type: "html", html }} download={download} />
      ) : video.prompt ? (
        <ResourceViewer title={name} kind={video.kind} body={{ type: "prompt", text: video.prompt }} download={download} />
      ) : (
        // A big file (kept on the server disk) with no preview: just the download.
        <section className="bl-card flex flex-wrap items-center justify-between gap-4 p-6 sm:p-8">
          <div className="min-w-0 space-y-1">
            <h2 className="bl-item">{name}</h2>
            <p className="bl-body text-[0.9375rem]">
              {video.attachment.name}
              {video.attachment.size ? ` · ${zipSizeText(video.attachment.size)}` : ""}
            </p>
          </div>
          <a href={url} download className="bl-pill">
            <Download size={16} aria-hidden /> Download
          </a>
        </section>
      );
    }
  } else if (video.prompt?.trim()) {
    // Pasted text gets a PDF made from it (/v/<slug>/pdf), so viewers can save it too.
    const download = { url: `/v/${video.slug}/pdf`, name: `${name}.pdf`, size: null };
    viewer =
      video.kind === "resource" ? (
        <ResourceViewer title={name} kind="resource" body={{ type: "html", html: await getTextResourceHtml(video.id, video.prompt) }} download={download} />
      ) : (
        <ResourceViewer title={name} kind="prompt" body={{ type: "prompt", text: video.prompt }} download={download} />
      );
  }

  return (
    <PublicShell>
      <PublicHeader settings={settings} />
      <ViewPing slug={video.slug} />
      <main className="flex-1">
        <div className="bl-narrow space-y-10 pt-6 sm:pt-10">
          <Link href="/#browse" className="bl-quiet inline-flex items-center gap-1.5 text-[0.9375rem] font-medium">
            <ArrowLeft size={16} aria-hidden /> All videos and resources
          </Link>

          <div className={`grid items-center gap-6 sm:gap-10 ${portrait ? "grid-cols-[minmax(0,7rem)_1fr] sm:grid-cols-[minmax(0,11rem)_1fr]" : "sm:grid-cols-[minmax(0,20rem)_1fr]"}`}>
            <a href={video.watchUrl} target="_blank" rel="noopener" aria-label={watchLabel} className={`bl-stage block ${portrait ? "aspect-[9/16]" : "aspect-video"}`}>
              <Image src={video.thumb} alt="" fill sizes="320px" className="object-cover" unoptimized priority />
            </a>
            <div className="min-w-0 space-y-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="bl-tag">{videoKind(video)}</span>
                {details.length > 0 && <span className="bl-label bl-num">{details.join(" · ")}</span>}
              </div>
              <h1 className="text-[clamp(1.75rem,3.2vw,2.5rem)] leading-[1.08]">{video.title}</h1>
              <a href={video.watchUrl} target="_blank" rel="noopener" className="bl-pill">
                <ExternalLink size={16} aria-hidden /> {watchLabel}
              </a>
            </div>
          </div>

          {video.hasContent && (video.keyword || video.sendTo === "all" || video.sendTo === "emoji") && (
            <p className="bl-body">
              Tip: comment{" "}
              <span className="font-semibold text-[var(--color-ink)]">
                {video.sendTo === "all" ? "anything" : video.sendTo === "emoji" ? "any emoji" : video.keyword!.split(",")[0]!.trim()}
              </span>{" "}
              on the {video.platform === "YOUTUBE" ? "video" : "post"} and I&apos;ll send this to you.
            </p>
          )}

          {viewer}

          {video.zip && (
            <section className="bl-card flex flex-wrap items-center justify-between gap-4 p-6 sm:p-8">
              <div className="min-w-0 space-y-1">
                <h2 className="bl-item">All the files from this {video.platform === "YOUTUBE" ? "video" : "post"}</h2>
                <p className="bl-body text-[0.9375rem]">
                  {video.zip.name}
                  {video.zip.size ? ` · ${zipSizeText(video.zip.size)}` : ""}
                </p>
              </div>
              <a href={`/v/${video.slug}/zip`} download className="bl-pill">
                <Download size={16} aria-hidden /> Download ZIP
              </a>
            </section>
          )}

          {video.extraLink && (
            <a href={video.extraLink} target="_blank" rel="noopener" className="bl-pill">
              <ExternalLink size={16} aria-hidden /> Open the link from this video
            </a>
          )}

          {video.fullDescription?.trim() && (
            <section className="bl-well space-y-3 p-6 sm:p-8">
              <h2 className="bl-item">About this {video.platform === "YOUTUBE" ? "video" : "post"}</h2>
              <Description text={video.fullDescription} />
            </section>
          )}

          {(settings.follow.youtube || settings.follow.instagram) && (
            <section className="bl-card space-y-5 p-6 sm:p-8">
              <h2 className="bl-item">Enjoyed this? Get the next one first.</h2>
              <FollowCta links={settings.follow} />
            </section>
          )}

          {settings.newsletterEnabled && <NewsletterForm source={video.slug} title="New resources, by email" />}
        </div>
      </main>
      <PublicFooter settings={settings} />
    </PublicShell>
  );
}
