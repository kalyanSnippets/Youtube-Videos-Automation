import type { Competitor } from "./step-rules";

/**
 * Competitor watch for the Idea step: each followed creator's recent uploads, scored against that
 * creator's own normal (views per hour vs their median), so a small channel's breakout counts and a
 * big channel's ordinary video doesn't. Uses the YouTube Data API key the site already has (free quota:
 * about 3 units per creator).
 */

const API = "https://www.googleapis.com/youtube/v3";
const WINDOW_DAYS = 14;

export interface WatchVideo {
  creator: string;
  title: string;
  url: string;
  publishedAt: string;
  ageDays: number;
  views: number;
  viewsPerHour: number;
  /** Views per hour divided by the creator's median: 2 = twice their normal. */
  vsNormal: number;
  isShort: boolean;
}

export interface CompetitorWatch {
  available: boolean;
  note?: string;
  top: WatchVideo[];
  shorts: WatchVideo[];
  quiet: string[];
}

function seconds(iso: string): number {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  return m ? Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0) : 0;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return 0;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

async function yt<T>(path: string, params: Record<string, string>, key: string): Promise<T> {
  const res = await fetch(`${API}/${path}?${new URLSearchParams({ ...params, key })}`, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`YouTube ${path} ${res.status}`);
  return (await res.json()) as T;
}

interface VideoItem {
  id: string;
  snippet: { title: string; publishedAt: string };
  statistics: { viewCount?: string };
  contentDetails: { duration: string };
}

export async function runCompetitorWatch(competitors: Competitor[], now = Date.now()): Promise<CompetitorWatch> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return { available: false, note: "YOUTUBE_API_KEY is not set, so the competitor watch was skipped.", top: [], shorts: [], quiet: [] };
  if (!competitors.length) return { available: false, note: "No creators in the watch list (Settings → Step rules).", top: [], shorts: [], quiet: [] };

  const all: WatchVideo[] = [];
  const quiet: string[] = [];
  const errors: string[] = [];
  await Promise.all(
    competitors.map(async (c) => {
      try {
        const list = await yt<{ items?: { contentDetails: { videoId: string } }[] }>(
          "playlistItems",
          { part: "contentDetails", playlistId: `UU${c.channelId.slice(2)}`, maxResults: "25" },
          key,
        );
        const ids = (list.items ?? []).map((i) => i.contentDetails.videoId);
        if (!ids.length) return quiet.push(c.name);
        const vids = await yt<{ items?: VideoItem[] }>("videos", { part: "snippet,statistics,contentDetails", id: ids.join(",") }, key);
        const rows = (vids.items ?? []).map((v) => {
          const ageHours = Math.max(1, (now - Date.parse(v.snippet.publishedAt)) / 3_600_000);
          const views = Number(v.statistics.viewCount ?? 0);
          return {
            creator: c.name,
            title: v.snippet.title,
            url: `https://www.youtube.com/watch?v=${v.id}`,
            publishedAt: v.snippet.publishedAt.slice(0, 10),
            ageDays: Math.round((ageHours / 24) * 10) / 10,
            views,
            viewsPerHour: Math.round(views / ageHours),
            vsNormal: 0,
            isShort: seconds(v.contentDetails.duration) <= 61,
          };
        });
        // The creator's normal, per format: long videos and Shorts behave very differently.
        for (const short of [false, true]) {
          const group = rows.filter((r) => r.isShort === short);
          const norm = median(group.map((r) => r.viewsPerHour)) || 1;
          for (const r of group) r.vsNormal = Math.round((r.viewsPerHour / norm) * 10) / 10;
        }
        const recent = rows.filter((r) => r.ageDays <= WINDOW_DAYS);
        if (!recent.length) quiet.push(c.name);
        all.push(...recent);
      } catch (e) {
        errors.push(`${c.name}: ${(e as Error).message}`);
      }
    }),
  );
  const byBreakout = (a: WatchVideo, b: WatchVideo) => b.vsNormal - a.vsNormal || b.viewsPerHour - a.viewsPerHour;
  return {
    available: true,
    note: errors.length ? `Couldn't read: ${errors.join("; ")}` : undefined,
    top: all.filter((v) => !v.isShort).sort(byBreakout).slice(0, 6),
    shorts: all.filter((v) => v.isShort).sort(byBreakout).slice(0, 3),
    quiet,
  };
}

export function competitorWatchPrompt(w: CompetitorWatch): string {
  if (!w.available) return `\n\nCOMPETITOR WATCH: not available (${w.note}). Say so in the report; don't invent competitor videos.`;
  const line = (v: WatchVideo) =>
    `- ${v.creator}: "${v.title}" (${v.url}), ${v.publishedAt}, ${v.views.toLocaleString("en")} views, ${v.viewsPerHour}/hour = ${v.vsNormal}x their normal`;
  return [
    `\n\nCOMPETITOR WATCH (real YouTube data, last ${WINDOW_DAYS} days, ranked by how far each video beats its own creator's normal):`,
    w.top.length ? w.top.map(line).join("\n") : "- No long videos from the followed creators in the window.",
    w.shorts.length ? `Shorts:\n${w.shorts.map(line).join("\n")}` : "",
    w.quiet.length ? `No uploads in the window: ${w.quiet.join(", ")}.` : "",
    w.note ? `Note: ${w.note}` : "",
    "Pick the top 3 of these for competitorWatch.picks (use these exact titles, links and numbers), choose one, and turn it into Kalyan's own angle.",
  ]
    .filter(Boolean)
    .join("\n");
}
