import { NextResponse } from "next/server";
import { CHUNK_BYTES, receiveChunk } from "@/lib/packages/core";
import { sessionEmailFromRequest } from "@/lib/session";

export const dynamic = "force-dynamic";

/** One piece of an Upload Package video (the admin page sends 8 MB pieces in order). Header x-offset: where it starts. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await sessionEmailFromRequest(request))) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { id } = await params;
  const offset = Number(request.headers.get("x-offset"));
  if (!Number.isFinite(offset) || offset < 0) return NextResponse.json({ error: "Missing x-offset" }, { status: 400 });
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length || bytes.length > CHUNK_BYTES) return NextResponse.json({ error: "Each piece must be up to 8 MB" }, { status: 400 });
  try {
    return NextResponse.json(await receiveChunk(id, offset, bytes));
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 409 });
  }
}
