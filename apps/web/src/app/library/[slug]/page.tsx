import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ArrowLeft, Download } from "lucide-react";
import { zipSizeText } from "@/lib/zip-sizes";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { drivePlayerUrl } from "@/lib/drive-videos";
import { getPublicSettings } from "@/lib/public-data";
import { PublicFooter, PublicHeader, PublicShell } from "@/components/public/site-chrome";
import { ResourceViewer } from "@/components/public/resource-viewer";
import { FollowCta } from "@/components/public/follow-cta";

export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#f9f4ee" };

async function getVideo(slug: string) {
  await ensureSchemaPatches();
  const [v] = await db
    .select({
      id: schema.driveVideos.id,
      slug: schema.driveVideos.slug,
      title: schema.driveVideos.title,
      summary: schema.driveVideos.summary,
      driveFileId: schema.driveVideos.driveFileId,
      guideName: schema.driveVideos.guideName,
      zipName: schema.driveVideos.zipName,
      zipSize: schema.driveVideos.zipSize,
      portrait: schema.driveVideos.portrait,
    })
    .from(schema.driveVideos)
    .where(and(eq(schema.driveVideos.slug, slug), eq(schema.driveVideos.status, "approved")));
  return v ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const v = await getVideo((await params).slug).catch(() => null);
  return v ? { title: v.title, description: v.summary?.slice(0, 160) ?? undefined } : { title: "Not found" };
}

export default async function LibraryVideoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [v, settings] = await Promise.all([getVideo(slug), getPublicSettings()]);
  if (!v) notFound();
  const guideUrl = `/library/${v.slug}/guide`;
  const isPdf = v.guideName?.toLowerCase().endsWith(".pdf");

  return (
    <PublicShell>
      <PublicHeader settings={settings} />
      <main className="flex-1">
        <div className="bl-narrow space-y-8 pt-6 sm:pt-10">
          <Link href="/library" className="bl-quiet inline-flex items-center gap-1.5 text-[0.9375rem] font-medium">
            <ArrowLeft size={16} aria-hidden /> Video library
          </Link>

          <div className={`grid items-start gap-6 sm:gap-10 ${v.portrait ? "sm:grid-cols-[minmax(0,18rem)_1fr]" : ""}`}>
            <div className={`bl-stage overflow-hidden ${v.portrait ? "mx-auto aspect-[9/16] w-full max-w-[22rem]" : "aspect-video w-full"}`}>
              <iframe src={drivePlayerUrl(v.driveFileId)} title={v.title} allow="autoplay; fullscreen" allowFullScreen className="h-full w-full border-0" />
            </div>
            <div className="min-w-0 space-y-4">
              <span className="bl-tag">Video + setup guide</span>
              <h1 className="text-[clamp(1.75rem,3.2vw,2.5rem)] leading-[1.08]">{v.title}</h1>
              {v.summary && <p className="bl-body text-[1.0625rem]">{v.summary}</p>}
              {v.guideName && (
                <a href={`${guideUrl}?download=1`} className="bl-umber inline-flex">
                  <Download size={16} aria-hidden /> Download the setup guide
                </a>
              )}
              {v.zipName && (
                <a href={`/library/${v.slug}/zip`} download className="bl-umber inline-flex">
                  <Download size={16} aria-hidden /> Download all files (ZIP{v.zipSize ? `, ${zipSizeText(v.zipSize)}` : ""})
                </a>
              )}
            </div>
          </div>

          {v.guideName &&
            (isPdf ? (
              <ResourceViewer title={`${v.title}: setup guide`} kind="resource" body={{ type: "pdf", url: guideUrl }} download={{ url: `${guideUrl}?download=1`, name: v.guideName, size: null }} />
            ) : (
              <p className="bl-body">
                The setup guide is a {v.guideName.split(".").pop()?.toUpperCase()} file: use the download button above.
              </p>
            ))}

          {(settings.follow.youtube || settings.follow.instagram) && (
            <section className="bl-card space-y-5 p-6 sm:p-8">
              <h2 className="bl-item">Enjoyed this? Get the next one first.</h2>
              <FollowCta links={settings.follow} />
            </section>
          )}
        </div>
      </main>
      <PublicFooter settings={settings} />
    </PublicShell>
  );
}
