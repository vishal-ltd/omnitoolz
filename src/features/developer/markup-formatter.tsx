"use client";

import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, Select, TextArea } from "@/components/ui/form";
import { formatCss, formatHtml, formatSql, formatXml, minifyCss, minifySql } from "@/lib/markup-format";

type Language = "sql" | "xml" | "html" | "css";
type Action = "format" | "minify";

const LANGUAGES: Array<{ value: Language; label: string; hint: string; placeholder: string }> = [
  {
    value: "sql",
    label: "SQL",
    hint: "Uppercases major keywords and puts each clause on its own line. Minify collapses whitespace outside strings.",
    placeholder: "select id, name from users where active = 1 and role = 'admin' order by name",
  },
  {
    value: "xml",
    label: "XML",
    hint: "Indents nested tags and leaves comments and CDATA untouched. Unbalanced tags are reported.",
    placeholder: '<catalog><item id="1">Book</item></catalog>',
  },
  {
    value: "html",
    label: "HTML",
    hint: "Indents nested elements and treats void elements like <br>, <img> and <input> as self-closing.",
    placeholder: "<section><h1>Hello</h1><p>World<br></p></section>",
  },
  {
    value: "css",
    label: "CSS",
    hint: "Puts one declaration per line inside braces. Minify strips comments and squeezes whitespace.",
    placeholder: ".card { color: red; margin: 0 auto; }",
  },
];

/** XML/HTML have no library minifier: drop whitespace-only text between tags. */
function minifyMarkup(text: string): string {
  return text.replace(/>\s+</g, "><").trim();
}

const FORMATTERS: Record<Language, (input: string) => string> = {
  sql: formatSql,
  xml: formatXml,
  html: formatHtml,
  css: formatCss,
};

const MINIFIERS: Record<Language, (input: string) => string> = {
  sql: minifySql,
  xml: minifyMarkup,
  html: minifyMarkup,
  css: minifyCss,
};

export default function MarkupFormatterTool() {
  const [language, setLanguage] = useState<Language>("sql");
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const info = LANGUAGES.find((entry) => entry.value === language) ?? LANGUAGES[0];

  function run(action: Action) {
    setError(null);
    setStatus(null);
    if (!input.trim()) {
      setOutput("");
      setError(`Paste some ${info.label} first, then try again.`);
      return;
    }
    try {
      const result = (action === "format" ? FORMATTERS : MINIFIERS)[language](input);
      setOutput(result);
      setStatus(
        `${action === "format" ? "Formatted" : "Minified"} ${info.label} · ${result.length.toLocaleString()} chars`,
      );
    } catch (cause) {
      setOutput("");
      const message = cause instanceof Error ? cause.message : "Couldn't process this input.";
      setError(language === "xml" ? `That XML looks malformed: ${message}` : message);
    }
  }

  function reset() {
    setInput("");
    setOutput("");
    setError(null);
    setStatus(null);
  }

  async function copy() {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
    } catch {
      // Clipboard may be blocked — the output textarea remains selectable.
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Language" hint={info.hint}>
          <Select
            value={language}
            onChange={(event) => {
              setLanguage(event.target.value as Language);
              setOutput("");
              setError(null);
              setStatus(null);
            }}
            aria-label="Markup language"
          >
            {LANGUAGES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>

        <Field label={`${info.label} input`}>
          <TextArea
            value={input}
            onChange={(event) => {
              setInput(event.target.value);
              setError(null);
              setStatus(null);
            }}
            placeholder={info.placeholder}
            className="code-area min-h-44"
            spellCheck={false}
            aria-label="Input"
          />
        </Field>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => run("format")}>Format</Button>
          <Button variant="secondary" onClick={() => run("minify")}>
            Minify
          </Button>
          <Button variant="secondary" onClick={copy} disabled={!output}>
            Copy result
          </Button>
          <Button variant="ghost" onClick={reset} disabled={!input && !output}>
            Clear
          </Button>
        </div>

        {error && (
          <p
            role="alert"
            className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm"
          >
            {error}
          </p>
        )}
        {status && (
          <p className="flex items-center gap-2 border-[3px] border-ok bg-ok-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm">
            <CircleCheck className="size-4 shrink-0" aria-hidden />
            {status}
          </p>
        )}

        <Field label="Output">
          <TextArea
            value={output}
            readOnly
            placeholder="Formatted output appears here…"
            className="code-area min-h-44 bg-canvas"
            spellCheck={false}
            aria-label="Output"
          />
        </Field>
      </div>
    </ToolWidget>
  );
}
