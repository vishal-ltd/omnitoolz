import { intentOf } from "./intent";
import type { ToolDefinition } from "./types";

/**
 * The outcome badge must describe what the widget actually hands you — a file,
 * or text on the page. Deriving it from `output` keeps a paste-only formatter
 * from claiming it writes a file, and a text generator from claiming it is
 * read-only. Intent only decides the wording for file tools (extract vs edit).
 */
export type OutcomeKind = "file" | "extract" | "generate" | "read" | "onscreen";

export interface Outcome {
  kind: OutcomeKind;
  label: string;
}

export const OUTCOME_LABEL: Record<OutcomeKind, string> = {
  file: "Writes a new file — original untouched",
  extract: "Writes extracted files — original untouched",
  generate: "Creates a new file from your input",
  read: "Reads only — nothing is written",
  onscreen: "Nothing is written — the result stays here",
};

export function outcomeOf(
  tool: Pick<ToolDefinition, "id" | "output" | "acceptedFormats">,
): Outcome {
  const readsFiles = tool.acceptedFormats.length > 0;
  if (tool.output === "text") {
    const kind: OutcomeKind = readsFiles ? "read" : "onscreen";
    return { kind, label: OUTCOME_LABEL[kind] };
  }
  if (!readsFiles) return { kind: "generate", label: OUTCOME_LABEL.generate };
  const kind: OutcomeKind = intentOf(tool) === "extract" ? "extract" : "file";
  return { kind, label: OUTCOME_LABEL[kind] };
}
