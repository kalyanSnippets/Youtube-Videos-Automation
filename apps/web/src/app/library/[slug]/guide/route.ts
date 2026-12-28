import { eq } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { currentAdminEmail } from "@/lib/admin";
import { bigFilePath, fileResponse } from "@/lib/big-files";

export const dynamic = "force-dynamic";

/**
 * The setup guide of a library video: shown in the page's viewer, or downloaded with ?download=1.
 * Guides of videos still waiting for approval open only for the signed-in creator.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await ensureSchemaPatches();
  const [v] = await db
    .select({ id: schema.driveVideos.id, status: schema.driveVideos.status, name: schema.driveVideos.guideName, type: schema.driveVideos.guideType, data: schema.driveVideos.guideData })
    .from(schema.driveVideos)
    .where(eq(schema.driveVideos.slug, slug));
  if (!v?.name) return new Response("No guide for this video.", { status: 404 });
  if (v.status !== "approved" && !(await currentAdminEmail().catch(() => null))) return new Response("No guide for this video.", { status: 404 });
  const download = new URL(request.url).searchParams.has("download");
  if (!v.data) {
    // Big guides (over 5 MB) are kept on the server disk.
    const big = await fileResponse(bigFilePath("drive-guide", v.id), {
      name: v.name,
      type: v.type ?? "application/octet-stream",
      inline: !download,
      cache: v.status === "approved" ? "public, max-age=300" : "private, no-store",
    });
    return big ?? new Response("No guide for this video.", { status: 404 });
  }
  const ascii = v.name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
  return new Response(Buffer.from(v.data, "base64"), {
    headers: {
      "content-type": v.type ?? "application/octet-stream",
      "content-disposition": `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(v.name)}`,
      "cache-control": v.status === "approved" ? "public, max-age=300" : "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
