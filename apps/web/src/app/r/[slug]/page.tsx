import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { ArrowLeft, Download, ExternalLink, PlayCircle } from "lucide-react";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { getFollowLinks, getSiteSettings } from "@/lib/site";
import { FollowCta } from "@/components/public/follow-cta";
import { PublicFooter, PublicHeader, PublicShell } from "@/components/public/site-chrome";
import { CopyButton } from "@/components/public/copy-button";
import { NewsletterForm } from "@/components/public/newsletter-form";
import { currentAdminEmail } from "@/lib/admin";
import { guideBodyHtml, guideCss } from "@/lib/guide-html";
import { PrintOnLoad } from "./print-on-load";

export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#f9f4ee" };

async function getResource(slug: string) {
  await ensureSchemaPatches();
  const [r] = await db.select().from(schema.resources).where(eq(schema.resources.slug, slug));
  if (!r) return null;
  // A guide from an upload package that isn't approved yet: only Kalyan can preview it.
  if (!r.published && !(await currentAdminEmail().catch(() => null))) return null;
  return r;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const r = await getResource((await params).slug).catch(() => null);
  return r ? { title: r.title, description: r.summary ?? undefined } : { title: "Not found" };
}

export default async function ResourcePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ print?: string }> }) {
  const { slug } = await params;
  const { print } = await searchParams;
  const [resource, settings] = await Promise.all([getResource(slug), getSiteSettings()]);
  if (!resource) notFound();
  const follow = await getFollowLinks(settings);
  // Best-effort view counter; never block the page on it.
  if (resource.published) db.update(schema.resources).set({ views: sql`${schema.resources.views} + 1` }).where(eq(schema.resources.id, resource.id)).catch(() => undefined);
  const guide = resource.format === "markdown";

  return (
    <PublicShell>
      <PublicHeader settings={settings} />
      <main className="flex-1">
        <div className="bl-narrow space-y-10 pt-6 sm:pt-10">
          <Link href="/#browse" className="bl-quiet inline-flex items-center gap-1.5 text-[0.9375rem] font-medium">
            <ArrowLeft size={16} aria-hidden /> All resources
          </Link>
          {!resource.published && <p className="bl-card px-5 py-3 text-[0.9375rem]">Preview: only you can see this page until the video is approved.</p>}
          {print && <PrintOnLoad />}
          <div className="space-y-4">
            {resource.badge && (
              <span className="inline-block rounded-[3px] bg-[#ffd84d] px-3 py-1.5 font-mono text-[0.78rem] font-medium uppercase tracking-[0.14em] text-[#14121f]">{resource.badge}</span>
            )}
            <h1 className="bl-title">{resource.title}</h1>
            {resource.summary && <p className="bl-lead">{resource.summary}</p>}
            {resource.sourceNote && <p className="bl-body text-[0.875rem] opacity-80">{resource.sourceNote}</p>}
            {guide && (
              <a href={`/r/${resource.slug}/pdf`} className="bl-pill" target="_blank" rel="noopener">
                <Download size={16} aria-hidden /> Download PDF
              </a>
            )}
          </div>

          {guide ? (
            <div className="bl-card overflow-hidden p-6 sm:p-8">
              <style>{guideCss(".guide")}</style>
              <div className="guide" dangerouslySetInnerHTML={{ __html: guideBodyHtml(resource.body) }} />
            </div>
          ) : (
            <div className="bl-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3 sm:px-8">
                <span className="bl-label">Prompt</span>
                <CopyButton text={resource.body} className="bl-umber" />
              </div>
              <pre className="whitespace-pre-wrap break-words p-6 font-[inherit] text-[1rem] leading-[1.65] sm:p-8">{resource.body}</pre>
            </div>
          )}

          {(resource.videoUrl || resource.instagramUrl || resource.link) && (
            <div className="flex flex-wrap gap-3">
              {resource.videoUrl && (
                <a href={resource.videoUrl} target="_blank" rel="noopener" className="bl-pill">
                  <PlayCircle size={16} aria-hidden /> Watch on YouTube
                </a>
              )}
              {resource.instagramUrl && (
                <a href={resource.instagramUrl} target="_blank" rel="noopener" className="bl-pill">
                  <PlayCircle size={16} aria-hidden /> View on Instagram
                </a>
              )}
              {resource.link && (
                <a href={resource.link} target="_blank" rel="noopener" className="bl-pill">
                  <ExternalLink size={16} aria-hidden /> Open link
                </a>
              )}
            </div>
          )}

          {(resource.keywords ?? []).length > 0 && (
            <p className="bl-body">
              Tip: comment <span className="font-semibold text-[var(--color-ink)]">{resource.keywords[0]}</span> on my videos and I&rsquo;ll send this straight to you.
            </p>
          )}

          {(follow.youtube || follow.instagram) && (
            <section className="bl-card space-y-5 p-6 sm:p-8">
              <h2 className="bl-item">Enjoyed this? Get the next one first.</h2>
              <FollowCta links={follow} />
            </section>
          )}

          {settings.newsletterEnabled && <NewsletterForm source={resource.slug} title="New resources, by email" />}
        </div>
      </main>
      <PublicFooter settings={settings} />
    </PublicShell>
  );
}
