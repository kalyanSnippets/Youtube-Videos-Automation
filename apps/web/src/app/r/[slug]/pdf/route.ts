import { eq } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { guidePdfHtml } from "@/lib/guide-html";
import { htmlToPdf } from "@/lib/pdf";
import { currentAdminEmail } from "@/lib/admin";
import { siteUrl } from "@/lib/packages/site-resources";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** The guide as a PDF, made on first request and kept until the guide changes. */
const cache = new Map<string, { at: number; pdf: Buffer }>();

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await ensureSchemaPatches();
  const [r] = await db.select().from(schema.resources).where(eq(schema.resources.slug, slug));
  if (!r || (!r.published && !(await currentAdminEmail().catch(() => null)))) return new Response("Not found", { status: 404 });
  let pdf = cache.get(r.id)?.at === r.updatedAt.getTime() ? cache.get(r.id)!.pdf : null;
  if (!pdf) {
    try {
      pdf = await htmlToPdf(
        await guidePdfHtml({
          title: r.title,
          summary: r.summary,
          badge: r.badge,
          sourceNote: r.sourceNote,
          body: r.format === "markdown" ? r.body : "```\n" + r.body + "\n```",
          url: `${siteUrl()}/r/${r.slug}`,
        }),
      );
      cache.set(r.id, { at: r.updatedAt.getTime(), pdf });
    } catch (error) {
      console.error("PDF failed", r.slug, error);
      // No browser on the server yet: send people to the page, which has a print button.
      return Response.redirect(`${siteUrl()}/r/${r.slug}?print=1`, 302);
    }
  }
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${r.slug}.pdf"`,
      "cache-control": r.published ? "public, max-age=300" : "private, no-store",
    },
  });
}
