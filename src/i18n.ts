export type Lang = 'fr' | 'en';

export const messages = {
  fr: {
    pageTitle: 'OS Engine Lab — Synthèse moteur procédurale',
    tagline: 'Synthèse moteur procédurale',
    engine: 'Moteur',
    protoPill: 'PROTO I4',
    architecture: 'Architecture',
    archI4: 'I4 — 2.0L',
    archI6: 'I6 — bientôt',
    archV8: 'V8 — bientôt',
    archV12: 'V12 — bientôt',
    archRotary: 'Rotatif — bientôt',
    displacement: 'Cylindrée',
    unitL: 'L',
    idle: 'Ralenti',
    unitRpm: 'tr/min',
    limiter: 'Rupteur',
    layout: 'Disposition',
    layoutInline: 'En ligne',
    exhaust: 'Échappement',
    exhaustStock: 'Stock',
    exhaustSport: 'Sport — bientôt',
    exhaustStraight: 'Ligne directe — bientôt',
    protoNote:
      "Le prototype couvre l'I4. Les architectures I6, V8, V12 et rotatif arrivent aux prochaines étapes.",
    rpmUnit: 'TR/MIN',
    gaugeUnit: '×1000 TR/MIN',
    gear: 'Rapport',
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
    startEngine: 'Démarrer le moteur',
    stopEngine: 'Couper le moteur',
    sound: 'Son',
    volume: 'Volume',
    brightness: 'Brillance',
    audioHint:
      "Synthèse par impulsions de combustion, filtres d'échappement et saturation. Aucun échantillon audio n'est chargé.",
    shortcutThrottle: 'Gaz',
    shortcutStop: 'Couper',
    footer: '100 % procédural · aucun sample',
    bootTitle: 'Configurez. Accélérez. Écoutez.',
    bootText:
      "Un quatre-cylindres synthétisé en temps réel, sans aucun sample. Maintenez l'accélérateur pour monter au rupteur.",
    bootCta: 'Démarrer le moteur',
    bootHint: 'Casque recommandé · Le son démarre après un clic',
    bootLoading: "Initialisation de l'audio…",
    bootError:
      "Impossible de démarrer l'audio. Réessayez avec Chrome, Edge ou Firefox.",
    rpmAria: 'Compte-tours : {rpm} tours par minute',
  },
  en: {
    pageTitle: 'OS Engine Lab — Procedural engine synthesis',
    tagline: 'Procedural engine synthesis',
    engine: 'Engine',
    protoPill: 'I4 PROTOTYPE',
    architecture: 'Architecture',
    archI4: 'I4 — 2.0L',
    archI6: 'I6 — coming soon',
    archV8: 'V8 — coming soon',
    archV12: 'V12 — coming soon',
    archRotary: 'Rotary — coming soon',
    displacement: 'Displacement',
    unitL: 'L',
    idle: 'Idle',
    unitRpm: 'rpm',
    limiter: 'Limiter',
    layout: 'Layout',
    layoutInline: 'Inline',
    exhaust: 'Exhaust',
    exhaustStock: 'Stock',
    exhaustSport: 'Sport — coming soon',
    exhaustStraight: 'Straight pipe — coming soon',
    protoNote:
      'This prototype covers the I4. I6, V8, V12 and rotary layouts arrive in the next steps.',
    rpmUnit: 'RPM',
    gaugeUnit: '×1000 RPM',
    gear: 'Gear',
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
    startEngine: 'Start the engine',
    stopEngine: 'Stop the engine',
    sound: 'Sound',
    volume: 'Volume',
    brightness: 'Brightness',
    audioHint:
      'Combustion pulses, exhaust filters and saturation. No audio samples are loaded.',
    shortcutThrottle: 'Throttle',
    shortcutStop: 'Stop',
    footer: '100% procedural · zero samples',
    bootTitle: 'Tune. Rev. Listen.',
    bootText:
      'A four-cylinder engine synthesized in real time, with zero samples. Hold the throttle to hit the limiter.',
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

export function isLang(value: string | null): value is Lang {
  return value === 'fr' || value === 'en';
}
