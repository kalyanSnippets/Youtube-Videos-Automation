import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { PUBLIC_TAG } from "@/lib/public-data";
import { removeVideoZip, receiveVideoZipChunk, ZIP_CHUNK_BYTES } from "@/lib/zip-files";
import { sessionEmailFromRequest } from "@/lib/session";

export const dynamic = "force-dynamic";

function refresh() {
  revalidateTag(PUBLIC_TAG);
  revalidatePath("/videos");
  revalidatePath("/", "layout");
}

/**
 * A post's full ZIP, sent by the Videos page in 8 MB pieces, in order.
 * Headers: x-offset (where this piece starts), x-total (the file's size), x-name (its name).
 */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await sessionEmailFromRequest(request))) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Bad video id" }, { status: 400 });
  const offset = Number(request.headers.get("x-offset"));
  const total = Number(request.headers.get("x-total"));
  const name = decodeURIComponent(request.headers.get("x-name") ?? "");
  if (!Number.isFinite(offset) || offset < 0 || !Number.isFinite(total)) return NextResponse.json({ error: "Missing x-offset or x-total" }, { status: 400 });
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length || bytes.length > ZIP_CHUNK_BYTES) return NextResponse.json({ error: "Each piece must be up to 8 MB" }, { status: 400 });
  try {
    const r = await receiveVideoZipChunk(id, { offset, total, name, bytes });
    if (r.done) refresh();
    return NextResponse.json(r);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 409 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await sessionEmailFromRequest(request))) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Bad video id" }, { status: 400 });
  await removeVideoZip(id);
  refresh();
  return NextResponse.json({ ok: true });
}
