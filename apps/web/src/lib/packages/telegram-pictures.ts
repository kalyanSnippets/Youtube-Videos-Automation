import { asc, eq } from "drizzle-orm";
import { db, schema } from "@yaos/database";

/**
 * The picture check on Telegram: when a package's thumbnails and covers are made, they're sent to Kalyan as an album,
 * numbered per kind ("Thumbnail 2", "Cover 1"). Nothing is uploaded until he OKs them (he tells Hermes, which calls
 * approve_upload_package_pictures with the numbers, or he approves on the site).
 */

export interface NumberedImage {
  id: string;
  kind: "thumbnail" | "cover";
  /** 1-based, per kind, oldest first (stays the same when more pictures are made). */
  number: number;
  chosen: boolean;
  score: number | null;
  /** The concept line (first line of the stored prompt), e.g. "THE CHALLENGER (conflict): RATTLE · WHO WINS?". */
  concept: string;
  data: string;
}

export async function numberedImages(packageId: string): Promise<NumberedImage[]> {
  const rows = await db
    .select()
    .from(schema.packageImages)
    .where(eq(schema.packageImages.packageId, packageId))
    .orderBy(asc(schema.packageImages.createdAt));
  const count = { thumbnail: 0, cover: 0 };
  const out: NumberedImage[] = [];
  for (const r of rows) {
    if (r.kind !== "thumbnail" && r.kind !== "cover") continue;
    out.push({
      id: r.id,
      kind: r.kind,
      number: ++count[r.kind],
      chosen: r.chosen,
      score: typeof r.review?.score === "number" ? r.review.score : null,
      concept: (r.prompt ?? "").split("\n")[0]!.slice(0, 200),
      data: r.data,
    });
  }
  return out;
}

function label(img: NumberedImage) {
  return `${img.kind === "thumbnail" ? "Thumbnail" : "Cover"} ${img.number}`;
}

function toBlob(dataUrl: string): Blob | null {
  const m = /^data:([^;,]+);base64,(.*)$/s.exec(dataUrl);
  if (!m) return null;
  return new Blob([Buffer.from(m[2]!, "base64")], { type: m[1] });
}

/** Sends numbered pictures to Kalyan's Telegram as an album, then `text`. False when Telegram isn't set up or it failed. */
export async function sendAlbum(p: { images: NumberedImage[]; text: string; summary: string; link: string }): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat || !p.images.length) return false;
  const api = `https://api.telegram.org/bot${token}`;
  const form = new FormData();
  form.set("chat_id", chat);
  const media = p.images
    .map((img, i) => {
      const blob = toBlob(img.data);
      if (blob) form.set(`p${i}`, blob, `${img.kind}-${img.number}.jpg`);
      const caption = `${label(img)}${img.chosen ? " ⭐ best" : ""}${img.score != null ? ` · ${img.score}/100` : ""}\n${img.concept}`.slice(0, 1000);
      return blob ? { type: "photo", media: `attach://p${i}`, caption } : null;
    })
    .filter((m): m is { type: string; media: string; caption: string } => Boolean(m));
  if (!media.length) return false;
  let ok = false;
  if (media.length === 1) {
    form.set("photo", form.get("p0") as Blob, "picture.jpg");
    form.delete("p0");
    form.set("caption", media[0]!.caption);
    ok = await fetch(`${api}/sendPhoto`, { method: "POST", body: form, signal: AbortSignal.timeout(60_000) })
      .then((r) => r.ok)
      .catch(() => false);
  } else {
    form.set("media", JSON.stringify(media));
    ok = await fetch(`${api}/sendMediaGroup`, { method: "POST", body: form, signal: AbortSignal.timeout(60_000) })
      .then(async (r) => {
        if (!r.ok) console.warn("[telegram] album failed", r.status, (await r.text()).slice(0, 200));
        return r.ok;
      })
      .catch((e) => {
        console.warn("[telegram] album failed", (e as Error).message);
        return false;
      });
  }
  if (!ok) return false;
  await fetch(`${api}/sendMessage`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text: `${p.text}\n${p.link}`, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
  await db
    .insert(schema.activityLog)
    .values({ source: "studio", summary: p.summary.slice(0, 500), level: "info", meta: { href: p.link } })
    .catch(() => undefined);
  return true;
}

/**
 * Sends the latest pictures (up to 6 thumbnails and 4 covers) to Kalyan's Telegram, then asks for his OK.
 * Returns false when Telegram isn't set up or nothing could be sent (the caller then sends the plain link).
 */
export async function sendPicturesForOk(p: { packageId: string; title: string; draft: boolean; heading?: string }): Promise<boolean> {
  const all = await numberedImages(p.packageId);
  const pick = [...all.filter((i) => i.kind === "thumbnail").slice(-6), ...all.filter((i) => i.kind === "cover").slice(-4)];
  const bestT = pick.find((i) => i.kind === "thumbnail" && i.chosen);
  const bestC = pick.find((i) => i.kind === "cover" && i.chosen);
  const example = [bestT ? `thumbnail ${bestT.number}` : null, bestC ? `cover ${bestC.number}` : null].filter(Boolean).join(" and ") || "thumbnail 1";
  return sendAlbum({
    images: pick,
    link: `${(process.env.SITE_URL ?? "").replace(/\/$/, "")}/packages/${p.packageId}`,
    summary: `📸 Sent ${pick.length} pictures to Telegram for your OK: “${p.title}”`,
    text: `${p.heading ?? "📸 Pictures ready"} for “${p.title}”.
Nothing is uploaded until you OK them. Reply here, e.g. “${example} are good”, and I'll ${
      p.draft ? "save it to YouTube as a Private draft (Instagram waits for your “Post to Instagram”)" : "publish it with those pictures"
    }. Or tell me what to change and I'll make new ones.`,
  });
}
