/** Developer reference data and helpers (pure, unit-testable). */

export type HttpStatusCategory = "1xx" | "2xx" | "3xx" | "4xx" | "5xx";

export interface HttpStatus {
  code: number;
  name: string;
  description: string;
  category: HttpStatusCategory;
}

/** Code/name/description rows; the category is derived from the code. */
const HTTP_STATUS_ROWS: Array<[code: number, name: string, description: string]> = [
  [100, "Continue", "The request headers were received; the client should send the body."],
  [101, "Switching Protocols", "The server is switching protocols as the client requested."],
  [102, "Processing", "The server received the request but has not finished processing it."],
  [103, "Early Hints", "Preliminary headers are sent before the final response."],
  [200, "OK", "The request succeeded and the response contains the result."],
  [201, "Created", "The request succeeded and a new resource was created."],
  [202, "Accepted", "The request was accepted but processing has not finished."],
  [203, "Non-Authoritative Information", "The response came from a third party, not the origin server."],
  [204, "No Content", "The request succeeded but there is nothing to return."],
  [205, "Reset Content", "The client should reset the document view that sent the request."],
  [206, "Partial Content", "Only part of the resource is returned, as requested by a range header."],
  [207, "Multi-Status", "The body contains statuses for several independent operations."],
  [208, "Already Reported", "Members of a WebDAV binding were already reported earlier."],
  [226, "IM Used", "The server applied delta encoding to the representation."],
  [300, "Multiple Choices", "Several representations exist; the client may pick one."],
  [301, "Moved Permanently", "The resource now lives at a new URL permanently."],
  [302, "Found", "The resource is temporarily available at another URL."],
  [303, "See Other", "Retrieve the result at another URL with a GET request."],
  [304, "Not Modified", "The cached copy is still valid, so no body is sent."],
  [305, "Use Proxy", "The resource must be accessed through the specified proxy."],
  [307, "Temporary Redirect", "Retry the same request at another URL temporarily."],
  [308, "Permanent Redirect", "Retry the same request at another URL permanently."],
  [400, "Bad Request", "The server cannot understand the request, usually due to malformed syntax."],
  [401, "Unauthorized", "Authentication is required and the credentials are missing or invalid."],
  [402, "Payment Required", "Reserved for paid access; payment is required."],
  [403, "Forbidden", "The server understood the request but refuses to authorize it."],
  [404, "Not Found", "The server cannot find the requested resource."],
  [405, "Method Not Allowed", "The resource does not support this HTTP method."],
  [406, "Not Acceptable", "No representation matches the client's Accept headers."],
  [407, "Proxy Authentication Required", "The client must authenticate with the proxy first."],
  [408, "Request Timeout", "The client did not send a request within the allowed time."],
  [409, "Conflict", "The request conflicts with the resource's current state."],
  [410, "Gone", "The resource was deliberately removed and is no longer available."],
  [411, "Length Required", "The request must include a Content-Length header."],
  [412, "Precondition Failed", "A conditional request header evaluated to false."],
  [413, "Content Too Large", "The request body exceeds the server's limit."],
  [414, "URI Too Long", "The requested URL is longer than the server accepts."],
  [415, "Unsupported Media Type", "The request body uses a media type the server does not support."],
  [416, "Range Not Satisfiable", "The requested byte range cannot be served."],
  [417, "Expectation Failed", "The server cannot meet the request's Expect header."],
  [418, "I'm a Teapot", "An April Fools' joke from RFC 2324; the server refuses to brew coffee."],
  [421, "Misdirected Request", "The request reached a server that cannot answer for that origin."],
  [422, "Unprocessable Content", "The request is well-formed but its content cannot be processed."],
  [423, "Locked", "The target resource is locked (WebDAV)."],
  [424, "Failed Dependency", "The request failed because a related request failed (WebDAV)."],
  [425, "Too Early", "The server is unwilling to risk replaying an early request."],
  [426, "Upgrade Required", "The client must switch to a different protocol."],
  [428, "Precondition Required", "The server requires the request to be conditional."],
  [429, "Too Many Requests", "The client sent too many requests in a given time."],
  [431, "Request Header Fields Too Large", "The request headers are too large for the server to process."],
  [451, "Unavailable For Legal Reasons", "The resource is blocked for legal reasons, such as censorship."],
  [500, "Internal Server Error", "The server hit an unexpected condition and could not finish the request."],
  [501, "Not Implemented", "The server does not support the functionality the request needs."],
  [502, "Bad Gateway", "A gateway got an invalid response from an upstream server."],
  [503, "Service Unavailable", "The server is overloaded or down; try again later."],
  [504, "Gateway Timeout", "A gateway did not get an answer from the upstream server in time."],
  [505, "HTTP Version Not Supported", "The server does not support the HTTP version used."],
  [506, "Variant Also Negotiates", "Content negotiation led to a circular reference."],
  [507, "Insufficient Storage", "The server cannot store the representation (WebDAV)."],
  [508, "Loop Detected", "The server detected an infinite loop while processing (WebDAV)."],
  [510, "Not Extended", "The server needs further extensions to the request."],
  [511, "Network Authentication Required", "The client must authenticate for network access, e.g. a captive portal."],
];

function httpCategory(code: number): HttpStatusCategory {
  return `${Math.floor(code / 100)}xx` as HttpStatusCategory;
}

export const HTTP_STATUSES: HttpStatus[] = HTTP_STATUS_ROWS.map(([code, name, description]) => ({
  code,
  name,
  description,
  category: httpCategory(code),
})).sort((a, b) => a.code - b.code);

/** Case-insensitive search over code prefix, name and description. Empty returns all. */
export function lookupHttpStatus(query: string): typeof HTTP_STATUSES {
  const needle = query.trim().toLowerCase();
  if (!needle) return HTTP_STATUSES;
  return HTTP_STATUSES.filter(
    (status) =>
      String(status.code).startsWith(needle) ||
      status.name.toLowerCase().includes(needle) ||
      status.description.toLowerCase().includes(needle),
  );
}

export interface MimeType {
  extension: string;
  mime: string;
}

export const MIME_TYPES: MimeType[] = [
  { extension: "7z", mime: "application/x-7z-compressed" },
  { extension: "aac", mime: "audio/aac" },
  { extension: "avi", mime: "video/x-msvideo" },
  { extension: "avif", mime: "image/avif" },
  { extension: "bmp", mime: "image/bmp" },
  { extension: "bz2", mime: "application/x-bzip2" },
  { extension: "c", mime: "text/x-c" },
  { extension: "cpp", mime: "text/x-c++src" },
  { extension: "css", mime: "text/css" },
  { extension: "csv", mime: "text/csv" },
  { extension: "doc", mime: "application/msword" },
  { extension: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  { extension: "eot", mime: "application/vnd.ms-fontobject" },
  { extension: "epub", mime: "application/epub+zip" },
  { extension: "flac", mime: "audio/flac" },
  { extension: "gif", mime: "image/gif" },
  { extension: "go", mime: "text/x-go" },
  { extension: "gz", mime: "application/gzip" },
  { extension: "h", mime: "text/x-c" },
  { extension: "heic", mime: "image/heic" },
  { extension: "htm", mime: "text/html" },
  { extension: "html", mime: "text/html" },
  { extension: "ico", mime: "image/x-icon" },
  { extension: "java", mime: "text/x-java-source" },
  { extension: "jpeg", mime: "image/jpeg" },
  { extension: "jpg", mime: "image/jpeg" },
  { extension: "js", mime: "text/javascript" },
  { extension: "json", mime: "application/json" },
  { extension: "jsx", mime: "text/jsx" },
  { extension: "m4a", mime: "audio/mp4" },
  { extension: "m4v", mime: "video/mp4" },
  { extension: "md", mime: "text/markdown" },
  { extension: "mjs", mime: "text/javascript" },
  { extension: "mkv", mime: "video/x-matroska" },
  { extension: "mov", mime: "video/quicktime" },
  { extension: "mp3", mime: "audio/mpeg" },
  { extension: "mp4", mime: "video/mp4" },
  { extension: "ogg", mime: "audio/ogg" },
  { extension: "opus", mime: "audio/opus" },
  { extension: "otf", mime: "font/otf" },
  { extension: "pdf", mime: "application/pdf" },
  { extension: "php", mime: "application/x-httpd-php" },
  { extension: "png", mime: "image/png" },
  { extension: "ppt", mime: "application/vnd.ms-powerpoint" },
  { extension: "pptx", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation" },
  { extension: "py", mime: "text/x-python" },
  { extension: "rar", mime: "application/vnd.rar" },
  { extension: "rb", mime: "text/x-ruby" },
  { extension: "rs", mime: "text/x-rust" },
  { extension: "rtf", mime: "application/rtf" },
  { extension: "sh", mime: "application/x-sh" },
  { extension: "sql", mime: "application/sql" },
  { extension: "svg", mime: "image/svg+xml" },
  { extension: "tar", mime: "application/x-tar" },
  { extension: "tif", mime: "image/tiff" },
  { extension: "tiff", mime: "image/tiff" },
  { extension: "ts", mime: "text/typescript" },
  { extension: "tsv", mime: "text/tab-separated-values" },
  { extension: "tsx", mime: "text/tsx" },
  { extension: "ttf", mime: "font/ttf" },
  { extension: "txt", mime: "text/plain" },
  { extension: "wasm", mime: "application/wasm" },
  { extension: "wav", mime: "audio/wav" },
  { extension: "webm", mime: "video/webm" },
  { extension: "webp", mime: "image/webp" },
  { extension: "woff", mime: "font/woff" },
  { extension: "woff2", mime: "font/woff2" },
  { extension: "xhtml", mime: "application/xhtml+xml" },
  { extension: "xls", mime: "application/vnd.ms-excel" },
  { extension: "xlsx", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  { extension: "xml", mime: "application/xml" },
  { extension: "xz", mime: "application/x-xz" },
  { extension: "yaml", mime: "application/yaml" },
  { extension: "yml", mime: "application/yaml" },
  { extension: "zip", mime: "application/zip" },
].sort((a, b) => a.extension.localeCompare(b.extension));

/** Case-insensitive search over extension (leading dot allowed) or MIME text. Empty returns all. */
export function lookupMime(query: string): typeof MIME_TYPES {
  const needle = query.trim().toLowerCase().replace(/^\./, "");
  if (!needle) return MIME_TYPES;
  return MIME_TYPES.filter(
    (entry) => entry.extension.startsWith(needle) || entry.mime.toLowerCase().includes(needle),
  );
}

const PERMISSION_BITS = [
  [4, "r"],
  [2, "w"],
  [1, "x"],
] as const;

function permissionTriplet(digit: number): string {
  return PERMISSION_BITS.map(([bit, letter]) => ((digit & bit) !== 0 ? letter : "-")).join("");
}

/** "755" or "0755" → "-rwxr-xr-x". Throws on anything that is not a 3/4-digit octal mode. */
export function chmodToSymbolic(octal: string): string {
  const value = octal.trim();
  const match = /^([0-7]?)([0-7]{3})$/.exec(value);
  if (!match) throw new Error("Enter a chmod mode like 755 or 0755.");
  const special = match[1];
  if (special && special !== "0") {
    throw new Error("Special permission bits (setuid, setgid, sticky) are not supported.");
  }
  return `-${[...match[2]].map((digit) => permissionTriplet(Number(digit))).join("")}`;
}

/** "-rwxr-xr-x" → "755". The leading type character is ignored. Throws on invalid length/chars. */
export function symbolicToChmod(symbolic: string): string {
  const value = symbolic.trim();
  const permissions = value.length === 10 ? value.slice(1) : value;
  if (!/^[rwx-]{9}$/.test(permissions)) {
    throw new Error("Enter permissions like -rwxr-xr-x (nine r, w, x or - characters).");
  }
  let octal = "";
  for (let index = 0; index < permissions.length; index += 3) {
    const triplet = permissions.slice(index, index + 3);
    octal += String(
      (triplet[0] === "r" ? 4 : 0) + (triplet[1] === "w" ? 2 : 0) + (triplet[2] === "x" ? 1 : 0),
    );
  }
  return octal;
}

export interface SemverParts {
  major: number;
  minor: number;
  patch: number;
  prerelease: string;
  build: string;
}

const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

/** Parses a semantic version (no leading "v"), or null when it is malformed. */
export function semverParse(version: string): SemverParts | null {
  const match = SEMVER_PATTERN.exec(version.trim());
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ?? "",
    build: match[5] ?? "",
  };
}

interface CronField {
  raw: string;
  values: number[];
}

const CRON_LIMITS = [
  [0, 59],
  [0, 23],
  [1, 31],
  [1, 12],
  [0, 6],
] as const;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function parseCronField(raw: string, min: number, max: number): CronField | null {
  const values = new Set<number>();
  for (const part of raw.split(",")) {
    if (part === "*") {
      for (let value = min; value <= max; value += 1) values.add(value);
      continue;
    }
    const stepMatch = /^\*\/(\d+)$/.exec(part);
    if (stepMatch) {
      const step = Number(stepMatch[1]);
      if (step < 1 || step > max - min + 1) return null;
      for (let value = min; value <= max; value += step) values.add(value);
      continue;
    }
    const rangeMatch = /^(\d+)-(\d+)$/.exec(part);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < min || end > max || start > end) return null;
      for (let value = start; value <= end; value += 1) values.add(value);
      continue;
    }
    if (/^\d+$/.test(part)) {
      const value = Number(part);
      if (value < min || value > max) return null;
      values.add(value);
      continue;
    }
    return null;
  }
  if (values.size === 0) return null;
  return { raw, values: [...values].sort((a, b) => a - b) };
}

function isFullRange(field: CronField, min: number, max: number): boolean {
  return field.values.length === max - min + 1;
}

function cronStep(raw: string): number | null {
  const match = /^\*\/(\d+)$/.exec(raw);
  return match ? Number(match[1]) : null;
}

function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function ordinal(value: number): string {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
  switch (value % 10) {
    case 1:
      return `${value}st`;
    case 2:
      return `${value}nd`;
    case 3:
      return `${value}rd`;
    default:
      return `${value}th`;
  }
}

function formatCronTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function describeCronTime(minute: CronField, hour: CronField): string {
  const minuteStep = cronStep(minute.raw);
  const hourStep = cronStep(hour.raw);
  const everyHour = isFullRange(hour, 0, 23);
  const everyMinute = isFullRange(minute, 0, 59);

  if (minuteStep && everyHour) return `Every ${minuteStep} minutes`;
  if (hourStep && everyMinute) return `Every ${hourStep} hours`;
  if (hourStep) return `Every ${hourStep} hours at minute ${joinList(minute.values.map(String))}`;
  if (everyHour && everyMinute) return "Every minute";
  if (everyHour) {
    return minute.values.length === 1
      ? `At minute ${minute.values[0]} of every hour`
      : `At minutes ${joinList(minute.values.map(String))} of every hour`;
  }
  if (everyMinute) {
    return `Every minute during hour ${joinList(hour.values.map(String))}`;
  }

  const times: string[] = [];
  for (const h of hour.values) {
    for (const m of minute.values) times.push(formatCronTime(h, m));
  }
  if (times.length <= 12) return `At ${joinList(times)}`;
  return `At minutes ${joinList(minute.values.map(String))} past hours ${joinList(hour.values.map(String))}`;
}

function describeCronDate(day: CronField, month: CronField, weekday: CronField): string {
  const clauses: string[] = [];
  const everyDay = isFullRange(day, 1, 31);
  const everyMonth = isFullRange(month, 1, 12);
  const everyWeekday = isFullRange(weekday, 0, 6);
  const months = month.values.map((value) => MONTH_NAMES[value - 1]);

  if (!everyDay) {
    const days = joinList(day.values.map(ordinal));
    clauses.push(everyMonth ? `on the ${days} of every month` : `on the ${days} of ${joinList(months)}`);
  } else if (!everyMonth) {
    clauses.push(`in ${joinList(months)}`);
  }

  if (!everyWeekday) {
    clauses.push(`on ${joinList(weekday.values.map((value) => WEEKDAY_NAMES[value]))}`);
  }

  return clauses.join(", ");
}

/**
 * Describes a standard 5-field cron expression in English, or null when it is
 * invalid. Supports *, numbers, lists, ranges and *\/n in every field.
 */
export function cronDescribe(expression: string): string | null {
  const fields = expression.trim().split(/\s+/);
  if (fields.length !== 5) return null;
  const parsed = fields.map((raw, index) =>
    parseCronField(raw, CRON_LIMITS[index][0], CRON_LIMITS[index][1]),
  );
  const [minute, hour, day, month, weekday] = parsed;
  if (!minute || !hour || !day || !month || !weekday) return null;
  const time = describeCronTime(minute, hour);
  const date = describeCronDate(day, month, weekday);
  return `${time}${date ? `, ${date}` : ""}.`;
}
