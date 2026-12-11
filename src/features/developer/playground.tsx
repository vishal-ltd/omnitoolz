"use client";

import { useEffect, useRef, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, TextArea } from "@/components/ui/form";
import {
  assemblePlayground,
  formatConsoleMessage,
  PLAYGROUND_MESSAGE_TYPE,
  type PlaygroundConsoleLevel,
} from "@/lib/playground";
import { cn } from "@/lib/utils";

const DEFAULTS = {
  html: '<h1>Hello playground</h1>\n<button id="poke">Poke me</button>',
  css: "body { font-family: system-ui, sans-serif; padding: 16px; }\nh1 { color: #4f47dd; }",
  js: 'const button = document.querySelector("#poke");\nbutton.addEventListener("click", () => console.log("poked"));',
};

interface ConsoleEntry {
  id: number;
  level: PlaygroundConsoleLevel;
  text: string;
}

const LEVEL_CLASSES: Record<PlaygroundConsoleLevel, string> = {
  log: "border-line-strong text-ink",
  warn: "border-warn bg-warn-soft text-ink",
  error: "border-err bg-err-soft text-ink",
};

const LEVEL_PREFIX: Record<PlaygroundConsoleLevel, string> = {
  log: "›",
  warn: "⚠",
  error: "✖",
};

export default function PlaygroundTool() {
  const [html, setHtml] = useState(DEFAULTS.html);
  const [css, setCss] = useState(DEFAULTS.css);
  const [js, setJs] = useState(DEFAULTS.js);
  const [srcDoc, setSrcDoc] = useState(() => assemblePlayground(DEFAULTS));
  const [runId, setRunId] = useState(0);
  const [entries, setEntries] = useState<ConsoleEntry[]>([]);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const nextEntryId = useRef(0);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      const frame = iframeRef.current;
      // The iframe is sandboxed without allow-same-origin, so it has an opaque
      // origin and event.origin is the string "null" for every frame. The only
      // trustworthy origin check is the sending window itself.
      if (!frame || event.source !== frame.contentWindow) return;
      const data = event.data as { type?: unknown; level?: unknown; text?: unknown } | null;
      if (!data || data.type !== PLAYGROUND_MESSAGE_TYPE) return;
      const level: PlaygroundConsoleLevel =
        data.level === "warn" || data.level === "error" ? data.level : "log";
      setEntries((current) => [
        ...current,
        { id: nextEntryId.current++, level, text: formatConsoleMessage(data.text) },
      ]);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  function run() {
    setEntries([]);
    setSrcDoc(assemblePlayground({ html, css, js }));
    // Re-running identical code must still reload the frame (and rerun the JS).
    setRunId((id) => id + 1);
  }

  function reset() {
    setHtml(DEFAULTS.html);
    setCss(DEFAULTS.css);
    setJs(DEFAULTS.js);
    setSrcDoc("");
    setEntries([]);
    setRunId((id) => id + 1);
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="HTML">
          <TextArea
            value={html}
            onChange={(event) => setHtml(event.target.value)}
            placeholder="<h1>Hello</h1>"
            className="code-area min-h-28"
            spellCheck={false}
            aria-label="HTML source"
          />
        </Field>

        <div className="grid gap-4 lg:grid-cols-2">
          <Field label="CSS">
            <TextArea
              value={css}
              onChange={(event) => setCss(event.target.value)}
              placeholder="body { color: teal; }"
              className="code-area min-h-28"
              spellCheck={false}
              aria-label="CSS source"
            />
          </Field>
          <Field label="JavaScript">
            <TextArea
              value={js}
              onChange={(event) => setJs(event.target.value)}
              placeholder='console.log("hello");'
              className="code-area min-h-28"
              spellCheck={false}
              aria-label="JavaScript source"
            />
          </Field>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={run}>Run</Button>
          <Button variant="ghost" onClick={reset}>
            Reset
          </Button>
        </div>

        <FieldGroup
          label="Preview"
          hint="Runs in a sandboxed iframe with scripts only: it can't read this page, cookies or storage."
        >
          <iframe
            key={runId}
            ref={iframeRef}
            title="Playground preview"
            sandbox="allow-scripts"
            srcDoc={srcDoc}
            className="h-72 w-full border-[3px] border-edge bg-white"
          />
        </FieldGroup>

        <FieldGroup label="Console">
          <div className="border-[3px] border-edge bg-canvas">
            <div className="flex items-center justify-between gap-2 border-b-[3px] border-edge px-3 py-1.5">
              <span className="font-body text-base text-ink-soft">
                {entries.length === 0
                  ? "No output"
                  : `${entries.length} message${entries.length === 1 ? "" : "s"}`}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setEntries([])}
                disabled={entries.length === 0}
              >
                Clear console
              </Button>
            </div>
            <div
              role="log"
              aria-live="polite"
              aria-label="Console output"
              className="max-h-56 overflow-auto p-2 font-mono text-sm"
            >
              {entries.length === 0 ? (
                <p className="px-2 py-1 text-ink-soft">console.log / warn / error appears here.</p>
              ) : (
                entries.map((entry) => (
                  <p
                    key={entry.id}
                    className={cn(
                      "mb-1 border-l-4 py-1 pl-2 break-words whitespace-pre-wrap",
                      LEVEL_CLASSES[entry.level],
                    )}
                  >
                    <span aria-hidden className="mr-1 opacity-70">
                      {LEVEL_PREFIX[entry.level]}
                    </span>
                    {entry.text}
                  </p>
                ))
              )}
            </div>
          </div>
        </FieldGroup>
      </div>
    </ToolWidget>
  );
}
