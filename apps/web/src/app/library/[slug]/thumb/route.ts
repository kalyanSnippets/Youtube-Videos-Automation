import { eq } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { currentAdminEmail } from "@/lib/admin";
import { driveThumbUrl } from "@/lib/drive-videos";

export const dynamic = "force-dynamic";

/**
 * The video's cover picture. Browsers often can't load Drive's own thumbnail link (it needs Google
 * cookies), so the site fetches it and passes it on.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await ensureSchemaPatches();
  const [v] = await db.select({ status: schema.driveVideos.status, fileId: schema.driveVideos.driveFileId }).from(schema.driveVideos).where(eq(schema.driveVideos.slug, slug));
  if (!v || (v.status !== "approved" && !(await currentAdminEmail().catch(() => null)))) return new Response("Not found", { status: 404 });
  const res = await fetch(driveThumbUrl(v.fileId, 640), { redirect: "follow", cache: "no-store" }).catch(() => null);
  const type = res?.headers.get("content-type") ?? "";
  if (!res?.ok || !/^image\//.test(type)) return new Response("No picture", { status: 404 });
  return new Response(await res.arrayBuffer(), {
    headers: { "content-type": type, "cache-control": v.status === "approved" ? "public, max-age=86400" : "private, max-age=3600" },
  });
}
