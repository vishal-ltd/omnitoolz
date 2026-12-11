import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyGain,
  fadeChannels,
  generateTone,
  joinChannels,
  normalizeChannels,
  peakOf,
  reverseChannels,
  speedChannels,
} from "./audio-lab";

function samples(channel: Float32Array): number[] {
  return Array.from(channel);
}

describe("reverseChannels", () => {
  it("reverses each channel, and reversing twice restores the original", () => {
    const source = [new Float32Array([1, 2, 3, 4]), new Float32Array([-1, 0.5])];
    const reversed = reverseChannels(source);
    expect(samples(reversed[0])).toEqual([4, 3, 2, 1]);
    expect(samples(reversed[1])).toEqual([0.5, -1]);
    expect(reverseChannels(reversed).map(samples)).toEqual(source.map(samples));
  });
});

describe("applyGain", () => {
  it("scales samples and clamps them to [-1, 1]", () => {
    const source = [new Float32Array([0.5, -0.5, 0.25])];
    expect(samples(applyGain(source, 2)[0])).toEqual([1, -1, 0.5]);
    expect(samples(applyGain(source, 0.5)[0])).toEqual([0.25, -0.25, 0.125]);
    // Multiplying by 0 can produce -0, which is still silence.
    expect(samples(applyGain(source, 0)[0]).every((value) => value === 0)).toBe(true);
  });
});

describe("fadeChannels", () => {
  it("quiets the endpoints and leaves the middle untouched", () => {
    const source = [new Float32Array(100).fill(1)];
    // 10 Hz × 1 s fade = 10 frames at each end.
    const faded = fadeChannels(source, 10, 1, 1)[0];
    expect(faded[0]).toBe(0);
    expect(faded[9]).toBeCloseTo(0.9);
    expect(faded[10]).toBe(1);
    expect(faded[50]).toBe(1);
    expect(faded[90]).toBeCloseTo(0.9);
    expect(faded[99]).toBe(0);
  });

  it("leaves the signal alone when both fades are zero", () => {
    const source = [new Float32Array([1, -0.5, 0.25])];
    expect(samples(fadeChannels(source, 44100, 0, 0)[0])).toEqual([1, -0.5, 0.25]);
  });
});

describe("peakOf / normalizeChannels", () => {
  it("finds the loudest absolute sample", () => {
    expect(peakOf([new Float32Array([0.25, -0.5, 0.1])])).toBeCloseTo(0.5);
    expect(peakOf([new Float32Array([0.2]), new Float32Array([-0.8])])).toBeCloseTo(0.8);
    expect(peakOf([])).toBe(0);
  });

  it("scales a quiet clip so its peak reaches full scale", () => {
    const result = normalizeChannels([new Float32Array([0.25, -0.125])]);
    expect(result.peak).toBeCloseTo(0.25);
    expect(result.gain).toBeCloseTo(4);
    expect(samples(result.channels[0])).toEqual([1, -0.5]);
  });

  it("keeps gain at 1 when the clip is already normalized", () => {
    const result = normalizeChannels([new Float32Array([0.5, -1, 0.25])]);
    expect(result.peak).toBe(1);
    expect(result.gain).toBe(1);
    expect(samples(result.channels[0])).toEqual([0.5, -1, 0.25]);
  });

  it("leaves silence silent with gain 1", () => {
    const result = normalizeChannels([new Float32Array([0, 0])]);
    expect(result.peak).toBe(0);
    expect(result.gain).toBe(1);
    expect(samples(result.channels[0])).toEqual([0, 0]);
  });
});

describe("speedChannels", () => {
  it("shortens when sped up and stretches when slowed down", () => {
    const source = [new Float32Array(8).fill(1)];
    expect(speedChannels(source, 2)[0].length).toBe(4);
    expect(speedChannels(source, 0.5)[0].length).toBe(16);
    expect(speedChannels(source, 1)[0].length).toBe(8);
  });

  it("interpolates between neighbouring samples", () => {
    const slowed = speedChannels([new Float32Array([0, 1])], 0.5)[0];
    expect(samples(slowed)).toEqual([0, 0.5, 1, 1]);
    const normal = speedChannels([new Float32Array([0, 1, 0])], 1)[0];
    expect(samples(normal)).toEqual([0, 1, 0]);
  });

  it("clamps the factor to 0.25..4", () => {
    const source = [new Float32Array(8).fill(1)];
    expect(speedChannels(source, 8)[0].length).toBe(2); // behaves as 4×
    expect(speedChannels(source, 0.1)[0].length).toBe(32); // behaves as 0.25×
  });

  it("returns an empty channel for empty input", () => {
    expect(speedChannels([new Float32Array([])], 2)[0].length).toBe(0);
  });
});

describe("joinChannels", () => {
  it("concatenates parts in order", () => {
    const joined = joinChannels(
      [[new Float32Array([1, 2])], [new Float32Array([3])], [new Float32Array([4, 5])]],
      1,
    );
    expect(samples(joined[0])).toEqual([1, 2, 3, 4, 5]);
  });

  it("pads missing channels with silence", () => {
    const joined = joinChannels(
      [[new Float32Array([1, 2])], [new Float32Array([3, 4]), new Float32Array([5, 6])]],
      2,
    );
    expect(joined.length).toBe(2);
    expect(samples(joined[0])).toEqual([1, 2, 3, 4]);
    expect(samples(joined[1])).toEqual([0, 0, 5, 6]);
  });

  it("returns empty channels when there is nothing to join", () => {
    const joined = joinChannels([], 2);
    expect(joined.length).toBe(2);
    expect(joined[0].length).toBe(0);
    expect(joined[1].length).toBe(0);
  });
});

describe("generateTone", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders a sine wave at the requested frequency", () => {
    // 1 Hz at 4 samples/s hits 0, +1, 0, -1 at quarter periods.
    const tone = generateTone({
      frequency: 1,
      durationSeconds: 1,
      sampleRate: 4,
      waveform: "sine",
      volume: 1,
    });
    // Round to 6 decimals and fold -0 into 0 (sin(π) is floating-point dust).
    const rounded = Array.from(tone).map((value) => {
      const result = Number(value.toFixed(6));
      return result === 0 ? 0 : result;
    });
    expect(rounded).toEqual([0, 1, 0, -1]);
  });

  it("renders square, triangle and sawtooth shapes", () => {
    const base = { frequency: 1, durationSeconds: 1, sampleRate: 4, volume: 1 };
    expect(Array.from(generateTone({ ...base, waveform: "square" }))).toEqual([1, 1, -1, -1]);
    expect(Array.from(generateTone({ ...base, waveform: "triangle" }))).toEqual([1, 0, -1, 0]);
    expect(Array.from(generateTone({ ...base, waveform: "sawtooth" }))).toEqual([-1, -0.5, 0, 0.5]);
  });

  it("scales by volume and clamps it to 0..1", () => {
    const base = { frequency: 1, durationSeconds: 1, sampleRate: 4, waveform: "square" as const };
    expect(Array.from(generateTone({ ...base, volume: 0.5 }))).toEqual([0.5, 0.5, -0.5, -0.5]);
    expect(Array.from(generateTone({ ...base, volume: 3 }))).toEqual([1, 1, -1, -1]);
    expect(Array.from(generateTone({ ...base, volume: -1 }))).toEqual([0, 0, 0, 0]);
  });

  it("replaces the wave with white noise", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.75);
    const noise = generateTone({
      frequency: 440,
      durationSeconds: 1,
      sampleRate: 4,
      waveform: "sine",
      volume: 1,
      noise: true,
    });
    expect(Array.from(noise)).toEqual([0.5, 0.5, 0.5, 0.5]);
  });

  it("returns silence for zero/negative durations and bad rates", () => {
    const options = {
      frequency: 440,
      durationSeconds: 1,
      sampleRate: 8000,
      waveform: "sine" as const,
      volume: 1,
    };
    expect(generateTone({ ...options, durationSeconds: 0 }).length).toBe(0);
    expect(generateTone({ ...options, durationSeconds: -2 }).length).toBe(0);
    // A bad rate falls back to 44100 instead of producing an empty array.
    expect(generateTone({ ...options, sampleRate: 0 }).length).toBe(44100);
    // Duration is capped at 30 s.
    expect(generateTone({ ...options, durationSeconds: 600 }).length).toBe(30 * 8000);
  });
});

describe("immutability", () => {
  it("never mutates the input channels", () => {
    const source = [new Float32Array([0.5, -0.25, 0.75])];
    const snapshot = samples(source[0]);
    reverseChannels(source);
    applyGain(source, 2);
    fadeChannels(source, 8000, 0.001, 0.001);
    normalizeChannels(source);
    speedChannels(source, 2);
    joinChannels([source, source], 2);
    expect(samples(source[0])).toEqual(snapshot);
  });
});
