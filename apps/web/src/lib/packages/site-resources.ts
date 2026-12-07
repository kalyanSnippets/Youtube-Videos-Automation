import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@yaos/database";
import type { PackageAnalysis, PackageContent } from "@yaos/database";
import type { ResourceLink } from "@yaos/agents";
import { slugify } from "@/lib/site";

/**
 * Each promised resource gets its own page on aiwithkalyan.com (/r/<slug>, with a PDF at /r/<slug>/pdf).
 * The address is decided before the listing is written, so the YouTube description can link to it; the
 * page is filled in as soon as the resource is written (hidden until the package is approved).
 */

export function siteUrl(): string {
  return (process.env.SITE_URL ?? process.env.URL ?? "https://aiwithkalyan.com").replace(/\/$/, "");
}

export const resourceUrl = (slug: string) => `${siteUrl()}/r/${slug}`;

/** The page address for every promise: the one already used, or a new one that's free. */
export async function planResourceLinks(packageId: string, analysis: PackageAnalysis, current?: PackageContent | null): Promise<ResourceLink[]> {
  const links: ResourceLink[] = [];
  const taken = new Set<string>();
  for (const p of analysis.promises) {
    let slug = current?.resources.find((r) => r.keyword === p.keyword)?.slug ?? null;
    if (!slug) {
      const base = slugify(`${analysis.topic || "guide"} ${p.keyword}`).slice(0, 90) || `guide-${p.keyword.toLowerCase()}`;
      slug = base;
      for (let i = 2; ; i++) {
        const [row] = await db.select({ packageId: schema.resources.packageId }).from(schema.resources).where(eq(schema.resources.slug, slug));
        // Free if nobody has it, or this package already owns it.
        if ((!row || row.packageId === packageId) && !taken.has(slug)) break;
        slug = `${base}-${i}`;
      }
    }
    taken.add(slug);
    links.push({ keyword: p.keyword, url: resourceUrl(slug) });
  }
  return links;
}

export const slugFromUrl = (url: string) => url.slice(url.lastIndexOf("/r/") + 3);

/** Put the page addresses on the written resources (by keyword). */
export function withSlugs(content: PackageContent, links: ResourceLink[]): PackageContent {
  return {
    ...content,
    resources: content.resources.map((r) => {
      const l = links.find((x) => x.keyword === r.keyword);
      return { ...r, slug: r.slug ?? (l ? slugFromUrl(l.url) : null) };
    }),
  };
}

/**
 * Write the package's resources to the site's resources table. Hidden until `publish`; once published they
 * stay published. Keywords stay on the video (the comment bot uses the video's), so the rows carry none.
 */
export async function syncSiteResources(
  packageId: string,
  content: PackageContent,
  opts: { publish?: boolean; videoUrl?: string | null; instagramUrl?: string | null } = {},
): Promise<void> {
  const rows = content.resources.filter((r) => r.slug);
  const existing = rows.length ? await db.select().from(schema.resources).where(inArray(schema.resources.slug, rows.map((r) => r.slug!))) : [];
  for (const [i, r] of rows.entries()) {
    const old = existing.find((e) => e.slug === r.slug);
    if (old && old.packageId && old.packageId !== packageId) continue; // another package's page: never overwrite
    if (old && !old.packageId) continue; // a page Kalyan made by hand
    const values = {
      slug: r.slug!,
      title: r.name.slice(0, 200),
      summary: r.summary ?? null,
      body: r.content,
      link: r.link ?? null,
      format: "markdown",
      badge: r.badge ?? null,
      sourceNote: r.sourceNote ?? null,
      packageId,
      keywords: [] as string[],
      published: Boolean(opts.publish || old?.published),
      ...(opts.videoUrl !== undefined ? { videoUrl: opts.videoUrl } : {}),
      ...(opts.instagramUrl !== undefined ? { instagramUrl: opts.instagramUrl } : {}),
      sortOrder: old?.sortOrder ?? i,
      updatedAt: new Date(),
    };
    if (old) await db.update(schema.resources).set(values).where(eq(schema.resources.id, old.id));
    else await db.insert(schema.resources).values(values);
  }
}
