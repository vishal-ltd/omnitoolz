"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, SegmentedControl, Select, TextArea, TextInput } from "@/components/ui/form";
import {
  buildAxiosSnippet,
  buildCurl,
  buildFetchSnippet,
  formatDuration,
  parseHeaderLines,
  prettyResponseBody,
  statusTone,
  type HttpRequestSpec,
  type StatusTone,
} from "@/lib/http-client";
import { cn } from "@/lib/utils";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"] as const;
type Method = (typeof METHODS)[number];

type SnippetKind = "curl" | "fetch" | "axios";

interface ResponseView {
  status: number;
  statusText: string;
  durationMs: number;
  headers: Array<[string, string]>;
  body: string;
  isJson: boolean;
}

interface RequestFailure {
  title: string;
  detail?: string;
  cors?: boolean;
}

const TONE_CLASSES: Record<StatusTone, string> = {
  ok: "border-ok bg-ok-soft text-ink",
  redirect: "border-brand bg-brand-soft text-ink",
  warn: "border-warn bg-warn-soft text-ink",
  err: "border-err bg-err-soft text-ink",
  info: "border-line-strong bg-canvas text-ink",
};

function bodyless(method: Method): boolean {
  return method === "GET" || method === "HEAD";
}

function failureFor(cause: unknown): RequestFailure {
  const detail = cause instanceof Error ? cause.message : String(cause);
  return { title: "Request failed", detail, cors: true };
}

export default function HttpClientTool() {
  const [method, setMethod] = useState<Method>("GET");
  const [url, setUrl] = useState("");
  const [headersText, setHeadersText] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [snippetKind, setSnippetKind] = useState<SnippetKind>("curl");
  const [response, setResponse] = useState<ResponseView | null>(null);
  const [failure, setFailure] = useState<RequestFailure | null>(null);
  const [loading, setLoading] = useState(false);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const parsedHeaders = useMemo(() => parseHeaderLines(headersText), [headersText]);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, []);

  const requestSpec = useMemo<HttpRequestSpec>(
    () => ({
      method,
      url: url.trim(),
      headers: parsedHeaders.headers,
      body: bodyless(method) ? undefined : bodyText,
    }),
    [method, url, parsedHeaders, bodyText],
  );

  const snippet = useMemo(() => {
    switch (snippetKind) {
      case "fetch":
        return buildFetchSnippet(requestSpec);
      case "axios":
        return buildAxiosSnippet(requestSpec);
      default:
        return buildCurl(requestSpec);
    }
  }, [requestSpec, snippetKind]);

  async function send() {
    const target = url.trim();
    if (!target) {
      setFailure({ title: "Enter a URL to send a request." });
      return;
    }
    if (!/^https?:\/\//i.test(target)) {
      setFailure({ title: "The URL must start with http:// or https://." });
      return;
    }
    try {
      new URL(target);
    } catch {
      setFailure({ title: "That URL is not valid. Check it and try again." });
      return;
    }
    if (parsedHeaders.errors.length > 0) {
      setFailure({ title: "Fix the header lines before sending." });
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setFailure(null);
    setResponse(null);
    const startedAt = performance.now();

    try {
      const init: RequestInit = {
        method,
        headers: parsedHeaders.headers.map((header) => [header.name, header.value] as [string, string]),
        signal: controller.signal,
      };
      if (!bodyless(method) && bodyText.trim() !== "") init.body = bodyText;

      const res = await fetch(target, init);
      const text = await res.text();
      const durationMs = performance.now() - startedAt;
      const pretty = prettyResponseBody(text, res.headers.get("content-type") ?? undefined);
      const responseHeaders: Array<[string, string]> = [];
      res.headers.forEach((value, name) => {
        responseHeaders.push([name, value]);
      });

      setResponse({
        status: res.status,
        statusText: res.statusText,
        durationMs,
        headers: responseHeaders,
        body: pretty.text,
        isJson: pretty.json,
      });
    } catch (cause) {
      if (controller.signal.aborted) return;
      setFailure(failureFor(cause));
    } finally {
      if (controllerRef.current === controller) setLoading(false);
    }
  }

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopyMessage("Copied to clipboard.");
    } catch {
      setCopyMessage("Clipboard access was blocked. Select the snippet text and copy it manually.");
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)]">
          <Field label="Method">
            <Select
              value={method}
              onChange={(event) => setMethod(event.target.value as Method)}
              aria-label="HTTP method"
            >
              {METHODS.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="URL">
            <TextInput
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://api.example.com/users"
              className="code-area"
              spellCheck={false}
              aria-label="Request URL"
            />
          </Field>
        </div>

        <Field
          label="Headers"
          hint="One Name: value per line. Blank lines and # comments are ignored."
        >
          <TextArea
            value={headersText}
            onChange={(event) => setHeadersText(event.target.value)}
            placeholder={"Content-Type: application/json\nAccept: application/json"}
            className="code-area min-h-28"
            spellCheck={false}
            aria-label="Request headers"
          />
        </Field>

        {parsedHeaders.errors.length > 0 && (
          <ul
            role="alert"
            className="space-y-1 border-[3px] border-warn bg-warn-soft px-4 py-2.5 shadow-pixel-sm"
          >
            {parsedHeaders.errors.map((error) => (
              <li key={error} className="font-body text-base leading-snug text-ink">
                {error}
              </li>
            ))}
          </ul>
        )}

        {!bodyless(method) && (
          <Field label="Body" hint="Sent as-is. JSON responses are pretty-printed below.">
            <TextArea
              value={bodyText}
              onChange={(event) => setBodyText(event.target.value)}
              placeholder={'{"name": "Ada"}'}
              className="code-area min-h-28"
              spellCheck={false}
              aria-label="Request body"
            />
          </Field>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={send} loading={loading}>
            Send request
          </Button>
          <p className="max-w-md text-xs leading-snug text-ink-soft">
            The request runs in your browser, so the API must allow cross-origin requests (CORS).
          </p>
        </div>

        {failure && (
          <div role="alert" className="border-[3px] border-err bg-err-soft p-4 shadow-pixel-sm">
            <p className="font-display text-display-xs uppercase text-ink">{failure.title}</p>
            {failure.cors && (
              <p className="mt-2 font-body text-lg leading-snug text-ink">
                Browsers block cross-origin requests unless the server allows them (CORS). The API must
                send an Access-Control-Allow-Origin header before this page can read its response. Try
                an API that allows browser requests, or double-check the URL, method and headers.
              </p>
            )}
            {failure.detail && (
              <p className="mt-2 break-words font-body text-base leading-snug text-ink-soft">
                {failure.detail}
              </p>
            )}
          </div>
        )}

        {response && (
          <section className="space-y-3" aria-label="Response">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "border-[3px] px-3 py-1 font-display text-display-xs uppercase shadow-pixel-sm",
                  TONE_CLASSES[statusTone(response.status)],
                )}
              >
                {response.status} {response.statusText || "Response"}
              </span>
              <span className="border-[3px] border-edge bg-canvas px-2.5 py-1 font-display text-display-xs uppercase text-ink-soft tabular-nums">
                {formatDuration(response.durationMs)}
              </span>
              {response.isJson && (
                <span className="border-[3px] border-brand bg-brand-soft px-2.5 py-1 font-display text-display-xs uppercase text-ink">
                  JSON
                </span>
              )}
            </div>

            <div>
              <p className="mb-1.5 font-display text-display-xs uppercase text-ink-soft">
                Response headers
              </p>
              <dl className="max-h-44 overflow-auto border-[3px] border-edge bg-card">
                {response.headers.length === 0 ? (
                  <div className="px-3 py-2 font-body text-base text-ink-soft">
                    No response headers.
                  </div>
                ) : (
                  response.headers.map(([name, value], index) => (
                    <div
                      key={`${name}-${index}`}
                      className="flex flex-wrap gap-x-3 border-b-[3px] border-line px-3 py-1.5 last:border-b-0"
                    >
                      <dt className="font-display text-display-xs uppercase text-ink-soft">{name}</dt>
                      <dd className="break-all font-body text-base text-ink">{value}</dd>
                    </div>
                  ))
                )}
              </dl>
            </div>

            <div>
              <p className="mb-1.5 font-display text-display-xs uppercase text-ink-soft">
                Response body
              </p>
              <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words border-[3px] border-edge bg-canvas p-4 font-body text-lg leading-snug text-ink">
                {response.body || "(empty response body)"}
              </pre>
            </div>
          </section>
        )}

        <section className="space-y-3 border-t-[3px] border-line pt-5" aria-label="Request snippet">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl<SnippetKind>
              ariaLabel="Snippet format"
              value={snippetKind}
              onChange={setSnippetKind}
              options={[
                { value: "curl", label: "cURL" },
                { value: "fetch", label: "Fetch" },
                { value: "axios", label: "Axios" },
              ]}
            />
            <Button variant="secondary" size="sm" onClick={copySnippet}>
              Copy snippet
            </Button>
          </div>
          <pre className="max-h-80 overflow-auto border-[3px] border-edge bg-canvas p-4 font-body text-lg leading-snug text-ink">
            {snippet}
          </pre>
          {copyMessage && <p className="text-xs text-ink-soft">{copyMessage}</p>}
        </section>
      </div>
    </ToolWidget>
  );
}
