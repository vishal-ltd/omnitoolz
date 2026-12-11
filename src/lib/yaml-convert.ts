/**
 * YAML <-> JSON conversion core for the YAML tool. Pure string helpers built
 * on the `yaml` package, so they can be unit-tested without a DOM.
 */

import { parse, parseDocument, stringify, YAMLError } from "yaml";

export interface YamlValueResult {
  value: unknown;
  error: string | null;
}

export interface YamlTextResult {
  value: string;
  error: string | null;
}

/**
 * Friendly one-liner: the engine message's first line already ends with
 * "at line X, column Y:", so strip that and put the position up front.
 */
function yamlErrorMessage(cause: unknown): string {
  if (cause instanceof YAMLError) {
    const position = cause.linePos?.[0];
    const headline = cause.message
      .split("\n")[0]
      .replace(/\s+at line \d+, column \d+:?$/, "")
      .trim();
    return position ? `Line ${position.line}: ${headline}` : headline;
  }
  return cause instanceof Error ? cause.message : "Couldn't read that YAML.";
}

function jsonErrorMessage(cause: unknown): string {
  const detail = cause instanceof Error ? cause.message : "unexpected input";
  return `That isn't valid JSON: ${detail}`;
}

/** Parses YAML into plain JS values. Anchors/aliases resolve, block scalars stay strings. */
export function parseYamlToJson(text: string): YamlValueResult {
  try {
    return { value: parse(text), error: null };
  } catch (cause) {
    return { value: null, error: yamlErrorMessage(cause) };
  }
}

/** Parses JSON and re-emits it as YAML with 2-space indentation, keys in input order. */
export function jsonToYaml(text: string): YamlTextResult {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (cause) {
    return { value: "", error: jsonErrorMessage(cause) };
  }
  try {
    // lineWidth 0: never fold long strings, one YAML line per JSON value.
    return { value: stringify(value, { indent: 2, lineWidth: 0 }), error: null };
  } catch (cause) {
    return {
      value: "",
      error: cause instanceof Error ? cause.message : "Couldn't turn that JSON into YAML.",
    };
  }
}

/**
 * Reindents YAML with 2 spaces. Formatting goes through parseDocument +
 * toString (rather than parse + stringify) so key order is preserved exactly
 * - even for integer-like keys that a JS object would reorder - and comments,
 * anchors and block scalar styles survive the round trip.
 */
export function formatYaml(text: string): YamlTextResult {
  const document = parseDocument(text);
  if (document.errors.length > 0) {
    return { value: "", error: yamlErrorMessage(document.errors[0]) };
  }
  if (document.contents === null) {
    // An empty (or comment-only) document stringifies as "null"; nobody wants
    // a formatter to invent a value that wasn't in the input. Keep any
    // stand-alone comments, drop pure whitespace.
    return { value: text.trim() ? text.trimEnd() : "", error: null };
  }
  try {
    return { value: document.toString({ indent: 2 }), error: null };
  } catch (cause) {
    return { value: "", error: yamlErrorMessage(cause) };
  }
}
