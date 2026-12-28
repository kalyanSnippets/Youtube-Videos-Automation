import { and, eq } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { zipResponse } from "@/lib/zip-files";

export const dynamic = "force-dynamic";

/** A post's full ZIP, as a download (the "Download ZIP" button on /v/<slug>). */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await ensureSchemaPatches();
  const [v] = await db
    .select({ id: schema.videos.id, name: schema.videos.zipName })
    .from(schema.videos)
    .where(and(eq(schema.videos.slug, slug), eq(schema.videos.hidden, false)));
  if (!v?.name) return new Response("No ZIP for this video.", { status: 404 });
  return zipResponse("videos", v.id, v.name);
}
