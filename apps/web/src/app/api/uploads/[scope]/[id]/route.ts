import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { clearPromptLibraryCache } from "@yaos/comment-bot";
import { BIG_CHUNK_BYTES, bigFilePath, receivePiece, removeFile } from "@/lib/big-files";
import { FILE_TYPES } from "@/lib/prompt-import";
import { refreshPublicSite } from "@/lib/public-data";
import { sessionEmailFromRequest } from "@/lib/session";
import { setPlannedPostFile } from "@/lib/upload-packages";
import { setAttachment } from "@/lib/video-files";
import { zipSizeText } from "@/lib/zip-sizes";
import { rename } from "node:fs/promises";

export const dynamic = "force-dynamic";

/**
 * A big guide file (over 5 MB, up to 500 MB) that viewers download, sent from the admin pages in 8 MB
 * pieces: scope "video" = a post's file (Channel → Videos), "planned" = a package item's file.
 * Headers: x-offset, x-total, x-name. The last piece puts it live.
 */
export async function PUT(request: Request, { params }: { params: Promise<{ scope: string; id: string }> }) {
  if (!(await sessionEmailFromRequest(request))) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { scope, id } = await params;
  if ((scope !== "video" && scope !== "planned") || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Bad upload address" }, { status: 400 });
  const offset = Number(request.headers.get("x-offset"));
  const total = Number(request.headers.get("x-total"));
  const name = decodeURIComponent(request.headers.get("x-name") ?? "").replace(/[\\/\r\n"]/g, "_").slice(0, 300);
  if (!Number.isFinite(offset) || offset < 0 || !Number.isFinite(total)) return NextResponse.json({ error: "Missing x-offset or x-total" }, { status: 400 });
  const type = FILE_TYPES[name.toLowerCase().split(".").pop() ?? ""];
  if (!type) return NextResponse.json({ error: "Upload a Word (.docx), PDF, text (.txt) or Markdown (.md) file." }, { status: 400 });
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length || bytes.length > BIG_CHUNK_BYTES) return NextResponse.json({ error: "Each piece must be up to 8 MB" }, { status: 400 });
  try {
    await ensureSchemaPatches();
    const table = scope === "video" ? schema.videos : schema.plannedPosts;
    const [row] = await db.select({ id: table.id }).from(table).where(eq(table.id, id));
    if (!row) throw new Error(scope === "video" ? "No such video." : "That package item no longer exists. Refresh the page.");
    // Pieces gather in a staging file, so the file viewers get now keeps working until the new one is complete.
    const staging = `${bigFilePath(scope, id)}.upload`;
    const r = await receivePiece(staging, { offset, total, bytes });
    if (!r.done) return NextResponse.json({ received: r.received, done: false });
    if (type === "application/pdf" && !(await isPdf(r.part))) {
      await removeFile(r.part);
      throw new Error("That file isn't a real PDF. Export it again and try once more.");
    }
    const final = bigFilePath(scope, id);
    await rename(r.part, final);
    const file = { name, type, size: r.received, path: final };
    let message: string;
    if (scope === "video") {
      await setAttachment(id, file);
      message = `${name} (${zipSizeText(r.received)}) is live. The bot sends the link to this post's page, with a Download button.`;
    } else {
      message = await setPlannedPostFile(id, file);
    }
    clearPromptLibraryCache();
    revalidatePath("/videos");
    revalidatePath("/videos/packages");
    revalidatePath("/", "layout");
    refreshPublicSite();
    return NextResponse.json({ received: r.received, done: true, message });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 409 });
  }
}

async function isPdf(file: string): Promise<boolean> {
  const { open } = await import("node:fs/promises");
  const fh = await open(file, "r");
  try {
    const buf = Buffer.alloc(5);
    await fh.read(buf, 0, 5, 0);
    return buf.toString("latin1") === "%PDF-";
  } finally {
    await fh.close();
  }
}
