/**
 * Playground assembly for the HTML/CSS/JS playground. Builds the iframe
 * `srcdoc` and the console bridge that forwards log/warn/error and uncaught
 * errors to the parent window via postMessage. Pure string helpers, no DOM.
 */

export const PLAYGROUND_MESSAGE_TYPE = "playground-console";

export type PlaygroundConsoleLevel = "log" | "warn" | "error";

export interface PlaygroundConsoleMessage {
  type: typeof PLAYGROUND_MESSAGE_TYPE;
  level: PlaygroundConsoleLevel;
  text: string;
}

export interface PlaygroundSource {
  html: string;
  css: string;
  js: string;
}

/** One console argument as a readable line (used on the host side). */
export function formatConsoleMessage(value: unknown): string {
  if (typeof value === "string") return value;
  if (value instanceof Error) {
    return value.stack || `${value.name}: ${value.message}`;
  }
  if (value === undefined) return "undefined";
  if (value === null) return "null";
  if (typeof value === "function") {
    return `[Function ${value.name || "anonymous"}]`;
  }
  if (typeof value === "object") {
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      // Circular structures (e.g. a recursive YAML-like graph) can't be
      // serialized; fall back to the object's tag instead of throwing.
      return String(value);
    }
  }
  return String(value);
}

/**
 * Embeds user JS as a string literal inside the bridge script.
 *
 * HTML and CSS go into the srcdoc raw on purpose: the sandboxed iframe is the
 * security boundary and markup must stay markup. JS is different - a literal
 * `</script>` (or `<!--`) inside it would end the bridge script early and let
 * the rest of the user's code escape into the document as markup. So the
 * source is JSON-encoded (quotes, backslashes and newlines handled) and every
 * `<` is written as `\u003c`: valid JSON, no script-terminating sequence can
 * survive, and the decoded string is byte-for-byte the user's code. The
 * bridge then runs it as a real <script> element, so the code itself still
 * executes raw inside the iframe.
 */
function embedScriptSource(source: string): string {
  const encoded = JSON.stringify(source) ?? '""';
  return encoded.replace(/</g, "\\u003c");
}

function consoleBridgeSource(js: string): string {
  return `(function () {
  "use strict";
  function stringify(value) {
    if (typeof value === "string") return value;
    if (value instanceof Error) return value.stack || value.name + ": " + value.message;
    if (typeof value === "undefined") return "undefined";
    if (typeof value === "function") return "[Function " + (value.name || "anonymous") + "]";
    if (value !== null && typeof value === "object") {
      try {
        return JSON.stringify(value, null, 2);
      } catch (error) {
        return Object.prototype.toString.call(value);
      }
    }
    return String(value);
  }
  function report(level, args) {
    var text = Array.prototype.map.call(args, stringify).join(" ");
    window.parent.postMessage(
      { type: ${JSON.stringify(PLAYGROUND_MESSAGE_TYPE)}, level: level, text: text },
      "*"
    );
  }
  ["log", "warn", "error"].forEach(function (level) {
    var original = window.console[level];
    window.console[level] = function () {
      report(level, arguments);
      if (typeof original === "function") original.apply(window.console, arguments);
    };
  });
  window.onerror = function (message, source, lineno, colno, error) {
    if (error && error.stack) {
      report("error", [error.stack]);
    } else {
      report("error", [String(message) + " (line " + lineno + ":" + colno + ")"]);
    }
    return false;
  };
  var userSource = ${embedScriptSource(js)};
  var script = document.createElement("script");
  script.textContent = userSource;
  document.body.appendChild(script);
})();`;
}

/** Builds the full srcdoc document for the sandboxed preview iframe. */
export function assemblePlayground({ html, css, js }: PlaygroundSource): string {
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>${css}</style>
  </head>
  <body>
${html}
    <script>
${consoleBridgeSource(js)}
    </script>
  </body>
</html>
`;
}
