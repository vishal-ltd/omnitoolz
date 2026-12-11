/**
 * Text Workbench core: extraction, find & replace, duplicate detection and
 * detailed text statistics (pure, unit-testable).
 */

import { analyzeText } from "./utils";

export type ExtractKind =
  | "emails"
  | "urls"
  | "numbers"
  | "phones"
  | "hashtags"
  | "mentions"
  | "dates";

export interface FindReplaceOptions {
  regex: boolean;
  caseSensitive: boolean;
}

export interface FindReplaceResult {
  result: string;
  count: number;
}

export interface DuplicateLine {
  line: string;
  count: number;
}

export interface DuplicateWord {
  word: string;
  count: number;
}

export interface DetailedTextStats {
  characters: number;
  words: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  uniqueWords: number;
  longestWord: string;
  readingMinutes: number;
  speakingMinutes: number;
}

// Unicode-aware words, matching analyzeText in utils.ts.
const WORD_RE = /[\p{L}\p{N}](?:[\p{L}\p{N}'’-]*[\p{L}\p{N}])?/gu;

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

// Scheme URLs (http, ftp, www) or bare domains such as "example.com/path".
const URL_RE =
  /\b(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"']+|\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?:\/[^\s<>"']*)?/gi;

const NUMBER_RE = /\d[\d,]*(?:\.\d+)?/g;

// Tolerant of a leading +country code, spaces, dots, dashes and parentheses.
const PHONE_RE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{1,4}\)[\s.-]?)?\d{2,4}(?:[\s.-]\d{2,4}){1,4}/g;

const HASHTAG_RE = /#[\p{L}\p{N}_]+/gu;

const MENTION_RE = /@[\p{L}\p{N}_]+/gu;

// ISO (YYYY-MM-DD) and day-first / month-first (DD/MM/YYYY) dates.
const DATE_RE = /\b(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4})(?!\d)/g;

const TRAILING_PUNCTUATION = /[.,;:!?'"”’)\]}]+$/u;
const DATE_LIKE = /^(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}(?!\d)|\d{1,2}[-/.]\d{1,2}[-/.]\d{4})/;

function collectUrls(text: string): string[] {
  const urls: string[] = [];
  for (const match of text.matchAll(URL_RE)) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    // Skip fragments of email addresses ("jane.doe@example.com").
    if (text[start - 1] === "@" || text[end] === "@") continue;
    const url = match[0].replace(TRAILING_PUNCTUATION, "");
    if (url) urls.push(url);
  }
  return urls;
}

function collectMentions(text: string): string[] {
  const mentions: string[] = [];
  for (const match of text.matchAll(MENTION_RE)) {
    const start = match.index ?? 0;
    const before = start > 0 ? text[start - 1] : "";
    // A mention must not be the domain part of an email address.
    if (/[\p{L}\p{N}_@]/u.test(before)) continue;
    mentions.push(match[0]);
  }
  return mentions;
}

function isPhoneLike(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return false;
  return !DATE_LIKE.test(value);
}

function isValidMonthDay(month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const days = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

function isValidDate(value: string): boolean {
  const parts = value.split(/[-/.]/).map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part))) return false;
  const [a, b, c] = parts;
  const yearFirst = a >= 1000;
  const year = yearFirst ? a : c;
  const first = yearFirst ? b : a;
  const second = yearFirst ? c : b;
  if (year < 1000 || year > 2999) return false;
  // Accept DD/MM and MM/DD orderings when either one is a real date.
  return isValidMonthDay(first, second) || isValidMonthDay(second, first);
}

/** Pull matches of one kind out of free text, deduped in first-seen order. */
export function extractMatches(text: string, kind: ExtractKind): string[] {
  let matches: string[] = [];

  switch (kind) {
    case "emails":
      matches = text.match(EMAIL_RE) ?? [];
      break;
    case "urls":
      matches = collectUrls(text);
      break;
    case "numbers":
      matches = text.match(NUMBER_RE) ?? [];
      break;
    case "phones":
      matches = (text.match(PHONE_RE) ?? []).filter(isPhoneLike);
      break;
    case "hashtags":
      matches = text.match(HASHTAG_RE) ?? [];
      break;
    case "mentions":
      matches = collectMentions(text);
      break;
    case "dates":
      matches = (text.match(DATE_RE) ?? []).filter(isValidDate);
      break;
  }

  return [...new Set(matches)];
}

/** Escapes a string so it matches literally inside a RegExp. */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Letters that NFKD does not decompose but that have an obvious ASCII spelling.
const SLUG_EXPANSIONS: Record<string, string> = {
  ß: "ss",
  æ: "ae",
  œ: "oe",
  ø: "o",
  đ: "d",
  ð: "d",
  þ: "th",
  ł: "l",
};

/**
 * Accent-safe slug: decomposes unicode, drops combining marks, lowercases and
 * joins the remaining words with `separator` (default "-").
 */
export function slugify(text: string, separator = "-"): string {
  const expanded = [...text]
    .map((char) => SLUG_EXPANSIONS[char.toLowerCase()] ?? char)
    .join("");
  const plain = expanded
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase();
  const words = plain.match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.join(separator);
}

/**
 * Replace every occurrence of `find` and report how many were replaced.
 * An invalid regular expression throws a friendly Error instead of a SyntaxError.
 */
export function findReplace(
  text: string,
  find: string,
  replacement: string,
  options: FindReplaceOptions,
): FindReplaceResult {
  if (find === "") return { result: text, count: 0 };

  const flags = options.caseSensitive ? "g" : "gi";
  let pattern: RegExp;
  try {
    pattern = new RegExp(options.regex ? find : escapeRegExp(find), flags);
  } catch {
    throw new Error("That regular expression isn't valid. Check the pattern and try again.");
  }

  // Outside regex mode the replacement is literal, so "$&" stays "$&".
  const safeReplacement = options.regex ? replacement : replacement.replace(/\$/g, "$$$$");
  const count = text.match(pattern)?.length ?? 0;
  return { result: text.replace(pattern, safeReplacement), count };
}

/** Lines seen more than once, most frequent first (blank lines ignored). */
export function duplicateLines(text: string): DuplicateLine[] {
  const counts = new Map<string, number>();
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === "") continue;
    counts.set(line, (counts.get(line) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([line, count]) => ({ line, count }));
}

/** Words seen more than once, compared case-insensitively and reported lowercase. */
export function duplicateWords(text: string): DuplicateWord[] {
  const counts = new Map<string, number>();
  for (const match of text.matchAll(WORD_RE)) {
    const word = match[0].toLowerCase();
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([word, count]) => ({ word, count }));
}

/** Word Counter stats plus unique words and the longest word. */
export function analyzeTextDetailed(text: string): DetailedTextStats {
  const stats = analyzeText(text);
  const words = text.match(WORD_RE) ?? [];
  const uniqueWords = new Set(words.map((word) => word.toLowerCase())).size;
  const longestWord = words.reduce(
    (longest, word) => (word.length > longest.length ? word : longest),
    "",
  );

  return {
    characters: stats.characters,
    words: stats.words,
    sentences: stats.sentences,
    paragraphs: stats.paragraphs,
    lines: stats.lines,
    uniqueWords,
    longestWord,
    readingMinutes: stats.readingMinutes,
    speakingMinutes: stats.speakingMinutes,
  };
}
