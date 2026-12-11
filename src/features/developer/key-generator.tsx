"use client";

import { useState } from "react";
import { ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Field, Select, TextArea } from "@/components/ui/form";
import { jwkToJson, pkcs8ToPem, spkiToPem } from "@/lib/key-format";

type AlgorithmId = "rsa-2048" | "rsa-4096" | "ec-p256" | "ec-p384";

const ALGORITHMS: Array<{ value: AlgorithmId; label: string; hint: string }> = [
  {
    value: "rsa-2048",
    label: "RSA-OAEP 2048",
    hint: "Encryption and key wrapping. 2048-bit modulus with SHA-256.",
  },
  {
    value: "rsa-4096",
    label: "RSA-OAEP 4096",
    hint: "Same as 2048 with a larger modulus. Slower to generate.",
  },
  {
    value: "ec-p256",
    label: "ECDSA P-256",
    hint: "Compact signing keys on the NIST P-256 curve.",
  },
  {
    value: "ec-p384",
    label: "ECDSA P-384",
    hint: "Stronger signing keys on the NIST P-384 curve.",
  },
];

interface GeneratedKeys {
  publicPem: string;
  privatePem: string;
  publicJwk: string;
}

async function generateKeys(algorithm: AlgorithmId): Promise<GeneratedKeys> {
  if (!globalThis.crypto?.subtle) {
    throw new Error(
      "Web Crypto isn't available here. Open this tool over HTTPS (or localhost) and try again.",
    );
  }

  const rsa = algorithm === "rsa-2048" || algorithm === "rsa-4096";
  const pair = (await crypto.subtle.generateKey(
    rsa
      ? {
          name: "RSA-OAEP",
          modulusLength: algorithm === "rsa-4096" ? 4096 : 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: "SHA-256",
        }
      : {
          name: "ECDSA",
          namedCurve: algorithm === "ec-p384" ? "P-384" : "P-256",
        },
    true,
    rsa ? ["encrypt", "decrypt"] : ["sign", "verify"],
  )) as CryptoKeyPair;

  const [spki, pkcs8, jwk] = await Promise.all([
    crypto.subtle.exportKey("spki", pair.publicKey),
    crypto.subtle.exportKey("pkcs8", pair.privateKey),
    crypto.subtle.exportKey("jwk", pair.publicKey),
  ]);

  // Only the encoded forms leave this function — private CryptoKeys are never logged.
  return {
    publicPem: spkiToPem(spki),
    privatePem: pkcs8ToPem(pkcs8),
    publicJwk: jwkToJson(jwk),
  };
}

export default function KeyGeneratorTool() {
  const [algorithm, setAlgorithm] = useState<AlgorithmId>("rsa-2048");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keys, setKeys] = useState<GeneratedKeys | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const info = ALGORITHMS.find((entry) => entry.value === algorithm) ?? ALGORITHMS[0];

  async function generate() {
    setBusy(true);
    setError(null);
    setKeys(null);
    try {
      setKeys(await generateKeys(algorithm));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn't generate a key pair.");
    } finally {
      setBusy(false);
    }
  }

  async function copy(value: string, key: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1500);
    } catch {
      // Clipboard may be blocked; the text stays selectable in the textarea.
    }
  }

  return (
    <ToolWidget>
      <div className="space-y-4">
        <Field label="Algorithm">
          <Select
            value={algorithm}
            onChange={(event) => {
              setAlgorithm(event.target.value as AlgorithmId);
              setKeys(null);
              setError(null);
            }}
            aria-label="Key algorithm"
          >
            {ALGORITHMS.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.label}
              </option>
            ))}
          </Select>
        </Field>
        <p className="-mt-2 font-body text-lg text-ink-soft">{info.hint}</p>

        <Button onClick={() => void generate()} disabled={busy}>
          {busy ? "Generating…" : "Generate key pair"}
        </Button>

        {error && (
          <p
            role="alert"
            className="border-[3px] border-err bg-err-soft px-4 py-2.5 font-body text-lg text-ink shadow-pixel-sm"
          >
            {error}
          </p>
        )}

        {keys && (
          <div className="space-y-4">
            <OutputBlock
              title="Public key"
              hint="SPKI PEM (safe to share)"
              value={keys.publicPem}
              copied={copied === "public-pem"}
              onCopy={() => void copy(keys.publicPem, "public-pem")}
            />
            <OutputBlock
              title="Private key"
              hint="PKCS#8 PEM — keep it secret, never share or log it"
              value={keys.privatePem}
              tone="danger"
              copied={copied === "private-pem"}
              onCopy={() => void copy(keys.privatePem, "private-pem")}
            />
            <OutputBlock
              title="Public JWK"
              hint="JSON Web Key view of the public key"
              value={keys.publicJwk}
              copied={copied === "public-jwk"}
              onCopy={() => void copy(keys.publicJwk, "public-jwk")}
            />
          </div>
        )}

        <p className="text-xs text-ink-soft">
          Keys are generated by your browser&rsquo;s Web Crypto API and never leave this page.
          Nothing is uploaded, stored or logged.
        </p>
      </div>
    </ToolWidget>
  );
}

function OutputBlock({
  title,
  hint,
  value,
  copied,
  onCopy,
  tone = "default",
}: {
  title: string;
  hint: string;
  value: string;
  copied: boolean;
  onCopy: () => void;
  tone?: "default" | "danger";
}) {
  return (
    <section
      className={
        tone === "danger"
          ? "space-y-2 border-[3px] border-err bg-err-soft/40 p-4 shadow-pixel-sm"
          : "space-y-2 border-[3px] border-edge bg-canvas p-4 shadow-pixel-sm"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-display-xs tracking-wide text-ink uppercase">{title}</h3>
          <p className="text-xs text-ink-soft">{hint}</p>
        </div>
        <Button variant="secondary" size="sm" onClick={onCopy}>
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <TextArea
        value={value}
        readOnly
        spellCheck={false}
        className="code-area min-h-32 bg-card"
        aria-label={title}
      />
    </section>
  );
}
