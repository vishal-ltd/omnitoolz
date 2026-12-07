import { describe, expect, it } from "vitest";
import { computePeaks, encodeWav, wavSampleRate } from "./wav";

describe("encodeWav", () => {
  it("writes a valid RIFF/PCM16 header", () => {
    const samples = new Float32Array([0, 0.5, -0.5, 1]);
    const wav = encodeWav([samples], 8000);
    const text = String.fromCharCode(...wav.slice(0, 4));
    expect(text).toBe("RIFF");
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe("WAVE");
    expect(String.fromCharCode(...wav.slice(36, 40))).toBe("data");
    const view = new DataView(wav.buffer);
    expect(view.getUint32(4, true)).toBe(36 + 8); // 4 frames × mono × 2 bytes
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(8000);
    expect(view.getUint16(34, true)).toBe(16);
  });

  it("encodes samples as little-endian PCM16 with clipping", () => {
    const wav = encodeWav([new Float32Array([0.5, -0.5, 2, -2])], 8000);
    const view = new DataView(wav.buffer);
    expect(view.getInt16(44, true)).toBe(16383); // 0.5 × 0x7fff (truncated)
    expect(view.getInt16(46, true)).toBe(-16384);
    expect(view.getInt16(48, true)).toBe(0x7fff); // clipped
    expect(view.getInt16(50, true)).toBe(-0x8000); // clipped
  });

  it("interleaves stereo channels", () => {
    const wav = encodeWav([new Float32Array([1, 0]), new Float32Array([0, 1])], 44100);
    const view = new DataView(wav.buffer);
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getInt16(44, true)).toBe(0x7fff); // L frame 0
    expect(view.getInt16(46, true)).toBe(0); // R frame 0
    expect(view.getInt16(48, true)).toBe(0); // L frame 1
    expect(view.getInt16(50, true)).toBe(0x7fff); // R frame 1
  });

  it("rejects mismatched channel lengths", () => {
    expect(() =>
      encodeWav([new Float32Array([1, 2]), new Float32Array([1])], 44100),
    ).toThrow(/equal length/);
  });
});

describe("wavSampleRate", () => {
  it("reads the rate back out of an encoded WAV", () => {
    expect(wavSampleRate(encodeWav([new Float32Array([0, 0.5])], 8000))).toBe(8000);
    expect(wavSampleRate(encodeWav([new Float32Array([0, 0.5])], 44100))).toBe(44100);
  });

  it("walks past leading chunks to find fmt", () => {
    const wav = encodeWav([new Float32Array([0])], 22050);
    const junk = new Uint8Array(8 + 4);
    const junkView = new DataView(junk.buffer);
    junk.set([0x4a, 0x55, 0x4e, 0x4b], 0); // "JUNK"
    junkView.setUint32(4, 4, true);
    const withJunk = new Uint8Array(12 + junk.length + wav.length - 12);
    withJunk.set(wav.subarray(0, 12), 0);
    withJunk.set(junk, 12);
    withJunk.set(wav.subarray(12), 12 + junk.length);
    expect(wavSampleRate(withJunk)).toBe(22050);
  });

  it("walks past odd-sized chunks using the RIFF pad byte", () => {
    const wav = encodeWav([new Float32Array([0])], 16000);
    const junk = new Uint8Array(8 + 3 + 1); // header + 3 data bytes + 1 pad byte
    junk.set([0x4a, 0x55, 0x4e, 0x4b], 0); // "JUNK"
    new DataView(junk.buffer).setUint32(4, 3, true);
    const withOdd = new Uint8Array(12 + junk.length + wav.length - 12);
    withOdd.set(wav.subarray(0, 12), 0);
    withOdd.set(junk, 12);
    withOdd.set(wav.subarray(12), 12 + junk.length);
    expect(wavSampleRate(withOdd)).toBe(16000);
  });

  it("returns null instead of throwing on a truncated fmt chunk", () => {
    // ≥44 bytes overall, but the fmt chunk header claims data the file doesn't contain.
    const bytes = new Uint8Array(48);
    const view = new DataView(bytes.buffer);
    bytes.set([0x52, 0x49, 0x46, 0x46], 0); // "RIFF"
    bytes.set([0x57, 0x41, 0x56, 0x45], 8); // "WAVE"
    bytes.set([0x4a, 0x55, 0x4e, 0x4b], 12); // "JUNK"
    view.setUint32(16, 16, true); // 16 bytes of junk data → fmt starts at 36
    bytes.set([0x66, 0x6d, 0x74, 0x20], 36); // "fmt "
    view.setUint32(40, 16, true); // claims 16 bytes, only 4 remain
    expect(wavSampleRate(bytes)).toBeNull();
  });

  it("returns null for anything that isn't a WAV", () => {
    expect(wavSampleRate(new Uint8Array([0xff, 0xfb, 0x90, 0x00]))).toBeNull();
    expect(wavSampleRate(new Uint8Array(0))).toBeNull();
    expect(wavSampleRate(new TextEncoder().encode("RIFFxxxxWAVE"))).toBeNull();
  });
});

describe("computePeaks", () => {
  it("finds min/max per bucket", () => {
    const samples = new Float32Array([0, 0.5, -0.9, 0.2, 0.8, -0.1]);
    const peaks = computePeaks(samples, 3);
    expect(peaks.length).toBe(3);
    expect(peaks[0].max).toBeCloseTo(0.5);
    expect(peaks[1].min).toBeCloseTo(-0.9);
    expect(peaks[1].max).toBeCloseTo(0.2);
    expect(peaks[2].min).toBeCloseTo(-0.1);
    expect(peaks[2].max).toBeCloseTo(0.8);
  });

  it("handles empty input and degenerate buckets", () => {
    expect(computePeaks(new Float32Array([]), 10)).toEqual([]);
    expect(computePeaks(new Float32Array([0.3]), 0)).toEqual([]);
    // More buckets than samples still yields one peak per populated bucket.
    const peaks = computePeaks(new Float32Array([0.4, -0.4]), 8);
    expect(peaks.length).toBe(2);
    expect(peaks[0].max).toBeCloseTo(0.4);
    expect(peaks[1].min).toBeCloseTo(-0.4);
  });

  it("covers the tail samples with proportional buckets", () => {
    const samples = new Float32Array([0, 0, 0, 0, 0, 0, 1]);
    const peaks = computePeaks(samples, 4);
    expect(peaks.length).toBe(4);
    // The old fixed bucket size dropped the last 3 samples, losing this 1.
    expect(peaks.at(-1)!.max).toBe(1);
  });
});
