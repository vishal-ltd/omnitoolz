import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The pdf.js worker in public/ is a copy of the one shipped by pdfjs-dist.
 * Nothing at runtime checks the pair, so an upgrade without `npm run
 * sync:worker` silently breaks every PDF tool in production — the renderer
 * and worker must speak the same protocol. These tests make that drift loud.
 */
const root = process.cwd();
const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as {
  dependencies: Record<string, string>;
};
const installed = JSON.parse(
  readFileSync(path.join(root, "node_modules", "pdfjs-dist", "package.json"), "utf8"),
) as { version: string };
const docsWorker = readFileSync(path.join(root, "public", "pdf.worker.min.mjs"));
const shippedWorker = readFileSync(
  path.join(root, "node_modules", "pdfjs-dist", "legacy", "build", "pdf.worker.min.mjs"),
);
const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

describe("pdf.js worker sync", () => {
  it("pins pdfjs-dist to an exact version", () => {
    expect(pkg.dependencies["pdfjs-dist"]).toMatch(/^\d+\.\d+\.\d+$/);
    expect(pkg.dependencies["pdfjs-dist"]).toBe(installed.version);
  });

  it("ships the worker from the installed pdfjs-dist build", () => {
    expect(docsWorker.length, "public worker is missing or empty").toBeGreaterThan(0);
    expect(sha(docsWorker)).toBe(sha(shippedWorker));
  });

  it("loads the worker into the renderer that pdf.js documents", () => {
    const loader = readFileSync(
      path.join(root, "src", "features", "pdf", "pdfjs.ts"),
      "utf8",
    );
    expect(loader).toContain('new Worker("/pdf.worker.min.mjs"');
    expect(loader).toContain("pdfjs-dist/legacy/build/pdf.mjs");
  });
});
