import { describe, expect, it } from "vitest";
import { OUTCOME_LABEL, outcomeOf } from "./outcome";
import type { ToolDefinition } from "./types";

type OutcomeInput = Pick<ToolDefinition, "id" | "output" | "acceptedFormats">;
const tool = (input: OutcomeInput): OutcomeInput => input;

describe("outcomeOf", () => {
  it("says a file tool that consumes a file writes a new one", () => {
    const result = outcomeOf(tool({ id: "merge-pdf", output: "file", acceptedFormats: ["PDF"] }));
    expect(result.kind).toBe("file");
    expect(result.label).toBe("Writes a new file — original untouched");
  });

  it("says an extraction writes extracted files", () => {
    const result = outcomeOf(
      tool({ id: "extract-pdf-images", output: "file", acceptedFormats: ["PDF"] }),
    );
    expect(result.kind).toBe("extract");
    expect(result.label).toContain("extracted files");
  });

  it("says a generator makes a file from what you type", () => {
    const result = outcomeOf(tool({ id: "uuid-generator", output: "file", acceptedFormats: [] }));
    expect(result.kind).toBe("generate");
  });

  it("never claims a paste-only tool writes a file", () => {
    const result = outcomeOf(tool({ id: "json-formatter", output: "text", acceptedFormats: [] }));
    expect(result.kind).toBe("onscreen");
    expect(result.label).not.toMatch(/writes|file/i);
  });

  it("says a text tool that reads a file writes nothing", () => {
    const result = outcomeOf(tool({ id: "pdf-information", output: "text", acceptedFormats: ["PDF"] }));
    expect(result.kind).toBe("read");
    expect(result.label).toBe("Reads only — nothing is written");
  });

  it("keeps every label distinct so the badge is informative", () => {
    const labels = Object.values(OUTCOME_LABEL);
    expect(new Set(labels).size).toBe(labels.length);
  });
});
