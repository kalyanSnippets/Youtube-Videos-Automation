import { NextResponse } from "next/server";
import { getMissionData } from "@/lib/mission";

export const dynamic = "force-dynamic";

/** For the menu badge: how many things need Kalyan (signed-in only, via middleware). */
export async function GET() {
  const data = await getMissionData().catch(() => null);
  if (!data) return NextResponse.json({ count: 0, red: 0 });
  return NextResponse.json({ count: data.needs.length, red: data.needs.filter((n) => n.level === "red").length });
}
