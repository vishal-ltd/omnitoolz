import type { ToolDefinition } from "./types";

/**
 * What a tool does to your stuff, as the user would say it. Category pages
 * group by this so 33 cards stop reading as one wall. Every live tool must be
 * mapped — intent.test.ts fails the build if a new tool ships unmapped.
 */
export type Intent = "convert" | "edit" | "inspect" | "create" | "extract";

export const INTENTS: Array<{ id: Intent; label: string; blurb: string }> = [
  { id: "convert", label: "Convert", blurb: "Format in, format out" },
  { id: "edit", label: "Edit", blurb: "Change what the file says" },
  { id: "extract", label: "Extract", blurb: "Pull parts out into new files" },
  { id: "inspect", label: "Inspect", blurb: "Read, compare and verify" },
  { id: "create", label: "Create", blurb: "Make something new" },
];

const INTENT_BY_TOOL: Record<string, Intent> = {
  // pdf
  "merge-pdf": "edit",
  "split-pdf": "edit",
  "rotate-pdf": "edit",
  "extract-pdf-pages": "edit",
  "pdf-to-jpg": "convert",
  "jpg-to-pdf": "convert",
  "add-page-numbers": "edit",
  "protect-pdf": "edit",
  "unlock-pdf": "edit",
  "organize-pdf": "edit",
  "delete-pdf-pages": "edit",
  "watermark-pdf": "edit",
  "header-footer-pdf": "edit",
  "extract-pdf-text": "extract",
  "pdf-information": "inspect",
  "clean-pdf": "edit",
  "flatten-pdf": "edit",
  "repair-pdf": "edit",
  "crop-pdf": "edit",
  "remove-blank-pages": "edit",
  "compare-pdf": "inspect",
  "extract-pdf-images": "extract",
  "read-pdf": "inspect",
  "invoice-generator": "create",
  "sign-pdf": "edit",
  "camera-scan-pdf": "convert",
  "edit-pdf": "edit",
  "verify-pdf-signature": "inspect",
  "pptx-to-pdf": "convert",
  "word-to-pdf": "convert",
  "excel-to-pdf": "convert",
  "pdf-to-word": "convert",
  "compress-pdf": "edit",
  "pdf-layout": "edit",
  // image
  "compress-image": "edit",
  "resize-image": "edit",
  "crop-image": "edit",
  "jpg-to-png": "convert",
  "png-to-jpg": "convert",
  "webp-converter": "convert",
  "watermark-image": "edit",
  "heic-to-jpg": "convert",
  "favicon-generator": "create",
  // text
  "word-counter": "inspect",
  "text-case-converter": "convert",
  "image-to-text": "extract",
  "diff-checker": "inspect",
  // developer
  "json-formatter": "convert",
  "qr-code-generator": "create",
  "jwt-decoder": "inspect",
  "base64-tool": "convert",
  "uuid-generator": "create",
  "hash-generator": "create",
  "timestamp-converter": "convert",
  "color-toolkit": "edit",
  "regex-tester": "inspect",
  "qr-scanner": "inspect",
  // security
  "password-generator": "create",
  "totp-generator": "create",
  "password-auditor": "inspect",
  "file-hash-verifier": "inspect",
  // media
  "screen-recorder": "create",
  "audio-trimmer": "edit",
  // Jellykit-parity additions
  "csv-json": "convert",
  "url-encoder": "convert",
  "css-gradient": "create",
  "unit-converter": "convert",
  "zip-archiver": "create",
  "text-cleanup": "edit",
  "social-post-checker": "inspect",
  "resume-builder": "create",
  "video-frame-capture": "extract",
  "image-filters": "edit",
  "image-transform": "edit",
  "line-tools": "edit",
  "json-toolkit": "convert",
  "encoding-converter": "convert",
  "css-generators": "create",
  "network-toolkit": "inspect",
  "image-inspector": "inspect",
  "calculator-workbench": "convert",
  "random-generator": "create",
  "date-time-toolkit": "convert",
  "image-layout": "create",
  "color-studio": "create",
  "text-workbench": "inspect",
  "markup-formatter": "convert",
  "social-image-maker": "create",
  "math-toolkit": "convert",
  "file-inspector": "inspect",
  "time-tools": "create",
  "audio-lab": "edit",
  "svg-toolkit": "convert",
  "css-style-generators": "create",
  "qr-codes": "create",
  "markdown-converter": "convert",
  "barcode-generator": "create",
  "encryption-vault": "convert",
  "developer-reference": "inspect",
  "text-styler": "convert",
  "http-client": "inspect",
  "git-toolkit": "create",
  "text-to-pdf": "convert",
  "redact-pdf": "edit",
  "key-generator": "create",
  "image-compare": "inspect",
  "duplicate-finder": "inspect",
  "batch-rename": "edit",
  "passphrase-generator": "create",
  "pii-redactor": "edit",
  "pdf-attachments": "edit",
  "business-docs": "create",
  "yaml-tool": "convert",
  "playground": "create",
  "code-to-image": "create",
};

/** Unmapped tools land in the last group so a page never drops a card. */
export function intentOf(tool: Pick<ToolDefinition, "id">): Intent {
  return INTENT_BY_TOOL[tool.id] ?? "create";
}

/**
 * Tools whose output loses content the input had — pages, form fields, pixels
 * that are gone by design. Nothing is destructive to the original (every tool
 * writes a new file), but the result deserves checking before it is shared.
 */
const DROPS_CONTENT = new Set([
  "delete-pdf-pages",
  "remove-blank-pages",
  "clean-pdf",
  "flatten-pdf",
  "crop-pdf",
  "extract-pdf-pages",
  "split-pdf",
  "organize-pdf",
  "compress-image",
  "crop-image",
  "edit-pdf",
  "repair-pdf",
]);

export function dropsContent(id: string): boolean {
  return DROPS_CONTENT.has(id);
}

export function isMapped(id: string): boolean {
  return id in INTENT_BY_TOOL;
}

export function groupByIntent<T extends { id: string }>(tools: T[]): Array<{ intent: (typeof INTENTS)[number]; tools: T[] }> {
  return INTENTS.map((intent) => ({
    intent,
    tools: tools.filter((tool) => intentOf(tool) === intent.id),
  })).filter((group) => group.tools.length > 0);
}
