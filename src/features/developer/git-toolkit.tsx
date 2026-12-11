"use client";

import { useMemo, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FieldGroup, Select, TextArea, TextInput } from "@/components/ui/form";
import {
  CONVENTIONAL_TYPES,
  GITIGNORE_TEMPLATES,
  branchName,
  buildGitignore,
  conventionalCommit,
  parseGitHubUrl,
} from "@/lib/git-toolkit";

type Mode = "gitignore" | "commit" | "branch" | "github";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "gitignore", label: ".gitignore" },
  { value: "commit", label: "Commit message" },
  { value: "branch", label: "Branch name" },
  { value: "github", label: "GitHub URL" },
];

const GITIGNORE_KEYS = Object.keys(GITIGNORE_TEMPLATES);

const KIND_LABELS: Record<string, string> = {
  repo: "Repository",
  issue: "Issue",
  pull: "Pull request",
  blob: "File",
  tree: "Directory",
  commit: "Commit",
};

const ERROR_PANEL =
  "border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm";
const EMPTY_PANEL =
  "border-[3px] border-dashed border-line-strong bg-canvas px-4 py-2.5 font-body text-lg text-ink-soft";

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

async function copyText(text: string) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard may be blocked.
  }
}

function OutputBlock({
  label,
  value,
  placeholder,
}: {
  label: string;
  value: string;
  placeholder?: string;
}) {
  return (
    <FieldGroup label={label}>
      <pre
        className="code-area max-h-96 min-h-24 overflow-auto border-[3px] border-edge bg-canvas p-4 break-words whitespace-pre-wrap text-ink"
        aria-label={label}
      >
        {value || placeholder || " "}
      </pre>
    </FieldGroup>
  );
}

export default function GitToolkitTool() {
  const [mode, setMode] = useState<Mode>("gitignore");

  const [ignoreKeys, setIgnoreKeys] = useState<string[]>(["node", "macos", "windows"]);

  const [commit, setCommit] = useState({
    type: "feat",
    scope: "",
    summary: "",
    body: "",
    breaking: false,
    issues: "",
  });
  const [summaryTouched, setSummaryTouched] = useState(false);

  const [branch, setBranch] = useState({ prefix: "feature", ticket: "", title: "" });
  const [githubUrl, setGithubUrl] = useState("");

  const gitignore = useMemo(() => buildGitignore(ignoreKeys), [ignoreKeys]);

  const commitResult = useMemo(() => {
    try {
      return { message: conventionalCommit(commit), error: null as string | null };
    } catch (cause) {
      return { message: "", error: errorMessage(cause, "Add a summary first.") };
    }
  }, [commit]);

  const branchResult = useMemo(() => {
    if (!branch.title.trim()) return { name: "", error: null as string | null };
    try {
      return { name: branchName(branch), error: null as string | null };
    } catch (cause) {
      return { name: "", error: errorMessage(cause, "Add a title first.") };
    }
  }, [branch]);

  const parsedUrl = useMemo(() => parseGitHubUrl(githubUrl), [githubUrl]);
  const normalizedRepoUrl = parsedUrl
    ? `https://github.com/${parsedUrl.owner}/${parsedUrl.repo}`
    : "";

  function toggleIgnore(key: string, checked: boolean) {
    setIgnoreKeys((current) => {
      const next = new Set(current);
      if (checked) next.add(key);
      else next.delete(key);
      return GITIGNORE_KEYS.filter((entry) => next.has(entry));
    });
  }

  const showCommitError = summaryTouched && commitResult.error !== null;

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Mode">
          <Select
            value={mode}
            onChange={(event) => setMode(event.target.value as Mode)}
            aria-label="Git toolkit mode"
          >
            {MODES.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>

        {mode === "gitignore" && (
          <>
            <FieldGroup
              label="Templates"
              hint="Pick any combination. Shared lines are written once."
            >
              <div className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
                {GITIGNORE_KEYS.map((key) => (
                  <Checkbox
                    key={key}
                    label={GITIGNORE_TEMPLATES[key].label}
                    checked={ignoreKeys.includes(key)}
                    onChange={(checked) => toggleIgnore(key, checked)}
                  />
                ))}
              </div>
            </FieldGroup>

            <OutputBlock
              label=".gitignore"
              value={gitignore}
              placeholder="Select at least one template."
            />

            <Button onClick={() => copyText(gitignore)} disabled={!gitignore}>
              Copy .gitignore
            </Button>
          </>
        )}

        {mode === "commit" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type">
                <Select
                  value={commit.type}
                  onChange={(event) => setCommit({ ...commit, type: event.target.value })}
                  aria-label="Commit type"
                >
                  {CONVENTIONAL_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Scope" hint="Optional area, e.g. auth or checkout.">
                <TextInput
                  value={commit.scope}
                  onChange={(event) => setCommit({ ...commit, scope: event.target.value })}
                  placeholder="auth"
                  aria-label="Commit scope"
                />
              </Field>
            </div>

            <Field label="Summary" hint="Imperative mood: add, fix, remove.">
              <TextInput
                value={commit.summary}
                onChange={(event) => {
                  setSummaryTouched(true);
                  setCommit({ ...commit, summary: event.target.value });
                }}
                placeholder="Add search to the command palette"
                aria-label="Commit summary"
              />
            </Field>

            <Field label="Body" hint="Optional details: what changed and why.">
              <TextArea
                value={commit.body}
                onChange={(event) => setCommit({ ...commit, body: event.target.value })}
                placeholder="Explain the change and anything reviewers should know."
                aria-label="Commit body"
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Issues" hint="Comma or space separated numbers, e.g. 12, 34.">
                <TextInput
                  value={commit.issues}
                  onChange={(event) => setCommit({ ...commit, issues: event.target.value })}
                  placeholder="12, 34"
                  aria-label="Issue numbers"
                />
              </Field>
              <div className="flex items-end pb-2">
                <Checkbox
                  checked={commit.breaking}
                  onChange={(breaking) => setCommit({ ...commit, breaking })}
                  label="Breaking change"
                />
              </div>
            </div>

            {showCommitError ? (
              <p role="alert" className={ERROR_PANEL}>
                {commitResult.error}
              </p>
            ) : (
              <OutputBlock
                label="Commit message"
                value={commitResult.message}
                placeholder="Add a summary to generate the commit message."
              />
            )}

            <Button
              onClick={() => copyText(commitResult.message)}
              disabled={!commitResult.message}
            >
              Copy commit message
            </Button>
          </>
        )}

        {mode === "branch" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Prefix" hint="feature, fix, chore…">
                <TextInput
                  value={branch.prefix}
                  onChange={(event) => setBranch({ ...branch, prefix: event.target.value })}
                  placeholder="feature"
                  aria-label="Branch prefix"
                />
              </Field>
              <Field label="Ticket" hint="Optional issue or ticket number.">
                <TextInput
                  value={branch.ticket}
                  onChange={(event) => setBranch({ ...branch, ticket: event.target.value })}
                  placeholder="123"
                  aria-label="Ticket number"
                />
              </Field>
            </div>

            <Field label="Title">
              <TextInput
                value={branch.title}
                onChange={(event) => setBranch({ ...branch, title: event.target.value })}
                placeholder="Fix login timeout"
                aria-label="Branch title"
              />
            </Field>

            {branchResult.error ? (
              <p role="alert" className={ERROR_PANEL}>
                {branchResult.error}
              </p>
            ) : (
              <OutputBlock
                label="Branch name"
                value={branchResult.name}
                placeholder="Add a title to generate the branch name."
              />
            )}

            <Button onClick={() => copyText(branchResult.name)} disabled={!branchResult.name}>
              Copy branch name
            </Button>
          </>
        )}

        {mode === "github" && (
          <>
            <Field
              label="GitHub URL"
              hint="Repository, issue, pull request, file, folder or commit."
            >
              <TextInput
                type="url"
                value={githubUrl}
                onChange={(event) => setGithubUrl(event.target.value)}
                placeholder="https://github.com/owner/repo"
                aria-label="GitHub URL"
                spellCheck={false}
              />
            </Field>

            {parsedUrl ? (
              <>
                <div className="border-[3px] border-edge bg-brand-soft p-4 shadow-pixel-sm">
                  <dl className="grid gap-3 sm:grid-cols-2">
                    {[
                      { label: "Owner", value: parsedUrl.owner },
                      { label: "Repo", value: parsedUrl.repo },
                      { label: "Kind", value: KIND_LABELS[parsedUrl.kind] ?? parsedUrl.kind },
                      {
                        label: "Number",
                        value: parsedUrl.number !== undefined ? `#${parsedUrl.number}` : "none",
                      },
                      { label: "Rest", value: parsedUrl.rest ?? "none" },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="border-[3px] border-edge bg-card px-3 py-2"
                      >
                        <dt className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                          {row.label}
                        </dt>
                        <dd className="mt-1 font-body text-lg break-all text-ink">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <OutputBlock label="Normalized repo URL" value={normalizedRepoUrl} />

                <Button onClick={() => copyText(normalizedRepoUrl)}>Copy repo URL</Button>
              </>
            ) : githubUrl.trim() ? (
              <p className={EMPTY_PANEL}>
                That is not a GitHub URL. Try https://github.com/owner/repo.
              </p>
            ) : (
              <p className={EMPTY_PANEL}>Paste a GitHub URL to see its parts.</p>
            )}
          </>
        )}
      </div>
    </ToolWidget>
  );
}
