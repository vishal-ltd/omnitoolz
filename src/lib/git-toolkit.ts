/** Pure helpers for the Git Toolkit: .gitignore templates, commit messages, branch names and GitHub URLs. */

export interface GitignoreTemplate {
  label: string;
  lines: string[];
}

/** Ready-made ignore rules, keyed by ecosystem. Order is the order shown in the UI. */
export const GITIGNORE_TEMPLATES: Record<string, GitignoreTemplate> = {
  node: {
    label: "Node",
    lines: [
      "node_modules/",
      ".npm/",
      ".yarn/",
      ".pnpm-store/",
      "*.log",
      "npm-debug.log*",
      "yarn-debug.log*",
      "yarn-error.log*",
      ".eslintcache",
      "*.tsbuildinfo",
      "coverage/",
      "dist/",
    ],
  },
  next: {
    label: "Next.js",
    lines: [".next/", "out/", ".vercel/", ".turbo/", "next-env.d.ts", ".env*"],
  },
  react: {
    label: "React",
    lines: ["build/", "dist/", "coverage/", "storybook-static/"],
  },
  vue: {
    label: "Vue",
    lines: ["dist/", "coverage/", ".vuepress/dist/", "*.local"],
  },
  python: {
    label: "Python",
    lines: [
      "__pycache__/",
      "*.py[cod]",
      "*$py.class",
      "*.egg-info/",
      ".eggs/",
      "build/",
      "dist/",
      ".venv/",
      "venv/",
      ".pytest_cache/",
      ".mypy_cache/",
      ".ruff_cache/",
      ".coverage",
      "htmlcov/",
    ],
  },
  go: {
    label: "Go",
    lines: ["*.exe", "*.exe~", "*.dll", "*.so", "*.dylib", "*.test", "*.out", "vendor/", "bin/"],
  },
  rust: {
    label: "Rust",
    lines: ["target/", "**/*.rs.bk", "*.pdb"],
  },
  java: {
    label: "Java",
    lines: ["*.class", "target/", "build/", ".gradle/", "*.jar", "*.war"],
  },
  dotnet: {
    label: ".NET",
    lines: ["bin/", "obj/", ".vs/", "*.user", "*.suo", "*.dll", "*.pdb"],
  },
  macos: {
    label: "macOS",
    lines: [".DS_Store", ".AppleDouble", ".LSOverride", "._*", ".Spotlight-V100", ".Trashes"],
  },
  windows: {
    label: "Windows",
    lines: ["Thumbs.db", "ehthumbs.db", "Desktop.ini", "$RECYCLE.BIN/", "*.lnk"],
  },
  linux: {
    label: "Linux",
    lines: ["*~", ".directory", ".Trash-*", ".fuse_hidden*"],
  },
  vscode: {
    label: "VS Code",
    lines: [
      ".vscode/*",
      "!.vscode/settings.json",
      "!.vscode/tasks.json",
      "!.vscode/launch.json",
      "!.vscode/extensions.json",
      "*.code-workspace",
      ".history/",
    ],
  },
  jetbrains: {
    label: "JetBrains",
    lines: [".idea/", "*.iml", "*.ipr", "*.iws", "out/"],
  },
  env: {
    label: "Environment variables",
    lines: [".env", ".env.local", ".env.*.local", ".env.development", ".env.test", ".env.production"],
  },
  logs: {
    label: "Logs",
    lines: ["*.log", "logs/", "npm-debug.log*", "yarn-debug.log*", "pnpm-debug.log*"],
  },
  terraform: {
    label: "Terraform",
    lines: [
      ".terraform/",
      "*.tfstate",
      "*.tfstate.*",
      "crash.log",
      "crash.*.log",
      "*.tfvars",
      "*.tfvars.json",
      "override.tf",
      "override.tf.json",
      "*_override.tf",
      "*_override.tf.json",
      ".terraformrc",
      "terraform.rc",
    ],
  },
  docker: {
    label: "Docker",
    lines: ["docker-compose.override.yml", ".docker/"],
  },
};

/**
 * Concatenate the selected templates in the given order. Each section gets a
 * `# Label` header, repeated lines are written once (first occurrence wins),
 * blank lines never stack, and the result ends with a single newline.
 */
export function buildGitignore(keys: string[]): string {
  const output: string[] = [];
  const seen = new Set<string>();

  for (const key of keys) {
    const template = GITIGNORE_TEMPLATES[key];
    if (!template) continue;

    for (const line of [`# ${template.label}`, ...template.lines]) {
      const trimmed = line.trim();
      if (!trimmed) {
        if (output.length > 0 && output[output.length - 1] !== "") output.push("");
        continue;
      }
      if (seen.has(trimmed)) continue;
      seen.add(trimmed);
      output.push(line);
    }

    if (output.length > 0 && output[output.length - 1] !== "") output.push("");
  }

  while (output.length > 0 && output[output.length - 1] === "") output.pop();
  return output.length > 0 ? `${output.join("\n")}\n` : "";
}

export const CONVENTIONAL_TYPES = [
  "feat",
  "fix",
  "docs",
  "style",
  "refactor",
  "perf",
  "test",
  "build",
  "ci",
  "chore",
  "revert",
] as const;

export type ConventionalType = (typeof CONVENTIONAL_TYPES)[number];

export interface ConventionalCommitInput {
  type: string;
  scope?: string;
  summary: string;
  body?: string;
  breaking?: boolean;
  issues?: string;
}

/** Build a Conventional Commits message: header, optional body, breaking note and issue footer. */
export function conventionalCommit(input: ConventionalCommitInput): string {
  const summary = input.summary.trim();
  if (!summary) {
    throw new Error("Add a short summary before generating the commit message.");
  }

  const type = input.type.trim() || "chore";
  const scope = input.scope?.trim();
  const breaking = Boolean(input.breaking);
  const header = `${type}${scope ? `(${scope})` : ""}${breaking ? "!" : ""}: ${summary}`;
  const parts = [header];

  const body = input.body?.trim();
  if (body) parts.push(body);

  if (breaking) {
    const firstLine = body?.split("\n")[0]?.trim();
    parts.push(`BREAKING CHANGE: ${firstLine || "the public API changed; update callers before upgrading."}`);
  }

  const issueNumbers = [...new Set((input.issues ?? "").match(/\d+/g) ?? [])];
  if (issueNumbers.length > 0) {
    parts.push(`Closes ${issueNumbers.map((number) => `#${number}`).join(", ")}`);
  }

  return parts.join("\n\n");
}

export interface BranchNameInput {
  prefix?: string;
  ticket?: string;
  title: string;
}

function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Lowercase, hyphenated branch name: `prefix/ticket-title`. */
export function branchName(input: BranchNameInput): string {
  const title = slugify(input.title);
  if (!title) {
    throw new Error("Add a title before generating the branch name.");
  }

  const prefix = slugify(input.prefix ?? "");
  const ticket = slugify((input.ticket ?? "").replace(/^#+/, ""));
  const tail = ticket ? `${ticket}-${title}` : title;
  return prefix ? `${prefix}/${tail}` : tail;
}

export type GitHubUrlKind = "repo" | "issue" | "pull" | "blob" | "tree" | "commit";

export interface ParsedGitHubUrl {
  owner: string;
  repo: string;
  kind: GitHubUrlKind;
  number?: number;
  rest?: string;
}

const GITHUB_NAME = /^[A-Za-z0-9._-]+$/;

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Parse the GitHub URL shapes people actually paste: repo, issue, pull request,
 * blob, tree and commit links. Returns null for other hosts or broken paths.
 */
export function parseGitHubUrl(url: string): ParsedGitHubUrl | null {
  const raw = url.trim();
  if (!raw) return null;

  let parsed: URL;
  try {
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
    parsed = new URL(withScheme);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  const host = parsed.hostname.toLowerCase();
  if (host !== "github.com" && host !== "www.github.com") return null;

  const segments = parsed.pathname.split("/").filter(Boolean).map(decodeSegment);
  if (segments.length < 2) return null;

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, "");
  if (!owner || !repo) return null;
  if (!GITHUB_NAME.test(owner) || !GITHUB_NAME.test(repo)) return null;
  if (owner === "." || owner === ".." || repo === "." || repo === "..") return null;

  if (segments.length === 2) return { owner, repo, kind: "repo" };

  const section = segments[2].toLowerCase();
  const remainder = segments.slice(3);

  if (section === "issues" || section === "pull") {
    if (remainder.length === 0) return null;
    const number = Number(remainder[0]);
    if (!Number.isInteger(number) || number <= 0) return null;
    return { owner, repo, kind: section === "issues" ? "issue" : "pull", number };
  }

  if (section === "blob" || section === "tree") {
    if (remainder.length === 0) return null;
    const rest = remainder.slice(1).join("/");
    return { owner, repo, kind: section, ...(rest ? { rest } : {}) };
  }

  if (section === "commit") {
    if (remainder.length === 0) return null;
    return { owner, repo, kind: "commit", rest: remainder.join("/") };
  }

  return null;
}
