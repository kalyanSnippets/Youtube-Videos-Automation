import { and, eq } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { resolveContentKind } from "@yaos/comment-bot";
import { guidePdfHtml } from "@/lib/guide-html";
import { htmlToPdf } from "@/lib/pdf";
import { displayTitle } from "@/lib/public-data";
import { siteUrl } from "@/lib/packages/site-resources";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * A pasted prompt or resource as a PDF, in the same style as the guide PDFs. This is the
 * "Download PDF" button on the video's page, where the comment bot's DM link takes people.
 * Made on first request and kept until the video changes.
 */
const cache = new Map<string, { at: number; pdf: Buffer }>();

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await ensureSchemaPatches();
  const [v] = await db.select().from(schema.videos).where(and(eq(schema.videos.slug, slug), eq(schema.videos.hidden, false)));
  if (!v?.prompt?.trim()) return new Response("Nothing to download for this video.", { status: 404 });
  const kind = resolveContentKind(v);
  const title = v.resourceTitle || displayTitle(v.title);
  let pdf = cache.get(v.id)?.at === v.updatedAt.getTime() ? cache.get(v.id)!.pdf : null;
  if (!pdf) {
    try {
      pdf = await htmlToPdf(
        await guidePdfHtml({
          title,
          summary: kind === "prompt" ? "Copy this prompt into ChatGPT, Claude or Gemini. Replace anything in [brackets] with your own details." : null,
          badge: kind === "prompt" ? "Free prompt" : "Free resource",
          sourceNote: `From the video: ${displayTitle(v.title)}`,
          body: kind === "resource" ? v.prompt : "```\n" + v.prompt + "\n```",
          url: `${siteUrl()}/v/${v.slug}`,
        }),
      );
      cache.set(v.id, { at: v.updatedAt.getTime(), pdf });
    } catch (error) {
      console.error("PDF failed", v.slug, error);
      // No browser on the server yet: back to the page, where they can still read and copy it.
      return Response.redirect(`${siteUrl()}/v/${v.slug}`, 302);
    }
  }
  const file = title.replace(/[^\w\s-]+/g, "").trim().replace(/\s+/g, "-").slice(0, 80) || v.slug;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${file}.pdf"`,
      "cache-control": "public, max-age=300",
    },
  });
}
