/**
 * Pure PII detection and redaction. Matches are found with conservative
 * patterns, validated where a checksum exists (Luhn for card numbers), and
 * resolved so overlapping hits never redact the same span twice.
 */

export type PiiType = "email" | "phone" | "ssn" | "card" | "ip" | "url";

export const PII_TYPES: readonly PiiType[] = ["email", "phone", "ssn", "card", "ip", "url"];

export const PII_TOKENS: Record<PiiType, string> = {
  email: "[EMAIL]",
  phone: "[PHONE]",
  ssn: "[SSN]",
  card: "[CARD]",
  ip: "[IP]",
  url: "[URL]",
};

export const PII_LABELS: Record<PiiType, string> = {
  email: "Email addresses",
  phone: "Phone numbers",
  ssn: "US Social Security numbers",
  card: "Credit-card numbers",
  ip: "IPv4 addresses",
  url: "URLs",
};

export interface PiiMatch {
  type: PiiType;
  /** Inclusive start index in the source text. */
  start: number;
  /** Exclusive end index in the source text. */
  end: number;
  value: string;
}

export interface RedactOptions {
  /** Types to detect; defaults to all of them. */
  types?: readonly PiiType[];
  /** Replaces every match instead of the per-type tokens. */
  replacement?: string;
}

export interface RedactResult {
  text: string;
  matches: PiiMatch[];
  counts: Record<PiiType, number>;
}

/**
 * Luhn checksum over the digits of a card-like string. Separators are
 * ignored, so "4111 1111 1111 1111" and "4111111111111111" agree.
 */
export function luhnValid(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 2) return false;
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index--) {
    let digit = digits.charCodeAt(index) - 48;
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

/** Most specific type wins when two patterns cover the same span. */
const PRIORITY: Record<PiiType, number> = {
  url: 0,
  email: 1,
  card: 2,
  ssn: 3,
  ip: 4,
  phone: 5,
};

const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"'`]+/gi;
const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g;
const SSN_RE = /\b\d{3}-\d{2}-\d{4}\b/g;
const CARD_RE = /\b\d(?:[ -]?\d){12,18}\b/g;
const OCTET = "(?:25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";
const IPV4_RE = new RegExp(`\\b(?:${OCTET}\\.){3}${OCTET}\\b`, "g");
// A leading non-word character (captured) keeps parenthesised area codes from
// matching inside a longer word; the match itself starts after it.
const PHONE_RE = /(^|[^\w])((?:\+?1[ .-]?)?(?:\(\d{3}\)[ .-]?|\d{3}[ .-])\d{3}[ .-]\d{4})\b/g;

function plausibleSsn(value: string): boolean {
  const [area, group, serial] = value.split("-");
  return (
    area !== "000" &&
    area !== "666" &&
    !area.startsWith("9") &&
    group !== "00" &&
    serial !== "0000"
  );
}

function plausibleCard(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 13 && digits.length <= 19 && !/^0+$/.test(digits) && luhnValid(digits);
}

/** URL matches swallow trailing sentence punctuation; give it back. */
function trimUrl(value: string): string {
  let end = value.length;
  while (end > 0 && ".,;:!?'\"])}>".includes(value[end - 1])) end--;
  return value.slice(0, end);
}

function resolveOverlaps(candidates: PiiMatch[]): PiiMatch[] {
  const ranked = [...candidates].sort(
    (a, b) => PRIORITY[a.type] - PRIORITY[b.type] || a.start - b.start || b.end - a.end,
  );
  const accepted: PiiMatch[] = [];
  for (const candidate of ranked) {
    const overlaps = accepted.some(
      (match) => candidate.start < match.end && match.start < candidate.end,
    );
    if (!overlaps) accepted.push(candidate);
  }
  return accepted.sort((a, b) => a.start - b.start);
}

export function detectPii(text: string, types: readonly PiiType[] = PII_TYPES): PiiMatch[] {
  const enabled = new Set(types);
  const candidates: PiiMatch[] = [];

  if (enabled.has("url")) {
    for (const match of text.matchAll(URL_RE)) {
      const value = trimUrl(match[0]);
      const host = value.replace(/^https?:\/\//i, "").replace(/^www\./i, "");
      if (host.length === 0) continue;
      const start = match.index ?? 0;
      candidates.push({ type: "url", start, end: start + value.length, value });
    }
  }

  if (enabled.has("email")) {
    for (const match of text.matchAll(EMAIL_RE)) {
      const start = match.index ?? 0;
      candidates.push({ type: "email", start, end: start + match[0].length, value: match[0] });
    }
  }

  if (enabled.has("card")) {
    for (const match of text.matchAll(CARD_RE)) {
      if (!plausibleCard(match[0])) continue;
      const start = match.index ?? 0;
      candidates.push({ type: "card", start, end: start + match[0].length, value: match[0] });
    }
  }

  if (enabled.has("ssn")) {
    for (const match of text.matchAll(SSN_RE)) {
      if (!plausibleSsn(match[0])) continue;
      const start = match.index ?? 0;
      candidates.push({ type: "ssn", start, end: start + match[0].length, value: match[0] });
    }
  }

  if (enabled.has("ip")) {
    for (const match of text.matchAll(IPV4_RE)) {
      const start = match.index ?? 0;
      candidates.push({ type: "ip", start, end: start + match[0].length, value: match[0] });
    }
  }

  if (enabled.has("phone")) {
    for (const match of text.matchAll(PHONE_RE)) {
      const prefix = match[1] ?? "";
      const value = match[2];
      const start = (match.index ?? 0) + prefix.length;
      candidates.push({ type: "phone", start, end: start + value.length, value });
    }
  }

  return resolveOverlaps(candidates);
}

export function redactPii(text: string, options: RedactOptions = {}): RedactResult {
  const matches = detectPii(text, options.types ?? PII_TYPES);
  const counts = Object.fromEntries(PII_TYPES.map((type) => [type, 0])) as Record<PiiType, number>;
  let output = "";
  let cursor = 0;
  for (const match of matches) {
    output += text.slice(cursor, match.start);
    output += options.replacement ? options.replacement : PII_TOKENS[match.type];
    counts[match.type] += 1;
    cursor = match.end;
  }
  output += text.slice(cursor);
  return { text: output, matches, counts };
}
