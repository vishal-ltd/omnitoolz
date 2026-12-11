/**
 * Sample-level audio editing helpers over decoded channel data.
 * Deliberately WebAudio-free (plain Float32Array math) so every transform is
 * testable in Node; the Audio Lab component only uses WebAudio to decode and
 * encode. Every function returns fresh arrays and never mutates its input.
 */

export function reverseChannels(channels: Float32Array[]): Float32Array[] {
  // reverse() mutates in place, so reverse a copy instead.
  return channels.map((channel) => channel.slice().reverse());
}

/** Scale every sample, clipping to [-1, 1] so the result stays WAV-safe. */
export function applyGain(channels: Float32Array[], gain: number): Float32Array[] {
  const factor = Number.isFinite(gain) ? gain : 1;
  return channels.map((channel) => {
    const output = new Float32Array(channel.length);
    for (let i = 0; i < channel.length; i++) {
      output[i] = Math.max(-1, Math.min(1, channel[i] * factor));
    }
    return output;
  });
}

/**
 * Linear fade in/out. The first sample is fully faded in and the last fully
 * faded out; overlapping fades multiply, so the middle is untouched whenever
 * the two fades don't meet.
 */
export function fadeChannels(
  channels: Float32Array[],
  sampleRate: number,
  fadeInSeconds: number,
  fadeOutSeconds: number,
): Float32Array[] {
  const rate = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 0;
  const fadeInFrames =
    rate > 0 && Number.isFinite(fadeInSeconds) ? Math.max(0, Math.round(fadeInSeconds * rate)) : 0;
  const fadeOutFrames =
    rate > 0 && Number.isFinite(fadeOutSeconds) ? Math.max(0, Math.round(fadeOutSeconds * rate)) : 0;

  return channels.map((channel) => {
    const output = channel.slice();
    const length = output.length;
    if (length === 0) return output;
    const fadeIn = Math.min(length, fadeInFrames);
    const fadeOut = Math.min(length, fadeOutFrames);
    for (let i = 0; i < length; i++) {
      let envelope = 1;
      if (fadeIn > 0 && i < fadeIn) envelope *= i / fadeIn;
      if (fadeOut > 0 && i >= length - fadeOut) envelope *= (length - 1 - i) / fadeOut;
      output[i] *= envelope;
    }
    return output;
  });
}

/** Loudest absolute sample across every channel (0 for silence or no input). */
export function peakOf(channels: Float32Array[]): number {
  let peak = 0;
  for (const channel of channels) {
    for (let i = 0; i < channel.length; i++) {
      const value = Math.abs(channel[i]);
      if (value > peak) peak = value;
    }
  }
  return peak;
}

/** Scale a clip so its loudest sample sits at full scale. Silence stays silent. */
export function normalizeChannels(channels: Float32Array[]): {
  channels: Float32Array[];
  peak: number;
  gain: number;
} {
  const peak = peakOf(channels);
  const gain = peak > 0 ? 1 / peak : 1;
  return { channels: applyGain(channels, gain), peak, gain };
}

/**
 * Resample by a speed factor with linear interpolation: factor 2 plays twice
 * as fast (half the frames), 0.5 half as fast (double the frames). The factor
 * is clamped to 0.25..4 so a stray value can't allocate gigabytes.
 */
export function speedChannels(channels: Float32Array[], factor: number): Float32Array[] {
  const speed = Number.isFinite(factor) ? Math.min(4, Math.max(0.25, factor)) : 1;
  return channels.map((channel) => {
    if (channel.length === 0) return new Float32Array(0);
    const length = Math.max(1, Math.round(channel.length / speed));
    const output = new Float32Array(length);
    for (let i = 0; i < length; i++) {
      const position = i * speed;
      const index = Math.floor(position);
      const fraction = position - index;
      const current = channel[Math.min(index, channel.length - 1)];
      const next = channel[Math.min(index + 1, channel.length - 1)];
      output[i] = current + (next - current) * fraction;
    }
    return output;
  });
}

export type ToneWaveform = "sine" | "square" | "triangle" | "sawtooth";

export interface ToneOptions {
  frequency: number;
  durationSeconds: number;
  sampleRate: number;
  waveform: ToneWaveform;
  /** 0..1 output level. */
  volume: number;
  /** White noise replaces the periodic waveform. */
  noise?: boolean;
}

/**
 * Synthesizes a mono tone (or white noise) as Float32 samples in [-1, 1].
 * Invalid or negative inputs collapse to silence instead of throwing, and the
 * duration is capped at 30 s so a typo can't allocate gigabytes.
 */
export function generateTone(options: ToneOptions): Float32Array {
  const sampleRate =
    Number.isFinite(options.sampleRate) && options.sampleRate > 0 ? options.sampleRate : 44100;
  const duration = Number.isFinite(options.durationSeconds)
    ? Math.min(30, Math.max(0, options.durationSeconds))
    : 0;
  const frames = Math.round(duration * sampleRate);
  const output = new Float32Array(frames);
  const frequency = Number.isFinite(options.frequency) ? Math.max(0, options.frequency) : 0;
  const volume = Number.isFinite(options.volume) ? Math.min(1, Math.max(0, options.volume)) : 0;
  // Silence is all zeros; skip the loop so multiplying by 0 can't produce -0.
  if (frames === 0 || volume === 0) return output;

  for (let frame = 0; frame < frames; frame++) {
    let sample: number;
    if (options.noise) {
      sample = Math.random() * 2 - 1;
    } else {
      const phase = ((frame / sampleRate) * frequency) % 1;
      switch (options.waveform) {
        case "square":
          sample = phase < 0.5 ? 1 : -1;
          break;
        case "triangle":
          sample = 4 * Math.abs(phase - 0.5) - 1;
          break;
        case "sawtooth":
          sample = 2 * phase - 1;
          break;
        default:
          sample = Math.sin(2 * Math.PI * phase);
      }
    }
    output[frame] = sample * volume;
  }
  return output;
}

/**
 * Concatenate parts in order into `channelCount` output channels. Parts with
 * fewer channels than the target are padded with silence; extra channels are
 * ignored. Parts may have different frame counts (the longest channel wins).
 */
export function joinChannels(parts: Float32Array[][], channelCount: number): Float32Array[] {
  const channels = Math.max(1, Math.floor(Number.isFinite(channelCount) ? channelCount : 1));
  const frames = parts.map((part) =>
    part.reduce((longest, channel) => Math.max(longest, channel.length), 0),
  );
  const total = frames.reduce((sum, length) => sum + length, 0);
  const output = Array.from({ length: channels }, () => new Float32Array(total));

  let offset = 0;
  parts.forEach((part, partIndex) => {
    const length = frames[partIndex];
    for (let channelIndex = 0; channelIndex < channels; channelIndex++) {
      const source = part[channelIndex];
      // A missing channel is simply left as silence.
      if (!source) continue;
      output[channelIndex].set(source.subarray(0, Math.min(source.length, length)), offset);
    }
    offset += length;
  });
  return output;
}
