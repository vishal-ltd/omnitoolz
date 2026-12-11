"use client";

import { useMemo, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, SegmentedControl, Select, TextArea, TextInput } from "@/components/ui/form";
import { analyzeSocialPost, splitThread } from "@/lib/social";
import { cn } from "@/lib/utils";

type Mode = "check" | "thread";

const THREAD_LIMITS = [
  { value: "280", label: "280 · X" },
  { value: "500", label: "500 · Threads" },
  { value: "1000", label: "1,000" },
  { value: "custom", label: "Custom…" },
];

export default function SocialPostCheckerTool() {
  const [mode, setMode] = useState<Mode>("check");
  const [text, setText] = useState("");
  const [limitChoice, setLimitChoice] = useState("280");
  const [customLimit, setCustomLimit] = useState(750);
  const [copied, setCopied] = useState<string | null>(null);

  const analysis = useMemo(() => analyzeSocialPost(text), [text]);
  const limit = limitChoice === "custom" ? Math.max(50, Math.min(10000, customLimit || 280)) : Number(limitChoice);
  const posts = useMemo(() => splitThread(text, limit), [text, limit]);
  const threadText = posts.map((post) => post.text).join("\n\n");
  const hashtagText = analysis.hashtags.map((entry) => `#${entry.tag}`).join(" ");

  const cards: Array<{ label: string; value: string }> = [
    { label: "Characters", value: analysis.characters.toLocaleString() },
    { label: "No spaces", value: analysis.charactersNoSpaces.toLocaleString() },
    { label: "Words", value: analysis.words.toLocaleString() },
    { label: "Hashtags", value: analysis.hashtags.length.toLocaleString() },
    { label: "Mentions", value: analysis.mentions.toLocaleString() },
    { label: "Links", value: analysis.links.toLocaleString() },
  ];

  async function copy(value: string, key: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1500);
    } catch {
      // Clipboard may be blocked.
    }
  }

  function copyHashtags() {
    void copy(hashtagText, "hashtags");
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <SegmentedControl
          options={[
            { value: "check", label: "Post checker" },
            { value: "thread", label: "Thread splitter" },
          ]}
          value={mode}
          onChange={setMode}
          ariaLabel="Social tool mode"
        />

        <label htmlFor="social-post-input" className="sr-only">
          Post text
        </label>
        <TextArea
          id="social-post-input"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={
            mode === "thread"
              ? "Paste a long post and split it into a numbered thread…"
              : "Write or paste your post — limits update as you type…"
          }
          className="min-h-40 text-lg"
        />

        {mode === "check" ? (
          <>
            <div
              role="status"
              aria-live="polite"
              aria-label="Post counts"
              className="grid grid-cols-2 gap-[3px] border-[3px] border-edge bg-line p-[3px] shadow-pixel-sm sm:grid-cols-3 lg:grid-cols-6"
            >
              {cards.map((card) => (
                <div key={card.label} className="bg-canvas px-3 py-3 text-center">
                  <p className="font-body text-2xl text-ink tabular-nums">{card.value}</p>
                  <p className="mt-1 font-display text-display-xs tracking-wide text-ink-soft uppercase">{card.label}</p>
                </div>
              ))}
            </div>

            <div className="border-[3px] border-edge bg-card shadow-pixel-sm">
              <p className="border-b-[3px] border-line px-4 py-2 font-display text-display-xs tracking-wide text-ink-soft uppercase">
                Platform limits
              </p>
              <ul className="divide-y-[3px] divide-line">
                {analysis.platforms.map((platform) => {
                  const used = Math.min(100, (analysis.characters / platform.limit) * 100);
                  return (
                    <li key={platform.id} className="px-4 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-body text-lg text-ink">{platform.name}</span>
                        <span
                          className={cn(
                            "font-body text-base tabular-nums",
                            platform.over ? "text-err" : "text-ink-soft",
                          )}
                        >
                          {platform.over
                            ? `${Math.abs(platform.remaining).toLocaleString()} over`
                            : `${platform.remaining.toLocaleString()} left`}
                          <span className="ml-1 text-xs">/ {platform.limit.toLocaleString()}</span>
                        </span>
                      </div>
                      <div className="mt-2 h-3 overflow-hidden border-2 border-edge bg-canvas" aria-hidden>
                        <div
                          className={cn("h-full", platform.over ? "bg-err" : "bg-brand")}
                          style={{ width: `${used}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="border-[3px] border-dashed border-line-strong bg-canvas/60 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                  Hashtags ({analysis.hashtags.length})
                </p>
                <Button size="sm" variant="secondary" onClick={copyHashtags} disabled={!hashtagText}>
                  {copied === "hashtags" ? "Copied!" : "Copy hashtags"}
                </Button>
              </div>
              {analysis.hashtags.length === 0 ? (
                <p className="mt-2 font-body text-lg text-ink-soft">None yet.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {analysis.hashtags.map((entry) => (
                    <span key={entry.tag} className="border-[3px] border-edge bg-brand-soft px-3 py-1 font-body text-lg text-brand">
                      #{entry.tag}
                      <span className="ml-1.5 font-display text-display-xs">×{entry.count}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <p className="text-sm text-ink-soft">
              Counts are code points (what most platforms count). X counts some emoji and characters as 2 —
              treat the X number as an estimate. Limits are advisory and change over time.
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-end gap-4 border-[3px] border-dashed border-line-strong bg-canvas/60 px-4 py-3">
              <Field label="Limit per post" className="min-w-44">
                <Select
                  value={limitChoice}
                  onChange={(event) => setLimitChoice(event.target.value)}
                  aria-label="Thread post limit"
                >
                  {THREAD_LIMITS.map((entry) => (
                    <option key={entry.value} value={entry.value}>
                      {entry.label}
                    </option>
                  ))}
                </Select>
              </Field>
              {limitChoice === "custom" && (
                <Field label="Custom limit" className="min-w-44">
                  <TextInput
                    type="number"
                    min={50}
                    max={10000}
                    value={customLimit}
                    onChange={(event) => setCustomLimit(Number(event.target.value))}
                    aria-label="Custom thread limit"
                  />
                </Field>
              )}
              <p className="pb-2 font-body text-base text-ink-soft">
                Numbering (1/n) counts toward each post&apos;s limit.
              </p>
            </div>

            <div className="border-[3px] border-edge bg-card shadow-pixel-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-line px-4 py-2">
                <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                  Thread · {posts.length} {posts.length === 1 ? "post" : "posts"}
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void copy(threadText, "all")}
                  disabled={posts.length === 0}
                >
                  {copied === "all" ? "Copied!" : "Copy all"}
                </Button>
              </div>
              {posts.length === 0 ? (
                <p className="px-4 py-3 font-body text-lg text-ink-soft">Paste a long post to split it.</p>
              ) : (
                <ul className="divide-y-[3px] divide-line">
                  {posts.map((post) => (
                    <li key={post.index} className="px-4 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
                          {post.index} / {post.total}
                        </span>
                        <span
                          className={cn(
                            "font-body text-base tabular-nums",
                            post.characters > limit ? "text-err" : "text-ink-soft",
                          )}
                        >
                          {post.characters.toLocaleString()} / {limit.toLocaleString()} chars
                        </span>
                      </div>
                      <p className="mt-2 break-words whitespace-pre-wrap font-body text-lg leading-snug text-ink">
                        {post.text}
                      </p>
                      <div className="mt-2 flex justify-end">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void copy(post.text, `post-${post.index}`)}
                        >
                          {copied === `post-${post.index}` ? "Copied!" : "Copy"}
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="text-sm text-ink-soft">
              Splits prefer sentence boundaries, then word boundaries, and only break inside a word when it
              cannot fit on its own. Counts are code points.
            </p>
          </>
        )}
      </div>
    </ToolWidget>
  );
}
