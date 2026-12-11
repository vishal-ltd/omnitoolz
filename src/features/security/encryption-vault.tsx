"use client";

import { useState } from "react";
import { ChromeIcon } from "@/components/icons";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { JobError, JobProgress, OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Results } from "@/components/tools/results";
import { useJob } from "@/components/tools/use-job";
import { Button } from "@/components/ui/button";
import { Field, SegmentedControl, TextArea, TextInput } from "@/components/ui/form";
import { bytesToBlob, downloadBlob, type ResultFile } from "@/lib/utils";
import {
  decryptBytes,
  decryptText,
  encryptBytes,
  encryptText,
  fromBase64,
  toBase64,
} from "@/lib/vault";

type Direction = "encrypt" | "decrypt";
type InputMode = "text" | "file";

const MAX_FILE_MB = 100;
/** A decrypted file can be huge; the preview is a convenience, not the result. */
const MAX_PREVIEW_CHARS = 200_000;

function tryDecodeText(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function PasswordField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-1.5">
      <div className="flex items-end gap-2">
        <Field label="Password" className="min-w-0 flex-1">
          <TextInput
            type={visible ? "text" : "password"}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Passphrase"
            aria-label="Vault password"
            autoComplete="off"
            spellCheck={false}
          />
        </Field>
        <Button
          variant="secondary"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="shrink-0"
        >
          <ChromeIcon name="eye" className="size-4" />
          {visible ? "Hide" : "Show"}
        </Button>
      </div>
      <p className="text-xs leading-snug text-ink-soft">Never stored or sent anywhere.</p>
    </div>
  );
}

export default function EncryptionVaultTool() {
  const [direction, setDirection] = useState<Direction>("encrypt");
  const [inputMode, setInputMode] = useState<InputMode>("text");
  const [password, setPassword] = useState("");
  const [textInput, setTextInput] = useState("");
  const [textOutput, setTextOutput] = useState<string | null>(null);
  const [decryptPreview, setDecryptPreview] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const encryptQueue = useFileQueue({ accept: [], multiple: false, maxFiles: 1, maxSizeMb: MAX_FILE_MB });
  const decryptQueue = useFileQueue({ accept: ["omni"], multiple: false, maxFiles: 1, maxSizeMb: MAX_FILE_MB });
  const { state, start, reset } = useJob();

  const queue = direction === "encrypt" ? encryptQueue : decryptQueue;
  const file = queue.files[0];

  function clearOutput() {
    setTextOutput(null);
    setDecryptPreview(null);
    setCopied(false);
  }

  /** Also drops the password: no reason to keep it after the run is abandoned. */
  function resetWorkflow() {
    reset();
    setPassword("");
    clearOutput();
  }

  function changeDirection(next: Direction) {
    if (next === direction) return;
    setDirection(next);
    setTextInput("");
    resetWorkflow();
  }

  function changeInputMode(next: InputMode) {
    if (next === inputMode) return;
    setInputMode(next);
    resetWorkflow();
  }

  function runText() {
    const text = textInput;
    const secret = password;
    if (!text.trim() || !secret) return;
    clearOutput();
    void start(async ({ report }) => {
      if (direction === "encrypt") {
        report("Deriving key (310,000 PBKDF2 rounds)…", 0.2);
        const payload = await encryptText(text, secret);
        report("Sealing payload…", 0.95);
        setTextOutput(toBase64(payload));
      } else {
        report("Reading payload…", 0.05);
        const payload = fromBase64(text);
        report("Deriving key (310,000 PBKDF2 rounds)…", 0.2);
        const plain = await decryptText(payload, secret);
        report("Opening vault…", 0.95);
        setTextOutput(plain);
      }
      return [];
    }, direction === "encrypt" ? "Encrypting text…" : "Decrypting text…");
  }

  function runFile() {
    const source = file;
    const secret = password;
    if (!source || !secret) return;
    setDecryptPreview(null);
    setCopied(false);
    void start(async ({ report }) => {
      report("Reading file…", 0.05);
      const sourceBytes = new Uint8Array(await source.arrayBuffer());

      if (direction === "encrypt") {
        report("Deriving key (310,000 PBKDF2 rounds)…", 0.15);
        const payload = await encryptBytes(sourceBytes, secret);
        report("Writing encrypted file…", 0.95);
        const result: ResultFile = {
          name: `${source.name}.omni`,
          blob: bytesToBlob(payload, "application/octet-stream"),
        };
        return [result];
      }

      report("Deriving key (310,000 PBKDF2 rounds)…", 0.15);
      const plain = await decryptBytes(sourceBytes, secret);
      const text = tryDecodeText(plain);
      if (text !== null && text.length > 0) {
        setDecryptPreview(
          text.length > MAX_PREVIEW_CHARS
            ? `${text.slice(0, MAX_PREVIEW_CHARS)}\n\n… preview truncated — download the file for the full text.`
            : text,
        );
      }
      const result: ResultFile = {
        name: source.name.replace(/\.omni$/i, "") || "decrypted.bin",
        blob: bytesToBlob(plain, text !== null ? "text/plain" : "application/octet-stream"),
      };
      return [result];
    }, direction === "encrypt" ? "Encrypting file…" : "Decrypting file…");
  }

  /** Retry with the current password, not the one captured by the failed run. */
  function retryCurrent() {
    if (inputMode === "text") runText();
    else runFile();
  }

  async function copyOutput() {
    if (textOutput === null) return;
    try {
      await navigator.clipboard.writeText(textOutput);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be blocked; the output stays selectable.
    }
  }

  function downloadTextPayload() {
    if (textOutput === null) return;
    downloadBlob(new Blob([textOutput], { type: "text/plain" }), "vault.omni.txt");
  }

  const canRun =
    password.length > 0 &&
    (inputMode === "text" ? textInput.trim().length > 0 : file !== undefined);

  return (
    <ToolWidget>
      {state.phase === "running" ? (
        <JobProgress state={state} />
      ) : state.phase === "done" ? (
        inputMode === "file" ? (
          <div className="space-y-4">
            {decryptPreview !== null && (
              <Field label="Decrypted text" hint="This file decodes as UTF-8 text">
                <TextArea
                  readOnly
                  value={decryptPreview}
                  aria-label="Decrypted text preview"
                  className="code-area min-h-40 bg-canvas"
                  spellCheck={false}
                />
              </Field>
            )}
            <Results
              results={state.results}
              elapsedMs={state.elapsedMs}
              onReset={() => {
                queue.clear();
                resetWorkflow();
              }}
              resetLabel="Start over"
              note={
                direction === "decrypt"
                  ? "Decrypted locally with AES-256-GCM."
                  : "Encrypted locally with AES-256-GCM."
              }
            />
          </div>
        ) : (
          <div className="space-y-4">
            <Field
              label={direction === "encrypt" ? "Encrypted payload (Base64)" : "Decrypted text"}
            >
              <TextArea
                readOnly
                value={textOutput ?? ""}
                aria-label={direction === "encrypt" ? "Encrypted payload" : "Decrypted text"}
                className="code-area min-h-40 bg-canvas"
                spellCheck={false}
              />
            </Field>
            <div className="flex flex-wrap gap-3">
              <Button onClick={copyOutput} disabled={textOutput === null}>
                {copied ? "Copied" : "Copy"}
              </Button>
              {direction === "encrypt" && (
                <Button
                  variant="secondary"
                  onClick={downloadTextPayload}
                  disabled={textOutput === null}
                >
                  <ChromeIcon name="download" className="size-4" />
                  Download .omni.txt
                </Button>
              )}
              <Button variant="ghost" onClick={resetWorkflow}>
                Start over
              </Button>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedControl<Direction>
              ariaLabel="Encrypt or decrypt"
              value={direction}
              onChange={changeDirection}
              options={[
                { value: "encrypt", label: "Encrypt" },
                { value: "decrypt", label: "Decrypt" },
              ]}
            />
            <SegmentedControl<InputMode>
              ariaLabel="Text or file input"
              value={inputMode}
              onChange={changeInputMode}
              options={[
                { value: "text", label: "Text" },
                { value: "file", label: "File" },
              ]}
            />
          </div>

          {inputMode === "text" ? (
            <Field label={direction === "encrypt" ? "Text to encrypt" : "Base64 payload to decrypt"}>
              <TextArea
                value={textInput}
                onChange={(event) => setTextInput(event.target.value)}
                placeholder={
                  direction === "encrypt"
                    ? "Type or paste text…"
                    : "Paste an OMNI1 Base64 payload…"
                }
                aria-label={direction === "encrypt" ? "Text to encrypt" : "Base64 payload to decrypt"}
                className="code-area min-h-40"
                spellCheck={false}
              />
            </Field>
          ) : (
            <div className="space-y-4">
              <FileDropZone
                accept={direction === "encrypt" ? [] : ["omni"]}
                multiple={false}
                maxFiles={1}
                maxSizeMb={MAX_FILE_MB}
                onFiles={queue.addFiles}
                existingCount={queue.files.length}
                hint={direction === "encrypt" ? "any file" : "a .omni vault file"}
              />
              <FileList
                files={queue.files}
                onRemove={queue.removeAt}
                onUndo={queue.undoRemove}
                undoLabel={queue.lastRemoved}
              />
            </div>
          )}

          <OptionsPanel title="Password" columns={1}>
            <PasswordField value={password} onChange={setPassword} />
          </OptionsPanel>

          {state.phase === "error" && (
            <JobError
              error={state.error}
              detail={state.errorDetail}
              kind={state.errorKind}
              onRetry={retryCurrent}
              onDismiss={resetWorkflow}
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-soft">
              AES-256-GCM with PBKDF2-SHA-256 (310,000 rounds) — everything happens in this tab.
            </p>
            <Button
              size="lg"
              onClick={inputMode === "text" ? runText : runFile}
              disabled={!canRun}
            >
              {direction === "encrypt" ? "Encrypt" : "Decrypt"}
            </Button>
          </div>
        </div>
      )}
    </ToolWidget>
  );
}
