export interface LoopSpec {
  requestedRpm: number;
  effectiveRpm: number;
  cycles: number;
  sampleRate: number;
  sampleCount: number;
  fadeSamples: number;
  durationSeconds: number;
}

export interface NormalizationReport {
  channels: Float32Array[];
  peakBefore: number;
  peakAfterDbfs: number;
  dcAfterDbfs: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function measureDbfs(linear: number): number {
  if (linear <= 1e-12) {
    return -120;
  }

  return 20 * Math.log10(linear);
}

/**
 * Computes an exact integer sample count N for `cycles` 4-stroke cycles
 * (720° crank rotation per cycle) and derives the slightly adjusted effective RPM
 * so that crank phase wraps cleanly at N samples.
 */
export function computeLoopSpec(
  requestedRpm: number,
  cycles: number,
  sampleRate: number,
  fadeMs = 45,
): LoopSpec {
  const safeRpm = clamp(requestedRpm, 300, 12000);
  const safeCycles = Math.max(1, Math.round(cycles));
  const theoreticalDuration = (safeCycles * 120) / safeRpm;
  const sampleCount = Math.max(256, Math.round(theoreticalDuration * sampleRate));
  const effectiveRpm = (safeCycles * 120 * sampleRate) / sampleCount;
  const fadeSamples = Math.min(
    Math.max(0, Math.round((fadeMs / 1000) * sampleRate)),
    Math.floor(sampleCount / 3),
  );

  return {
    requestedRpm: safeRpm,
    effectiveRpm,
    cycles: safeCycles,
    sampleRate,
    sampleCount,
    fadeSamples,
    durationSeconds: sampleCount / sampleRate,
  };
}

/**
 * Folds the rendered tail `[sampleCount .. sampleCount + fadeSamples)` back
 * into `[0 .. fadeSamples)` using a smooth zero-slope S-curve so
 * `y[sampleCount - 1]` flows directly into `y[0] = x[sampleCount]` with
 * continuous amplitude and slope.
 */
export function foldLoopTail(
  channels: readonly Float32Array[],
  sampleCount: number,
  fadeSamples: number,
): Float32Array[] {
  return channels.map((source) => {
    const out = new Float32Array(sampleCount);
    const limit = Math.min(sampleCount, source.length);
    out.set(source.subarray(0, limit));

    const availableTail = Math.max(0, source.length - sampleCount);
    const fade = Math.min(fadeSamples, sampleCount, availableTail);

    if (fade > 0) {
      for (let i = 0; i < fade; i += 1) {
        const wHead = 0.5 * (1 - Math.cos((Math.PI * i) / fade));
        const wTail = 1 - wHead;
        out[i] = source[i] * wHead + source[sampleCount + i] * wTail;
      }
    }

    return out;
  });
}

/**
 * Subtracts each channel's arithmetic mean (scalar DC offset) without
 * altering sample-to-sample continuity at the loop boundary.
 */
export function subtractMean(
  channels: readonly Float32Array[],
): Float32Array[] {
  return channels.map((input) => {
    const out = new Float32Array(input.length);
    if (input.length === 0) {
      return out;
    }

    let sum = 0;
    for (let i = 0; i < input.length; i += 1) {
      sum += input[i];
    }

    const mean = sum / input.length;
    for (let i = 0; i < input.length; i += 1) {
      out[i] = input[i] - mean;
    }

    return out;
  });
}

/**
 * Removes DC offset with a one-pole high-pass filter followed by exact mean
 * subtraction so DC stays well below -60 dBFS even on short loops.
 */
export function removeDcOffset(
  channels: readonly Float32Array[],
  sampleRate: number,
): Float32Array[] {
  const pole = Math.exp((-2 * Math.PI * 10) / sampleRate);

  return channels.map((input) => {
    const out = new Float32Array(input.length);
    let prevX = input[0] ?? 0;
    let prevY = 0;
    let sum = 0;

    for (let i = 0; i < input.length; i += 1) {
      const x = input[i];
      const y = x - prevX + pole * prevY;
      prevX = x;
      prevY = y;
      out[i] = y;
      sum += y;
    }

    if (out.length > 0) {
      const mean = sum / out.length;
      for (let i = 0; i < out.length; i += 1) {
        out[i] -= mean;
      }
    }

    return out;
  });
}

/**
 * Normalizes channels together to preserve stereo balance, targeting `targetDbfs`
 * (default -1 dBFS).
 */
export function normalizeChannels(
  channels: readonly Float32Array[],
  targetDbfs = -1,
): NormalizationReport {
  let peakBefore = 0;

  for (const channel of channels) {
    for (let i = 0; i < channel.length; i += 1) {
      const abs = Math.abs(channel[i]);
      if (abs > peakBefore) {
        peakBefore = abs;
      }
    }
  }

  const targetLinear = Math.pow(10, targetDbfs / 20);
  const gain = peakBefore > 1e-9 ? targetLinear / peakBefore : 1;

  let peakAfter = 0;
  let maxMeanAbs = 0;

  const normalized = channels.map((channel) => {
    const out = new Float32Array(channel.length);
    let sum = 0;

    for (let i = 0; i < channel.length; i += 1) {
      const sample = clamp(channel[i] * gain, -1, 1);
      out[i] = sample;
      sum += sample;
      const abs = Math.abs(sample);
      if (abs > peakAfter) {
        peakAfter = abs;
      }
    }

    if (out.length > 0) {
      maxMeanAbs = Math.max(maxMeanAbs, Math.abs(sum / out.length));
    }

    return out;
  });

  return {
    channels: normalized,
    peakBefore,
    peakAfterDbfs: measureDbfs(peakAfter),
    dcAfterDbfs: measureDbfs(maxMeanAbs),
  };
}

export function downmixToMono(
  left: Float32Array,
  right: Float32Array,
): Float32Array {
  const length = Math.min(left.length, right.length);
  const mono = new Float32Array(length);

  for (let i = 0; i < length; i += 1) {
    mono[i] = 0.5 * (left[i] + right[i]);
  }

  return mono;
}

export function buildExportBasename(options: {
  engineId: string;
  exhaustId: string;
  inductionId: string;
  rpm: number;
  sampleRate: number;
  bitDepth: 16 | 24;
  channels: 1 | 2;
  cycles: number;
}): string {
  const channelTag = options.channels === 1 ? 'mono' : 'stereo';
  const roundedRpm = Math.round(options.rpm);
  return `engine_${options.engineId}_${options.exhaustId}_${options.inductionId}_${roundedRpm}rpm_${options.sampleRate}_${options.bitDepth}bit_${channelTag}_${options.cycles}cyc_loop`;
}
