export type Lang = 'fr' | 'en';

export const messages = {
  fr: {
    pageTitle: 'OS Engine Lab — Synthèse moteur procédurale',
    tagline: 'Synthèse multi-architectures',
    engine: 'Moteur',
    presetPill: '13 PRESETS',
    architecture: 'Architecture',
    displacement: 'Cylindrée',
    unitL: 'L',
    cylinders: 'Cylindres',
    cylindersUnit: 'cyl.',
    rotorsUnit: 'rotors',
    firingOrder: 'Ordre d’allumage',
    idle: 'Ralenti',
    unitRpm: 'tr/min',
    limiter: 'Rupteur',
    torque: 'Couple',
    torqueRpm: 'Régime couple',
    unitNm: 'N·m',
    layout: 'Disposition',
    layoutInline: 'En ligne',
    layoutV60: 'V 60°',
    layoutV90: 'V 90°',
    layoutFlat: 'Flat / Boxer',
    layoutRotary: 'Rotatif',
    exhaust: 'Échappement',
    exhaustStock: 'Stock',
    exhaustSport: 'Sport',
    exhaustCatBack: 'Cat-back',
    exhaustStraight: 'Ligne directe',
    exhaustRace: 'Course',
    induction: 'Turbo / induction',
    inductionNa: 'Atmosphérique',
    inductionTurbo: 'Turbo',
    inductionSupercharged: 'Compresseur',
    inductionBlowoff: 'Blow-off',
    rpmUnit: 'TR/MIN',
    gaugeUnit: '×1000 TR/MIN',
    gear: 'Rapport',
    speed: 'Vitesse',
    speedUnit: 'km/h',
    throttle: 'Papillon',
    state: 'État',
    stateOff: 'Arrêté',
    stateStarting: 'Démarrage…',
    stateRunning: 'En marche',
    stateStopping: 'Arrêt…',
    stateLimiter: 'Rupteur',
    limiterActive: 'RUPTEUR',
    holdThrottle: 'Maintenir pour accélérer',
    keyHint: 'Espace / W',
    holdBrake: 'Freiner',
    brakeHint: 'S / ↓',
    shiftDown: 'Rétrograder',
    shiftNeutral: 'Neutre',
    shiftUp: 'Monter un rapport',
    autoShift: 'Vitesses auto',
    startEngine: 'Démarrer le moteur',
    stopEngine: 'Couper le moteur',
    sound: 'Son',
    volume: 'Volume',
    brightness: 'Brillance',
    stututu: 'Stututu',
    stututuPitch: 'Pitch stututu',
    blow: 'Souffle',
    whistle: 'Sifflement',
    pops: 'Pops',
    aggressiveness: 'Agressivité',
    audioHint:
      "Synthèse par impulsions de combustion, filtres d'échappement et saturation. Aucun échantillon audio n'est chargé.",
    shortcutThrottle: 'Gaz',
    shortcutBrake: 'Frein',
    shortcutShift: 'Rapports',
    shortcutNeutral: 'Neutre',
    shortcutStop: 'Couper',
    footer: '100 % procédural · aucun sample',
    bootTitle: 'Configurez. Accélérez. Écoutez.',
    bootText:
      "Treize architectures synthétisées en temps réel, sans aucun sample. Maintenez l'accélérateur pour monter au rupteur.",
    bootCta: 'Démarrer le moteur',
    bootHint: 'Casque recommandé · Le son démarre après un clic',
    bootLoading: "Initialisation de l'audio…",
    bootError:
      "Impossible de démarrer l'audio. Réessayez avec Chrome, Edge ou Firefox.",
    rpmAria: 'Compte-tours : {rpm} tours par minute',
  },
  en: {
    pageTitle: 'OS Engine Lab — Procedural engine synthesis',
    tagline: 'Multi-engine synthesis',
    engine: 'Engine',
    presetPill: '13 PRESETS',
    architecture: 'Architecture',
    displacement: 'Displacement',
    unitL: 'L',
    cylinders: 'Cylinders',
    cylindersUnit: 'cyl.',
    rotorsUnit: 'rotors',
    firingOrder: 'Firing order',
    idle: 'Idle',
    unitRpm: 'rpm',
    limiter: 'Limiter',
    torque: 'Torque',
    torqueRpm: 'Torque rpm',
    unitNm: 'N·m',
    layout: 'Layout',
    layoutInline: 'Inline',
    layoutV60: '60° V',
    layoutV90: '90° V',
    layoutFlat: 'Flat / Boxer',
    layoutRotary: 'Rotary',
    exhaust: 'Exhaust',
    exhaustStock: 'Stock',
    exhaustSport: 'Sport',
    exhaustCatBack: 'Cat-back',
    exhaustStraight: 'Straight pipe',
    exhaustRace: 'Race',
    induction: 'Turbo / induction',
    inductionNa: 'Naturally aspirated',
    inductionTurbo: 'Turbo',
    inductionSupercharged: 'Supercharger',
    inductionBlowoff: 'Blow-off',
    rpmUnit: 'RPM',
    gaugeUnit: '×1000 RPM',
    gear: 'Gear',
    speed: 'Speed',
    speedUnit: 'km/h',
    throttle: 'Throttle',
    state: 'State',
    stateOff: 'Off',
    stateStarting: 'Starting…',
    stateRunning: 'Running',
    stateStopping: 'Stopping…',
    stateLimiter: 'Limiter',
    limiterActive: 'LIMITER',
    holdThrottle: 'Hold to rev',
    keyHint: 'Space / W',
    holdBrake: 'Brake',
    brakeHint: 'S / ↓',
    shiftDown: 'Shift down',
    shiftNeutral: 'Neutral',
    shiftUp: 'Shift up',
    autoShift: 'Auto shift',
    startEngine: 'Start the engine',
    stopEngine: 'Stop the engine',
    sound: 'Sound',
    volume: 'Volume',
    brightness: 'Brightness',
    stututu: 'Stututu',
    stututuPitch: 'Stututu pitch',
    blow: 'Whoosh',
    whistle: 'Whistle',
    pops: 'Pops',
    aggressiveness: 'Aggressiveness',
    audioHint:
      'Combustion pulses, exhaust filters and saturation. No audio samples are loaded.',
    shortcutThrottle: 'Throttle',
    shortcutBrake: 'Brake',
    shortcutShift: 'Gears',
    shortcutNeutral: 'Neutral',
    shortcutStop: 'Stop',
    footer: '100% procedural · zero samples',
    bootTitle: 'Tune. Rev. Listen.',
    bootText:
      'Thirteen architectures synthesized in real time, with zero samples. Hold the throttle to hit the limiter.',
    bootCta: 'Start the engine',
    bootHint: 'Headphones recommended · Audio starts after a click',
    bootLoading: 'Initializing audio…',
    bootError: 'Audio could not start. Try Chrome, Edge or Firefox.',
    rpmAria: 'Tachometer: {rpm} revolutions per minute',
  },
} as const;

export type MessageKey = keyof typeof messages.fr;

const numberFormatters: Record<Lang, Intl.NumberFormat> = {
  fr: new Intl.NumberFormat('fr-FR'),
  en: new Intl.NumberFormat('en-US'),
};

const decimalFormatters: Record<Lang, Intl.NumberFormat> = {
  fr: new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }),
  en: new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }),
};

export function translate(
  lang: Lang,
  key: MessageKey,
  vars?: Record<string, string | number>,
): string {
  let value: string = messages[lang][key] ?? messages.fr[key] ?? key;

  if (vars) {
    for (const [name, replacement] of Object.entries(vars)) {
      value = value.replaceAll(`{${name}}`, String(replacement));
    }
  }

  return value;
}

export function formatNumber(value: number, lang: Lang): string {
  return numberFormatters[lang].format(Math.round(value));
}

export function formatDecimal(value: number, lang: Lang): string {
  return decimalFormatters[lang].format(value);
}

export function isLang(value: string | null): value is Lang {
  return value === 'fr' || value === 'en';
}
