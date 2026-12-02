import type { DspConfig } from '../config/engines';
import {
  computeLoopSpec,
  downmixToMono,
  foldLoopTail,
  measureDbfs,
  normalizeChannels,
  removeDcOffset,
  subtractMean,
  type LoopSpec,
} from './loopMath';

export interface LoopRenderRequest {
  dspConfig: DspConfig;
  rpm: number;
  throttle: number;
  volume?: number;
  cycles: number;
  sampleRate: 44100 | 48000;
  bitDepth: 16 | 24;
  channels: 1 | 2;
  brightness: number;
  fadeMs: number;
  normalize: boolean;
  includeLoopMetadata: boolean;
  seed?: number;
}

export interface RenderedLoop {
  spec: LoopSpec;
  channels: Float32Array[];
  bitDepth: 16 | 24;
  includeLoopMetadata: boolean;
  peakDbfs: number;
  dcDbfs: number;
  seamDeltaDb: number;
  seed: number;
}

const DEFAULT_SEED = 0x9e3779b9;
const PREROLL_SECONDS = 0.25;

export function getPrerollSamples(sampleRate: number): number {
  return Math.round(PREROLL_SECONDS * sampleRate);
}

function measureSeamDeltaDb(channels: readonly Float32Array[]): number {
  let worstDelta = 0;
  let totalEnergy = 0;
  let totalSamples = 0;

  for (const ch of channels) {
    if (ch.length < 2) continue;
    const delta = Math.abs(ch[0] - ch[ch.length - 1]);
    if (delta > worstDelta) {
      worstDelta = delta;
    }

    for (let i = 0; i < ch.length; i += 1) {
      totalEnergy += ch[i] * ch[i];
    }
    totalSamples += ch.length;
  }

  const rms = totalSamples > 0 ? Math.sqrt(totalEnergy / totalSamples) : 0;
  if (rms <= 1e-9) {
    return -120;
  }

  return measureDbfs(worstDelta / rms);
}

/**
 * Pure post-processing pipeline shared between browser OfflineAudioContext
 * rendering and Node/Vitest loop verification tests.
 */
export function postProcessLoopChannels(
  stereoChannels: readonly [Float32Array, Float32Array],
  spec: LoopSpec,
  options: {
    channels: 1 | 2;
    normalize: boolean;
    bitDepth: 16 | 24;
    includeLoopMetadata: boolean;
    seed: number;
    prerollSamples?: number;
  },
): RenderedLoop {
  const raw =
    options.channels === 1
      ? [downmixToMono(stereoChannels[0], stereoChannels[1])]
      : [stereoChannels[0], stereoChannels[1]];

  const dcRemoved = removeDcOffset(raw, spec.sampleRate);
  const preroll = Math.max(0, options.prerollSamples ?? 0);
  const sliced =
    preroll > 0
      ? dcRemoved.map((ch) =>
          ch.subarray(preroll, preroll + spec.sampleCount + spec.fadeSamples),
        )
      : dcRemoved;

  const folded = foldLoopTail(sliced, spec.sampleCount, spec.fadeSamples);
  const dcCleaned = subtractMean(folded);

  let finalChannels = dcCleaned;
  let peakDbfs = -120;
  let dcDbfs = -120;

  if (options.normalize) {
    const report = normalizeChannels(dcCleaned, -1);
    finalChannels = report.channels;
    peakDbfs = report.peakAfterDbfs;
    dcDbfs = report.dcAfterDbfs;
  } else {
    let peak = 0;
    let maxMean = 0;

    for (const ch of dcCleaned) {
      let sum = 0;
      for (let i = 0; i < ch.length; i += 1) {
        const abs = Math.abs(ch[i]);
        if (abs > peak) peak = abs;
        sum += ch[i];
      }
      if (ch.length > 0) {
        maxMean = Math.max(maxMean, Math.abs(sum / ch.length));
      }
    }

    peakDbfs = measureDbfs(peak);
    dcDbfs = measureDbfs(maxMean);
  }

  return {
    spec,
    channels: finalChannels,
    bitDepth: options.bitDepth,
    includeLoopMetadata: options.includeLoopMetadata,
    peakDbfs,
    dcDbfs,
    seamDeltaDb: measureSeamDeltaDb(finalChannels),
    seed: options.seed,
  };
}

/**
 * Renders a deterministic, seamless engine loop via `OfflineAudioContext`
 * using the exact same `public/worklets/engine-processor.js` AudioWorklet DSP.
 */
export async function renderEngineLoop(
  request: LoopRenderRequest,
): Promise<RenderedLoop> {
  const OfflineCtx =
    window.OfflineAudioContext ??
    (
      window as typeof window & {
        webkitOfflineAudioContext?: typeof OfflineAudioContext;
      }
    ).webkitOfflineAudioContext;

  if (!OfflineCtx) {
    throw new Error('OfflineAudioContext is not supported by this browser.');
  }

  const seed = (request.seed ?? DEFAULT_SEED) | 0 || DEFAULT_SEED;
  const spec = computeLoopSpec(
    request.rpm,
    request.cycles,
    request.sampleRate,
    request.fadeMs,
  );
  const prerollSamples = getPrerollSamples(spec.sampleRate);
  const totalFrames = prerollSamples + spec.sampleCount + spec.fadeSamples;

  const ctx = new OfflineCtx(2, totalFrames, spec.sampleRate);

  if (!ctx.audioWorklet) {
    throw new Error('Offline AudioWorklet is not supported by this browser.');
  }

  const workletUrl = new URL(
    `${import.meta.env.BASE_URL}worklets/engine-processor.js`,
    window.location.href,
  ).href;

  await ctx.audioWorklet.addModule(workletUrl);

  const throttle = Math.min(1, Math.max(0, request.throttle));
  const outputVolume = request.normalize
    ? 1
    : Math.min(1, Math.max(0, request.volume ?? 1));

  const offlineConfig: DspConfig = {
    ...request.dspConfig,
    seed,
    initialRpm: spec.effectiveRpm,
    initialThrottle: throttle,
    initialBrightness: request.brightness,
  };

  const node = new AudioWorkletNode(ctx, 'engine-processor', {
    numberOfInputs: 0,
    numberOfOutputs: 1,
    outputChannelCount: [2],
    parameterData: {
      rpm: spec.effectiveRpm,
      throttle,
      volume: outputVolume,
      brightness: request.brightness,
    },
    processorOptions: {
      config: offlineConfig,
    },
  });

  node.port.postMessage({
    type: 'config',
    config: offlineConfig,
  });

  node.connect(ctx.destination);

  const renderedBuffer = await ctx.startRendering();
  const left = new Float32Array(renderedBuffer.getChannelData(0));
  const right = new Float32Array(
    renderedBuffer.numberOfChannels > 1
      ? renderedBuffer.getChannelData(1)
      : left,
  );

  return postProcessLoopChannels([left, right], spec, {
    channels: request.channels,
    normalize: request.normalize,
    bitDepth: request.bitDepth,
    includeLoopMetadata: request.includeLoopMetadata,
    seed,
    prerollSamples,
  });
}
