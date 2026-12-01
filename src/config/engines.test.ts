import { describe, expect, it } from 'vitest';
import {
  BOXER4_ENGINE,
  ENGINE_PRESETS,
  EXHAUST_PRESETS,
  getExhaustPreset,
  getInductionPreset,
  I4_ENGINE,
  I6_ENGINE,
  INDUCTION_PRESETS,
  ROTARY2_ENGINE,
  toDspConfig,
  V8_CROSS_ENGINE,
  V8_FLAT_ENGINE,
  V10_ENGINE,
  V12_ENGINE,
} from './engines';

const CYCLE = Math.PI * 4;

function bankIntervals(banks: number[], offsets: number[], bank: number): number[] {
  const angles = offsets
    .filter((_, index) => banks[index] === bank)
    .sort((left, right) => left - right);

  return angles.map((angle, index) => {
    const next = index === angles.length - 1 ? angles[0] + CYCLE : angles[index + 1];
    return next - angle;
  });
}

function firingFrequency(preset: (typeof ENGINE_PRESETS)[number], rpm: number): number {
  return (rpm / 120) * preset.firingOffsets.length;
}

describe('engine presets', () => {
  it('keeps firing offsets and bank maps consistent', () => {
    for (const preset of ENGINE_PRESETS) {
      expect(preset.firingOffsets).toHaveLength(preset.banks.length);
      expect(preset.firingOffsets.length).toBeGreaterThan(0);
      expect(preset.banks.every((bank) => bank === 0 || bank === 1)).toBe(true);
      expect(preset.limiter).toBeLessThanOrEqual(8000);

      const sorted = [...preset.firingOffsets].sort((left, right) => left - right);
      expect(sorted).toEqual(preset.firingOffsets);
      expect(sorted[0]).toBe(0);
      expect(sorted[sorted.length - 1]).toBeLessThan(CYCLE);
    }
  });

  it('puts the dominant firing frequency at RPM / 120 × firing events', () => {
    const expectedAt3000: Record<string, number> = {
      i4: 100,
      i6: 150,
      'v8-cross': 200,
      'v8-flat': 200,
      v10: 250,
      v12: 300,
      rotary2: 100,
    };

    for (const [id, frequency] of Object.entries(expectedAt3000)) {
      const preset = ENGINE_PRESETS.find((candidate) => candidate.id === id);
      expect(preset).toBeDefined();
      expect(firingFrequency(preset!, 3000)).toBeCloseTo(frequency, 5);
    }
  });

  it('gives the cross-plane V8 irregular bank pulses and the flat-plane regular ones', () => {
    const cross = new Set(
      bankIntervals(V8_CROSS_ENGINE.banks, V8_CROSS_ENGINE.firingOffsets, 0).map(
        (interval) => interval.toFixed(3),
      ),
    );
    const flat = bankIntervals(
      V8_FLAT_ENGINE.banks,
      V8_FLAT_ENGINE.firingOffsets,
      0,
    ).map((interval) => interval.toFixed(3));

    expect(cross.size).toBeGreaterThan(1);
    expect(new Set(flat).size).toBe(1);
    expect(V8_FLAT_ENGINE.pulseTone).toBeGreaterThan(V8_CROSS_ENGINE.pulseTone);
  });

  it('models the boxer rumble with unequal banks', () => {
    expect(BOXER4_ENGINE.banks).toEqual([0, 0, 1, 1]);
    expect(BOXER4_ENGINE.bankDelays[1]).toBeGreaterThan(BOXER4_ENGINE.bankDelays[0]);
    expect(BOXER4_ENGINE.bankGains[1]).toBeLessThan(BOXER4_ENGINE.bankGains[0]);
  });

  it('models the rotary as a short, bright two-rotor pulse train', () => {
    expect(ROTARY2_ENGINE.cylinders).toBe(2);
    expect(ROTARY2_ENGINE.firingOffsets).toHaveLength(4);
    expect(ROTARY2_ENGINE.pulseSharpness).toBeLessThan(1);
    expect(ROTARY2_ENGINE.pulseTone).toBeGreaterThan(1);
    expect(ROTARY2_ENGINE.idleBrap).toBeGreaterThan(0);
    expect(I4_ENGINE.idleBrap).toBe(0);
  });

  it('keeps the baseline presets unchanged', () => {
    expect(I4_ENGINE.idle).toBe(850);
    expect(I4_ENGINE.limiter).toBe(6800);
    expect(I6_ENGINE.firingOffsets).toHaveLength(6);
    expect(V10_ENGINE.firingOffsets).toHaveLength(10);
    expect(V12_ENGINE.firingOffsets).toHaveLength(12);
  });
});

describe('exhaust and induction presets', () => {
  it('makes the straight pipe brighter than stock', () => {
    const stock = toDspConfig(I4_ENGINE, getExhaustPreset('stock'));
    const sport = toDspConfig(I4_ENGINE, getExhaustPreset('sport'));
    const straight = toDspConfig(I4_ENGINE, getExhaustPreset('straight'));

    expect(straight.exhaust.lowpassHz).toBeGreaterThan(stock.exhaust.lowpassHz);
    expect(straight.exhaust.presenceGainDb).toBeGreaterThan(
      stock.exhaust.presenceGainDb,
    );
    expect(sport.exhaust.drive).toBeGreaterThan(stock.exhaust.drive);
    expect(sport.exhaust.presenceGainDb).toBeGreaterThan(
      stock.exhaust.presenceGainDb,
    );
  });

  it('keeps exhaust and induction independent', () => {
    const straight = getExhaustPreset('straight');
    const turbo = getInductionPreset('turbo');
    const naturallyAspirated = getInductionPreset('na');
    const combined = toDspConfig(I4_ENGINE, straight, turbo);
    const baseline = toDspConfig(I4_ENGINE, straight, naturallyAspirated);

    expect(combined.exhaust.lowpassHz).toBe(baseline.exhaust.lowpassHz);
    expect(combined.exhaust.drive).toBe(baseline.exhaust.drive);
    expect(combined.exhaust.induction).toBe('turbo');
    expect(combined.exhaust.turboWhistle).toBeGreaterThan(0);
    expect(combined.exhaust.flutterAmount).toBeGreaterThan(0);
    expect(combined.exhaust.flutterPitch).toBe(turbo.flutterPitch);
    expect(combined.exhaust.blowAmount).toBe(turbo.blowAmount);
  });

  it('models turbo, blow-off and supercharger induction separately', () => {
    const turbo = getInductionPreset('turbo');
    const blowoff = getInductionPreset('blowoff');
    const supercharged = getInductionPreset('supercharged');

    expect(turbo.induction).toBe('turbo');
    expect(blowoff.induction).toBe('turbo');
    expect(blowoff.flutterAmount).toBeGreaterThan(turbo.flutterAmount);
    expect(supercharged.induction).toBe('supercharged');
    expect(supercharged.flutterAmount).toBe(0);
    expect(supercharged.turboWhistle).toBeGreaterThan(0);
    expect(turbo.blowAmount).toBe(0);
    expect(blowoff.blowAmount).toBe(0);
    expect(supercharged.blowAmount).toBeGreaterThan(0);
  });

  it('keeps pops controlled instead of intrusive', () => {
    for (const exhaust of EXHAUST_PRESETS) {
      expect(exhaust.popAmount).toBeGreaterThanOrEqual(0);
      expect(exhaust.popAmount).toBeLessThanOrEqual(0.6);
    }
  });

  it('keeps every exhaust preset inside safe drive and filter ranges', () => {
    for (const exhaust of EXHAUST_PRESETS) {
      expect(Number.isFinite(exhaust.lowpassHz)).toBe(true);
      expect(exhaust.lowpassHz).toBeGreaterThan(0);
      expect(exhaust.lowpassHz).toBeLessThanOrEqual(8000);
      expect(exhaust.drive).toBeGreaterThan(0);
      expect(exhaust.drive).toBeLessThanOrEqual(3);
      expect(exhaust.popAmount).toBeGreaterThanOrEqual(0);
      expect(exhaust.popAmount).toBeLessThanOrEqual(1);
    }
  });

  it('keeps every induction preset inside safe whistle and flutter ranges', () => {
    for (const induction of INDUCTION_PRESETS) {
      expect(induction.turboWhistle).toBeGreaterThanOrEqual(0);
      expect(induction.turboWhistle).toBeLessThanOrEqual(1);
      expect(induction.flutterAmount).toBeGreaterThanOrEqual(0);
      expect(induction.flutterAmount).toBeLessThanOrEqual(1);
      expect(induction.flutterPitch).toBeGreaterThanOrEqual(0);
      expect(induction.flutterPitch).toBeLessThanOrEqual(1);
      expect(induction.blowAmount).toBeGreaterThanOrEqual(0);
      expect(induction.blowAmount).toBeLessThanOrEqual(1);
    }
  });
});
