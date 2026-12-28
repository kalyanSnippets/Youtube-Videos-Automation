/**
 * Browser side: send a file to an upload route in 8 MB pieces, in order, retrying a piece up to 3 times
 * after a dropped connection. Headers: x-offset, x-total, x-name. Returns the last answer.
 */
export async function uploadInPieces(
  url: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<{ done?: boolean; message?: string; error?: string }> {
  const CHUNK = 8 * 1024 * 1024;
  let offset = 0;
  let last: { done?: boolean; message?: string; error?: string } = {};
  while (offset < file.size) {
    const piece = file.slice(offset, offset + CHUNK);
    for (let tries = 0; ; tries++) {
      try {
        const res = await fetch(url, {
          method: "PUT",
          headers: { "x-offset": String(offset), "x-total": String(file.size), "x-name": encodeURIComponent(file.name) },
          body: piece,
        });
        last = await res.json().catch(() => ({ error: `Upload failed (${res.status})` }));
        if (!res.ok) throw Object.assign(new Error(last.error ?? `Upload failed (${res.status})`), { final: res.status < 500 });
        break;
      } catch (error) {
        if ((error as { final?: boolean }).final || tries >= 2) throw error;
        await new Promise((r) => setTimeout(r, 1500 * (tries + 1)));
      }
    }
    offset += piece.size;
    onProgress(Math.round((offset / file.size) * 100));
  }
  return last;
}

export const MAX_UPLOAD_MB = 500;
export const SMALL_FILE_BYTES = 5 * 1024 * 1024;
