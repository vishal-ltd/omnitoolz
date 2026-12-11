"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileDropZone } from "@/components/tools/file-dropzone";
import { FileList } from "@/components/tools/file-list";
import { useFileQueue } from "@/components/tools/file-queue";
import { OptionsPanel, ToolWidget } from "@/components/tools/job-ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, RangeInput, SegmentedControl, Select } from "@/components/ui/form";
import {
  applyGain,
  fadeChannels,
  generateTone,
  joinChannels,
  normalizeChannels,
  peakOf,
  reverseChannels,
  speedChannels,
  type ToneWaveform,
} from "@/lib/audio-lab";
import { baseName, bytesToBlob, downloadBlob } from "@/lib/utils";
import { computePeaks, encodeWav, wavSampleRate, type Peak } from "@/lib/wav";

type Mode = "reverse" | "speed" | "fade" | "normalize" | "volume" | "join" | "tone";

const MODES: Array<{ value: Mode; label: string }> = [
  { value: "reverse", label: "Reverse" },
  { value: "speed", label: "Speed" },
  { value: "fade", label: "Fade" },
  { value: "normalize", label: "Normalize" },
  { value: "volume", label: "Volume" },
  { value: "join", label: "Join" },
  { value: "tone", label: "Tone generator" },
];

const TONE_WAVEFORMS: Array<{ value: ToneWaveform; label: string }> = [
  { value: "sine", label: "Sine" },
  { value: "square", label: "Square" },
  { value: "triangle", label: "Triangle" },
  { value: "sawtooth", label: "Sawtooth" },
];

const ACCEPT = ["wav", "mp3", "ogg", "webm", "m4a", "aac", "flac"];
const MAX_JOIN_FILES = 6;
const TONE_SAMPLE_RATE = 44100;
// Enough columns to show transients without scanning the audio more than once.
const WAVEFORM_BUCKETS = 800;

const SINGLE_QUEUE_OPTIONS = { accept: ACCEPT, multiple: false, maxFiles: 1, maxSizeMb: 200 };
const JOIN_QUEUE_OPTIONS = { accept: ACCEPT, multiple: true, maxFiles: MAX_JOIN_FILES, maxSizeMb: 200 };

function channelData(buffer: AudioBuffer): Float32Array[] {
  return Array.from({ length: buffer.numberOfChannels }, (_, channel) =>
    buffer.getChannelData(channel),
  );
}

/** Decode at the file's own rate when it is a plain WAV, so opening it doesn't resample it. */
function createAudioContext(sampleRate: number | null): AudioContext {
  const AudioCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  try {
    return sampleRate && sampleRate >= 8000 && sampleRate <= 96000
      ? new AudioCtor({ sampleRate })
      : new AudioCtor();
  } catch {
    // Some browsers refuse unusual rates — fall back instead of blaming the file.
    return new AudioCtor();
  }
}

function clock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const tenths = Math.floor((totalSeconds % 1) * 10);
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${tenths}`;
}

export default function AudioLabTool() {
  const [mode, setMode] = useState<Mode>("reverse");
  const [speed, setSpeed] = useState(1);
  const [fadeIn, setFadeIn] = useState(0.5);
  const [fadeOut, setFadeOut] = useState(0.5);
  const [volume, setVolume] = useState(100);
  const [toneFrequency, setToneFrequency] = useState(440);
  const [toneDuration, setToneDuration] = useState(2);
  const [toneWave, setToneWave] = useState<ToneWaveform>("sine");
  const [toneVolume, setToneVolume] = useState(50);
  const [toneNoise, setToneNoise] = useState(false);
  const [tonePlaying, setTonePlaying] = useState(false);
  const [buffers, setBuffers] = useState<AudioBuffer[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const toneContextRef = useRef<AudioContext | null>(null);
  const toneSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const joining = mode === "join";
  // Each mode family keeps its own queue, so switching modes never throws
  // away files (and Join alone accepts more than one).
  const singleQueue = useFileQueue(SINGLE_QUEUE_OPTIONS);
  const joinQueue = useFileQueue(JOIN_QUEUE_OPTIONS);
  const queue = joining ? joinQueue : singleQueue;
  const files = queue.files;

  useEffect(() => {
    if (files.length === 0) {
      setBuffers([]);
      setError(null);
      return;
    }
    let cancelled = false;
    let context: AudioContext | null = null;

    async function decode() {
      setError(null);
      setBuffers([]);
      try {
        const payloads = await Promise.all(files.map((file) => file.arrayBuffer()));
        if (cancelled) return;
        // One shared context for the whole batch: every clip is resampled to
        // the same rate, which is what makes Join sample-accurate.
        const audioContext = createAudioContext(wavSampleRate(new Uint8Array(payloads[0])));
        context = audioContext;
        const decoded = await Promise.all(
          payloads.map((payload) => audioContext.decodeAudioData(payload)),
        );
        // A newer selection may have landed mid-decode — never commit stale buffers.
        if (cancelled) return;
        setBuffers(decoded);
      } catch {
        if (!cancelled) {
          setError(
            "One of those files couldn't be decoded as audio — try WAV, MP3, OGG, M4A or a .webm recording.",
          );
        }
      } finally {
        // Leaked contexts count against the browser's ~6-context limit.
        void context?.close();
      }
    }

    void decode();
    return () => {
      cancelled = true;
    };
  }, [files]);

  const info = useMemo(() => {
    if (buffers.length === 0) return null;
    let duration = 0;
    let channels = 0;
    let peak = 0;
    for (const buffer of buffers) {
      duration += buffer.duration;
      channels = Math.max(channels, buffer.numberOfChannels);
      peak = Math.max(peak, peakOf(channelData(buffer)));
    }
    return { duration, channels, sampleRate: buffers[0].sampleRate, peak };
  }, [buffers]);

  // Min/max peaks for the whole queue, in order: one overview for the joined
  // signal without copying the samples into a second big array.
  const waveformPeaks = useMemo<Peak[]>(() => {
    if (buffers.length === 0) return [];
    const totalFrames = buffers.reduce((sum, buffer) => sum + buffer.length, 0);
    const peaks: Peak[] = [];
    for (const buffer of buffers) {
      const share = totalFrames > 0 ? buffer.length / totalFrames : 1 / buffers.length;
      const buckets = Math.max(1, Math.round(WAVEFORM_BUCKETS * share));
      peaks.push(...computePeaks(buffer.getChannelData(0), buckets));
    }
    return peaks;
  }, [buffers]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || waveformPeaks.length === 0) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const { width, height } = canvas;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);

    const mid = height / 2;
    context.fillStyle = "#d8d5f0";
    context.fillRect(0, mid, width, 1);
    context.fillStyle = "#5b54e8";
    const barWidth = width / waveformPeaks.length;
    waveformPeaks.forEach((peak, index) => {
      const top = mid - peak.max * mid * 0.95;
      const bottom = mid - peak.min * mid * 0.95;
      context.fillRect(
        index * barWidth,
        top,
        Math.max(1, barWidth - 0.5),
        Math.max(1, bottom - top),
      );
    });
  }, [waveformPeaks]);

  // Keep the fades meaningful: never let them cover more than half the clip.
  const maxFade = useMemo(() => {
    const duration = buffers[0]?.duration ?? 0;
    if (duration <= 0) return 10;
    return Math.max(0.1, Math.min(10, Math.round((duration / 2) * 10) / 10));
  }, [buffers]);

  useEffect(() => {
    setFadeIn((value) => Math.min(value, maxFade));
    setFadeOut((value) => Math.min(value, maxFade));
  }, [maxFade]);

  const stopTone = useCallback(() => {
    const source = toneSourceRef.current;
    toneSourceRef.current = null;
    if (source) {
      // Detach first: stop() fires "ended", and that handler closes the context.
      source.onended = null;
      try {
        source.stop();
      } catch {
        // Already stopped on its own.
      }
    }
    const context = toneContextRef.current;
    toneContextRef.current = null;
    if (context && context.state !== "closed") void context.close();
    setTonePlaying(false);
  }, []);

  useEffect(() => () => stopTone(), [stopTone]);

  // Leaving tone mode shouldn't leave a tone ringing.
  useEffect(() => {
    if (mode !== "tone") stopTone();
  }, [mode, stopTone]);

  function toneSamples(sampleRate: number): Float32Array {
    return generateTone({
      frequency: toneFrequency,
      durationSeconds: toneDuration,
      sampleRate,
      waveform: toneWave,
      volume: toneVolume / 100,
      noise: toneNoise,
    });
  }

  function previewTone() {
    stopTone();
    try {
      const context = createAudioContext(null);
      const samples = toneSamples(context.sampleRate);
      if (samples.length === 0) {
        void context.close();
        return;
      }
      const buffer = context.createBuffer(1, samples.length, context.sampleRate);
      // set() accepts any array-like, avoiding the copyToChannel generic mismatch.
      buffer.getChannelData(0).set(samples);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.onended = () => {
        // Ignore a late ended event from a preview we already replaced.
        if (toneSourceRef.current !== source) return;
        toneSourceRef.current = null;
        toneContextRef.current = null;
        setTonePlaying(false);
        void context.close();
      };
      toneSourceRef.current = source;
      toneContextRef.current = context;
      // The context was created inside the click, so browsers allow playback.
      void context.resume();
      source.start();
      setTonePlaying(true);
    } catch {
      stopTone();
    }
  }

  function processChannels(): Float32Array[] {
    if (mode === "join") {
      const channelCount = Math.max(...buffers.map((buffer) => buffer.numberOfChannels));
      return joinChannels(buffers.map(channelData), channelCount);
    }
    if (mode === "tone") return [toneSamples(TONE_SAMPLE_RATE)];
    const buffer = buffers[0];
    const channels = channelData(buffer);
    switch (mode) {
      case "reverse":
        return reverseChannels(channels);
      case "speed":
        return speedChannels(channels, speed);
      case "fade":
        return fadeChannels(channels, buffer.sampleRate, fadeIn, fadeOut);
      case "normalize":
        return normalizeChannels(channels).channels;
      case "volume":
        return applyGain(channels, volume / 100);
    }
  }

  async function exportWav() {
    setExporting(true);
    setError(null);
    try {
      if (mode === "tone") {
        const samples = toneSamples(TONE_SAMPLE_RATE);
        if (samples.length === 0) return;
        const wav = encodeWav([samples], TONE_SAMPLE_RATE);
        downloadBlob(
          bytesToBlob(wav, "audio/wav"),
          `tone-${toneNoise ? "noise" : toneWave}-${Math.round(toneFrequency)}hz.wav`,
        );
        return;
      }
      if (buffers.length === 0) return;
      const channels = processChannels();
      const wav = encodeWav(channels, buffers[0].sampleRate);
      downloadBlob(
        bytesToBlob(wav, "audio/wav"),
        `${baseName(files[0]?.name ?? "audio")}-${mode}.wav`,
      );
    } catch {
      setError("Couldn't build the WAV file — try removing the file and adding it again.");
    } finally {
      setExporting(false);
    }
  }

  const modeLabel = MODES.find((entry) => entry.value === mode)?.label ?? "Options";
  const hasAudio = mode === "tone" ? toneDuration > 0 : buffers.length > 0;

  return (
    <ToolWidget>
      <div className="space-y-4">
        {mode !== "tone" && (
          <>
            <FileDropZone
              accept={ACCEPT}
              multiple={joining}
              maxFiles={joining ? MAX_JOIN_FILES : 1}
              maxSizeMb={200}
              onFiles={queue.addFiles}
              existingCount={files.length}
              hint={
                joining
                  ? "join up to 6 clips, in the order listed"
                  : "wav · mp3 · ogg · webm · m4a · aac · flac"
              }
            />
            <FileList
              files={files}
              onRemove={queue.removeAt}
              onMove={joining ? queue.move : undefined}
              onUndo={queue.undoRemove}
              undoLabel={queue.lastRemoved}
            />
          </>
        )}

        {error && (
          <div className="border-[3px] border-err bg-err-soft p-3 font-body text-lg text-ink">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <span className="font-display text-display-xs tracking-wide text-ink uppercase">
            Mode
          </span>
          <SegmentedControl
            options={MODES}
            value={mode}
            onChange={setMode}
            ariaLabel="Audio Lab mode"
          />
        </div>

        <OptionsPanel title={modeLabel}>
          {mode === "speed" && (
            <Field label="Speed">
              <RangeInput
                value={speed}
                min={0.5}
                max={2}
                step={0.05}
                onChange={setSpeed}
                suffix="×"
              />
            </Field>
          )}

          {mode === "fade" && (
            <>
              <Field label="Fade in">
                <RangeInput
                  value={fadeIn}
                  min={0}
                  max={maxFade}
                  step={0.1}
                  onChange={setFadeIn}
                  suffix="s"
                />
              </Field>
              <Field label="Fade out">
                <RangeInput
                  value={fadeOut}
                  min={0}
                  max={maxFade}
                  step={0.1}
                  onChange={setFadeOut}
                  suffix="s"
                />
              </Field>
            </>
          )}

          {mode === "volume" && (
            <Field label="Volume">
              <RangeInput
                value={volume}
                min={0}
                max={200}
                onChange={setVolume}
                suffix="%"
              />
            </Field>
          )}

          {mode === "tone" && (
            <>
              <Field label="Frequency">
                <RangeInput
                  value={toneFrequency}
                  min={20}
                  max={2000}
                  onChange={setToneFrequency}
                  suffix="Hz"
                />
              </Field>
              <Field label="Duration">
                <RangeInput
                  value={toneDuration}
                  min={0.1}
                  max={10}
                  step={0.1}
                  onChange={setToneDuration}
                  suffix="s"
                />
              </Field>
              <Field label="Volume">
                <RangeInput
                  value={toneVolume}
                  min={0}
                  max={100}
                  onChange={setToneVolume}
                  suffix="%"
                />
              </Field>
              <Field label="Waveform" hint={toneNoise ? "White noise ignores the waveform" : undefined}>
                <Select
                  value={toneWave}
                  disabled={toneNoise}
                  onChange={(event) => setToneWave(event.target.value as ToneWaveform)}
                  aria-label="Tone waveform"
                >
                  {TONE_WAVEFORMS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <div className="sm:col-span-2">
                <Checkbox
                  label="White noise instead of a tone"
                  checked={toneNoise}
                  onChange={setToneNoise}
                />
              </div>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button variant="secondary" onClick={previewTone} disabled={tonePlaying}>
                  {tonePlaying ? "Playing…" : "Preview tone"}
                </Button>
                <Button variant="secondary" onClick={stopTone} disabled={!tonePlaying}>
                  Stop
                </Button>
              </div>
            </>
          )}

          {mode === "reverse" && (
            <p className="font-body text-lg text-ink-soft sm:col-span-2">
              Plays the clip backwards, sample by sample.
            </p>
          )}
          {mode === "normalize" && (
            <p className="font-body text-lg text-ink-soft sm:col-span-2">
              Raises the loudest peak to full scale without clipping.
            </p>
          )}
          {mode === "join" && (
            <p className="font-body text-lg text-ink-soft sm:col-span-2">
              Joins every queued clip into one WAV, in the order shown above. Use the arrows in
              the file list to reorder; narrower clips are padded with silence.
            </p>
          )}
        </OptionsPanel>

        {mode !== "tone" && buffers.length > 0 && waveformPeaks.length > 0 && (
          <div className="border-[3px] border-edge bg-card p-3 shadow-pixel">
            <p className="font-display text-display-xs tracking-wide text-ink-soft uppercase">
              Waveform —{" "}
              {buffers.length > 1
                ? `${buffers.length} clips, in join order`
                : baseName(files[0]?.name ?? "audio")}
            </p>
            <canvas
              ref={canvasRef}
              width={1000}
              height={160}
              className="mt-2 w-full border-[3px] border-edge bg-white"
              aria-label="Waveform of the loaded audio"
            />
            {info && (
              <p className="mt-2 font-body text-lg text-ink-soft">
                {clock(info.duration)} · {info.channels === 1 ? "mono" : `${info.channels} ch`} ·{" "}
                {info.sampleRate} Hz · peak {(info.peak * 100).toFixed(0)}%
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={exportWav} loading={exporting} disabled={!hasAudio}>
            Export WAV
          </Button>
          <p className="text-sm text-ink-soft">
            {mode === "tone"
              ? "The tone is synthesized in this tab and saved as 16-bit PCM WAV."
              : "Processed and re-encoded to 16-bit PCM WAV locally — your audio never leaves this tab."}
          </p>
        </div>
      </div>
    </ToolWidget>
  );
}
