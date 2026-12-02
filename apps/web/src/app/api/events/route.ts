import { NextResponse } from "next/server";
import { isAuthorised, notAuthorised } from "@/lib/comment-bot";
import { heartbeat, recordEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

/** The VPS update script reports here (bearer APP_SECRET): {"source":"deploy","summary":"…","ok":true}. */
export async function POST(request: Request) {
  if (!(await isAuthorised(request))) return notAuthorised();
  const body = (await request.json().catch(() => ({}))) as { source?: string; summary?: string; ok?: boolean };
  if (body.source !== "deploy" || typeof body.summary !== "string") return NextResponse.json({ error: "bad request" }, { status: 400 });
  const ok = body.ok !== false;
  await heartbeat("site-update", ok, body.summary);
  await recordEvent("deploy", body.summary, { level: ok ? "info" : "error" });
  return NextResponse.json({ ok: true });
}
