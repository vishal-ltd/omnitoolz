"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, Select, TextInput } from "@/components/ui/form";
import {
  HTTP_STATUSES,
  MIME_TYPES,
  chmodToSymbolic,
  cronDescribe,
  lookupHttpStatus,
  lookupMime,
  semverParse,
  symbolicToChmod,
  type HttpStatusCategory,
} from "@/lib/dev-reference";

type Mode = "http" | "mime" | "chmod" | "semver" | "cron";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "http", label: "HTTP status" },
  { value: "mime", label: "MIME types" },
  { value: "chmod", label: "chmod" },
  { value: "semver", label: "semver" },
  { value: "cron", label: "cron" },
];

const HTTP_CATEGORIES: HttpStatusCategory[] = ["1xx", "2xx", "3xx", "4xx", "5xx"];

const HTTP_CATEGORY_LABELS: Record<HttpStatusCategory, string> = {
  "1xx": "1xx – Informational",
  "2xx": "2xx – Success",
  "3xx": "3xx – Redirection",
  "4xx": "4xx – Client error",
  "5xx": "5xx – Server error",
};

const CRON_EXAMPLES = ["* * * * *", "0 9 * * 1", "*/15 * * * *", "0 0 1 1 *"];

const ERROR_PANEL =
  "border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm";

function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="border-[3px] border-dashed border-line-strong bg-canvas px-4 py-2.5 font-body text-lg text-ink-soft">
      {children}
    </p>
  );
}

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

export default function DevReferenceTool() {
  const [mode, setMode] = useState<Mode>("http");

  const [httpQuery, setHttpQuery] = useState("");
  const [mimeQuery, setMimeQuery] = useState("");

  const [octal, setOctal] = useState("755");
  const [symbolic, setSymbolic] = useState("-rwxr-xr-x");
  const [chmodError, setChmodError] = useState<string | null>(null);

  const [version, setVersion] = useState("1.2.3");
  const [cronExpression, setCronExpression] = useState("0 9 * * 1");

  const httpResults = useMemo(() => lookupHttpStatus(httpQuery), [httpQuery]);
  const httpGroups = useMemo(
    () =>
      HTTP_CATEGORIES.map((category) => ({
        category,
        statuses: httpResults.filter((status) => status.category === category),
      })).filter((group) => group.statuses.length > 0),
    [httpResults],
  );
  const mimeResults = useMemo(() => lookupMime(mimeQuery), [mimeQuery]);
  const parsedVersion = useMemo(() => semverParse(version), [version]);
  const cronDescription = useMemo(() => cronDescribe(cronExpression), [cronExpression]);

  function updateOctal(value: string) {
    setOctal(value);
    if (!value.trim()) {
      setSymbolic("");
      setChmodError(null);
      return;
    }
    try {
      setSymbolic(chmodToSymbolic(value));
      setChmodError(null);
    } catch (cause) {
      setChmodError(errorMessage(cause, "Invalid octal mode."));
    }
  }

  function updateSymbolic(value: string) {
    setSymbolic(value);
    if (!value.trim()) {
      setOctal("");
      setChmodError(null);
      return;
    }
    try {
      setOctal(symbolicToChmod(value));
      setChmodError(null);
    } catch (cause) {
      setChmodError(errorMessage(cause, "Invalid symbolic mode."));
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Reference">
          <Select
            value={mode}
            onChange={(event) => setMode(event.target.value as Mode)}
            aria-label="Reference mode"
          >
            {MODES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>

        {mode === "http" && (
          <>
            <Field label="Search HTTP statuses" hint="Match a code prefix, name or description.">
              <TextInput
                value={httpQuery}
                onChange={(event) => setHttpQuery(event.target.value)}
                placeholder="404, redirect, timeout…"
                aria-label="Search HTTP statuses"
              />
            </Field>

            <p className="font-body text-base text-ink-soft" aria-live="polite">
              {httpResults.length} of {HTTP_STATUSES.length} statuses
            </p>

            {httpGroups.length === 0 ? (
              <EmptyState>No statuses match that search.</EmptyState>
            ) : (
              httpGroups.map((group) => (
                <section key={group.category} aria-label={HTTP_CATEGORY_LABELS[group.category]} className="space-y-2">
                  <h2 className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                    {HTTP_CATEGORY_LABELS[group.category]}
                  </h2>
                  <dl className="divide-y-[3px] divide-line overflow-hidden border-[3px] border-edge bg-card shadow-pixel-sm">
                    {group.statuses.map((status) => (
                      <div key={status.code} className="px-4 py-2.5">
                        <dt className="flex flex-wrap items-baseline gap-x-2.5">
                          <span className="font-display text-display-sm text-brand tabular-nums">{status.code}</span>
                          <span className="font-display text-display-xs tracking-wide text-ink uppercase">
                            {status.name}
                          </span>
                        </dt>
                        <dd className="mt-0.5 font-body text-lg leading-snug text-ink-soft">{status.description}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))
            )}
          </>
        )}

        {mode === "mime" && (
          <>
            <Field label="Search MIME types" hint="Match an extension (.png) or a MIME type (image/png).">
              <TextInput
                value={mimeQuery}
                onChange={(event) => setMimeQuery(event.target.value)}
                placeholder="png, image, application/json…"
                aria-label="Search MIME types"
              />
            </Field>

            <p className="font-body text-base text-ink-soft" aria-live="polite">
              {mimeResults.length} of {MIME_TYPES.length} types
            </p>

            {mimeResults.length === 0 ? (
              <EmptyState>No MIME types match that search.</EmptyState>
            ) : (
              <div className="overflow-x-auto border-[3px] border-edge bg-card shadow-pixel-sm">
                <table className="w-full border-collapse text-left">
                  <caption className="sr-only">File extensions and their MIME types</caption>
                  <thead>
                    <tr className="border-b-[3px] border-edge bg-canvas">
                      <th scope="col" className="px-4 py-2 font-display text-display-xs tracking-wide text-ink-soft uppercase">
                        Extension
                      </th>
                      <th scope="col" className="px-4 py-2 font-display text-display-xs tracking-wide text-ink-soft uppercase">
                        MIME type
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-[3px] divide-line">
                    {mimeResults.map((entry) => (
                      <tr key={entry.extension}>
                        <td className="px-4 py-2 font-body text-lg whitespace-nowrap text-ink">.{entry.extension}</td>
                        <td className="px-4 py-2 font-body text-lg break-all text-ink-soft">{entry.mime}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}

        {mode === "chmod" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Octal" hint="Three or four digits, e.g. 755 or 0755.">
                <TextInput
                  value={octal}
                  onChange={(event) => updateOctal(event.target.value)}
                  className="code-area"
                  inputMode="numeric"
                  aria-label="Octal chmod mode"
                />
              </Field>
              <Field label="Symbolic" hint="Nine permission characters, e.g. -rwxr-xr-x.">
                <TextInput
                  value={symbolic}
                  onChange={(event) => updateSymbolic(event.target.value)}
                  className="code-area"
                  spellCheck={false}
                  aria-label="Symbolic chmod mode"
                />
              </Field>
            </div>

            {chmodError ? (
              <p role="alert" className={ERROR_PANEL}>
                {chmodError}
              </p>
            ) : (
              <p className="font-body text-base text-ink-soft">Editing either field updates the other.</p>
            )}
          </>
        )}

        {mode === "semver" && (
          <>
            <Field label="Version" hint="Semantic version, e.g. 1.2.3-beta.1+build.5.">
              <TextInput
                value={version}
                onChange={(event) => setVersion(event.target.value)}
                placeholder="1.2.3"
                className="code-area"
                spellCheck={false}
                aria-label="Semantic version"
              />
            </Field>

            {parsedVersion ? (
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { label: "Major", value: String(parsedVersion.major) },
                  { label: "Minor", value: String(parsedVersion.minor) },
                  { label: "Patch", value: String(parsedVersion.patch) },
                  { label: "Prerelease", value: parsedVersion.prerelease || "none" },
                  { label: "Build", value: parsedVersion.build || "none" },
                ].map((part) => (
                  <div key={part.label} className="border-[3px] border-edge bg-canvas px-3 py-2 shadow-pixel-sm">
                    <dt className="font-display text-display-xs tracking-wide text-ink-soft uppercase">{part.label}</dt>
                    <dd className="mt-1 font-body text-lg break-all text-ink tabular-nums">{part.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <EmptyState>
                {version.trim() ? "That is not a valid semantic version." : "Type a version like 1.2.3."}
              </EmptyState>
            )}
          </>
        )}

        {mode === "cron" && (
          <>
            <Field label="Expression" hint="Five fields: minute hour day month weekday.">
              <TextInput
                value={cronExpression}
                onChange={(event) => setCronExpression(event.target.value)}
                placeholder="0 9 * * 1"
                className="code-area"
                spellCheck={false}
                aria-label="Cron expression"
              />
            </Field>

            {cronDescription ? (
              <p
                className="border-[3px] border-edge bg-brand-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm"
                aria-live="polite"
              >
                {cronDescription}
              </p>
            ) : cronExpression.trim() ? (
              <p role="alert" className={ERROR_PANEL}>
                That is not a valid 5-field cron expression.
              </p>
            ) : (
              <EmptyState>Type an expression or pick an example below.</EmptyState>
            )}

            <div className="flex flex-wrap gap-2">
              {CRON_EXAMPLES.map((example) => (
                <Button
                  key={example}
                  variant="secondary"
                  size="sm"
                  onClick={() => setCronExpression(example)}
                >
                  {example}
                </Button>
              ))}
            </div>
          </>
        )}
      </div>
    </ToolWidget>
  );
}
