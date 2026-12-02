export type EngineLayout = 'inline' | 'v60' | 'v90' | 'flat' | 'rotary';

export interface EngineSpec {
  idle: number;
  limiter: number;
  softLimiter: number;
  peakTorqueNm: number;
  peakTorqueRpm: number;
  inertiaKgM2: number;
  reactivity?: number;
}

export type ExhaustId = 'stock' | 'sport' | 'catback' | 'straight' | 'race';
export type InductionId = 'na' | 'turbo' | 'supercharged' | 'blowoff';

export type ExhaustInduction = 'na' | 'turbo' | 'supercharged';
export type ExhaustCollector = '4-1' | '4-2-1';
export type ExhaustPipe = 'none' | 'h' | 'x';
export type ExhaustPrimaryLength = 'equal' | 'unequal';

export interface ExhaustDspConfig {
  id: ExhaustId;
  lowpassHz: number;
  drive: number;
  bodyGainDb: number;
  presenceGainDb: number;
  primaryLength: ExhaustPrimaryLength;
  collector: ExhaustCollector;
  xPipe: ExhaustPipe;
  cat: boolean;
  resonator: boolean;
  muffler: boolean;
  popAmount: number;
  description: { fr: string; en: string };
}

export interface InductionDspConfig {
  id: InductionId;
  induction: ExhaustInduction;
  turboWhistle: number;
  flutterAmount: number;
  flutterPitch: number;
  blowAmount: number;
  description: { fr: string; en: string };
}

export interface EnginePreset extends EngineSpec {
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
  brapRate?: number;
  rotorWhine?: number;
  description: { fr: string; en: string };
  exhaust: ExhaustDspConfig;
}

export interface DspConfig {
  cylinders: number;
  firingOffsets: number[];
  banks: number[];
  bankGains: [number, number];
  bankDelays: [number, number];
  pulseSharpness: number;
  pulseTone: number;
  idleBrap: number;
  brapRate?: number;
  rotorWhine?: number;
  idle: number;
  limiter: number;
  softLimiter: number;
  seed?: number;
  initialRpm?: number;
  initialThrottle?: number;
  initialBrightness?: number;
  exhaust: Omit<ExhaustDspConfig, 'id' | 'description'> & {
    induction: ExhaustInduction;
    turboWhistle: number;
    flutterAmount: number;
    flutterPitch: number;
    blowAmount: number;
  };
}

const CYCLE = Math.PI * 4;
const DEG = Math.PI / 180;
const STOCK_EXHAUST: ExhaustDspConfig = {
  id: 'stock',
  lowpassHz: 1800,
  drive: 1.3,
  bodyGainDb: 4,
  presenceGainDb: 2,
  primaryLength: 'equal',
  collector: '4-2-1',
  xPipe: 'none',
  cat: true,
  resonator: false,
  muffler: true,
  popAmount: 0.05,
  description: {
    fr: 'Filtre stock, timbre neutre et civilisé.',
    en: 'Stock exhaust, neutral and civilized tone.',
  },
};

function evenOffsets(count: number): number[] {
  return Array.from({ length: count }, (_, index) => (index * CYCLE) / count);
}

type PresetInput = Omit<
  EnginePreset,
  | 'firingOffsets'
  | 'banks'
  | 'bankGains'
  | 'bankDelays'
  | 'pulseSharpness'
  | 'pulseTone'
  | 'idleBrap'
  | 'exhaust'
> & {
  firingEvents: number;
  banks: number[];
  firingOffsets?: number[];
  bankGains?: [number, number];
  bankDelays?: [number, number];
  pulseSharpness?: number;
  pulseTone?: number;
  idleBrap?: number;
  brapRate?: number;
  rotorWhine?: number;
  exhaust?: Partial<ExhaustDspConfig>;
};

function makePreset(input: PresetInput): EnginePreset {
  const {
    firingEvents,
    firingOffsets,
    banks,
    bankGains = [1, 1],
    bankDelays = [0, 0],
    pulseSharpness = 1,
    pulseTone = 1,
    idleBrap = 0,
    brapRate = 0.4,
    rotorWhine = 0,
    reactivity = 1,
    exhaust,
    ...spec
  } = input;

  return {
    ...spec,
    reactivity,
    firingOffsets: firingOffsets ?? evenOffsets(firingEvents),
    banks,
    bankGains,
    bankDelays,
    pulseSharpness,
    pulseTone,
    idleBrap,
    brapRate,
    rotorWhine,
    exhaust: { ...STOCK_EXHAUST, ...exhaust },
  };
}

export const EXHAUST_PRESETS: ExhaustDspConfig[] = [
  STOCK_EXHAUST,
  {
    ...STOCK_EXHAUST,
    id: 'sport',
    lowpassHz: 4200,
    drive: 2.2,
    bodyGainDb: 2,
    presenceGainDb: 5.5,
    xPipe: 'h',
    cat: false,
    resonator: false,
    popAmount: 0.3,
    description: {
      fr: 'Sport, plus agressif, brillant et nerveux.',
      en: 'Sport, more aggressive, bright and sharp.',
    },
  },
  {
    ...STOCK_EXHAUST,
    id: 'catback',
    lowpassHz: 3200,
    drive: 1.7,
    bodyGainDb: 3,
    presenceGainDb: 3,
    cat: false,
    resonator: true,
    popAmount: 0.15,
    description: {
      fr: 'Cat-back, intermédiaire et chaleureux.',
      en: 'Cat-back, balanced and warm.',
    },
  },
  {
    ...STOCK_EXHAUST,
    id: 'straight',
    lowpassHz: 8000,
    drive: 2.6,
    bodyGainDb: 1,
    presenceGainDb: 6,
    collector: '4-1',
    cat: false,
    resonator: false,
    muffler: false,
    popAmount: 0.5,
    description: {
      fr: 'Ligne directe, brutalement brillante et sèche.',
      en: 'Straight pipe, brutally bright and dry.',
    },
  },
  {
    ...STOCK_EXHAUST,
    id: 'race',
    lowpassHz: 6000,
    drive: 2.8,
    bodyGainDb: 0,
    presenceGainDb: 7,
    primaryLength: 'unequal',
    xPipe: 'x',
    resonator: true,
    muffler: false,
    popAmount: 0.6,
    description: {
      fr: 'Course, extrême, dense et résonant.',
      en: 'Race, extreme, dense and resonant.',
    },
  },
];

const NA_INDUCTION: InductionDspConfig = {
  id: 'na',
  induction: 'na',
  turboWhistle: 0,
  flutterAmount: 0,
  flutterPitch: 0.5,
  blowAmount: 0,
  description: {
    fr: 'Atmosphérique, réponse linéaire et son brut.',
    en: 'Naturally aspirated, linear response and raw sound.',
  },
};

export const INDUCTION_PRESETS: InductionDspConfig[] = [
  NA_INDUCTION,
  {
    id: 'turbo',
    induction: 'turbo',
    turboWhistle: 0.85,
    flutterAmount: 0.8,
    flutterPitch: 0.5,
    blowAmount: 0,
    description: {
      fr: 'Turbo : sifflement et stututu, sans souffle parasite.',
      en: 'Turbo: whistle and flutter, without whoosh noise.',
    },
  },
  {
    id: 'supercharged',
    induction: 'supercharged',
    turboWhistle: 0.55,
    flutterAmount: 0,
    flutterPitch: 0.5,
    blowAmount: 0.25,
    description: {
      fr: 'Compresseur : whine mécanique continu, sans stututu.',
      en: 'Supercharger: continuous mechanical whine, no flutter.',
    },
  },
  {
    id: 'blowoff',
    induction: 'turbo',
    turboWhistle: 0.6,
    flutterAmount: 1,
    flutterPitch: 0.55,
    blowAmount: 0,
    description: {
      fr: 'Blow-off : turbo avec stututu renforcé au lever de pied.',
      en: 'Blow-off: turbo with stronger lift-off flutter.',
    },
  },
];

export function getExhaustPreset(id: string): ExhaustDspConfig {
  return EXHAUST_PRESETS.find((exhaust) => exhaust.id === id) ?? STOCK_EXHAUST;
}

export function getInductionPreset(id: string): InductionDspConfig {
  return INDUCTION_PRESETS.find((induction) => induction.id === id) ?? NA_INDUCTION;
}

export const I3_ENGINE = makePreset({
  id: 'i3',
  label: 'I3 1.0L',
  layout: 'inline',
  cylinders: 3,
  displacementL: 1.0,
  firingOrder: '1-2-3',
  firingEvents: 3,
  banks: [0, 0, 0],
  idle: 900,
  limiter: 6500,
  softLimiter: 6300,
  peakTorqueNm: 120,
  peakTorqueRpm: 4000,
  inertiaKgM2: 0.35,
  reactivity: 1.1,
  pulseSharpness: 1.15,
  pulseTone: 0.9,
  description: {
    fr: 'Trois cylindres en ligne, cadence irrégulière et grave.',
    en: 'Inline three, uneven and deep cadence.',
  },
});

export const I4_ENGINE = makePreset({
  id: 'i4',
  label: 'I4 2.0L',
  layout: 'inline',
  cylinders: 4,
  displacementL: 2.0,
  firingOrder: '1-3-4-2',
  firingEvents: 4,
  banks: [0, 0, 0, 0],
  idle: 850,
  limiter: 6800,
  softLimiter: 6600,
  peakTorqueNm: 190,
  peakTorqueRpm: 4200,
  inertiaKgM2: 0.5,
  reactivity: 1.0,
  description: {
    fr: 'Quatre cylindres en ligne, référence plate et franche.',
    en: 'Inline four, flat and direct reference.',
  },
});

export const I5_ENGINE = makePreset({
  id: 'i5',
  label: 'I5 2.5L',
  layout: 'inline',
  cylinders: 5,
  displacementL: 2.5,
  firingOrder: '1-2-4-5-3',
  firingEvents: 5,
  banks: [0, 0, 0, 0, 0],
  idle: 800,
  limiter: 7000,
  softLimiter: 6800,
  peakTorqueNm: 230,
  peakTorqueRpm: 4500,
  inertiaKgM2: 0.6,
  reactivity: 1.05,
  pulseSharpness: 1.05,
  description: {
    fr: 'Cinq cylindres, warble entre le I4 et le I6.',
    en: 'Inline five, warble between the I4 and I6.',
  },
});

export const I6_ENGINE = makePreset({
  id: 'i6',
  label: 'I6 3.0L',
  layout: 'inline',
  cylinders: 6,
  displacementL: 3.0,
  firingOrder: '1-5-3-6-2-4',
  firingEvents: 6,
  banks: [0, 0, 0, 0, 0, 0],
  idle: 800,
  limiter: 7000,
  softLimiter: 6800,
  peakTorqueNm: 300,
  peakTorqueRpm: 4500,
  inertiaKgM2: 0.7,
  reactivity: 1.15,
  pulseSharpness: 0.95,
  pulseTone: 1.05,
  description: {
    fr: 'Six cylindres en ligne, très lisse, ordre 3 dominant.',
    en: 'Inline six, very smooth, dominant order 3.',
  },
});

export const V6_60_ENGINE = makePreset({
  id: 'v6-60',
  label: 'V6 60° 3.0L',
  layout: 'v60',
  cylinders: 6,
  displacementL: 3.0,
  firingOrder: '1-4-2-5-3-6',
  firingEvents: 6,
  banks: [0, 1, 0, 1, 0, 1],
  bankGains: [1, 0.95],
  bankDelays: [0, 0.0003],
  idle: 800,
  limiter: 7000,
  softLimiter: 6800,
  peakTorqueNm: 290,
  peakTorqueRpm: 4800,
  inertiaKgM2: 0.65,
  reactivity: 1.25,
  pulseSharpness: 0.95,
  pulseTone: 1.1,
  description: {
    fr: 'V6 compact à 60°, métallique et régulier.',
    en: 'Compact 60° V6, metallic and even.',
  },
});

export const V6_90_ODD_ENGINE = makePreset({
  id: 'v6-90-odd',
  label: 'V6 90° odd-fire 3.8L',
  layout: 'v90',
  cylinders: 6,
  displacementL: 3.8,
  firingOrder: '1-6-5-4-3-2',
  firingEvents: 6,
  firingOffsets: [0, 90, 240, 330, 480, 570].map((angle) => angle * DEG),
  banks: [0, 1, 0, 1, 0, 1],
  bankGains: [1, 0.85],
  bankDelays: [0, 0.0012],
  idle: 750,
  limiter: 6500,
  softLimiter: 6300,
  peakTorqueNm: 330,
  peakTorqueRpm: 4000,
  inertiaKgM2: 0.8,
  reactivity: 0.85,
  pulseSharpness: 1.1,
  pulseTone: 0.9,
  description: {
    fr: 'V6 90° odd-fire, cadence irrégulière et grondement.',
    en: '90° odd-fire V6, uneven cadence and rumble.',
  },
});

export const V8_CROSS_ENGINE = makePreset({
  id: 'v8-cross',
  label: 'V8 cross-plane 5.0L',
  layout: 'v90',
  cylinders: 8,
  displacementL: 5.0,
  firingOrder: '1-8-4-3-6-5-7-2',
  firingEvents: 8,
  banks: [0, 1, 1, 0, 1, 0, 0, 1],
  bankGains: [1, 0.72],
  bankDelays: [0, 0.0014],
  idle: 700,
  limiter: 6500,
  softLimiter: 6300,
  peakTorqueNm: 420,
  peakTorqueRpm: 4500,
  inertiaKgM2: 1.0,
  reactivity: 0.75,
  pulseSharpness: 1.08,
  pulseTone: 0.85,
  description: {
    fr: 'V8 cross-plane, burble américain et graves profonds.',
    en: 'Cross-plane V8, American burble and deep lows.',
  },
});

export const V8_FLAT_ENGINE = makePreset({
  id: 'v8-flat',
  label: 'V8 flat-plane 4.0L',
  layout: 'v90',
  cylinders: 8,
  displacementL: 4.0,
  firingOrder: '1-5-3-7-4-8-2-6',
  firingEvents: 8,
  banks: [0, 1, 0, 1, 0, 1, 0, 1],
  bankGains: [1, 1],
  bankDelays: [0, 0.0004],
  idle: 850,
  limiter: 7800,
  softLimiter: 7600,
  peakTorqueNm: 400,
  peakTorqueRpm: 6000,
  inertiaKgM2: 0.75,
  reactivity: 1.5,
  pulseSharpness: 0.85,
  pulseTone: 1.15,
  description: {
    fr: 'V8 flat-plane, montée aiguë et régulière.',
    en: 'Flat-plane V8, high and even scream.',
  },
});

export const V10_ENGINE = makePreset({
  id: 'v10',
  label: 'V10 5.2L',
  layout: 'v90',
  cylinders: 10,
  displacementL: 5.2,
  firingOrder: '1-6-5-10-2-7-3-8-4-9',
  firingEvents: 10,
  banks: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
  bankGains: [1, 1],
  bankDelays: [0, 0.0003],
  idle: 900,
  limiter: 7800,
  softLimiter: 7600,
  peakTorqueNm: 540,
  peakTorqueRpm: 6500,
  inertiaKgM2: 0.8,
  reactivity: 1.7,
  pulseSharpness: 0.85,
  pulseTone: 1.2,
  description: {
    fr: 'V10, hurlement haut perché, ordre 5.',
    en: 'V10, high howl, order 5.',
  },
});

export const V12_ENGINE = makePreset({
  id: 'v12',
  label: 'V12 6.5L',
  layout: 'v60',
  cylinders: 12,
  displacementL: 6.5,
  firingOrder: '1-12-5-8-3-10-6-7-2-11-4-9',
  firingEvents: 12,
  banks: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
  bankGains: [1, 1],
  bankDelays: [0, 0.0002],
  idle: 850,
  limiter: 7800,
  softLimiter: 7600,
  peakTorqueNm: 600,
  peakTorqueRpm: 7000,
  inertiaKgM2: 0.9,
  reactivity: 1.55,
  pulseSharpness: 0.8,
  pulseTone: 1.25,
  description: {
    fr: 'V12, très lisse et noble, ordre 6.',
    en: 'V12, very smooth and noble, order 6.',
  },
});

export const BOXER4_ENGINE = makePreset({
  id: 'boxer4',
  label: 'Boxer 4 2.0L',
  layout: 'flat',
  cylinders: 4,
  displacementL: 2.0,
  firingOrder: '1-3-2-4',
  firingEvents: 4,
  banks: [0, 0, 1, 1],
  bankGains: [1, 0.78],
  bankDelays: [0, 0.0028],
  idle: 800,
  limiter: 7000,
  softLimiter: 6800,
  peakTorqueNm: 250,
  peakTorqueRpm: 4500,
  inertiaKgM2: 0.6,
  reactivity: 1.05,
  pulseSharpness: 1.15,
  pulseTone: 0.9,
  description: {
    fr: 'Flat-4 à collecteurs inégaux, rumble typique.',
    en: 'Flat-four with unequal headers, classic rumble.',
  },
});

export const BOXER6_ENGINE = makePreset({
  id: 'boxer6',
  label: 'Boxer 6 3.8L',
  layout: 'flat',
  cylinders: 6,
  displacementL: 3.8,
  firingOrder: '1-6-2-4-3-5',
  firingEvents: 6,
  banks: [0, 1, 0, 1, 0, 1],
  bankGains: [1, 0.9],
  bankDelays: [0, 0.0018],
  idle: 800,
  limiter: 7500,
  softLimiter: 7300,
  peakTorqueNm: 350,
  peakTorqueRpm: 5000,
  inertiaKgM2: 0.7,
  reactivity: 1.4,
  pulseSharpness: 1.05,
  pulseTone: 0.95,
  description: {
    fr: 'Flat-6 régulier, grave et résonant.',
    en: 'Even flat-six, deep and resonant.',
  },
});

export const ROTARY2_ENGINE = makePreset({
  id: 'rotary2',
  label: 'Rotary 2-rotor 1.3L',
  layout: 'rotary',
  cylinders: 2,
  displacementL: 1.3,
  firingOrder: '1-2',
  firingEvents: 4,
  banks: [0, 1, 0, 1],
  bankGains: [1, 0.84],
  bankDelays: [0, 0.0012],
  idle: 900,
  limiter: 7800,
  softLimiter: 7600,
  peakTorqueNm: 220,
  peakTorqueRpm: 5500,
  inertiaKgM2: 0.35,
  reactivity: 1.85,
  pulseSharpness: 0.52,
  pulseTone: 1.5,
  idleBrap: 0.96,
  brapRate: 0.36,
  rotorWhine: 0,
  description: {
    fr: 'Bi-rotor Wankel proche du pot : brap-pause rugueux et grave au ralenti, fréquence réglable.',
    en: 'Close-mic twin-rotor Wankel: rough deep brap-pause idle with adjustable cadence.',
  },
});

export const ENGINE_PRESETS: EnginePreset[] = [
  I3_ENGINE,
  I4_ENGINE,
  I5_ENGINE,
  I6_ENGINE,
  V6_60_ENGINE,
  V6_90_ODD_ENGINE,
  V8_CROSS_ENGINE,
  V8_FLAT_ENGINE,
  V10_ENGINE,
  V12_ENGINE,
  BOXER4_ENGINE,
  BOXER6_ENGINE,
  ROTARY2_ENGINE,
];

export function getEnginePreset(id: string): EnginePreset {
  return ENGINE_PRESETS.find((preset) => preset.id === id) ?? I4_ENGINE;
}

export function toDspConfig(
  preset: EnginePreset,
  exhaust: ExhaustDspConfig = preset.exhaust,
  induction: InductionDspConfig = NA_INDUCTION,
): DspConfig {
  return {
    cylinders: preset.cylinders,
    firingOffsets: [...preset.firingOffsets],
    banks: [...preset.banks],
    bankGains: [preset.bankGains[0], preset.bankGains[1]],
    bankDelays: [preset.bankDelays[0], preset.bankDelays[1]],
    pulseSharpness: preset.pulseSharpness,
    pulseTone: preset.pulseTone,
    idleBrap: preset.idleBrap,
    brapRate: preset.brapRate ?? 0.4,
    rotorWhine: preset.rotorWhine ?? 0,
    idle: preset.idle,
    limiter: preset.limiter,
    softLimiter: preset.softLimiter,
    exhaust: {
      lowpassHz: exhaust.lowpassHz,
      drive: exhaust.drive,
      bodyGainDb: exhaust.bodyGainDb,
      presenceGainDb: exhaust.presenceGainDb,
      primaryLength: exhaust.primaryLength,
      collector: exhaust.collector,
      xPipe: exhaust.xPipe,
      cat: exhaust.cat,
      resonator: exhaust.resonator,
      muffler: exhaust.muffler,
      induction: induction.induction,
      popAmount: exhaust.popAmount,
      turboWhistle: induction.turboWhistle,
      flutterAmount: induction.flutterAmount,
      flutterPitch: induction.flutterPitch,
      blowAmount: induction.blowAmount,
    },
  };
}
