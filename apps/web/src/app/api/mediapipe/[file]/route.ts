import { readFile } from "node:fs/promises";
import path from "node:path";

/** Serves MediaPipe's WebAssembly runtime (from the npm package) for the face cut-out in Settings. */
const FILES: Record<string, string> = {
  "vision_wasm_internal.js": "text/javascript",
  "vision_wasm_internal.wasm": "application/wasm",
  "vision_wasm_module_internal.js": "text/javascript",
  "vision_wasm_module_internal.wasm": "application/wasm",
};

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const type = FILES[file];
  if (!type) return new Response("Not found", { status: 404 });
  const body = await readFile(path.join(process.cwd(), "node_modules/@mediapipe/tasks-vision/wasm", file)).catch(() => null);
  if (!body) return new Response("MediaPipe isn't installed", { status: 500 });
  return new Response(new Uint8Array(body), { headers: { "content-type": type, "cache-control": "public, max-age=604800, immutable" } });
}
