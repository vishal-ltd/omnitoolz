/** CSV ⇄ JSON conversion core (pure, unit-testable, no DOM). */

export type CsvDelimiter = "," | ";" | "\t" | "|";

/**
 * RFC 4180-ish parser: quoted fields may contain the delimiter, escaped
 * quotes ("") and line breaks. CRLF and a leading BOM are tolerated.
 */
export function parseCsv(text: string, delimiter: CsvDelimiter = ","): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (char !== "\r") {
      field += char;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  // A trailing newline must not produce a phantom empty row.
  while (rows.length > 0 && rows[rows.length - 1].every((cell) => cell.trim() === "")) {
    rows.pop();
  }
  return rows;
}

export interface CsvToJsonOptions {
  delimiter?: CsvDelimiter;
  /** Treat the first row as column names → array of objects. */
  header?: boolean;
}

/** Unique, non-empty column names; duplicate headers get a numeric suffix. */
function headerKeys(header: string[]): string[] {
  const seen = new Map<string, number>();
  return header.map((cell, index) => {
    const base = cell.trim() || `column_${index + 1}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });
}

export function csvToJson(text: string, options: CsvToJsonOptions = {}): string {
  const { delimiter = ",", header = true } = options;
  const rows = parseCsv(text, delimiter);
  if (rows.length === 0) return "[]";

  let data: unknown;
  if (header) {
    const [head, ...body] = rows;
    const keys = headerKeys(head);
    data = body.map((cells) =>
      Object.fromEntries(keys.map((key, index) => [key, cells[index] ?? ""])),
    );
  } else {
    data = rows;
  }
  return JSON.stringify(data, null, 2);
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

export function escapeCsvCell(value: string, delimiter: CsvDelimiter = ","): string {
  if (value.includes('"') || value.includes(delimiter) || /[\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export interface JsonToCsvResult {
  csv: string;
  /** Data rows (header excluded). */
  rows: number;
  columns: number;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Objects become a table with the union of their keys as the header;
 * arrays of arrays stay rectangular; anything else becomes a single column.
 */
export function jsonToCsv(text: string, delimiter: CsvDelimiter = ","): JsonToCsvResult {
  const parsed: unknown = JSON.parse(text);
  const records: unknown[] = Array.isArray(parsed) ? parsed : [parsed];
  if (records.length === 0) return { csv: "", rows: 0, columns: 0 };

  let lines: string[][];
  let dataRows: number;
  let columns: number;

  if (records.every(isPlainObject)) {
    const keys: string[] = [];
    for (const record of records) {
      for (const key of Object.keys(record)) {
        if (!keys.includes(key)) keys.push(key);
      }
    }
    lines = [keys, ...records.map((record) => keys.map((key) => cellText((record as Record<string, unknown>)[key])))];
    dataRows = records.length;
    columns = keys.length;
  } else if (records.every((record) => Array.isArray(record))) {
    lines = (records as unknown[][]).map((record) => record.map(cellText));
    dataRows = lines.length;
    columns = lines.reduce((max, cells) => Math.max(max, cells.length), 0);
  } else {
    lines = [["value"], ...records.map((record) => [cellText(record)])];
    dataRows = records.length;
    columns = 1;
  }

  const csv = lines
    .map((cells) => cells.map((cell) => escapeCsvCell(cell, delimiter)).join(delimiter))
    .join("\n");

  return { csv, rows: dataRows, columns };
}
