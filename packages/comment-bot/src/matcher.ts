import type { LibraryEntry } from "./types";

/** "#Fable!" -> "FABLE". Used when saving resources so keywords match consistently. */
export function normaliseKeyword(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/^[#"'“”‘’\s]+|[#"'“”‘’\s.!?,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .toUpperCase();
}

/** "game, GAME / #Games" -> ["GAME", "GAMES"]. A keyword box may hold several words, separated by commas. */
export function splitKeywords(raw: string | null | undefined): string[] {
  return [...new Set((raw ?? "").split(/[,/|\n;]+/).map(normaliseKeyword).filter(Boolean))];
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Finds the library entry whose keyword appears in the comment as a whole word, ignoring case,
 * a leading # and surrounding punctuation/emoji. "fable!!", "#Fable", "FABLE please 🙏" all match
 * FABLE; "fables" and "unfabled" do not. Multi-word keywords match with any whitespace between words.
 * When several match, the earliest one in the comment wins.
 */
export function matchKeyword(commentText: string, entries: LibraryEntry[]): { entry: LibraryEntry; keyword: string } | null {
  const text = commentText.normalize("NFKC");
  let best: { entry: LibraryEntry; keyword: string; index: number } | null = null;
  for (const entry of entries) {
    for (const keyword of entry.keywords) {
      // Any capitalisation, an optional # in front, and a plural ("games") all count.
      const pattern = keyword.split(" ").map(escapeRegExp).join("\\s+");
      const re = new RegExp(`(?<![\\p{L}\\p{N}_])#?${pattern}(?:e?s)?(?![\\p{L}\\p{N}_])`, "iu");
      const m = re.exec(text);
      if (m && (!best || m.index < best.index)) best = { entry, keyword, index: m.index };
    }
  }
  return best ? { entry: best.entry, keyword: best.keyword } : null;
}

/** Emoji parts that aren't pictures themselves: skin tones, joiners, variation selectors, keycaps, tags. */
const EMOJI_GLUE = /[\u{1F3FB}-\u{1F3FF}\u200D\uFE0E\uFE0F\u20E3\u{E0020}-\u{E007F}]/gu;
const PICTURE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/gu;

/** "🔥", "🔥🔥 🙌", "❤️!" are emoji-only; "🔥 nice", "ok" and "" are not. */
export function isEmojiOnly(commentText: string): boolean {
  const text = commentText.normalize("NFC");
  if (!PICTURE.test(text)) return false;
  PICTURE.lastIndex = 0;
  return text.replace(PICTURE, "").replace(EMOJI_GLUE, "").replace(/[\s!.,?]+/g, "") === "";
}

/**
 * A post set to send its resource to every comment, or to emoji-only comments, and this comment
 * qualifies. Only entries for the post the comment is on count.
 */
export function matchSendToAll(commentText: string, mediaId: string | undefined, entries: LibraryEntry[]): LibraryEntry | null {
  if (!mediaId) return null;
  return (
    entries.find((e) => e.sendTo && !e.comingSoon && e.mediaIds?.includes(mediaId) && (e.sendTo === "all" || isEmojiOnly(commentText))) ?? null
  );
}

/** The comment says more than just the keyword, and reads like a question. */
export function looksLikeQuestion(commentText: string, keyword?: string): boolean {
  let rest = commentText;
  if (keyword) rest = rest.replace(new RegExp(`#?${escapeRegExp(keyword).replace(/ /g, "\\s+")}`, "iu"), " ");
  rest = rest.trim();
  if (rest.split(/\s+/).filter(Boolean).length < 3) return false;
  return /\?/.test(rest) || /^(how|what|why|when|where|which|who|can|could|does|do|is|are|will|would|should)\b/i.test(rest);
}
