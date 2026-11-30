/**
 * Copies the pdf.js worker that matches the installed `pdfjs-dist` into
 * `public/`, so the worker and the renderer can never drift apart. Run after
 * any pdfjs-dist upgrade: `npm run sync:worker`. `src/lib/pdf-worker.test.ts`
 * fails the build when the two files stop matching.
 */
import { createHash } from "node:crypto";
import { copyFileSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const pdfjsRoot = path.dirname(require.resolve("pdfjs-dist/package.json"));
const { version } = JSON.parse(readFileSync(path.join(pdfjsRoot, "package.json"), "utf8"));
const source = path.join(pdfjsRoot, "legacy", "build", "pdf.worker.min.mjs");
const target = path.join(process.cwd(), "public", "pdf.worker.min.mjs");

copyFileSync(source, target);
const bytes = readFileSync(target);
const sha = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
console.log(`pdf.js worker ${version} → public/pdf.worker.min.mjs (${bytes.length} bytes, sha256 ${sha}…)`);
