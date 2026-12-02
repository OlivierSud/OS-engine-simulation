import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  BOXER4_ENGINE,
  type DspConfig,
  ENGINE_PRESETS,
  EXHAUST_PRESETS,
  getExhaustPreset,
  getInductionPreset,
  I3_ENGINE,
  I4_ENGINE,
  I6_ENGINE,
  INDUCTION_PRESETS,
  ROTARY2_ENGINE,
  toDspConfig,
  V8_CROSS_ENGINE,
  V8_FLAT_ENGINE,
  V10_ENGINE,
  V12_ENGINE,
} from '../config/engines';

const SAMPLE_RATE = 48000;
const BLOCK_SIZE = 128;

interface WorkletInstance {
  port: {
    onmessage: ((event: { data: unknown }) => void) | null;
  };
  process(
    inputs: Float32Array[][],
    outputs: Float32Array[][],
    parameters: Record<string, Float32Array>,
  ): boolean;
}

const processorSource = readFileSync(
  resolve(process.cwd(), 'public/worklets/engine-processor.js'),
  'utf8',
);

const registerFactory = new Function(
  'AudioWorkletProcessor',
  'registerProcessor',
  'sampleRate',
  processorSource,
) as (
  base: unknown,
  register: (name: string, ctor: new () => WorkletInstance) => void,
  sampleRate: number,
) => void;

class StubAudioWorkletProcessor {
  port = {
    onmessage: null as ((event: { data: unknown }) => void) | null,
    postMessage: () => {},
  };
}

let RegisteredProcessorCtor: (new () => WorkletInstance) | null = null;
registerFactory(
  StubAudioWorkletProcessor,
  (_name, ctor) => {
    RegisteredProcessorCtor = ctor;
  },
  SAMPLE_RATE,
);

function createProcessor(config: DspConfig): WorkletInstance {
  if (!RegisteredProcessorCtor) {
    throw new Error('engine-processor did not call registerProcessor');
  }

  const instance = new RegisteredProcessorCtor();
  instance.port.onmessage?.({ data: { type: 'config', config } });
  return instance;
}

function renderBlocks(
  processor: WorkletInstance,
  seconds: number,
  params: { rpm: number; throttle: number; volume?: number; brightness?: number },
): Float32Array {
  const totalFrames = Math.floor(seconds * SAMPLE_RATE);
  const blocks = Math.ceil(totalFrames / BLOCK_SIZE);
  const mono = new Float32Array(blocks * BLOCK_SIZE);

  const rpmArr = Float32Array.of(params.rpm);
  const throttleArr = Float32Array.of(params.throttle);
  const volumeArr = Float32Array.of(params.volume ?? 1);
  const brightnessArr = Float32Array.of(params.brightness ?? 0.5);

  const left = new Float32Array(BLOCK_SIZE);
  const right = new Float32Array(BLOCK_SIZE);
  let allFinite = true;
  let maxAbs = 0;

  for (let b = 0; b < blocks; b += 1) {
    processor.process([], [[left, right]], {
      rpm: rpmArr,
      throttle: throttleArr,
      volume: volumeArr,
      brightness: brightnessArr,
    });

    for (let i = 0; i < BLOCK_SIZE; i += 1) {
      const l = left[i];
      const r = right[i];
      if (!Number.isFinite(l) || !Number.isFinite(r)) {
        allFinite = false;
      }
      const absL = Math.abs(l);
      const absR = Math.abs(r);
      if (absL > maxAbs) maxAbs = absL;
      if (absR > maxAbs) maxAbs = absR;
    }

    mono.set(left, b * BLOCK_SIZE);
  }

  expect(allFinite).toBe(true);
  expect(maxAbs).toBeLessThanOrEqual(1);

  return mono;
}

function goertzelPower(samples: Float32Array, freqHz: number): number {
  const omega = (2 * Math.PI * freqHz) / SAMPLE_RATE;
  const coeff = 2 * Math.cos(omega);
  let q0 = 0;
  let q1 = 0;
  let q2 = 0;

  for (let i = 0; i < samples.length; i += 1) {
    const win = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (samples.length - 1));
    q0 = coeff * q1 - q2 + samples[i] * win;
    q2 = q1;
    q1 = q0;
  }

  const power = q1 * q1 + q2 * q2 - q1 * q2 * coeff;
  return power / (samples.length * samples.length);
}

function bandPower(
  samples: Float32Array,
  minHz: number,
  maxHz: number,
  stepHz = 50,
): number {
  let total = 0;
  let count = 0;
  for (let f = minHz; f <= maxHz; f += stepHz) {
    total += goertzelPower(samples, f);
    count += 1;
  }
  return count > 0 ? total / count : 0;
}

function rms(samples: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    sum += samples[i] * samples[i];
  }
  return Math.sqrt(sum / samples.length);
}

describe('EngineProcessor DSP — spectral & A/B validation', () => {
  it('peaks at the expected firing order frequency RPM/120 × N', () => {
    const cases = [
      { preset: I3_ENGINE, expectedHz: 75, competitors: [50, 100, 150] },
      { preset: I4_ENGINE, expectedHz: 100, competitors: [75, 150, 200] },
      { preset: I6_ENGINE, expectedHz: 150, competitors: [100, 200, 250] },
      { preset: V8_FLAT_ENGINE, expectedHz: 200, competitors: [100, 150, 250] },
      { preset: V10_ENGINE, expectedHz: 250, competitors: [150, 200, 300] },
      { preset: V12_ENGINE, expectedHz: 300, competitors: [150, 200, 250] },
    ];

    for (const { preset, expectedHz, competitors } of cases) {
      const proc = createProcessor(toDspConfig(preset, getExhaustPreset('straight')));
      renderBlocks(proc, 0.2, { rpm: 3000, throttle: 0.8 });
      const audio = renderBlocks(proc, 0.35, { rpm: 3000, throttle: 0.8 });
      const targetPower = goertzelPower(audio, expectedHz);

      for (const otherHz of competitors) {
        expect(targetPower).toBeGreaterThan(goertzelPower(audio, otherHz));
      }
    }
  });

  it('gives V8 cross-plane uneven bank burble while flat-plane V8 stays regular and brighter', () => {
    const crossProc = createProcessor(
      toDspConfig(V8_CROSS_ENGINE, getExhaustPreset('sport')),
    );
    const flatProc = createProcessor(
      toDspConfig(V8_FLAT_ENGINE, getExhaustPreset('sport')),
    );

    renderBlocks(crossProc, 0.2, { rpm: 3000, throttle: 0.6 });
    renderBlocks(flatProc, 0.2, { rpm: 3000, throttle: 0.6 });

    const crossAudio = renderBlocks(crossProc, 0.4, { rpm: 3000, throttle: 0.6 });
    const flatAudio = renderBlocks(flatProc, 0.4, { rpm: 3000, throttle: 0.6 });

    // At 3000 RPM (50 Hz shaft): firing freq = 200 Hz. Cross-plane bank irregularity
    // excites order 1.5 (75 Hz) and order 2.5 (125 Hz) relative to order 4 (200 Hz).
    const crossIrregularity =
      (goertzelPower(crossAudio, 75) + goertzelPower(crossAudio, 125)) /
      Math.max(goertzelPower(crossAudio, 200), 1e-12);
    const flatIrregularity =
      (goertzelPower(flatAudio, 75) + goertzelPower(flatAudio, 125)) /
      Math.max(goertzelPower(flatAudio, 200), 1e-12);

    expect(crossIrregularity).toBeGreaterThan(flatIrregularity * 2);
  });

  it('gives Boxer 4 unequal-bank rumble compared to inline 4', () => {
    const boxerProc = createProcessor(
      toDspConfig(BOXER4_ENGINE, getExhaustPreset('sport')),
    );
    const i4Proc = createProcessor(
      toDspConfig(I4_ENGINE, getExhaustPreset('sport')),
    );

    renderBlocks(boxerProc, 0.2, { rpm: 2400, throttle: 0.5 });
    renderBlocks(i4Proc, 0.2, { rpm: 2400, throttle: 0.5 });

    const boxerAudio = renderBlocks(boxerProc, 0.4, { rpm: 2400, throttle: 0.5 });
    const i4Audio = renderBlocks(i4Proc, 0.4, { rpm: 2400, throttle: 0.5 });

    // 2400 RPM -> order 1 = 40 Hz, order 2 = 80 Hz
    const boxerSubRatio =
      goertzelPower(boxerAudio, 40) / Math.max(goertzelPower(boxerAudio, 80), 1e-12);
    const i4SubRatio =
      goertzelPower(i4Audio, 40) / Math.max(goertzelPower(i4Audio, 80), 1e-12);

    expect(boxerSubRatio).toBeGreaterThan(i4SubRatio * 1.5);
  });

  it('produces rough brap-pause idle without pops or rotor whine, with adjustable brap rate on Rotary 2-rotor', () => {
    const slowProc = createProcessor({
      ...toDspConfig(ROTARY2_ENGINE, getExhaustPreset('sport')),
      brapRate: 0,
    });
    const fastProc = createProcessor({
      ...toDspConfig(ROTARY2_ENGINE, getExhaustPreset('sport')),
      brapRate: 1,
    });

    renderBlocks(slowProc, 0.2, { rpm: 900, throttle: 0 });
    renderBlocks(fastProc, 0.2, { rpm: 900, throttle: 0 });

    const slowAudio = renderBlocks(slowProc, 1.5, { rpm: 900, throttle: 0 });
    const fastAudio = renderBlocks(fastProc, 1.5, { rpm: 900, throttle: 0 });

    const chunkFrames = Math.floor(SAMPLE_RATE * 0.02);
    const computeChunkRms = (buf: Float32Array): number[] => {
      const raw: number[] = [];
      for (let offset = 0; offset + chunkFrames <= buf.length; offset += chunkFrames) {
        raw.push(rms(buf.subarray(offset, offset + chunkFrames)));
      }
      // 3-chunk moving average (~60 ms envelope) tracks brap-pause bursts rather than 30 Hz cylinder pulses
      return raw.map((_, idx) => {
        const a = raw[Math.max(0, idx - 1)];
        const b = raw[idx];
        const c = raw[Math.min(raw.length - 1, idx + 1)];
        return (a + b + c) / 3;
      });
    };

    const slowRms = computeChunkRms(slowAudio);
    const fastRms = computeChunkRms(fastAudio);

    expect(Math.max(...slowRms)).toBeGreaterThan(Math.min(...slowRms) * 2.0);
    expect(Math.max(...fastRms)).toBeGreaterThan(Math.min(...fastRms) * 1.6);

    // Count rising brap bursts across midpoint RMS: faster brapRate produces more bursts
    const countBursts = (values: number[]): number => {
      const min = Math.min(...values);
      const max = Math.max(...values);
      const mid = min + (max - min) * 0.5;
      let bursts = 0;
      let active = false;
      for (const v of values) {
        if (!active && v > mid * 1.1) {
          bursts += 1;
          active = true;
        } else if (active && v < mid * 0.9) {
          active = false;
        }
      }
      return bursts;
    };

    expect(countBursts(fastRms)).toBeGreaterThan(countBursts(slowRms));

    // Accelerating (higher RPM + throttle) increases brap cadence smoothly before merging
    const accelProc = createProcessor({
      ...toDspConfig(ROTARY2_ENGINE, getExhaustPreset('sport')),
      brapRate: 0,
    });
    renderBlocks(accelProc, 0.2, { rpm: 1450, throttle: 0.45 });
    const accelAudio = renderBlocks(accelProc, 1.5, { rpm: 1450, throttle: 0.45 });
    const accelRms = computeChunkRms(accelAudio);
    expect(countBursts(accelRms)).toBeGreaterThan(countBursts(slowRms));

    expect(ROTARY2_ENGINE.rotorWhine).toBe(0);
  });

  it('makes straight-pipe exhaust brighter than stock exhaust', () => {
    const stockProc = createProcessor(toDspConfig(I4_ENGINE, getExhaustPreset('stock')));
    const straightProc = createProcessor(
      toDspConfig(I4_ENGINE, getExhaustPreset('straight')),
    );

    renderBlocks(stockProc, 0.2, { rpm: 4500, throttle: 0.9 });
    renderBlocks(straightProc, 0.2, { rpm: 4500, throttle: 0.9 });

    const stockAudio = renderBlocks(stockProc, 0.3, { rpm: 4500, throttle: 0.9 });
    const straightAudio = renderBlocks(straightProc, 0.3, { rpm: 4500, throttle: 0.9 });

    const stockHigh = bandPower(stockAudio, 2000, 6000, 250);
    const straightHigh = bandPower(straightAudio, 2000, 6000, 250);

    expect(straightHigh).toBeGreaterThan(stockHigh * 2);
  });

  it('adds turbo whistle, keeps blow quiet by default, and shifts stututu pitch', () => {
    const naProc = createProcessor(
      toDspConfig(I4_ENGINE, getExhaustPreset('sport'), getInductionPreset('na')),
    );
    const turboNoBlow = getInductionPreset('turbo');
    const turboProc = createProcessor(
      toDspConfig(I4_ENGINE, getExhaustPreset('sport'), turboNoBlow),
    );
    const turboWithBlowProc = createProcessor(
      toDspConfig(I4_ENGINE, getExhaustPreset('sport'), {
        ...turboNoBlow,
        blowAmount: 1,
      }),
    );

    renderBlocks(naProc, 1.5, { rpm: 5500, throttle: 1 });
    renderBlocks(turboProc, 1.5, { rpm: 5500, throttle: 1 });
    renderBlocks(turboWithBlowProc, 1.5, { rpm: 5500, throttle: 1 });

    const naSpool = renderBlocks(naProc, 0.2, { rpm: 5500, throttle: 1 });
    const turboSpool = renderBlocks(turboProc, 0.2, { rpm: 5500, throttle: 1 });
    const blowSpool = renderBlocks(turboWithBlowProc, 0.2, { rpm: 5500, throttle: 1 });

    let naWhistlePeak = 0;
    let turboWhistlePeak = 0;
    for (let f = 7100; f <= 7450; f += 15) {
      naWhistlePeak = Math.max(naWhistlePeak, goertzelPower(naSpool, f));
      turboWhistlePeak = Math.max(turboWhistlePeak, goertzelPower(turboSpool, f));
    }

    const blowWhistle = bandPower(blowSpool, 4200, 6800, 150);
    const noBlowWhistle = bandPower(turboSpool, 4200, 6800, 150);

    expect(turboWhistlePeak).toBeGreaterThan(naWhistlePeak * 10);
    expect(blowWhistle).toBeGreaterThan(noBlowWhistle * 2);

    const baseExhaust = { ...getExhaustPreset('stock'), popAmount: 0 };
    const lowPitchCfg = toDspConfig(I4_ENGINE, baseExhaust, {
      ...getInductionPreset('blowoff'),
      flutterPitch: 0,
      turboWhistle: 0,
    });
    const highPitchCfg = toDspConfig(I4_ENGINE, baseExhaust, {
      ...getInductionPreset('blowoff'),
      flutterPitch: 1,
      turboWhistle: 0,
    });

    const lowProc = createProcessor(lowPitchCfg);
    const highProc = createProcessor(highPitchCfg);

    renderBlocks(lowProc, 0.6, { rpm: 5500, throttle: 1 });
    renderBlocks(highProc, 0.6, { rpm: 5500, throttle: 1 });

    const lowLift = renderBlocks(lowProc, 0.35, { rpm: 3800, throttle: 0 });
    const highLift = renderBlocks(highProc, 0.35, { rpm: 3800, throttle: 0 });

    const lowBandEnergy = bandPower(lowLift, 350, 700, 70);
    const highBandEnergy = bandPower(highLift, 4000, 6500, 250);

    expect(lowBandEnergy).toBeGreaterThan(bandPower(highLift, 350, 700, 70) * 1.4);
    expect(highBandEnergy).toBeGreaterThan(bandPower(lowLift, 4000, 6500, 250) * 1.4);
  });

  it('never clips or emits NaN/Inf across all preset combinations', () => {
    for (const engine of ENGINE_PRESETS) {
      for (const exhaust of EXHAUST_PRESETS) {
        for (const induction of INDUCTION_PRESETS) {
          const proc = createProcessor(toDspConfig(engine, exhaust, induction));
          renderBlocks(proc, 0.04, {
            rpm: engine.limiter,
            throttle: 1,
            volume: 1,
            brightness: 1,
          });
        }
      }
    }
  });
});
