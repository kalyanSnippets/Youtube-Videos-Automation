import { eq } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { currentAdminEmail } from "@/lib/admin";
import { zipResponse } from "@/lib/zip-files";

export const dynamic = "force-dynamic";

/** A library video's full ZIP (from its Drive folder). Before approval, only the signed-in creator can get it. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await ensureSchemaPatches();
  const [v] = await db
    .select({ id: schema.driveVideos.id, status: schema.driveVideos.status, name: schema.driveVideos.zipName })
    .from(schema.driveVideos)
    .where(eq(schema.driveVideos.slug, slug));
  if (!v?.name) return new Response("No ZIP for this video.", { status: 404 });
  if (v.status !== "approved" && !(await currentAdminEmail().catch(() => null))) return new Response("No ZIP for this video.", { status: 404 });
  return zipResponse("drive", v.id, v.name);
}
