import { describe, expect, it } from "vitest";
import { toolLoaders } from "@/features/tool-loaders";
import {
  activeCategories,
  categories,
  featuredTools,
  getCategory,
  liveTools,
  relatedTools,
  tools,
  toolsInCategory,
  toolRoute,
} from "./registry";

const liveIds = liveTools().map((t) => t.id);
const loaderIds = Object.keys(toolLoaders);

describe("registry integrity", () => {
  it("has unique tool ids", () => {
    expect(new Set(tools.map((t) => t.id)).size).toBe(tools.length);
  });

  it("every live tool has a registered handler component", () => {
    const missing = liveIds.filter((id) => !loaderIds.includes(id));
    expect(missing).toEqual([]);
  });

  it("every registered handler belongs to a live tool", () => {
    const orphans = loaderIds.filter((id) => !liveIds.includes(id));
    expect(orphans).toEqual([]);
  });

  it("has unique routes across live tools", () => {
    const routes = liveTools().map((t) => t.route);
    expect(new Set(routes).size).toBe(routes.length);
  });

  it("all categories referenced by tools exist", () => {
    for (const tool of tools) {
      expect(getCategory(tool.category), `category of ${tool.id}`).toBeDefined();
    }
  });

  it("every live tool has content for the tool page", () => {
    for (const tool of liveTools()) {
      expect(tool.howTo.length).toBeGreaterThanOrEqual(3);
      expect(tool.faqs.length).toBeGreaterThanOrEqual(3);
      expect(tool.privacyNote.length).toBeGreaterThan(20);
      expect(tool.description.length).toBeGreaterThan(20);
    }
  });

  it("related tools only reference live tools and never self", () => {
    for (const tool of liveTools()) {
      for (const related of relatedTools(tool)) {
        expect(related.status).toBe("live");
        expect(related.id).not.toBe(tool.id);
      }
    }
  });

  it("raw relatedToolIds never point at dead ids (backfill must not hide typos)", () => {
    const ids = new Set(liveIds);
    const dead = tools.flatMap((tool) =>
      (tool.relatedToolIds ?? [])
        .filter((id) => !ids.has(id))
        .map((id) => `${tool.id} → ${id}`),
    );
    expect(dead).toEqual([]);
  });

  it("active categories all have live tools and valid slugs", () => {
    for (const category of activeCategories()) {
      expect(category.toolCount).toBeGreaterThan(0);
      expect(category.slug).toMatch(/^[a-z]+-tools$/);
    }
  });

  it("featured tools exist and are live", () => {
    expect(featuredTools().length).toBeGreaterThanOrEqual(6);
    for (const tool of featuredTools()) {
      expect(tool.status).toBe("live");
    }
  });

  it("category page listing matches live tools per category", () => {
    const total = activeCategories().reduce(
      (sum, c) => sum + toolsInCategory(c.id).length,
      0,
    );
    expect(total).toBe(liveTools().length);
  });

  it("planned tools are excluded from live listings", () => {
    const allIds = tools.map((t) => t.id);
    const planned = allIds.filter((id) => !liveIds.includes(id));
    // Every registered tool is live. When a tool is marked "planned", add it
    // here to document the exclusion.
    expect(planned).toEqual([]);
    expect(categories.length).toBeGreaterThanOrEqual(activeCategories().length);
  });

  it("every tool declares whether it hands back a file or text", () => {
    for (const tool of tools) {
      expect(["file", "text"], `output of ${tool.id}`).toContain(tool.output);
    }
  });

  it("file limits agree with what the tool accepts", () => {
    for (const tool of tools) {
      if (tool.acceptedFormats.length === 0) {
        expect(tool.maxFiles, `${tool.id} takes no files but allows ${tool.maxFiles}`).toBe(1);
      }
      expect(tool.maxFiles, `maxFiles of ${tool.id}`).toBeGreaterThanOrEqual(1);
      expect(tool.maxFileSizeMb, `maxFileSizeMb of ${tool.id}`).toBeGreaterThan(0);
    }
  });

  it("paste-only tools advertise no file formats", () => {
    const pasteOnly = [
      "json-formatter",
      "uuid-generator",
      "password-generator",
      "timestamp-converter",
      "csv-json",
      "url-encoder",
      "css-gradient",
      "unit-converter",
      "text-cleanup",
      "social-post-checker",
      "line-tools",
      "json-toolkit",
      "encoding-converter",
      "css-generators",
      "network-toolkit",
      "calculator-workbench",
      "random-generator",
      "date-time-toolkit",
      "color-studio",
      "text-workbench",
      "markup-formatter",
      "math-toolkit",
      "time-tools",
      "css-style-generators",
      "qr-codes",
      "barcode-generator",
      "developer-reference",
      "text-styler",
      "http-client",
      "git-toolkit",
      "key-generator",
      "passphrase-generator",
      "pii-redactor",
      "business-docs",
      "yaml-tool",
      "playground",
      "code-to-image",
    ];
    for (const id of pasteOnly) {
      const tool = tools.find((candidate) => candidate.id === id);
      expect(tool, id).toBeDefined();
      expect(tool?.acceptedFormats, id).toEqual([]);
    }
  });

  it("routes follow the /category-slug/tool-id convention", () => {
    expect(toolRoute({ id: "merge-pdf", category: "pdf" })).toBe("/pdf-tools/merge-pdf");
    expect(toolRoute({ id: "password-generator", category: "security" })).toBe(
      "/security-tools/password-generator",
    );
  });
});
