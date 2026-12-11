/** URL parsing helpers (pure, unit-testable). */

export interface UrlQueryParam {
  key: string;
  value: string;
}

export interface ParsedUrl {
  scheme: string;
  host: string;
  /** Explicit port, or "" when the scheme's default applies. */
  port: string;
  path: string;
  /** Query parameters in order, repeated keys preserved and values decoded. */
  query: UrlQueryParam[];
  /** Fragment without the leading "#". */
  hash: string;
  username: string;
  password: string;
  /** What the URL API considers the canonical form of this address. */
  normalized: string;
}

function hasExplicitScheme(value: string): boolean {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return true;
  const match = /^([a-z][a-z0-9+.-]*):(.*)$/i.exec(value);
  if (!match) return false;
  const [, scheme, rest] = match;
  // "example.com:443" is a host with a port, not a scheme.
  if (scheme.includes(".")) return false;
  // "localhost:3000" is a host with a port; "mailto:x" / "urn:isbn" are schemes.
  if (/^\d+(?:[/?#]|$)/.test(rest)) return false;
  return true;
}

/** Adds https:// when the input has no scheme, so "example.com/a" still parses. */
export function normalizeUrlInput(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (hasExplicitScheme(trimmed)) return trimmed;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  return `https://${trimmed}`;
}

/**
 * Parses a URL into its parts, or null when it cannot be parsed.
 * Scheme-less input is treated as https.
 */
export function parseUrl(input: string): ParsedUrl | null {
  const candidate = normalizeUrlInput(input);
  if (!candidate) return null;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  const query: UrlQueryParam[] = [];
  url.searchParams.forEach((value, key) => query.push({ key, value }));

  return {
    scheme: url.protocol.replace(/:$/, ""),
    host: url.hostname,
    port: url.port,
    path: url.pathname,
    query,
    hash: url.hash.replace(/^#/, ""),
    username: url.username,
    password: url.password,
    normalized: url.href,
  };
}
