import { db } from "@yaos/database";
import type { PackageAnalysis, PackageTranscript } from "@yaos/database";
import { checkScene, makeBackground, makeScene, planImages, reviewImages, PASS_SCORE, type PackageMeta } from "@yaos/agents";
import { shrinkImage } from "./media";
import { loadFaces } from "./faces";
import { composeArt } from "./thumbnail-art";
import { gradientBackground, preview, styleBoard, topThumbnails } from "./thumbnail-refs";
import { findLogo, icon3D, type Logo } from "./logos";

/**
 * The picture maker (Kalyan's Thumbnail Director, docs/THUMBNAIL_DIRECTOR.md), shared by Upload Packages and the
 * Thumbnail Studio. Each caller gives where the video's frames come from and where the pictures are saved.
 */

export interface ImagesResult {
  made: number;
  failed: string[];
  faces: number;
  /** The chosen picture's score per kind (null when it couldn't be scored). */
  scores: Record<string, number | null>;
  /** Why the pictures couldn't be scored, if they couldn't. */
  scoreError: string | null;
  /** The scorer's notes on the weak pictures, for the next round. */
  notes: string[];
}

export interface ImageSource {
  /** A folder for temporary files. */
  dir: string;
  /** platforms decides the kinds: "instagram" adds Reel covers. */
  meta: PackageMeta;
  analysis: PackageAnalysis;
  title: string;
  description: string;
  coverText: string;
  transcript: PackageTranscript | null;
  /** Small frames of the video with their times (sent to the planner). */
  frames: { at: number; dataUrl: string }[];
  /** A sharp frame near this time, or null. */
  frameAt: (at: number) => Promise<string | null>;
  log: (step: string, message: string, ok?: boolean) => Promise<void>;
  save: (img: { kind: "thumbnail" | "cover"; data: string; prompt: string }) => Promise<string>;
  setReview: (id: string, review: { score: number; notes: string[] }) => Promise<void>;
  choose: (kind: "thumbnail" | "cover", id: string) => Promise<void>;
}

export async function makeImageSet(src: ImageSource, feedback?: string): Promise<ImagesResult> {
  const analysis = src.analysis;
  const f = src.frames;
  const faces = await loadFaces();
  // 1. Study what the top videos on this topic put on their thumbnails.
  const top = await topThumbnails([analysis.topic, src.title]).catch((e) => ({ refs: [], note: (e as Error).message }));
  // 2. Plan: hook text, which face photo, layout, background.
  const { study, video, tools, ideas } = await planImages(db, {
    meta: src.meta,
    analysis,
    title: src.title,
    coverText: src.coverText,
    frames: f,
    faces: await Promise.all(faces.map((x) => preview(x.cutout ?? x.photo))),
    refs: top.refs,
    styleBoard: await styleBoard().catch(() => []),
    feedback,
    description: src.description,
    transcript: src.transcript,
  });
  // A real proof card needs room beside the words: those thumbnails use a side layout.
  for (const idea of ideas) {
    if (idea.proofAt == null) continue;
    if (idea.layout === "face-center") idea.layout = "face-right";
    if (idea.textArea === "top") idea.textArea = idea.layout === "face-left" ? "right" : "left";
  }
  // The tools' REAL logos (open brand-icon library, else their website icon), as glossy 3D app icons.
  const logos = new Map<string, Logo>();
  for (const t of tools) {
    const l = await findLogo(t).catch(() => null);
    if (l) logos.set(t.name.toLowerCase(), l);
  }
  const iconCache = new Map<string, Buffer>();
  const iconFor = async (name: string, tilt = 0) => {
    const l = logos.get(name.toLowerCase());
    if (!l) return null;
    const key = `${name}:${tilt}`;
    if (!iconCache.has(key)) iconCache.set(key, await icon3D(l, 512, tilt));
    return iconCache.get(key)!;
  };
  await src.log(
    "thumbnails",
    `${
      top.refs.length
        ? `Studied ${top.refs.length} top thumbnails on “${analysis.topic}” (${top.refs.map((r) => r.channel).join(", ")}): ${study.join("; ")}`
        : `Couldn't study top thumbnails (${top.note ?? "none found"}), so planned from your style board.`
    }${video?.surprise ? ` The video's hook: ${video.surprise}.` : ""} Concepts: ${ideas.map((i) => `${i.kind === "cover" ? "cover " : ""}${i.concept || "?"} (${i.mechanism})`).join(", ")}. Logos: ${tools.map((t) => `${t.name} ${logos.has(t.name.toLowerCase()) ? "✓" : "(not found)"}`).join(", ") || "none"}.`,
  );
  // Real photos (not cut-outs) are the face references for the scenes and the face check.
  const facePhotos = await Promise.all(faces.slice(0, 3).map((x) => preview(x.photo, 768)));
  const failed: string[] = [];
  const made: { id: string; kind: string; dataUrl: string; concept: string; evidence: string }[] = [];
  let aiDown = false;
  for (const idea of ideas) {
    // A sharp frame from the chosen moment, bigger than the analysis frames.
    const at = idea.frameAt ?? analysis.thumbnailMoments[0]?.at ?? null;
    const frame = at != null ? await src.frameAt(at) : null;
    const icons = (await Promise.all(idea.icons.map(async (n, i) => ({ name: n, buf: await iconFor(n, idea.icons.length > 1 ? (i ? 10 : -10) : 8) })))).filter(
      (x): x is { name: string; buf: Buffer } => Boolean(x.buf),
    );
    const iconRefs = icons.map((x) => ({ name: x.name, image: `data:image/png;base64,${x.buf.toString("base64")}` }));
    // REAL PROOF: the actual frame from the video, put on as a screenshot card (never redrawn by the AI).
    const proof = idea.proofAt != null ? await src.frameAt(idea.proofAt) : null;
    try {
      let dataUrl: string | null = null;
      let how = "";
      // 1. The creative scene: the AI draws Kalyan doing something with the real logos. Kept only if the strict
      //    face check says it's clearly him (two tries).
      if (!aiDown && facePhotos.length) {
        for (let attempt = 0; attempt < 2 && !dataUrl; attempt++) {
          let scene: { dataUrl: string; label: string };
          try {
            scene = await makeScene(db, idea, { faces: facePhotos, icons: iconRefs, frame });
          } catch (error) {
            failed.push((error as Error).message);
            aiDown = true;
            break;
          }
          const checked = await checkScene(db, { image: scene.dataUrl, faces: facePhotos, icons: iconRefs }).catch((e) => ({ sameFace: 0, logosOk: false, problems: [`the check failed: ${(e as Error).message}`] }));
          if (checked.sameFace >= 85 && checked.logosOk) {
            dataUrl = await composeArt({ kind: idea.kind, background: scene.dataUrl, scene: true, textArea: idea.textArea, face: null, layout: idea.layout, bigWord: idea.bigWord, text: idea.text, tag: idea.tag, arrow: idea.arrow, highlight: idea.highlight, accent: idea.accent, proof });
            how = `AI scene (${scene.label}), face check ${checked.sameFace}/100`;
          } else {
            await src.log("thumbnails", `Threw away a ${idea.kind} scene: face check ${checked.sameFace}/100${checked.logosOk ? "" : ", a logo was wrong"}${checked.problems.length ? ` (${checked.problems.slice(0, 2).join("; ")})` : ""}`, false);
          }
        }
      }
      // 2. Otherwise: your real cut-out photo, the real 3D logos and the words on an AI background (or a video frame).
      if (!dataUrl) {
        let background: string;
        let soften = false;
        let label: string;
        try {
          if (aiDown) throw new Error("skipped: the picture models failed");
          const bg = await makeBackground(db, idea, frame);
          background = bg.dataUrl;
          label = bg.label;
        } catch (error) {
          if (!aiDown) failed.push((error as Error).message);
          aiDown = true;
          background = frame ?? f[0]?.dataUrl ?? (await gradientBackground(idea.accent, idea.kind));
          soften = Boolean(frame ?? f[0]);
          label = frame ?? f[0] ? "a frame from your video" : "a plain background";
        }
        const face = idea.face != null ? faces[idea.face] : undefined;
        dataUrl = await composeArt({
          kind: idea.kind,
          background,
          softenBackground: soften,
          face: face?.cutout ?? null,
          icons: icons.map((x) => x.buf),
          bigWord: idea.bigWord,
          text: idea.text,
          tag: idea.tag,
          arrow: idea.arrow,
          highlight: idea.highlight,
          layout: idea.layout,
          accent: idea.accent,
          proof,
        });
        how = !faces.length
          ? `${label}, without your face (add face photos in Settings)`
          : face && !face.cutout
            ? `${label}, without your face (open Settings once so your photos get cut out)`
            : `your real photo on ${label}`;
      }
      const savedId = await src.save({
          kind: idea.kind,
          data: dataUrl,
          prompt: [
            `${idea.concept ? `${idea.concept} (${idea.mechanism}): ` : ""}${[idea.bigWord, idea.text, idea.tag].filter(Boolean).join(" · ")}`,
            idea.curiosity ? `Curiosity: ${idea.curiosity}` : "",
            idea.evidence ? `Backed by: ${idea.evidence}` : "",
            proof ? `Real proof: the frame at ${Math.round(idea.proofAt!)} s of your video` : "",
            "",
            idea.scene,
            idea.why ? `Idea: ${idea.why}` : "",
            `Made as: ${how}`,
          ]
            .filter((l, i) => l || i === 4)
            .join("\n"),
        });
      made.push({ id: savedId, kind: idea.kind, dataUrl, concept: idea.concept, evidence: idea.evidence });
    } catch (error) {
      failed.push((error as Error).message);
    }
  }
  const scores: Record<string, number | null> = {};
  const notes: string[] = [];
  let scoreError: string | null = null;
  if (made.length) {
    // Smaller JPEG copies: quicker, and well inside the models' picture size limits.
    const small = await Promise.all(
      made.map(async (m) => ({ kind: m.kind, concept: m.concept, evidence: m.evidence, dataUrl: await shrinkImage(m.dataUrl, 768, src.dir).catch(() => m.dataUrl) })),
    );
    const r = await reviewImages(db, { title: src.title, images: small, summary: analysis.summary }).catch((e) => {
      scoreError = (e as Error).message;
      return null;
    });
    const scored = new Map<string, number>();
    if (r) {
      for (const s of r.scores) {
        const m = made[s.index];
        if (!m) continue;
        scored.set(m.id, s.score);
        if (s.score < PASS_SCORE) notes.push(...(s.notes ?? []).map((n) => `${m.kind} (scored ${s.score}): ${n}`));
        const rubric = s.rubric
          ? `Story ${s.rubric.story ?? "?"}/25 · Curiosity ${s.rubric.curiosity ?? "?"}/25 · Truth ${s.rubric.truth ?? "?"}/20 · Phone ${s.rubric.mobile ?? "?"}/15 · Design ${s.rubric.design ?? "?"}/15`
          : null;
        await src.setReview(m.id, { score: s.score, notes: [...(rubric ? [rubric] : []), ...(s.notes ?? [])] });
      }
      if (r.why) await src.log("thumbnails", `Best thumbnail: ${r.why}`);
    }
    const kinds = src.meta.platforms.includes("instagram") ? (["thumbnail", "cover"] as const) : (["thumbnail"] as const);
    for (const kind of kinds) {
      // The highest-scoring picture of this kind (or the first one when nothing was scored).
      const chosen = made.filter((m) => m.kind === kind).sort((a, b) => (scored.get(b.id) ?? -1) - (scored.get(a.id) ?? -1))[0] ?? null;
      scores[kind] = chosen ? (scored.get(chosen.id) ?? null) : null;
      if (!chosen) continue;
      await src.choose(kind, chosen.id);
    }
  }
  return { made: made.length, failed, faces: faces.length, scores, scoreError, notes };
}
