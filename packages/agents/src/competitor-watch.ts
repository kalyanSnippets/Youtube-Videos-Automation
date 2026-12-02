import type { Competitor } from "./step-rules";

/**
 * Creator watch for Idea & Research: for each followed creator, their recent uploads scored against
 * that creator's own normal (views per hour vs their median), so a small channel's breakout counts and a
 * big channel's ordinary video doesn't. The reference video is the biggest breakout of the last 14 days.
 * Uses the site's YouTube Data API key (about 3 quota units per creator; 100 more to look up a creator
 * by name).
 */

const API = "https://www.googleapis.com/youtube/v3";
const WINDOW_DAYS = 14;

export interface WatchVideo {
  creator: string;
  videoId: string;
  title: string;
  url: string;
  thumbnail: string;
  description: string;
  publishedAt: string;
  ageDays: number;
  views: number;
  viewsPerHour: number;
  /** Views per hour divided by the creator's median for that format: 2 = twice their normal. */
  vsNormal: number;
  isShort: boolean;
}

export interface CreatorReference {
  name: string;
  channelId: string | null;
  channelTitle: string | null;
  handle: string | null;
  avatar: string | null;
  subscribers: number | null;
  reference: WatchVideo | null;
  /** Why there's no reference, or a caveat (e.g. "no breakout: their best recent video"). */
  note: string | null;
  discovered?: boolean;
}

/** Kept for older callers. */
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

interface Thumbs {
  default?: { url: string };
  medium?: { url: string };
  high?: { url: string };
}
interface ChannelItem {
  id: string;
  snippet: { title: string; customUrl?: string; thumbnails?: Thumbs };
  statistics?: { subscriberCount?: string; hiddenSubscriberCount?: boolean };
}
interface VideoItem {
  id: string;
  snippet: { title: string; description?: string; publishedAt: string; thumbnails?: Thumbs };
  statistics: { viewCount?: string };
  contentDetails: { duration: string };
}

/** Find the channel: by id, then by @handle, then by searching the name. */
async function findChannel(c: Competitor, key: string): Promise<ChannelItem | null> {
  const part = "snippet,statistics";
  if (c.channelId) {
    const r = await yt<{ items?: ChannelItem[] }>("channels", { part, id: c.channelId }, key);
    if (r.items?.[0]) return r.items[0];
  }
  if (c.handle) {
    const r = await yt<{ items?: ChannelItem[] }>("channels", { part, forHandle: c.handle.replace(/^@?/, "@") }, key);
    if (r.items?.[0]) return r.items[0];
  }
  const s = await yt<{ items?: { id: { channelId: string } }[] }>("search", { part: "snippet", type: "channel", q: c.name, maxResults: "1" }, key);
  const id = s.items?.[0]?.id.channelId;
  if (!id) return null;
  const r = await yt<{ items?: ChannelItem[] }>("channels", { part, id }, key);
  return r.items?.[0] ?? null;
}

async function recentVideos(channelId: string, creator: string, key: string, now: number): Promise<WatchVideo[]> {
  const list = await yt<{ items?: { contentDetails: { videoId: string } }[] }>(
    "playlistItems",
    { part: "contentDetails", playlistId: `UU${channelId.slice(2)}`, maxResults: "25" },
    key,
  );
  const ids = (list.items ?? []).map((i) => i.contentDetails.videoId);
  if (!ids.length) return [];
  const vids = await yt<{ items?: VideoItem[] }>("videos", { part: "snippet,statistics,contentDetails", id: ids.join(",") }, key);
  const rows: WatchVideo[] = (vids.items ?? []).map((v) => {
    const ageHours = Math.max(1, (now - Date.parse(v.snippet.publishedAt)) / 3_600_000);
    const views = Number(v.statistics.viewCount ?? 0);
    const t = v.snippet.thumbnails;
    return {
      creator,
      videoId: v.id,
      title: v.snippet.title,
      url: `https://www.youtube.com/watch?v=${v.id}`,
      thumbnail: t?.high?.url ?? t?.medium?.url ?? t?.default?.url ?? `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
      description: (v.snippet.description ?? "").slice(0, 600),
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
  return rows;
}

/** One creator's reference: the biggest breakout of the last 14 days (long videos first). */
export async function creatorReference(c: Competitor, now = Date.now(), discovered = false): Promise<CreatorReference> {
  const key = process.env.YOUTUBE_API_KEY;
  const base: CreatorReference = { name: c.name, channelId: c.channelId ?? null, channelTitle: null, handle: c.handle ?? null, avatar: null, subscribers: null, reference: null, note: null, discovered };
  if (!key) return { ...base, note: "YOUTUBE_API_KEY isn't set on the site, so their videos couldn't be read." };
  try {
    const ch = await findChannel(c, key);
    if (!ch) return { ...base, note: "Couldn't find this channel on YouTube. Check the name or @handle in Settings → Step rules." };
    const info: CreatorReference = {
      ...base,
      channelId: ch.id,
      channelTitle: ch.snippet.title,
      handle: ch.snippet.customUrl ?? base.handle,
      avatar: ch.snippet.thumbnails?.medium?.url ?? ch.snippet.thumbnails?.default?.url ?? null,
      subscribers: ch.statistics?.hiddenSubscriberCount ? null : Number(ch.statistics?.subscriberCount ?? 0) || null,
    };
    const videos = await recentVideos(ch.id, c.name, key, now);
    const recent = videos.filter((v) => v.ageDays <= WINDOW_DAYS);
    const byBreakout = (a: WatchVideo, b: WatchVideo) => b.vsNormal - a.vsNormal || b.viewsPerHour - a.viewsPerHour;
    const best = recent.filter((v) => !v.isShort).sort(byBreakout)[0] ?? recent.filter((v) => v.isShort).sort(byBreakout)[0];
    if (best) return { ...info, reference: best, note: best.vsNormal < 1.2 ? "No clear breakout in 14 days: this is their strongest recent video." : null };
    const latest = videos.filter((v) => !v.isShort).sort((a, b) => a.ageDays - b.ageDays)[0];
    if (latest) return { ...info, reference: latest, note: `No uploads in the last ${WINDOW_DAYS} days: this is their latest video (${latest.publishedAt}).` };
    return { ...info, note: "No public videos found." };
  } catch (e) {
    return { ...base, note: `Couldn't read their videos: ${(e as Error).message}` };
  }
}

export async function creatorReferences(list: Competitor[], now = Date.now(), discovered = false): Promise<CreatorReference[]> {
  return Promise.all(list.map((c) => creatorReference(c, now, discovered)));
}

/** Older Idea Lab: a flat list of breakouts across creators. */
export async function runCompetitorWatch(competitors: Competitor[], now = Date.now()): Promise<CompetitorWatch> {
  if (!process.env.YOUTUBE_API_KEY) return { available: false, note: "YOUTUBE_API_KEY is not set, so the competitor watch was skipped.", top: [], shorts: [], quiet: [] };
  const refs = await creatorReferences(competitors, now);
  const vids = refs.map((r) => r.reference).filter((v): v is WatchVideo => Boolean(v));
  return {
    available: true,
    top: vids.filter((v) => !v.isShort).sort((a, b) => b.vsNormal - a.vsNormal),
    shorts: vids.filter((v) => v.isShort),
    quiet: refs.filter((r) => !r.reference).map((r) => r.name),
  };
}

export function competitorWatchPrompt(w: CompetitorWatch): string {
  if (!w.available) return `\n\nCOMPETITOR WATCH: not available (${w.note}).`;
  return `\n\nCOMPETITOR WATCH:\n${w.top.map((v) => `- ${v.creator}: "${v.title}" (${v.url}) ${v.vsNormal}x their normal`).join("\n")}`;
}
