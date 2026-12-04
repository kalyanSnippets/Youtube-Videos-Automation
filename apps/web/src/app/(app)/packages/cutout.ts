"use client";

/**
 * Removes the background from a face photo in the browser with Google's MediaPipe selfie model
 * (free, runs on this device). The thumbnails use this cut-out of the REAL photo, so the face is
 * never redrawn by AI. The model file comes from Google's storage, the runtime from our own site.
 */
const MODEL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite";

type Segmenter = import("@mediapipe/tasks-vision").ImageSegmenter;
let segmenter: Promise<Segmenter> | null = null;

function getSegmenter(): Promise<Segmenter> {
  segmenter ??= (async () => {
    const { FilesetResolver, ImageSegmenter } = await import("@mediapipe/tasks-vision");
    const fileset = await FilesetResolver.forVisionTasks("/api/mediapipe");
    return ImageSegmenter.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL, delegate: "CPU" },
      runningMode: "IMAGE",
      outputCategoryMask: false,
      outputConfidenceMasks: true,
    });
  })();
  segmenter.catch(() => (segmenter = null));
  return segmenter;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Couldn't read the photo"));
    img.src = src;
  });
}

/** A photo (data URL) → the same photo with a transparent background (WEBP or PNG data URL, max 1000px). */
export async function cutOut(photo: string, max = 1000): Promise<string> {
  const img = await loadImage(photo);
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);

  const seg = await getSegmenter();
  const result = seg.segment(canvas);
  const masks = result.confidenceMasks ?? [];
  // Multiclass model: mask 0 is "background"; everything else (hair, face, body, clothes) is the person.
  const bg = masks[0];
  if (!bg) throw new Error("The cut-out model gave no mask");
  const mw = bg.width;
  const mh = bg.height;
  const conf = bg.getAsFloat32Array();
  const data = ctx.getImageData(0, 0, w, h);
  // Bilinear sampling, so a small mask still gives smooth edges on a big photo.
  const at = (x: number, y: number) => conf[Math.min(mh - 1, y) * mw + Math.min(mw - 1, x)]!;
  for (let y = 0; y < h; y++) {
    const fy = (y + 0.5) * (mh / h) - 0.5;
    const y0 = Math.max(0, Math.floor(fy));
    const ty = Math.max(0, fy - y0);
    for (let x = 0; x < w; x++) {
      const fx = (x + 0.5) * (mw / w) - 0.5;
      const x0 = Math.max(0, Math.floor(fx));
      const tx = Math.max(0, fx - x0);
      const b = (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
      // Soft but firm edge: below 0.25 is gone, above 0.75 is solid.
      const a = Math.max(0, Math.min(1, (1 - b - 0.25) / 0.5));
      data.data[(y * w + x) * 4 + 3] = Math.round(a * 255);
    }
  }
  masks.forEach((m) => m.close());
  result.close?.();
  ctx.putImageData(data, 0, 0);
  const webp = canvas.toDataURL("image/webp", 0.9);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/png");
}
