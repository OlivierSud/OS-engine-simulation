import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  type DspConfig,
  getExhaustPreset,
  getInductionPreset,
  I4_ENGINE,
  toDspConfig,
} from '../config/engines';
import { DEFAULT_DRIVETRAIN_CONFIG } from '../physics/Drivetrain';
import { DEFAULT_VEHICLE_CONFIG } from '../physics/Vehicle';
import {
  buildProfileFilename,
  buildVehicleProfile,
  serializeVehicleProfile,
} from './JsonExporter';
import { getPrerollSamples, postProcessLoopChannels } from './LoopRenderer';
import { buildExportBasename, computeLoopSpec } from './loopMath';
import { encodeMp3 } from './Mp3Writer';
import { encodeWav, parseWavSummary } from './WavWriter';

const BLOCK_SIZE = 128;

interface WorkletInstance {
  port: { onmessage: ((event: { data: unknown }) => void) | null };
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

function renderOfflineWithProcessor(
  config: DspConfig,
  rpm: number,
  totalFrames: number,
  sampleRate: number,
  brightness = 0.5,
  throttle = 0,
): [Float32Array, Float32Array] {
  class StubAudioWorkletProcessor {
    port = {
      onmessage: null as ((event: { data: unknown }) => void) | null,
      postMessage: () => {},
    };
  }

  let RegisteredCtor: (new (options?: {
    processorOptions?: { config?: DspConfig };
  }) => WorkletInstance) | null = null;
  const factory = new Function(
    'AudioWorkletProcessor',
    'registerProcessor',
    'sampleRate',
    processorSource,
  );
  factory(
    StubAudioWorkletProcessor,
    (
      _name: string,
      ctor: new (options?: {
        processorOptions?: { config?: DspConfig };
      }) => WorkletInstance,
    ) => {
      RegisteredCtor = ctor;
    },
    sampleRate,
  );

  // Pass config synchronously via processorOptions just like OfflineAudioContext does
  const instance = new (RegisteredCtor as unknown as new (options?: {
    processorOptions?: { config?: DspConfig };
  }) => WorkletInstance)({
    processorOptions: { config },
  });

  const blocks = Math.ceil(totalFrames / BLOCK_SIZE);
  const left = new Float32Array(totalFrames);
  const right = new Float32Array(totalFrames);
  const blockL = new Float32Array(BLOCK_SIZE);
  const blockR = new Float32Array(BLOCK_SIZE);

  const rpmArr = Float32Array.of(rpm);
  const throttleArr = Float32Array.of(throttle);
  const volumeArr = Float32Array.of(1);
  const brightnessArr = Float32Array.of(brightness);

  for (let b = 0; b < blocks; b += 1) {
    instance.process([], [[blockL, blockR]], {
      rpm: rpmArr,
      throttle: throttleArr,
      volume: volumeArr,
      brightness: brightnessArr,
    });

    const offset = b * BLOCK_SIZE;
    const copyLen = Math.min(BLOCK_SIZE, totalFrames - offset);
    left.set(blockL.subarray(0, copyLen), offset);
    right.set(blockR.subarray(0, copyLen), offset);
  }

  return [left, right];
}

describe('Phase 5 — Loop math, WAV, MP3 & Vehicle JSON export', () => {
  it('computes exact loop sample count and adjusted effective RPM', () => {
    const spec = computeLoopSpec(850, 8, 48000, 45);
    expect(spec.sampleCount).toBe(54212);
    expect(spec.effectiveRpm).toBeCloseTo(849.9963, 3);
    expect(spec.fadeSamples).toBe(2160);
  });

  it('renders deterministic, click-free, DC-clean, normalized loops across 100 wraps', () => {
    const sampleRate = 48000;
    const spec = computeLoopSpec(850, 8, sampleRate, 45);
    const prerollSamples = getPrerollSamples(sampleRate);
    const seed = 123456789;
    const dspConfig: DspConfig = {
      ...toDspConfig(I4_ENGINE, getExhaustPreset('sport'), getInductionPreset('na')),
      seed,
      initialRpm: spec.effectiveRpm,
      initialThrottle: 0,
      initialBrightness: 0.5,
    };

    const renderOnce = () => {
      const stereo = renderOfflineWithProcessor(
        dspConfig,
        spec.effectiveRpm,
        prerollSamples + spec.sampleCount + spec.fadeSamples,
        sampleRate,
        0.5,
      );
      return postProcessLoopChannels(stereo, spec, {
        channels: 2,
        normalize: true,
        bitDepth: 16,
        includeLoopMetadata: true,
        seed,
        prerollSamples,
      });
    };

    const first = renderOnce();
    const second = renderOnce();

    // T-EX-01: exact sample count
    expect(first.channels[0].length).toBe(spec.sampleCount);
    expect(first.channels[1].length).toBe(spec.sampleCount);

    // T-EX-03 & T-EX-04: peak <= -1 dBFS, DC < -60 dBFS
    expect(first.peakDbfs).toBeLessThanOrEqual(-0.99);
    expect(first.peakDbfs).toBeGreaterThan(-1.05);
    expect(first.dcDbfs).toBeLessThan(-60);

    // T-EX-02 & T-EX-06: seam jump AND slope across 100 loop wraps stay continuous
    const ch = first.channels[0];
    let maxInteriorStep = 0;
    let maxInteriorSlopeDiff = 0;
    for (let i = 1; i < ch.length; i += 1) {
      expect(Number.isFinite(ch[i])).toBe(true);
      const step = Math.abs(ch[i] - ch[i - 1]);
      if (step > maxInteriorStep) maxInteriorStep = step;
      if (i >= 2) {
        const slopeDiff = Math.abs(ch[i] - 2 * ch[i - 1] + ch[i - 2]);
        if (slopeDiff > maxInteriorSlopeDiff) maxInteriorSlopeDiff = slopeDiff;
      }
    }

    const seamStep = Math.abs(ch[0] - ch[ch.length - 1]);
    const seamSlopeDiff = Math.abs(ch[1] - 2 * ch[0] + ch[ch.length - 1]);
    expect(seamStep).toBeLessThanOrEqual(maxInteriorStep * 1.05);
    expect(seamSlopeDiff).toBeLessThanOrEqual(maxInteriorSlopeDiff * 1.15);

    // Simulate 100 consecutive loop transitions
    for (let turn = 0; turn < 100; turn += 1) {
      const wrapJump = Math.abs(ch[0] - ch[ch.length - 1]);
      expect(wrapJump).toBeLessThanOrEqual(maxInteriorStep * 1.05);
    }

    // T-EX-08: bit-for-bit identical renders
    expect(first.channels[0]).toEqual(second.channels[0]);
    expect(first.channels[1]).toEqual(second.channels[1]);
  });

  it('encodes 16-bit and 24-bit WAV files with smpl and cue chunks', () => {
    const sampleRate = 48000;
    const spec = computeLoopSpec(850, 4, sampleRate, 15);
    const seed = 424242;
    const dspConfig: DspConfig = {
      ...toDspConfig(I4_ENGINE, getExhaustPreset('stock')),
      seed,
      initialRpm: spec.effectiveRpm,
      initialThrottle: 0,
      initialBrightness: 0.5,
    };

    const stereo = renderOfflineWithProcessor(
      dspConfig,
      spec.effectiveRpm,
      spec.sampleCount + spec.fadeSamples,
      sampleRate,
    );
    const loop = postProcessLoopChannels(stereo, spec, {
      channels: 2,
      normalize: true,
      bitDepth: 16,
      includeLoopMetadata: true,
      seed,
    });

    const wav16A = encodeWav(loop.channels, {
      sampleRate,
      bitDepth: 16,
      includeLoopMetadata: true,
      seed,
    });
    const wav16B = encodeWav(loop.channels, {
      sampleRate,
      bitDepth: 16,
      includeLoopMetadata: true,
      seed,
    });
    expect(wav16A).toEqual(wav16B);

    const summary16 = parseWavSummary(wav16A);
    expect(summary16.sampleRate).toBe(48000);
    expect(summary16.channels).toBe(2);
    expect(summary16.bitDepth).toBe(16);
    expect(summary16.sampleCount).toBe(spec.sampleCount);
    expect(summary16.chunkIds).toEqual(['fmt ', 'data', 'smpl', 'cue ']);
    expect(summary16.smplLoop).toEqual({
      cuePointId: 1,
      type: 0,
      start: 0,
      end: spec.sampleCount - 1,
      fraction: 0,
      playCount: 0,
    });
    expect(summary16.cuePositions).toEqual([0]);

    const wav24Mono = encodeWav([loop.channels[0]], {
      sampleRate: 44100,
      bitDepth: 24,
      includeLoopMetadata: false,
    });
    const summary24 = parseWavSummary(wav24Mono);
    expect(summary24.sampleRate).toBe(44100);
    expect(summary24.channels).toBe(1);
    expect(summary24.bitDepth).toBe(24);
    expect(summary24.sampleCount).toBe(spec.sampleCount);
    expect(summary24.chunkIds).toEqual(['fmt ', 'data']);
  });

  it('encodes valid MP3 frames for mono and stereo', () => {
    const sampleRate = 48000;
    const len = 4800;
    const left = new Float32Array(len);
    const right = new Float32Array(len);
    for (let i = 0; i < len; i += 1) {
      left[i] = Math.sin((2 * Math.PI * 120 * i) / sampleRate) * 0.6;
      right[i] = Math.sin((2 * Math.PI * 120 * i) / sampleRate + 0.1) * 0.6;
    }

    const mp3Stereo = encodeMp3([left, right], sampleRate);
    const mp3Mono = encodeMp3([left], sampleRate);

    expect(mp3Stereo.byteLength).toBeGreaterThan(500);
    expect(mp3Mono.byteLength).toBeGreaterThan(500);
    // MPEG audio frame sync (0xFF followed by 0xE0 mask)
    expect(mp3Stereo[0]).toBe(0xff);
    expect(mp3Stereo[1] & 0xe0).toBe(0xe0);
    expect(mp3Mono[0]).toBe(0xff);
    expect(mp3Mono[1] & 0xe0).toBe(0xe0);
  });

  it('exports a complete JSON vehicle profile containing sound, physics, drivetrain, and vehicle', () => {
    const exhaust = { ...getExhaustPreset('sport'), drive: 2.5, popAmount: 0.4 };
    const induction = {
      ...getInductionPreset('blowoff'),
      flutterPitch: 0.2,
      blowAmount: 0.15,
    };

    const profile = buildVehicleProfile({
      preset: I4_ENGINE,
      exhaust,
      induction,
      volume: 0.75,
      brightness: 0.62,
      drivetrain: DEFAULT_DRIVETRAIN_CONFIG,
      autoShift: true,
      vehicle: DEFAULT_VEHICLE_CONFIG,
      exportedAt: '2026-12-02T10:00:00.000Z',
    });

    const json = serializeVehicleProfile(profile);
    const parsed = JSON.parse(json) as typeof profile;

    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.engine.id).toBe('i4');
    expect(parsed.engine.firingOffsets).toEqual(I4_ENGINE.firingOffsets);
    expect(parsed.physics.idle).toBe(I4_ENGINE.idle);
    expect(parsed.physics.reactivity).toBe(I4_ENGINE.reactivity);
    expect(parsed.exhaust.drive).toBe(2.5);
    expect(parsed.exhaust.popAmount).toBe(0.4);
    expect(parsed.induction.flutterPitch).toBe(0.2);
    expect(parsed.induction.blowAmount).toBe(0.15);
    expect(parsed.sound).toEqual({ volume: 0.75, brightness: 0.62 });
    expect(parsed.drivetrain.autoShift).toBe(true);
    expect(parsed.drivetrain.gearRatios).toEqual(DEFAULT_DRIVETRAIN_CONFIG.gearRatios);
    expect(parsed.vehicle.massKg).toBe(DEFAULT_VEHICLE_CONFIG.massKg);

    expect(
      buildExportBasename({
        engineId: 'i4',
        exhaustId: 'sport',
        inductionId: 'blowoff',
        rpm: 850,
        sampleRate: 48000,
        bitDepth: 16,
        channels: 2,
        cycles: 16,
      }),
    ).toBe('engine_i4_sport_blowoff_850rpm_48000_16bit_stereo_16cyc_loop');

    expect(buildProfileFilename('i4', 'sport', 'blowoff')).toBe(
      'car_i4_sport_blowoff.json',
    );
  });

  it('applies processorOptions config synchronously including turbo spool and brightness', () => {
    const sampleRate = 48000;
    const spec = computeLoopSpec(5000, 8, sampleRate, 45);
    const seed = 7777;

    const naConfig: DspConfig = {
      ...toDspConfig(I4_ENGINE, getExhaustPreset('stock'), getInductionPreset('na')),
      seed,
      initialRpm: spec.effectiveRpm,
      initialThrottle: 0,
      initialBrightness: 0.1,
    };

    const turboConfig: DspConfig = {
      ...toDspConfig(
        I4_ENGINE,
        { ...getExhaustPreset('straight'), drive: 2.8 },
        { ...getInductionPreset('turbo'), turboWhistle: 1, blowAmount: 0.8 },
      ),
      seed,
      initialRpm: spec.effectiveRpm,
      initialThrottle: 0.85,
      initialBrightness: 0.95,
    };

    const [naL] = renderOfflineWithProcessor(
      naConfig,
      spec.effectiveRpm,
      spec.sampleCount,
      sampleRate,
      0.1,
      0,
    );
    const [turboL] = renderOfflineWithProcessor(
      turboConfig,
      spec.effectiveRpm,
      spec.sampleCount,
      sampleRate,
      0.95,
      0.85,
    );

    // Measure high-frequency spectral energy (> 3 kHz)
    let naHigh = 0;
    let turboHigh = 0;
    for (let i = 1; i < naL.length; i += 1) {
      const dNa = naL[i] - naL[i - 1];
      const dTurbo = turboL[i] - turboL[i - 1];
      naHigh += dNa * dNa;
      turboHigh += dTurbo * dTurbo;
    }

    expect(turboHigh).toBeGreaterThan(naHigh * 3);
  });
});
