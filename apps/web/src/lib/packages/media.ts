import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { PackageTranscript } from "@yaos/database";

/**
 * Files and media work for Upload Packages. Videos live on the VPS disk in MEDIA_DIR
 * (default: apps/web/.media, git-ignored), one folder per package.
 * ffmpeg/ffprobe must be installed on the server (setup.sh installs them).
 */

export function mediaDir(): string {
  return process.env.MEDIA_DIR || path.join(process.cwd(), ".media");
}

export function packageDir(id: string): string {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("bad package id");
  return path.join(mediaDir(), id);
}

export function safeExt(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase();
  return /^\.(mp4|mov|m4v|webm|mkv)$/.test(ext) ? ext : ".mp4";
}

export async function fileSize(file: string): Promise<number> {
  return stat(file).then((s) => s.size).catch(() => 0);
}

export async function removePackageFiles(id: string): Promise<void> {
  await rm(packageDir(id), { recursive: true, force: true });
}

function run(bin: string, args: string[], timeoutMs = 20 * 60_000): Promise<{ stdout: Buffer; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args);
    const out: Buffer[] = [];
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.stdout.on("data", (d: Buffer) => out.push(d));
    child.stderr.on("data", (d: Buffer) => (stderr = (stderr + d.toString()).slice(-4000)));
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(new Error(`${bin} isn't installed on the server (${err.message}). On the VPS: apt install -y ffmpeg`));
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout: Buffer.concat(out), stderr });
      else reject(new Error(`${bin} failed (${code}): ${stderr.slice(-400)}`));
    });
  });
}

export interface Probe {
  durationSec: number;
  width: number;
  height: number;
  format: "long" | "short";
}

export async function probeVideo(file: string): Promise<Probe> {
  const { stdout } = await run("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file], 60_000);
  const info = JSON.parse(stdout.toString()) as {
    format?: { duration?: string };
    streams?: { codec_type?: string; width?: number; height?: number; tags?: { rotate?: string }; side_data_list?: { rotation?: number }[] }[];
  };
  const v = info.streams?.find((s) => s.codec_type === "video");
  if (!v) throw new Error("This file has no video track. Is it a video?");
  const rotated = Math.abs(Number(v.tags?.rotate ?? v.side_data_list?.[0]?.rotation ?? 0)) % 180 === 90;
  const width = (rotated ? v.height : v.width) ?? 0;
  const height = (rotated ? v.width : v.height) ?? 0;
  const durationSec = Number(info.format?.duration ?? 0);
  // Vertical and up to 3 minutes: a Short (YouTube) and a Reel (Instagram).
  const format = height > width && durationSec <= 180 ? "short" : "long";
  return { durationSec, width, height, format };
}

/** Mono 16 kHz MP3: small enough to send for transcription, even for an hour of video. */
export async function extractAudio(file: string, out: string): Promise<void> {
  await run("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "48k", out]);
}

/** One JPEG frame at `at` seconds, `width` px wide, as a data: URL. */
export async function frameAt(file: string, at: number, width = 640): Promise<string> {
  const { stdout } = await run(
    "ffmpeg",
    ["-loglevel", "error", "-ss", at.toFixed(2), "-i", file, "-frames:v", "1", "-vf", `scale=${width}:-2`, "-q:v", "4", "-f", "image2", "-c:v", "mjpeg", "pipe:1"],
    120_000,
  );
  if (!stdout.length) throw new Error(`no frame at ${at}s`);
  return `data:image/jpeg;base64,${stdout.toString("base64")}`;
}

/** Evenly spread frames (skipping the very start and end). */
export async function sampleFrames(file: string, durationSec: number, count = 10): Promise<{ at: number; dataUrl: string }[]> {
  const frames: { at: number; dataUrl: string }[] = [];
  const start = Math.min(2, durationSec * 0.03);
  const span = Math.max(0.1, durationSec * 0.97 - start);
  for (let i = 0; i < count; i++) {
    const at = start + (span * (i + 0.5)) / count;
    const dataUrl = await frameAt(file, at).catch(() => null);
    if (dataUrl) frames.push({ at: Math.round(at * 10) / 10, dataUrl });
  }
  return frames;
}

/** Any image data: URL → JPEG at most `width`x`height` (YouTube wants under 2 MB; Instagram covers must be JPEG). */
export async function toJpeg(dataUrl: string, width: number, height: number, dir: string): Promise<Buffer> {
  const m = dataUrl.match(/^data:image\/([a-z]+);base64,(.+)$/);
  if (!m) throw new Error("not an image");
  await mkdir(dir, { recursive: true });
  const src = path.join(dir, `in-${Date.now()}.${m[1] === "jpeg" ? "jpg" : m[1]}`);
  await writeFile(src, Buffer.from(m[2]!, "base64"));
  try {
    const { stdout } = await run(
      "ffmpeg",
      ["-loglevel", "error", "-i", src, "-vf", `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height}`, "-q:v", "3", "-f", "image2", "-c:v", "mjpeg", "pipe:1"],
      60_000,
    );
    return stdout;
  } finally {
    await rm(src, { force: true });
  }
}

/** A smaller JPEG copy of a picture (longest side `max`), to show it to the AI. */
export async function shrinkImage(dataUrl: string, max: number, dir: string): Promise<string> {
  const m = dataUrl.match(/^data:image\/([a-z]+);base64,(.+)$/);
  if (!m) throw new Error("not an image");
  await mkdir(dir, { recursive: true });
  const src = path.join(dir, `in-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${m[1] === "jpeg" ? "jpg" : m[1]}`);
  await writeFile(src, Buffer.from(m[2]!, "base64"));
  try {
    const { stdout } = await run(
      "ffmpeg",
      ["-loglevel", "error", "-i", src, "-vf", `scale='min(${max},iw)':'min(${max},ih)':force_original_aspect_ratio=decrease`, "-q:v", "4", "-f", "image2", "-c:v", "mjpeg", "pipe:1"],
      60_000,
    );
    return `data:image/jpeg;base64,${stdout.toString("base64")}`;
  } finally {
    await rm(src, { force: true });
  }
}

// ------------------------------------------------------------------ Google Drive

export function driveFileId(url: string): string | null {
  const m = url.match(/\/file\/d\/([A-Za-z0-9_-]{10,})/) ?? url.match(/[?&]id=([A-Za-z0-9_-]{10,})/) ?? url.match(/\/d\/([A-Za-z0-9_-]{10,})/);
  return m?.[1] ?? null;
}

/**
 * Download a Drive file shared as "Anyone with the link". Streams to disk and reports progress.
 * Private files can't be read without signing in to Drive, so we say how to share it.
 */
export async function downloadDrive(url: string, dest: string, onProgress: (bytes: number, total: number | null) => Promise<void>): Promise<{ fileName: string | null; size: number }> {
  const id = driveFileId(url);
  if (!id) throw new Error("That doesn't look like a Google Drive file link. Open the file in Drive → Share → Copy link.");
  const res = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`, { redirect: "follow" });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || type.includes("text/html") || !res.body) {
    throw new Error("Google Drive didn't give the file. In Drive: Share → General access → \"Anyone with the link\" (Viewer), then try again.");
  }
  const total = Number(res.headers.get("content-length")) || null;
  const fileName = res.headers.get("content-disposition")?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)?.[1] ?? null;
  await mkdir(path.dirname(dest), { recursive: true });
  let bytes = 0;
  let last = 0;
  const counted = Readable.fromWeb(res.body as import("node:stream/web").ReadableStream).on("data", (chunk: Buffer) => {
    bytes += chunk.length;
    if (Date.now() - last > 5000) {
      last = Date.now();
      void onProgress(bytes, total);
    }
  });
  await pipeline(counted, createWriteStream(dest));
  await onProgress(bytes, total);
  return { fileName: fileName ? decodeURIComponent(fileName) : null, size: bytes };
}

// ------------------------------------------------------------------ ElevenLabs transcript

interface ScribeWord {
  text: string;
  start: number;
  end: number;
  type: "word" | "spacing" | "audio_event";
}

/** Words → sentence-ish segments (break on . ? ! or a pause, max ~25 words). */
export function segmentWords(words: ScribeWord[]): PackageTranscript["segments"] {
  const segs: PackageTranscript["segments"] = [];
  let cur: ScribeWord[] = [];
  const flush = () => {
    const text = cur.map((w) => w.text).join("").replace(/\s+/g, " ").trim();
    if (text) segs.push({ start: cur[0]!.start, end: cur[cur.length - 1]!.end, text });
    cur = [];
  };
  let prevEnd = 0;
  for (const w of words) {
    if (w.type === "audio_event") continue;
    if (w.type === "word" && cur.length && w.start - prevEnd > 1.2) flush();
    cur.push(w);
    if (w.type === "word") {
      prevEnd = w.end;
      const count = cur.filter((x) => x.type === "word").length;
      if (/[.?!]$/.test(w.text) && count >= 4) flush();
      else if (count >= 25) flush();
    }
  }
  flush();
  return segs;
}

export async function transcribe(audioFile: string): Promise<PackageTranscript> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error("ELEVENLABS_API_KEY isn't set on the server. Add it to /srv/kalyan-os/.env and restart.");
  const audio = await readFile(audioFile);
  let lastError = "";
  for (const model of [process.env.ELEVENLABS_STT_MODEL || "scribe_v2", "scribe_v1"]) {
    const form = new FormData();
    form.append("model_id", model);
    form.append("timestamps_granularity", "word");
    form.append("tag_audio_events", "false");
    form.append("file", new Blob([audio], { type: "audio/mpeg" }), "audio.mp3");
    const res = await fetch(`${process.env.ELEVENLABS_API_URL || "https://api.elevenlabs.io"}/v1/speech-to-text`, {
      method: "POST",
      headers: { "xi-api-key": key },
      body: form,
      signal: AbortSignal.timeout(30 * 60_000),
    });
    const body = await res.text();
    if (!res.ok) {
      if (res.status === 401) throw new Error("ElevenLabs says the API key isn't valid. Check ELEVENLABS_API_KEY in /srv/kalyan-os/.env, restart, then press Try again.");
      if (res.status === 402) throw new Error("ElevenLabs says the plan has no transcription credits left. Top up, then press Try again.");
      lastError = `ElevenLabs ${model} (${res.status}): ${body.slice(0, 300)}`;
      continue;
    }
    const json = JSON.parse(body) as { language_code?: string; text?: string; words?: ScribeWord[] };
    const segments = segmentWords(json.words ?? []);
    if (!segments.length) throw new Error("The transcript came back empty. Does the video have speech?");
    return { language: json.language_code ?? null, text: json.text ?? segments.map((s) => s.text).join(" "), segments };
  }
  throw new Error(lastError || "ElevenLabs transcription failed");
}
