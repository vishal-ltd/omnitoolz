import { describe, expect, it } from "vitest";
import {
  CONVENTIONAL_TYPES,
  GITIGNORE_TEMPLATES,
  branchName,
  buildGitignore,
  conventionalCommit,
  parseGitHubUrl,
} from "./git-toolkit";

describe("GITIGNORE_TEMPLATES", () => {
  it("ships the expected ecosystems", () => {
    const required = [
      "node",
      "next",
      "react",
      "vue",
      "python",
      "go",
      "rust",
      "java",
      "dotnet",
      "macos",
      "windows",
      "linux",
      "vscode",
      "jetbrains",
      "env",
      "logs",
      "terraform",
      "docker",
    ];
    for (const key of required) {
      expect(GITIGNORE_TEMPLATES[key], `missing ${key}`).toBeDefined();
      expect(GITIGNORE_TEMPLATES[key].label.length, `${key} needs a label`).toBeGreaterThan(0);
      expect(GITIGNORE_TEMPLATES[key].lines.length, `${key} needs lines`).toBeGreaterThan(0);
    }
  });
});

describe("buildGitignore", () => {
  it("returns an empty string when nothing is selected", () => {
    expect(buildGitignore([])).toBe("");
    expect(buildGitignore(["not-a-template"])).toBe("");
  });

  it("writes sections in selection order with a header per template", () => {
    const output = buildGitignore(["macos", "node"]);
    expect(output.startsWith("# macOS\n.DS_Store")).toBe(true);
    expect(output.indexOf("# macOS")).toBeLessThan(output.indexOf("# Node"));
    expect(output).toContain("node_modules/");
    expect(output.endsWith("\n")).toBe(true);
    expect(output.endsWith("\n\n")).toBe(false);
  });

  it("dedupes repeated lines but keeps the first occurrence", () => {
    const output = buildGitignore(["node", "logs"]);
    const lines = output.split("\n");
    expect(lines.filter((line) => line === "*.log")).toHaveLength(1);
    expect(lines.filter((line) => line === "npm-debug.log*")).toHaveLength(1);
    expect(output).toContain("logs/");
    expect(output).toContain("pnpm-debug.log*");
  });

  it("does not repeat a template selected twice", () => {
    expect(buildGitignore(["python", "python"])).toBe(buildGitignore(["python"]));
  });

  it("never stacks blank lines", () => {
    const output = buildGitignore(["node", "macos", "windows"]);
    expect(output).not.toMatch(/\n{3,}/);
    expect(output.endsWith("\n")).toBe(true);
  });
});

describe("conventionalCommit", () => {
  it("exposes the standard types", () => {
    expect(CONVENTIONAL_TYPES).toContain("feat");
    expect(CONVENTIONAL_TYPES).toContain("revert");
    expect(CONVENTIONAL_TYPES).toHaveLength(11);
  });

  it("builds a plain header", () => {
    expect(conventionalCommit({ type: "feat", summary: "add search" })).toBe("feat: add search");
  });

  it("adds a scope and trims its inputs", () => {
    expect(conventionalCommit({ type: "fix", scope: " auth ", summary: "  refresh token  " })).toBe(
      "fix(auth): refresh token",
    );
  });

  it("adds a body after a blank line", () => {
    expect(
      conventionalCommit({
        type: "docs",
        summary: "explain setup",
        body: "Add a quick start.\nMention pnpm.",
      }),
    ).toBe("docs: explain setup\n\nAdd a quick start.\nMention pnpm.");
  });

  it("marks breaking changes and reuses the body's first line", () => {
    expect(
      conventionalCommit({
        type: "feat",
        scope: "api",
        summary: "drop v1",
        body: "Remove the v1 endpoints.\nUse v2 instead.",
        breaking: true,
      }),
    ).toBe(
      "feat(api)!: drop v1\n\nRemove the v1 endpoints.\nUse v2 instead.\n\nBREAKING CHANGE: Remove the v1 endpoints.",
    );
  });

  it("writes a generic breaking note when there is no body", () => {
    const message = conventionalCommit({ type: "refactor", summary: "rename config", breaking: true });
    expect(message.startsWith("refactor!: rename config\n\nBREAKING CHANGE: ")).toBe(true);
    expect(message.length).toBeGreaterThan("refactor!: rename config\n\nBREAKING CHANGE: ".length);
  });

  it("collects issue numbers from commas or spaces and dedupes them", () => {
    expect(conventionalCommit({ type: "fix", summary: "guard nulls", issues: "#12, 34 12" })).toBe(
      "fix: guard nulls\n\nCloses #12, #34",
    );
  });

  it("combines body, breaking flag and issues in order", () => {
    expect(
      conventionalCommit({
        type: "feat",
        scope: "billing",
        summary: "new invoice format",
        body: "Invoices now use cents.",
        breaking: true,
        issues: "7, 9",
      }),
    ).toBe(
      "feat(billing)!: new invoice format\n\nInvoices now use cents.\n\nBREAKING CHANGE: Invoices now use cents.\n\nCloses #7, #9",
    );
  });

  it("rejects an empty summary", () => {
    expect(() => conventionalCommit({ type: "feat", summary: "   " })).toThrow(/summary/i);
  });
});

describe("branchName", () => {
  it("joins prefix, ticket and slugified title", () => {
    expect(branchName({ prefix: "feature", ticket: "123", title: "Fix Login Timeout!" })).toBe(
      "feature/123-fix-login-timeout",
    );
  });

  it("skips an empty ticket", () => {
    expect(branchName({ prefix: "feature", title: "Fix Login Timeout!" })).toBe("feature/fix-login-timeout");
  });

  it("normalizes the prefix", () => {
    expect(branchName({ prefix: " Feature/ ", title: "Add search" })).toBe("feature/add-search");
    expect(branchName({ prefix: "hot fix", title: "Patch" })).toBe("hot-fix/patch");
  });

  it("strips accents, punctuation and extra separators", () => {
    expect(branchName({ prefix: "fix", ticket: "#42", title: "Café déjà vu: don't crash!" })).toBe(
      "fix/42-cafe-deja-vu-dont-crash",
    );
  });

  it("works without a prefix", () => {
    expect(branchName({ title: "Tidy up README" })).toBe("tidy-up-readme");
  });

  it("rejects an empty or punctuation-only title", () => {
    expect(() => branchName({ title: "" })).toThrow(/title/i);
    expect(() => branchName({ title: "  !!!  " })).toThrow(/title/i);
  });
});

describe("parseGitHubUrl", () => {
  it("parses a repository URL", () => {
    expect(parseGitHubUrl("https://github.com/vercel/next.js")).toEqual({
      owner: "vercel",
      repo: "next.js",
      kind: "repo",
    });
  });

  it("accepts .git suffixes, www hosts, bare hosts and trailing slashes", () => {
    expect(parseGitHubUrl("https://github.com/owner/repo.git/")).toEqual({
      owner: "owner",
      repo: "repo",
      kind: "repo",
    });
    expect(parseGitHubUrl("http://www.github.com/owner/repo")).toEqual({
      owner: "owner",
      repo: "repo",
      kind: "repo",
    });
    expect(parseGitHubUrl("github.com/owner/repo")).toEqual({ owner: "owner", repo: "repo", kind: "repo" });
  });

  it("parses issues and pull requests", () => {
    expect(parseGitHubUrl("https://github.com/owner/repo/issues/12")).toEqual({
      owner: "owner",
      repo: "repo",
      kind: "issue",
      number: 12,
    });
    expect(parseGitHubUrl("https://github.com/owner/repo/pull/34/files")).toEqual({
      owner: "owner",
      repo: "repo",
      kind: "pull",
      number: 34,
    });
  });

  it("parses blob, tree and commit URLs", () => {
    expect(parseGitHubUrl("https://github.com/owner/repo/blob/main/src/index.ts")).toEqual({
      owner: "owner",
      repo: "repo",
      kind: "blob",
      rest: "src/index.ts",
    });
    expect(parseGitHubUrl("https://github.com/owner/repo/tree/main/src/lib")).toEqual({
      owner: "owner",
      repo: "repo",
      kind: "tree",
      rest: "src/lib",
    });
    expect(parseGitHubUrl("https://github.com/owner/repo/commit/abc123")).toEqual({
      owner: "owner",
      repo: "repo",
      kind: "commit",
      rest: "abc123",
    });
  });

  it("ignores query strings and fragments", () => {
    expect(parseGitHubUrl("https://github.com/owner/repo/issues/7?foo=bar#comment")).toEqual({
      owner: "owner",
      repo: "repo",
      kind: "issue",
      number: 7,
    });
  });

  it("rejects other hosts and malformed input", () => {
    expect(parseGitHubUrl("https://gitlab.com/owner/repo")).toBeNull();
    expect(parseGitHubUrl("https://example.com/owner/repo")).toBeNull();
    expect(parseGitHubUrl("ftp://github.com/owner/repo")).toBeNull();
    expect(parseGitHubUrl("")).toBeNull();
    expect(parseGitHubUrl("not a url")).toBeNull();
    expect(parseGitHubUrl("https://github.com/owner")).toBeNull();
    expect(parseGitHubUrl("https://github.com/owner/repo/issues")).toBeNull();
    expect(parseGitHubUrl("https://github.com/owner/repo/issues/not-a-number")).toBeNull();
    expect(parseGitHubUrl("https://github.com/owner/repo/releases")).toBeNull();
    expect(parseGitHubUrl("https://github.com/own er/repo")).toBeNull();
  });
});
