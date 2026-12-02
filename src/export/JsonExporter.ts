import type {
  EngineLayout,
  EnginePreset,
  ExhaustDspConfig,
  ExhaustInduction,
  InductionDspConfig,
} from '../config/engines';
import type { DrivetrainConfig } from '../physics/Drivetrain';
import type { VehicleConfig } from '../physics/Vehicle';

export interface VehicleLoopMetadata {
  requestedRpm: number;
  effectiveRpm: number;
  cycles: number;
  sampleRate: number;
  bitDepth: 16 | 24;
  channels: 1 | 2;
  samples: number;
  durationSeconds: number;
  loopStart: number;
  loopEnd: number;
  peakDbfs: number;
  dcDbfs: number;
  seed: number;
}

export interface VehicleAudioProfile {
  schemaVersion: 1;
  exportedAt: string;
  engine: {
    id: string;
    label: string;
    layout: EngineLayout;
    cylinders: number;
    displacementL: number;
    firingOrder: string;
    firingOffsets: number[];
    banks: number[];
    bankGains: [number, number];
    bankDelays: [number, number];
    pulseSharpness: number;
    pulseTone: number;
    idleBrap: number;
    brapRate: number;
    rotorWhine: number;
  };
  physics: {
    idle: number;
    softLimiter: number;
    limiter: number;
    peakTorqueNm: number;
    peakTorqueRpm: number;
    inertiaKgM2: number;
    reactivity: number;
  };
  exhaust: Omit<ExhaustDspConfig, 'description'>;
  induction: {
    id: InductionDspConfig['id'];
    induction: ExhaustInduction;
    turboWhistle: number;
    flutterAmount: number;
    flutterPitch: number;
    blowAmount: number;
  };
  sound: {
    volume: number;
    brightness: number;
  };
  drivetrain: DrivetrainConfig & {
    autoShift: boolean;
  };
  vehicle: VehicleConfig;
  loop?: VehicleLoopMetadata;
}

export interface BuildProfileInput {
  preset: EnginePreset;
  exhaust: ExhaustDspConfig;
  induction: InductionDspConfig;
  volume: number;
  brightness: number;
  drivetrain: DrivetrainConfig;
  autoShift: boolean;
  vehicle: VehicleConfig;
  loop?: VehicleLoopMetadata;
  exportedAt?: string;
}

/**
 * Builds a complete, self-contained JSON profile capturing all procedural sound
 * synthesis parameters, slider tuning, engine physics, transmission, and vehicle
 * properties for direct reuse in a game engine.
 */
export function buildVehicleProfile(
  input: BuildProfileInput,
): VehicleAudioProfile {
  const { preset, exhaust, induction } = input;
  const { description: _exhaustDesc, ...exhaustParams } = exhaust;
  const { description: _inductionDesc, ...inductionParams } = induction;

  const profile: VehicleAudioProfile = {
    schemaVersion: 1,
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    engine: {
      id: preset.id,
      label: preset.label,
      layout: preset.layout,
      cylinders: preset.cylinders,
      displacementL: preset.displacementL,
      firingOrder: preset.firingOrder,
      firingOffsets: [...preset.firingOffsets],
      banks: [...preset.banks],
      bankGains: [preset.bankGains[0], preset.bankGains[1]],
      bankDelays: [preset.bankDelays[0], preset.bankDelays[1]],
      pulseSharpness: preset.pulseSharpness,
      pulseTone: preset.pulseTone,
      idleBrap: preset.idleBrap,
      brapRate: preset.brapRate ?? 0.4,
      rotorWhine: preset.rotorWhine ?? 0,
    },
    physics: {
      idle: preset.idle,
      softLimiter: preset.softLimiter,
      limiter: preset.limiter,
      peakTorqueNm: preset.peakTorqueNm,
      peakTorqueRpm: preset.peakTorqueRpm,
      inertiaKgM2: preset.inertiaKgM2,
      reactivity: preset.reactivity ?? 1,
    },
    exhaust: { ...exhaustParams },
    induction: { ...inductionParams },
    sound: {
      volume: input.volume,
      brightness: input.brightness,
    },
    drivetrain: {
      gearRatios: [...input.drivetrain.gearRatios],
      finalDrive: input.drivetrain.finalDrive,
      shiftTimeS: input.drivetrain.shiftTimeS,
      autoShift: input.autoShift,
    },
    vehicle: { ...input.vehicle },
  };

  if (input.loop) {
    profile.loop = { ...input.loop };
  }

  return profile;
}

export function serializeVehicleProfile(profile: VehicleAudioProfile): string {
  return `${JSON.stringify(profile, null, 2)}\n`;
}

export function buildProfileFilename(
  engineId: string,
  exhaustId: string,
  inductionId: string,
): string {
  return `car_${engineId}_${exhaustId}_${inductionId}.json`;
}
