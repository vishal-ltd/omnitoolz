/** QR payload builders for common scan targets (pure, unit-testable). */

export type WifiEncryption = "WPA" | "WEP" | "nopass";

/**
 * The WIFI: scheme treats \ ; , : and " as syntax, so they must be
 * backslash-escaped inside SSIDs and passwords.
 */
function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

/** `WIFI:T:<auth>;S:<ssid>;P:<password>;H:true;;` (P omitted for open networks). */
export function wifiPayload(options: {
  ssid: string;
  password: string;
  encryption: WifiEncryption;
  hidden?: boolean;
}): string {
  const { ssid, password, encryption, hidden = false } = options;
  const parts = [`T:${encryption}`, `S:${escapeWifi(ssid)}`];
  if (encryption !== "nopass") parts.push(`P:${escapeWifi(password)}`);
  if (hidden) parts.push("H:true");
  return `WIFI:${parts.join(";")};;`;
}

/** vCard 3.0 escapes: backslash first, then newlines, commas and semicolons. */
function escapeVcard(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/** vCard 3.0 contact card, CRLF-separated, with empty optional fields omitted. */
export function vcardPayload(options: {
  firstName: string;
  lastName?: string;
  org?: string;
  title?: string;
  phone?: string;
  email?: string;
  website?: string;
  address?: string;
}): string {
  const { firstName, lastName = "", org, title, phone, email, website, address } = options;
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeVcard(lastName)};${escapeVcard(firstName)};;;`,
    `FN:${escapeVcard([firstName, lastName].filter((part) => part.trim().length > 0).join(" "))}`,
  ];
  if (org) lines.push(`ORG:${escapeVcard(org)}`);
  if (title) lines.push(`TITLE:${escapeVcard(title)}`);
  if (phone) lines.push(`TEL:${escapeVcard(phone)}`);
  if (email) lines.push(`EMAIL:${escapeVcard(email)}`);
  if (website) lines.push(`URL:${escapeVcard(website)}`);
  if (address) lines.push(`ADR:;;${escapeVcard(address)};;;;`);
  lines.push("END:VCARD");
  return lines.join("\r\n");
}

/** `mailto:` link with URL-encoded subject/body (omitted when empty). */
export function emailPayload(options: { to: string; subject?: string; body?: string }): string {
  const params: string[] = [];
  if (options.subject) params.push(`subject=${encodeURIComponent(options.subject)}`);
  if (options.body) params.push(`body=${encodeURIComponent(options.body)}`);
  return params.length > 0 ? `mailto:${options.to}?${params.join("&")}` : `mailto:${options.to}`;
}

/** `sms:` link with a URL-encoded body (omitted when empty). */
export function smsPayload(options: { number: string; message?: string }): string {
  return options.message
    ? `sms:${options.number}?body=${encodeURIComponent(options.message)}`
    : `sms:${options.number}`;
}

/** `tel:` link; visual separators such as spaces and dashes are kept. */
export function telPayload(number: string): string {
  return `tel:${number.trim()}`;
}

/** `geo:` link with decimal degrees. */
export function geoPayload(latitude: number, longitude: number): string {
  return `geo:${latitude},${longitude}`;
}
