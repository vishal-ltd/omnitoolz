/** Social post length / hashtag analysis and thread splitting (pure, unit-testable). */

export interface SocialPreset {
  id: string;
  label: string;
  width: number;
  height: number;
}

/** Common social/OG canvas sizes, in CSS pixels at 1×. */
export const SOCIAL_PRESETS: SocialPreset[] = [
  { id: "instagram-post", label: "Instagram Post", width: 1080, height: 1080 },
  { id: "instagram-story", label: "Instagram Story", width: 1080, height: 1920 },
  { id: "x-post", label: "X Post", width: 1600, height: 900 },
  { id: "x-header", label: "X Header", width: 1500, height: 500 },
  { id: "youtube-thumbnail", label: "YouTube Thumbnail", width: 1280, height: 720 },
  { id: "linkedin-post", label: "LinkedIn Post", width: 1200, height: 627 },
  { id: "linkedin-banner", label: "LinkedIn Banner", width: 1584, height: 396 },
  { id: "open-graph", label: "OG Card", width: 1200, height: 630 },
];

export interface PlatformLimit {
  id: string;
  name: string;
  limit: number;
}

/** Common post limits; platforms change them, so they are advisory. */
export const platformLimits: PlatformLimit[] = [
  { id: "x", name: "X / Twitter", limit: 280 },
  { id: "threads", name: "Threads", limit: 500 },
  { id: "instagram", name: "Instagram", limit: 2200 },
  { id: "tiktok", name: "TikTok", limit: 2200 },
  { id: "linkedin", name: "LinkedIn", limit: 3000 },
  { id: "youtube", name: "YouTube", limit: 5000 },
  { id: "facebook", name: "Facebook", limit: 63206 },
];

export interface HashtagCount {
  /** First spelling seen, without the #. */
  tag: string;
  count: number;
}

/** Case-insensitive hashtag tally, most used first. */
export function extractHashtags(text: string): HashtagCount[] {
  const counts = new Map<string, HashtagCount>();
  for (const match of text.matchAll(/#([\p{L}\p{N}_]+)/gu)) {
    const raw = match[1];
    const key = raw.toLowerCase();
    const existing = counts.get(key);
    if (existing) existing.count += 1;
    else counts.set(key, { tag: raw, count: 1 });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export interface PlatformStatus extends PlatformLimit {
  remaining: number;
  over: boolean;
}

export interface SocialAnalysis {
  /** Code points, which matches most platforms better than UTF-16 length. */
  characters: number;
  charactersNoSpaces: number;
  words: number;
  hashtags: HashtagCount[];
  mentions: number;
  links: number;
  platforms: PlatformStatus[];
}

export function analyzeSocialPost(text: string): SocialAnalysis {
  const characters = Array.from(text).length;
  const trimmed = text.trim();
  return {
    characters,
    charactersNoSpaces: Array.from(text.replace(/\s/g, "")).length,
    words: trimmed ? trimmed.split(/\s+/).length : 0,
    hashtags: extractHashtags(text),
    mentions: (text.match(/@[\p{L}\p{N}_.]+/gu) ?? []).length,
    links: (text.match(/https?:\/\/\S+/gu) ?? []).length,
    platforms: platformLimits.map((platform) => ({
      ...platform,
      remaining: platform.limit - characters,
      over: characters > platform.limit,
    })),
  };
}

export interface ThreadPost {
  /** 1-based position in the thread. */
  index: number;
  /** Total number of posts. */
  total: number;
  /** Numbered text ready to paste, e.g. "1/3 …". */
  text: string;
  /** The chunk without numbering. */
  body: string;
  /** Code points in `text`, numbering included. */
  characters: number;
}

function codePointLength(value: string): number {
  return Array.from(value).length;
}

/**
 * Widest numbering prefix for a thread of `total` posts: "9/9 " is 4 code
 * points, "10/10 " is 6. Reserving the widest keeps every post inside the
 * limit even when the count gains a digit.
 */
export function threadPrefixLength(total: number): number {
  const digits = String(Math.max(1, Math.floor(total))).length;
  return digits * 2 + 2; // "n/n "
}

function hardSplitWord(word: string, budget: number): string[] {
  const chars = Array.from(word);
  const chunks: string[] = [];
  for (let start = 0; start < chars.length; start += budget) {
    chunks.push(chars.slice(start, start + budget).join(""));
  }
  return chunks;
}

/** Greedy word packing for a sentence that is longer than one post. */
function packWords(sentence: string, budget: number, out: string[]): void {
  let current = "";
  for (const word of sentence.split(/\s+/).filter((part) => part.length > 0)) {
    const pieces = codePointLength(word) > budget ? hardSplitWord(word, budget) : [word];
    for (const piece of pieces) {
      const candidate = current ? `${current} ${piece}` : piece;
      if (codePointLength(candidate) <= budget) {
        current = candidate;
      } else {
        if (current) out.push(current);
        current = piece;
      }
    }
  }
  if (current) out.push(current);
}

/** Sentence-ish units: terminal punctuation stays attached, newlines are breaks. */
function splitSentences(text: string): string[] {
  return (text.match(/[^.!?…\n]+[.!?…]+["'”’)\]]*|[^.!?…\n]+/g) ?? [])
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0);
}

/** Greedy packing that prefers sentence boundaries, then word boundaries. */
function splitBodies(text: string, budget: number): string[] {
  const out: string[] = [];
  let current = "";
  for (const sentence of splitSentences(text)) {
    const candidate = current ? `${current} ${sentence}` : sentence;
    if (codePointLength(candidate) <= budget) {
      current = candidate;
      continue;
    }
    if (current) {
      out.push(current);
      current = "";
    }
    if (codePointLength(sentence) <= budget) {
      current = sentence;
    } else {
      packWords(sentence, budget, out);
    }
  }
  if (current) out.push(current);
  return out;
}

/**
 * Split a long post into numbered thread posts, none longer than `limit` code
 * points (numbering included). Breaks prefer sentence boundaries, then words,
 * and only split inside a word when it cannot fit on its own.
 */
export function splitThread(text: string, limit: number): ThreadPost[] {
  const source = text.trim();
  if (!source) return [];
  const cap = Math.max(1, Math.floor(limit));

  // The numbering width depends on the post count, which depends on the
  // numbering width. Widening only ever adds posts, so this converges.
  let total = 1;
  let bodies: string[] = [];
  for (let pass = 0; pass < 10; pass++) {
    bodies = splitBodies(source, Math.max(1, cap - threadPrefixLength(total)));
    if (bodies.length <= total) break;
    total = bodies.length;
  }
  total = Math.max(1, bodies.length);

  return bodies.map((body, position) => {
    const index = position + 1;
    const numbered = `${index}/${total} ${body}`;
    return {
      index,
      total,
      text: numbered,
      body,
      characters: codePointLength(numbered),
    };
  });
}
