"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, ensureSchemaPatches, schema } from "@yaos/database";
import { requireAdmin } from "@/lib/admin";
import { getMissionData, needSig } from "@/lib/mission";

/** Ignore a Mission Control item for some days, or for good (days = null). */
export async function ignoreNeed(id: string, days: number | null): Promise<void> {
  await requireAdmin();
  await ensureSchemaPatches();
  const item = (await getMissionData()).needs.find((n) => n.id === id);
  if (!item) return;
  const values = { id, sig: needSig(item), title: item.title, until: days ? new Date(Date.now() + days * 86_400_000) : null, createdAt: new Date() };
  await db.insert(schema.missionIgnores).values(values).onConflictDoUpdate({ target: schema.missionIgnores.id, set: values });
  revalidatePath("/mission");
}

/** Bring an ignored item back. */
export async function restoreNeed(id: string): Promise<void> {
  await requireAdmin();
  await db.delete(schema.missionIgnores).where(eq(schema.missionIgnores.id, id));
  revalidatePath("/mission");
}
