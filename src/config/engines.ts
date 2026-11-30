export interface EngineSpec {
  idle: number;
  limiter: number;
  softLimiter: number;
  peakTorqueNm: number;
  peakTorqueRpm: number;
  inertiaKgM2: number;
}

export interface ExhaustDspConfig {
  id: string;
  lowpassHz: number;
  drive: number;
  bodyGainDb: number;
  presenceGainDb: number;
}

export interface EnginePreset extends EngineSpec {
  id: string;
  label: string;
  cylinders: number;
  displacementL: number;
  firingOffsets: number[];
  exhaust: ExhaustDspConfig;
}

export interface DspConfig {
  cylinders: number;
  firingOffsets: number[];
  idle: number;
  limiter: number;
  softLimiter: number;
  exhaust: Omit<ExhaustDspConfig, 'id'>;
}

export const I4_ENGINE: EnginePreset = {
  id: 'i4',
  label: 'I4 2.0L',
  cylinders: 4,
  displacementL: 2.0,
  firingOffsets: [0, Math.PI, Math.PI * 2, Math.PI * 3],
  idle: 850,
  limiter: 6800,
  softLimiter: 6600,
  peakTorqueNm: 190,
  peakTorqueRpm: 4200,
  inertiaKgM2: 0.5,
  exhaust: {
    id: 'stock',
    lowpassHz: 2200,
    drive: 1.6,
    bodyGainDb: 4.5,
    presenceGainDb: 2.5,
  },
};

export function toDspConfig(preset: EnginePreset): DspConfig {
  return {
    cylinders: preset.cylinders,
    firingOffsets: [...preset.firingOffsets],
    idle: preset.idle,
    limiter: preset.limiter,
    softLimiter: preset.softLimiter,
    exhaust: {
      lowpassHz: preset.exhaust.lowpassHz,
      drive: preset.exhaust.drive,
      bodyGainDb: preset.exhaust.bodyGainDb,
      presenceGainDb: preset.exhaust.presenceGainDb,
    },
  };
}
