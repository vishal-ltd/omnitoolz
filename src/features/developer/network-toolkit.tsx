"use client";

import { useMemo, useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, SegmentedControl, TextArea, TextInput } from "@/components/ui/form";
import { cidrInfo, formatIpv4, parseIpv4, splitCidr } from "@/lib/ip";
import { parseUrl, type UrlQueryParam } from "@/lib/url-tools";

type Mode = "cidr" | "convert" | "split" | "url";

function ipClass(value: number): string {
  const first = value >>> 24;
  if (first < 128) return "A";
  if (first < 192) return "B";
  if (first < 224) return "C";
  if (first < 240) return "D (multicast)";
  return "E (reserved)";
}

export default function NetworkToolkitTool() {
  const [mode, setMode] = useState<Mode>("cidr");
  const [input, setInput] = useState("192.168.1.10/24");
  const [newPrefix, setNewPrefix] = useState("26");

  const result = useMemo(() => {
    const rows: Array<[string, string]> = [];
    const query: UrlQueryParam[] = [];
    let error: string | null = null;
    let block: string | null = null;

    if (!input.trim()) return { rows, query, error, block };

    if (mode === "cidr") {
      const info = cidrInfo(input);
      if (!info) {
        error = "Enter an IPv4 address with an optional /prefix, e.g. 192.168.1.10/24.";
      } else {
        rows.push(
          ["Network", `${info.network}/${info.prefix}`],
          ["Broadcast", info.broadcast],
          ["Netmask", info.netmask],
          ["Wildcard", info.wildcard],
          ["Host range", `${info.firstHost} – ${info.lastHost}`],
          ["Usable hosts", info.hostCount.toLocaleString()],
          ["Total addresses", info.totalAddresses.toLocaleString()],
        );
      }
    } else if (mode === "convert") {
      const value = parseIpv4(input);
      if (value === null) {
        error = "Enter a dotted IPv4 address, e.g. 10.0.0.1.";
      } else {
        rows.push(
          ["Dotted", formatIpv4(value)],
          ["Integer", value.toLocaleString()],
          ["Hex", `0x${value.toString(16).toUpperCase().padStart(8, "0")}`],
          ["Binary", [value >>> 24, (value >>> 16) & 255, (value >>> 8) & 255, value & 255].map((octet) => octet.toString(2).padStart(8, "0")).join(".")],
          ["Class", ipClass(value)],
        );
      }
    } else if (mode === "split") {
      const prefix = Number(newPrefix);
      if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
        error = "The new prefix must be a whole number between 0 and 32.";
      } else {
        const subnets = splitCidr(input, prefix);
        if (!subnets) {
          error = "That split isn't possible — check the address and make the new prefix longer (and at most 256 subnets).";
        } else {
          block = subnets.join("\n");
          rows.push(["Subnets", String(subnets.length)], ["New prefix", `/${prefix}`]);
        }
      }
    } else {
      const parsed = parseUrl(input);
      if (!parsed) {
        error = "That doesn't look like a URL. Try something like https://example.com/path?q=1.";
      } else {
        rows.push(
          ["Scheme", parsed.scheme],
          ["Host", parsed.host || "—"],
          ["Port", parsed.port || "default"],
          ["Path", parsed.path || "/"],
          ["Hash", parsed.hash ? `#${parsed.hash}` : "—"],
          ["Query params", String(parsed.query.length)],
          ["Normalized", parsed.normalized],
        );
        if (parsed.username || parsed.password) {
          rows.push(["User", parsed.username || "(none)"], ["Password", parsed.password ? "••••" : "(none)"]);
        }
        query.push(...parsed.query);
      }
    }
    return { rows, query, error, block };
  }, [input, mode, newPrefix]);

  const copyText =
    result.block ??
    [
      ...result.rows.map(([label, value]) => `${label}: ${value}`),
      ...result.query.map(({ key, value }) => `${key}=${value}`),
    ].join("\n");

  async function copy() {
    if (!copyText) return;
    try {
      await navigator.clipboard.writeText(copyText);
    } catch {
      // Clipboard may be blocked.
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <SegmentedControl<Mode>
          ariaLabel="Network mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "cidr", label: "CIDR info" },
            { value: "convert", label: "IP converter" },
            { value: "split", label: "Split subnet" },
            { value: "url", label: "URL parser" },
          ]}
        />

        <Field
          label={
            mode === "url" ? "URL" : mode === "convert" ? "IPv4 address" : "IPv4 address / CIDR"
          }
        >
          <TextInput
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={
              mode === "url"
                ? "https://user@example.com:8080/path?q=1&q=2#top"
                : mode === "convert"
                  ? "10.0.0.1"
                  : "192.168.1.10/24"
            }
            className="code-area"
            aria-label={mode === "url" ? "URL" : "IPv4 address"}
          />
        </Field>

        {mode === "split" && (
          <Field label="New prefix" hint="Must be longer than the current one">
            <TextInput type="number" min={0} max={32} value={newPrefix} onChange={(event) => setNewPrefix(event.target.value)} aria-label="New prefix" />
          </Field>
        )}

        {result.error && (
          <p role="alert" className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm">
            {result.error}
          </p>
        )}

        {result.rows.length > 0 && (
          <dl className="divide-y-[3px] divide-line overflow-hidden border-[3px] border-edge bg-card shadow-pixel-sm">
            {result.rows.map(([label, value]) => (
              <div key={label} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <dt className="font-display text-display-xs tracking-wide text-ink-soft uppercase">{label}</dt>
                <dd className="max-w-full break-all font-body text-lg text-ink tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}

        {mode === "url" && result.query.length > 0 && (
          <div className="overflow-hidden border-[3px] border-edge bg-card shadow-pixel-sm">
            <table className="w-full border-collapse text-left">
              <caption className="sr-only">Query parameters</caption>
              <thead>
                <tr className="border-b-[3px] border-edge">
                  <th scope="col" className="px-4 py-2 font-display text-display-xs uppercase text-ink-soft">Key</th>
                  <th scope="col" className="px-4 py-2 font-display text-display-xs uppercase text-ink-soft">Value</th>
                </tr>
              </thead>
              <tbody>
                {result.query.map((param, index) => (
                  <tr key={`${param.key}-${index}`} className="border-b border-line last:border-b-0">
                    <td className="break-all px-4 py-2 font-body text-lg text-ink">{param.key}</td>
                    <td className="break-all px-4 py-2 font-body text-lg text-ink-soft">{param.value || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {result.block && (
          <Field label="Subnets">
            <TextArea value={result.block} readOnly className="code-area min-h-40 bg-canvas" aria-label="Subnets" />
          </Field>
        )}

        <Button onClick={copy} disabled={!copyText}>
          Copy result
        </Button>
      </div>
    </ToolWidget>
  );
}
