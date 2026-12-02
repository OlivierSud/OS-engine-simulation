import './styles.css';
import { EngineAudio } from './audio/EngineAudio';
import {
  ENGINE_PRESETS,
  EXHAUST_PRESETS,
  getEnginePreset,
  getExhaustPreset,
  getInductionPreset,
  I4_ENGINE,
  INDUCTION_PRESETS,
  toDspConfig,
  type EngineLayout,
  type EnginePreset,
  type ExhaustDspConfig,
  type ExhaustId,
  type InductionDspConfig,
  type InductionId,
} from './config/engines';
import {
  formatDecimal,
  formatNumber,
  isLang,
  messages,
  translate,
  type Lang,
  type MessageKey,
} from './i18n';
import {
  buildProfileFilename,
  buildVehicleProfile,
  serializeVehicleProfile,
} from './export/JsonExporter';
import { LoopPreview } from './export/LoopPreview';
import { renderEngineLoop, type RenderedLoop } from './export/LoopRenderer';
import { buildExportBasename, computeLoopSpec } from './export/loopMath';
import { encodeMp3 } from './export/Mp3Writer';
import { encodeWav } from './export/WavWriter';
import { EnginePhysics } from './physics/EnginePhysics';
import { buildGauge, updateGauge } from './ui/gauge';
import { drawWaveform } from './ui/waveform';

const STORAGE_LANG = 'os-engine:lang';
const STORAGE_VOLUME = 'os-engine:volume';
const STORAGE_BRIGHTNESS = 'os-engine:brightness';
const STORAGE_TUNING = 'os-engine:tuning';
const STORAGE_AUTO_SHIFT = 'os-engine:auto-shift';

type RunState = 'off' | 'starting' | 'running' | 'stopping';
type ExhaustTuning = { drive: number; popAmount: number };
type InductionTuning = {
  turboWhistle: number;
  flutterAmount: number;
  flutterPitch: number;
  blowAmount: number;
};

function byId<T extends Element = HTMLElement>(id: string): T {
  const element = document.getElementById(id);

  if (!element) {
    throw new Error(`Missing element #${id}`);
  }

  return element as unknown as T;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* Storage can be unavailable in private mode. */
  }
}

function readStoredNumber(key: string, fallback: number): number {
  const raw = storageGet(key);
  const parsed = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(parsed) ? clamp(parsed, 0, 100) : fallback;
}

function readTunedNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? clamp(parsed, min, max) : fallback;
}

const boot = byId<HTMLDivElement>('boot');
const bootStart = byId<HTMLButtonElement>('boot-start');
const bootError = byId<HTMLParagraphElement>('boot-error');
const gauge = byId<SVGSVGElement>('gauge');
const rpmValue = byId<HTMLSpanElement>('rpm-value');
const gearValue = byId<HTMLElement>('gear-value');
const speedValue = byId<HTMLElement>('speed-value');
const throttleValue = byId<HTMLElement>('throttle-value');
const throttleFill = byId<HTMLElement>('throttle-fill');
const stateValue = byId<HTMLSpanElement>('state-value');
const statusDot = byId<HTMLSpanElement>('status-dot');
const limiterBadge = byId<HTMLSpanElement>('limiter-badge');
const power = byId<HTMLButtonElement>('power');
const throttlePad = byId<HTMLButtonElement>('throttle-pad');
const brakePad = byId<HTMLButtonElement>('brake-pad');
const gearDown = byId<HTMLButtonElement>('gear-down');
const gearNeutral = byId<HTMLButtonElement>('gear-neutral');
const gearUp = byId<HTMLButtonElement>('gear-up');
const autoShiftInput = byId<HTMLInputElement>('auto-shift');
const volume = byId<HTMLInputElement>('volume');
const brightness = byId<HTMLInputElement>('brightness');
const volumeOut = byId<HTMLOutputElement>('volume-out');
const brightnessOut = byId<HTMLOutputElement>('brightness-out');
const architecture = byId<HTMLSelectElement>('architecture');
const exhaust = byId<HTMLSelectElement>('exhaust');
const induction = byId<HTMLSelectElement>('induction');
const aggressiveness = byId<HTMLInputElement>('aggressiveness');
const pops = byId<HTMLInputElement>('pops');
const stututu = byId<HTMLInputElement>('stututu');
const stututuPitch = byId<HTMLInputElement>('stututuPitch');
const whistle = byId<HTMLInputElement>('whistle');
const blow = byId<HTMLInputElement>('blow');
const brapRateField = byId<HTMLLabelElement>('brap-rate-field');
const brapRateInput = byId<HTMLInputElement>('brapRate');
const aggressivenessOut = byId<HTMLOutputElement>('aggressiveness-out');
const popsOut = byId<HTMLOutputElement>('pops-out');
const stututuOut = byId<HTMLOutputElement>('stututu-out');
const stututuPitchOut = byId<HTMLOutputElement>('stututuPitch-out');
const whistleOut = byId<HTMLOutputElement>('whistle-out');
const blowOut = byId<HTMLOutputElement>('blow-out');
const brapRateOut = byId<HTMLOutputElement>('brapRate-out');
const specGrid = byId<HTMLDivElement>('spec-grid');
const engineDescription = byId<HTMLParagraphElement>('engine-description');
const exportRpmInput = byId<HTMLInputElement>('export-rpm');
const exportIdleBtn = byId<HTMLButtonElement>('export-idle-btn');
const exportThrottleInput = byId<HTMLInputElement>('export-throttle');
const exportCyclesSelect = byId<HTMLSelectElement>('export-cycles');
const exportRateSelect = byId<HTMLSelectElement>('export-rate');
const exportBitsSelect = byId<HTMLSelectElement>('export-bits');
const exportChannelsSelect = byId<HTMLSelectElement>('export-channels');
const exportFadeInput = byId<HTMLInputElement>('export-fade');
const exportNormalizeInput = byId<HTMLInputElement>('export-normalize');
const exportSmplInput = byId<HTMLInputElement>('export-smpl');
const exportDurationVal = byId<HTMLElement>('export-duration-val');
const exportSamplesVal = byId<HTMLElement>('export-samples-val');
const exportEffRpmVal = byId<HTMLElement>('export-eff-rpm-val');
const exportLevelsVal = byId<HTMLElement>('export-levels-val');
const exportWaveform = byId<HTMLCanvasElement>('export-waveform');
const exportWaveformHint = byId<HTMLParagraphElement>('export-waveform-hint');
const exportGenerateBtn = byId<HTMLButtonElement>('export-generate');
const exportPreviewBtn = byId<HTMLButtonElement>('export-preview');
const exportWavBtn = byId<HTMLButtonElement>('export-wav');
const exportMp3Btn = byId<HTMLButtonElement>('export-mp3');
const exportJsonBtn = byId<HTMLButtonElement>('export-json');
const exportStatus = byId<HTMLParagraphElement>('export-status');
const langButtons = document.querySelectorAll<HTMLButtonElement>('[data-lang]');

let currentPreset = I4_ENGINE;
let currentExhaustId: ExhaustId = currentPreset.exhaust.id;
let currentInductionId: InductionId = 'na';
const exhaustTuning = new Map<ExhaustId, ExhaustTuning>();
const inductionTuning = new Map<InductionId, InductionTuning>();
let rotaryBrapRate = 0.36;
const physics = new EnginePhysics(currentPreset);
const audio = new EngineAudio();
const loopPreview = new LoopPreview();

let renderedLoop: RenderedLoop | null = null;
let exportRendering = false;
let exportOutdated = false;
let exportRpmCustom = false;
let exportThrottleCustom = false;
let lastPreviewTurn = -1;

const storedLang = storageGet(STORAGE_LANG);
let lang: Lang = isLang(storedLang) ? storedLang : 'fr';
let baseVolume = readStoredNumber(STORAGE_VOLUME, 70) / 100;
let brightnessValue = readStoredNumber(STORAGE_BRIGHTNESS, 50) / 100;
let displayRpm = 0;
let lastTime = performance.now();
let audioStarting = false;
let bootFailed = false;
let lastState: RunState | '' = '';
let lastLimiter = false;
let lastRpmText = '';
let lastSpeedText = '';
let lastThrottleText = '';

function t(key: MessageKey, vars?: Record<string, string | number>): string {
  return translate(lang, key, vars);
}

function loadTuning(): void {
  const raw = storageGet(STORAGE_TUNING);

  if (!raw) {
    return;
  }

  try {
    const parsed = JSON.parse(raw) as {
      exhaust?: Record<string, Partial<ExhaustTuning>>;
      induction?: Record<string, Partial<InductionTuning>>;
      brapRate?: number;
    };

    if (typeof parsed.brapRate === 'number') {
      rotaryBrapRate = readTunedNumber(parsed.brapRate, 0.36, 0, 1);
    }

    for (const preset of EXHAUST_PRESETS) {
      const entry = parsed.exhaust?.[preset.id];

      if (!entry) {
        continue;
      }

      exhaustTuning.set(preset.id, {
        drive: readTunedNumber(entry.drive, preset.drive, 1, 3),
        popAmount: readTunedNumber(entry.popAmount, preset.popAmount, 0, 1),
      });
    }

    for (const preset of INDUCTION_PRESETS) {
      const entry = parsed.induction?.[preset.id];

      if (!entry) {
        continue;
      }

      inductionTuning.set(preset.id, {
        turboWhistle: readTunedNumber(
          entry.turboWhistle,
          preset.turboWhistle,
          0,
          1,
        ),
        flutterAmount: readTunedNumber(
          entry.flutterAmount,
          preset.flutterAmount,
          0,
          1,
        ),
        flutterPitch: readTunedNumber(
          entry.flutterPitch,
          preset.flutterPitch,
          0,
          1,
        ),
        blowAmount: readTunedNumber(
          entry.blowAmount,
          preset.blowAmount,
          0,
          1,
        ),
      });
    }
  } catch {
    /* Ignore corrupt tuning data. */
  }
}

function persistTuning(): void {
  storageSet(
    STORAGE_TUNING,
    JSON.stringify({
      exhaust: Object.fromEntries(exhaustTuning),
      induction: Object.fromEntries(inductionTuning),
      brapRate: rotaryBrapRate,
    }),
  );
}

function getTunedExhaust(id: ExhaustId): ExhaustDspConfig {
  const preset = getExhaustPreset(id);
  const tuning = exhaustTuning.get(preset.id);

  return tuning
    ? { ...preset, drive: tuning.drive, popAmount: tuning.popAmount }
    : preset;
}

function getTunedInduction(id: InductionId): InductionDspConfig {
  const preset = getInductionPreset(id);
  const tuning = inductionTuning.get(preset.id);

  return tuning
    ? {
        ...preset,
        turboWhistle: tuning.turboWhistle,
        flutterAmount: tuning.flutterAmount,
        flutterPitch: tuning.flutterPitch,
        blowAmount: tuning.blowAmount,
      }
    : preset;
}

function buildDspConfig() {
  return toDspConfig(
    currentPreset.idleBrap > 0
      ? { ...currentPreset, brapRate: rotaryBrapRate }
      : currentPreset,
    getTunedExhaust(currentExhaustId),
    getTunedInduction(currentInductionId),
  );
}

function formatBrapHz(normalized: number): string {
  const hz = 2 + 7 * clamp(normalized, 0, 1);
  return `${hz.toFixed(1)} Hz`;
}

function syncTuningControls(): void {
  const exhaustConfig = getTunedExhaust(currentExhaustId);
  const inductionConfig = getTunedInduction(currentInductionId);
  const isRotary = currentPreset.idleBrap > 0;

  aggressiveness.value = String(
    Math.round(clamp((exhaustConfig.drive - 1) / 2, 0, 1) * 100),
  );
  pops.value = String(Math.round(clamp(exhaustConfig.popAmount, 0, 1) * 100));
  stututu.value = String(
    Math.round(clamp(inductionConfig.flutterAmount, 0, 1) * 100),
  );
  stututuPitch.value = String(
    Math.round(clamp(inductionConfig.flutterPitch, 0, 1) * 100),
  );
  whistle.value = String(
    Math.round(clamp(inductionConfig.turboWhistle, 0, 1) * 100),
  );
  blow.value = String(
    Math.round(clamp(inductionConfig.blowAmount, 0, 1) * 100),
  );
  brapRateInput.value = String(Math.round(clamp(rotaryBrapRate, 0, 1) * 100));
  aggressivenessOut.textContent = `${aggressiveness.value}%`;
  popsOut.textContent = `${pops.value}%`;
  stututuOut.textContent = `${stututu.value}%`;
  stututuPitchOut.textContent = `${stututuPitch.value}%`;
  whistleOut.textContent = `${whistle.value}%`;
  blowOut.textContent = `${blow.value}%`;
  brapRateOut.textContent = formatBrapHz(rotaryBrapRate);
  brapRateField.hidden = !isRotary;
  brapRateInput.disabled = !isRotary;
  stututu.disabled = inductionConfig.induction !== 'turbo';
  stututuPitch.disabled = inductionConfig.induction !== 'turbo';
  whistle.disabled = inductionConfig.induction === 'na';
  blow.disabled = inductionConfig.induction === 'na';
}

function syncTuning(): void {
  const drive = 1 + (Number(aggressiveness.value) / 100) * 2;
  const popAmount = Number(pops.value) / 100;
  const flutterAmount = Number(stututu.value) / 100;
  const flutterPitch = Number(stututuPitch.value) / 100;
  const turboWhistle = Number(whistle.value) / 100;
  const blowAmount = Number(blow.value) / 100;
  if (currentPreset.idleBrap > 0) {
    rotaryBrapRate = clamp(Number(brapRateInput.value) / 100, 0, 1);
  }

  exhaustTuning.set(currentExhaustId, { drive, popAmount });
  inductionTuning.set(currentInductionId, {
    turboWhistle,
    flutterAmount,
    flutterPitch,
    blowAmount,
  });
  persistTuning();
  aggressivenessOut.textContent = `${aggressiveness.value}%`;
  popsOut.textContent = `${pops.value}%`;
  stututuOut.textContent = `${stututu.value}%`;
  stututuPitchOut.textContent = `${stututuPitch.value}%`;
  whistleOut.textContent = `${whistle.value}%`;
  blowOut.textContent = `${blow.value}%`;
  brapRateOut.textContent = formatBrapHz(rotaryBrapRate);

  if (audio.initialized) {
    audio.setConfig(buildDspConfig());
  }

  markExportOutdated();
}

function layoutKey(layout: EngineLayout): MessageKey {
  switch (layout) {
    case 'v60':
      return 'layoutV60';
    case 'v90':
      return 'layoutV90';
    case 'flat':
      return 'layoutFlat';
    case 'rotary':
      return 'layoutRotary';
    default:
      return 'layoutInline';
  }
}

function renderArchitectureOptions(): void {
  architecture.innerHTML = ENGINE_PRESETS.map(
    (preset) => `<option value="${preset.id}">${preset.label}</option>`,
  ).join('');
  architecture.value = currentPreset.id;
}

function renderSpecs(): void {
  const cylinderUnit =
    currentPreset.layout === 'rotary' ? t('rotorsUnit') : t('cylindersUnit');
  const cells: Array<[string, string]> = [
    [
      t('displacement'),
      `${formatDecimal(currentPreset.displacementL, lang)} <small>${t('unitL')}</small>`,
    ],
    [t('cylinders'), `${currentPreset.cylinders} <small>${cylinderUnit}</small>`],
    [
      t('idle'),
      `${formatNumber(currentPreset.idle, lang)} <small>${t('unitRpm')}</small>`,
    ],
    [
      t('limiter'),
      `${formatNumber(currentPreset.limiter, lang)} <small>${t('unitRpm')}</small>`,
    ],
    [t('layout'), t(layoutKey(currentPreset.layout))],
    [t('firingOrder'), currentPreset.firingOrder],
    [
      t('torque'),
      `${formatNumber(currentPreset.peakTorqueNm, lang)} <small>${t('unitNm')}</small>`,
    ],
    [
      t('torqueRpm'),
      `${formatNumber(currentPreset.peakTorqueRpm, lang)} <small>${t('unitRpm')}</small>`,
    ],
  ];

  specGrid.innerHTML = cells
    .map(
      ([label, value]) =>
        `<div class="spec"><span>${label}</span><strong>${value}</strong></div>`,
    )
    .join('');
  engineDescription.textContent = [
    currentPreset.description[lang],
    getTunedExhaust(currentExhaustId).description[lang],
    getTunedInduction(currentInductionId).description[lang],
  ].join(' ');
}

function syncGaugeUnit(): void {
  const gaugeUnit = document.getElementById('gauge-unit');

  if (gaugeUnit) {
    gaugeUnit.textContent = t('gaugeUnit');
  }
}

function applyPreset(preset: EnginePreset): void {
  currentPreset = preset;
  architecture.value = preset.id;
  exhaust.value = currentExhaustId;
  induction.value = currentInductionId;
  physics.setSpec(preset);

  if (audio.initialized) {
    audio.setConfig(buildDspConfig());
  }

  buildGauge(gauge, preset.limiter);
  syncGaugeUnit();
  updateGauge(gauge, displayRpm);
  renderSpecs();
  syncTuningControls();
  if (!exportRpmCustom) {
    exportRpmInput.value = String(preset.idle);
    if (!exportThrottleCustom) {
      exportThrottleInput.value = '0';
    }
  }
  markExportOutdated();
  updateExportUi();
  updateUi(true);
}

function applyExhaust(exhaustId: string): void {
  currentExhaustId = getExhaustPreset(exhaustId).id;
  exhaust.value = currentExhaustId;

  if (audio.initialized) {
    audio.setConfig(buildDspConfig());
  }

  renderSpecs();
  syncTuningControls();
  markExportOutdated();
  updateUi(true);
}

function applyInduction(inductionId: string): void {
  currentInductionId = getInductionPreset(inductionId).id;
  induction.value = currentInductionId;

  if (audio.initialized) {
    audio.setConfig(buildDspConfig());
  }

  renderSpecs();
  syncTuningControls();
  markExportOutdated();
  updateUi(true);
}

function getState(): RunState {
  if (physics.starting) {
    return 'starting';
  }

  if (physics.running) {
    return 'running';
  }

  if (physics.rpm > 40) {
    return 'stopping';
  }

  return 'off';
}

const activeThrottlePointers = new Set<number>();
const activeBrakePointers = new Set<number>();
const heldThrottleKeys = new Set<string>();
const heldBrakeKeys = new Set<string>();

function syncThrottleInput(): void {
  const held =
    physics.running &&
    (activeThrottlePointers.size > 0 || heldThrottleKeys.size > 0);
  physics.setThrottle(held ? 1 : 0);
  throttlePad.classList.toggle('is-active', held);
}

function syncBrakeInput(): void {
  const canBrake = physics.running || physics.speedKmh >= 0.5;
  const held =
    canBrake && (activeBrakePointers.size > 0 || heldBrakeKeys.size > 0);
  physics.setBrake(held ? 1 : 0);
  brakePad.classList.toggle('is-active', held);
}

function releasePedals(): void {
  activeThrottlePointers.clear();
  activeBrakePointers.clear();
  heldThrottleKeys.clear();
  heldBrakeKeys.clear();
  syncThrottleInput();
  syncBrakeInput();
}

function shiftUp(): void {
  if (physics.shiftUp()) {
    updateUi(true);
  }
}

function shiftDown(): void {
  if (physics.shiftDown()) {
    updateUi(true);
  }
}

function setNeutral(): void {
  if (physics.setNeutral()) {
    updateUi(true);
  }
}

function applyLanguage(next: Lang): void {
  lang = next;
  storageSet(STORAGE_LANG, next);
  document.documentElement.lang = next;
  document.title = t('pageTitle');

  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((element) => {
    const key = element.dataset.i18n as MessageKey | undefined;

    if (key && key in messages[next]) {
      element.textContent = t(key);
    }
  });

  document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((element) => {
    const key = element.dataset.i18nAria as MessageKey | undefined;

    if (key && key in messages[next]) {
      element.setAttribute('aria-label', t(key));
    }
  });

  document.querySelectorAll<HTMLElement>('[data-number]').forEach((element) => {
    const value = Number(element.dataset.number);

    if (Number.isFinite(value)) {
      element.textContent = formatNumber(value, next);
    }
  });

  syncGaugeUnit();
  renderSpecs();

  langButtons.forEach((button) => {
    const active = button.dataset.lang === next;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });

  if (bootFailed) {
    bootError.textContent = t('bootError');
  }

  updateExportUi();
  updateUi(true);
}

function updateUi(force = false): void {
  const state = getState();
  const limiter = physics.limiterActive;
  const rpmText = formatNumber(displayRpm, lang);
  const speedText = `${formatNumber(physics.speedKmh, lang)} ${t('speedUnit')}`;
  const throttleText = `${Math.round(physics.throttle * 100)}%`;

  if (force || rpmText !== lastRpmText) {
    rpmValue.textContent = rpmText;
    gauge.setAttribute('aria-label', t('rpmAria', { rpm: Math.round(displayRpm) }));
    lastRpmText = rpmText;
  }

  if (force || speedText !== lastSpeedText) {
    speedValue.textContent = speedText;
    lastSpeedText = speedText;
  }

  if (force || throttleText !== lastThrottleText) {
    throttleValue.textContent = throttleText;
    lastThrottleText = throttleText;
  }

  throttleFill.style.width = `${clamp(physics.throttle * 100, 0, 100)}%`;

  if (force || state !== lastState || limiter !== lastLimiter) {
    const stateKey: MessageKey =
      state === 'starting'
        ? 'stateStarting'
        : state === 'stopping'
          ? 'stateStopping'
          : state === 'running'
            ? limiter
              ? 'stateLimiter'
              : 'stateRunning'
            : 'stateOff';

    stateValue.textContent = t(stateKey);
    stateValue.dataset.state = limiter ? 'limiter' : state;
    statusDot.className = `status-dot is-${limiter ? 'limiter' : state}`;
    limiterBadge.hidden = !limiter;
    document.body.dataset.state = limiter ? 'limiter' : state;
    lastState = state;
    lastLimiter = limiter;
  }

  const gearText = physics.gearLabel;

  if (gearValue.textContent !== gearText) {
    gearValue.textContent = gearText;
  }

  gearDown.disabled = physics.gear <= 0;
  gearNeutral.disabled = physics.gear === 0;
  gearNeutral.classList.toggle('is-active', physics.gear === 0);
  gearUp.disabled = physics.gear >= physics.drivetrain.maxGear;

  if (autoShiftInput.checked !== physics.autoShift) {
    autoShiftInput.checked = physics.autoShift;
    storageSet(STORAGE_AUTO_SHIFT, physics.autoShift ? '1' : '0');
  }

  const powerLabel = physics.running ? t('stopEngine') : t('startEngine');

  if (power.textContent !== powerLabel) {
    power.textContent = powerLabel;
  }

  power.disabled = audioStarting;
  throttlePad.disabled = !physics.running;
  brakePad.disabled = !physics.running && physics.speedKmh < 0.5;
}

function stopEngine(): void {
  releasePedals();
  physics.stop();
  updateUi(true);
}

async function startEngine(): Promise<void> {
  if (physics.running) {
    return;
  }

  stopLoopPreview();
  await audio.resume();
  physics.start();
  audio.setRpm(physics.rpm);
  audio.setThrottle(0);
  updateUi(true);
}

async function onBootStart(): Promise<void> {
  if (audioStarting) {
    return;
  }

  stopLoopPreview();

  audioStarting = true;
  bootStart.disabled = true;
  bootStart.textContent = t('bootLoading');
  bootError.hidden = true;

  try {
    await audio.init(buildDspConfig());
    audio.setBrightness(brightnessValue);
    await audio.resume();

    physics.start();
    audio.setRpm(physics.rpm);
    audio.setThrottle(0);
    audio.setVolume(0);
    bootFailed = false;

    boot.classList.add('is-hidden');
    boot.setAttribute('aria-hidden', 'true');
    bootStart.blur();
    updateUi(true);
  } catch (error) {
    console.error('[OS Engine Lab] audio initialisation failed', error);
    bootFailed = true;
    bootError.textContent = t('bootError');
    bootError.hidden = false;
    bootStart.disabled = false;
    bootStart.textContent = t('bootCta');
  } finally {
    audioStarting = false;

    if (!boot.classList.contains('is-hidden')) {
      bootStart.disabled = false;

      if (bootStart.textContent === t('bootLoading')) {
        bootStart.textContent = t('bootCta');
      }
    }
  }
}

async function onPower(): Promise<void> {
  if (!audio.initialized) {
    await onBootStart();
    return;
  }

  if (physics.running) {
    stopEngine();
    return;
  }

  await startEngine();
}

function tick(dt: number): void {
  physics.update(dt);

  if (audio.initialized) {
    const fade = smoothstep(70, 480, physics.rpm);
    audio.setRpm(physics.rpm);
    audio.setThrottle(physics.throttle);
    audio.setVolume(baseVolume * fade);
  }

  // The physics integration is already smooth. Do not add a second low-pass
  // filter here: it was delaying the needle by roughly 80 ms after every input.
  displayRpm = physics.rpm;
  updateGauge(gauge, displayRpm);
  updatePreviewTurn();
  updateUi();
}

function frame(now: number): void {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  tick(dt);
  requestAnimationFrame(frame);
}

function syncVolume(): void {
  baseVolume = Number(volume.value) / 100;
  volumeOut.textContent = `${Math.round(baseVolume * 100)}%`;
  loopPreview.setVolume(baseVolume);
  storageSet(STORAGE_VOLUME, volume.value);
}

function syncBrightness(): void {
  brightnessValue = Number(brightness.value) / 100;
  brightnessOut.textContent = `${Math.round(brightnessValue * 100)}%`;
  audio.setBrightness(brightnessValue);
  markExportOutdated();
  storageSet(STORAGE_BRIGHTNESS, brightness.value);
}

function readExportOptions(): {
  rpm: number;
  throttle: number;
  cycles: number;
  sampleRate: 44100 | 48000;
  bitDepth: 16 | 24;
  channels: 1 | 2;
  fadeMs: number;
  normalize: boolean;
  includeLoopMetadata: boolean;
} {
  const rpm = clamp(
    Number(exportRpmInput.value) || currentPreset.idle,
    300,
    currentPreset.limiter,
  );
  const rawThrottle = Number(exportThrottleInput.value);
  const throttle = Number.isFinite(rawThrottle)
    ? clamp(rawThrottle, 0, 100) / 100
    : 0;
  const cycles = clamp(Number(exportCyclesSelect.value) || 16, 4, 32);
  const sampleRate = Number(exportRateSelect.value) === 44100 ? 44100 : 48000;
  const bitDepth = Number(exportBitsSelect.value) === 24 ? 24 : 16;
  const channels = Number(exportChannelsSelect.value) === 1 ? 1 : 2;
  const rawFade = Number(exportFadeInput.value);
  const fadeMs = Number.isFinite(rawFade) ? clamp(rawFade, 0, 120) : 45;

  return {
    rpm,
    throttle,
    cycles,
    sampleRate,
    bitDepth,
    channels,
    fadeMs,
    normalize: exportNormalizeInput.checked,
    includeLoopMetadata: exportSmplInput.checked,
  };
}

function markExportOutdated(): void {
  if (renderedLoop) {
    exportOutdated = true;
    updateExportUi();
  }
}

function stopLoopPreview(): void {
  if (!loopPreview.isPlaying) {
    return;
  }

  loopPreview.stop();
  lastPreviewTurn = -1;
  updateExportUi();
}

function updatePreviewTurn(): void {
  if (!loopPreview.isPlaying) {
    return;
  }

  const turn = loopPreview.currentLoopNumber;
  if (turn !== lastPreviewTurn) {
    lastPreviewTurn = turn;
    exportPreviewBtn.textContent = t('exportPreviewStop', { turn });
  }
}

function updateExportUi(): void {
  const opts = readExportOptions();
  const previewSpec = computeLoopSpec(
    opts.rpm,
    opts.cycles,
    opts.sampleRate,
    opts.fadeMs,
  );

  const activeSpec = renderedLoop && !exportOutdated ? renderedLoop.spec : previewSpec;
  exportDurationVal.textContent = `${activeSpec.durationSeconds.toFixed(3)} s`;
  exportSamplesVal.textContent = formatNumber(activeSpec.sampleCount, lang);
  exportEffRpmVal.textContent = activeSpec.effectiveRpm.toFixed(2);

  if (renderedLoop) {
    exportLevelsVal.textContent = `${renderedLoop.peakDbfs.toFixed(1)} / ${renderedLoop.dcDbfs.toFixed(0)} dB`;
    exportWaveformHint.hidden = true;
    drawWaveform(exportWaveform, renderedLoop.channels);
  } else {
    exportLevelsVal.textContent = '—';
    exportWaveformHint.hidden = false;
    drawWaveform(exportWaveform, null);
  }

  exportGenerateBtn.disabled = exportRendering;
  exportGenerateBtn.textContent = exportRendering
    ? t('exportGenerating')
    : t('exportGenerate');

  const hasLoop = renderedLoop !== null && !exportRendering;
  exportPreviewBtn.disabled = !hasLoop;
  exportWavBtn.disabled = !hasLoop;
  exportMp3Btn.disabled = !hasLoop;
  exportJsonBtn.disabled = exportRendering;

  exportPreviewBtn.classList.toggle('is-active', loopPreview.isPlaying);
  if (loopPreview.isPlaying) {
    const turn = Math.max(1, loopPreview.currentLoopNumber);
    lastPreviewTurn = turn;
    exportPreviewBtn.textContent = t('exportPreviewStop', { turn });
  } else {
    lastPreviewTurn = -1;
    exportPreviewBtn.textContent = t('exportPreviewPlay');
  }

  if (exportOutdated && renderedLoop) {
    exportStatus.className = 'export-status is-warning';
    exportStatus.textContent = t('exportOutdated');
  } else if (renderedLoop) {
    exportStatus.className = 'export-status';
    exportStatus.textContent = t('exportReady', {
      duration: renderedLoop.spec.durationSeconds.toFixed(3),
      seam: renderedLoop.seamDeltaDb.toFixed(1),
    });
  } else if (!exportStatus.classList.contains('is-error')) {
    exportStatus.className = 'export-status';
    exportStatus.textContent = '';
  }
}

function downloadBytes(
  data: Uint8Array | string,
  filename: string,
  mimeType: string,
): void {
  const blobPart: BlobPart =
    typeof data === 'string' ? data : new Uint8Array(data);
  const blob = new Blob([blobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function onGenerateLoop(): Promise<void> {
  if (exportRendering) {
    return;
  }

  stopLoopPreview();
  exportRendering = true;
  exportStatus.className = 'export-status';
  exportStatus.textContent = '';
  updateExportUi();

  try {
    const opts = readExportOptions();
    renderedLoop = await renderEngineLoop({
      dspConfig: buildDspConfig(),
      rpm: opts.rpm,
      throttle: opts.throttle,
      volume: baseVolume,
      cycles: opts.cycles,
      sampleRate: opts.sampleRate,
      bitDepth: opts.bitDepth,
      channels: opts.channels,
      brightness: brightnessValue,
      fadeMs: opts.fadeMs,
      normalize: opts.normalize,
      includeLoopMetadata: opts.includeLoopMetadata,
    });
    exportOutdated = false;
  } catch (error) {
    console.error('[OS Engine Lab] loop rendering failed', error);
    exportStatus.className = 'export-status is-error';
    exportStatus.textContent = t('exportError');
  } finally {
    exportRendering = false;
    updateExportUi();
  }
}

async function onToggleLoopPreview(): Promise<void> {
  if (!renderedLoop) {
    return;
  }

  if (loopPreview.isPlaying) {
    stopLoopPreview();
    return;
  }

  if (physics.running) {
    stopEngine();
  }

  try {
    await loopPreview.start(
      renderedLoop.channels,
      renderedLoop.spec.sampleRate,
      baseVolume,
    );
    updateExportUi();
  } catch (error) {
    console.error('[OS Engine Lab] loop preview failed', error);
    exportStatus.className = 'export-status is-error';
    exportStatus.textContent = t('exportError');
  }
}

function onDownloadWav(): void {
  if (!renderedLoop) {
    return;
  }

  const bytes = encodeWav(renderedLoop.channels, {
    sampleRate: renderedLoop.spec.sampleRate,
    bitDepth: renderedLoop.bitDepth,
    includeLoopMetadata: renderedLoop.includeLoopMetadata,
    seed: renderedLoop.seed,
  });
  const base = buildExportBasename({
    engineId: currentPreset.id,
    exhaustId: currentExhaustId,
    inductionId: currentInductionId,
    rpm: renderedLoop.spec.requestedRpm,
    sampleRate: renderedLoop.spec.sampleRate,
    bitDepth: renderedLoop.bitDepth,
    channels: renderedLoop.channels.length === 1 ? 1 : 2,
    cycles: renderedLoop.spec.cycles,
  });

  downloadBytes(bytes, `${base}.wav`, 'audio/wav');
}

function onDownloadMp3(): void {
  if (!renderedLoop) {
    return;
  }

  const bytes = encodeMp3(renderedLoop.channels, renderedLoop.spec.sampleRate);
  const base = buildExportBasename({
    engineId: currentPreset.id,
    exhaustId: currentExhaustId,
    inductionId: currentInductionId,
    rpm: renderedLoop.spec.requestedRpm,
    sampleRate: renderedLoop.spec.sampleRate,
    bitDepth: renderedLoop.bitDepth,
    channels: renderedLoop.channels.length === 1 ? 1 : 2,
    cycles: renderedLoop.spec.cycles,
  });

  downloadBytes(bytes, `${base}.mp3`, 'audio/mpeg');
}

function onDownloadJson(): void {
  const profile = buildVehicleProfile({
    preset:
      currentPreset.idleBrap > 0
        ? { ...currentPreset, brapRate: rotaryBrapRate }
        : currentPreset,
    exhaust: getTunedExhaust(currentExhaustId),
    induction: getTunedInduction(currentInductionId),
    volume: baseVolume,
    brightness: brightnessValue,
    drivetrain: physics.drivetrain.config,
    autoShift: physics.autoShift,
    vehicle: physics.vehicle.config,
    loop:
      renderedLoop && !exportOutdated
        ? {
            requestedRpm: renderedLoop.spec.requestedRpm,
            effectiveRpm: renderedLoop.spec.effectiveRpm,
            cycles: renderedLoop.spec.cycles,
            sampleRate: renderedLoop.spec.sampleRate,
            bitDepth: renderedLoop.bitDepth,
            channels: renderedLoop.channels.length === 1 ? 1 : 2,
            samples: renderedLoop.spec.sampleCount,
            durationSeconds: renderedLoop.spec.durationSeconds,
            loopStart: 0,
            loopEnd: Math.max(0, renderedLoop.spec.sampleCount - 1),
            peakDbfs: renderedLoop.peakDbfs,
            dcDbfs: renderedLoop.dcDbfs,
            seed: renderedLoop.seed,
          }
        : undefined,
  });

  const filename = buildProfileFilename(
    currentPreset.id,
    currentExhaustId,
    currentInductionId,
  );
  downloadBytes(
    serializeVehicleProfile(profile),
    filename,
    'application/json; charset=utf-8',
  );
}

loadTuning();
renderArchitectureOptions();
buildGauge(gauge, currentPreset.limiter);
exhaust.value = currentExhaustId;
induction.value = currentInductionId;
syncTuningControls();

volume.value = String(Math.round(baseVolume * 100));
brightness.value = String(Math.round(brightnessValue * 100));
volumeOut.textContent = `${volume.value}%`;
brightnessOut.textContent = `${brightness.value}%`;

bootStart.addEventListener('click', () => {
  void onBootStart();
});

power.addEventListener('click', () => {
  void onPower();
  power.blur();
});

throttlePad.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || !physics.running) {
    return;
  }

  event.preventDefault();
  activeThrottlePointers.add(event.pointerId);
  try {
    throttlePad.setPointerCapture(event.pointerId);
  } catch {
    /* Pointer capture may be unavailable for synthetic events. */
  }
  syncThrottleInput();
  (document.activeElement as HTMLElement | null)?.blur();
});

const releaseThrottlePointer = (event: PointerEvent): void => {
  if (activeThrottlePointers.delete(event.pointerId)) {
    syncThrottleInput();
  }
};

const releaseBrakePointer = (event: PointerEvent): void => {
  if (activeBrakePointers.delete(event.pointerId)) {
    syncBrakeInput();
  }
};

throttlePad.addEventListener('pointerup', releaseThrottlePointer);
throttlePad.addEventListener('pointercancel', releaseThrottlePointer);
throttlePad.addEventListener('lostpointercapture', releaseThrottlePointer);
throttlePad.addEventListener('contextmenu', (event) => event.preventDefault());

brakePad.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || brakePad.disabled) {
    return;
  }

  event.preventDefault();
  activeBrakePointers.add(event.pointerId);
  try {
    brakePad.setPointerCapture(event.pointerId);
  } catch {
    /* Pointer capture may be unavailable for synthetic events. */
  }
  syncBrakeInput();
  (document.activeElement as HTMLElement | null)?.blur();
});
brakePad.addEventListener('pointerup', releaseBrakePointer);
brakePad.addEventListener('pointercancel', releaseBrakePointer);
brakePad.addEventListener('lostpointercapture', releaseBrakePointer);
brakePad.addEventListener('contextmenu', (event) => event.preventDefault());

function bindInstantGearButton(
  button: HTMLButtonElement,
  action: () => void,
): void {
  let skipNextClick = false;
  let clearSkipTimer = 0;

  const scheduleReset = (): void => {
    window.clearTimeout(clearSkipTimer);
    clearSkipTimer = window.setTimeout(() => {
      skipNextClick = false;
    }, 120);
  };

  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || button.disabled) {
      return;
    }

    event.preventDefault();
    skipNextClick = true;
    action();
    button.blur();
  });

  button.addEventListener('pointerup', scheduleReset);
  button.addEventListener('pointercancel', scheduleReset);

  button.addEventListener('click', () => {
    if (skipNextClick) {
      skipNextClick = false;
      window.clearTimeout(clearSkipTimer);
      return;
    }

    action();
    button.blur();
  });
}

bindInstantGearButton(gearDown, shiftDown);
bindInstantGearButton(gearNeutral, setNeutral);
bindInstantGearButton(gearUp, shiftUp);

autoShiftInput.checked = storageGet(STORAGE_AUTO_SHIFT) === '1';
physics.setAutoShift(autoShiftInput.checked);

autoShiftInput.addEventListener('change', () => {
  physics.setAutoShift(autoShiftInput.checked);
  storageSet(STORAGE_AUTO_SHIFT, autoShiftInput.checked ? '1' : '0');
  autoShiftInput.blur();
  updateUi(true);
});

const throttleKeys = new Set(['Space', 'KeyW', 'ArrowUp']);
const brakeKeys = new Set(['KeyS', 'ArrowDown']);

window.addEventListener('keydown', (event) => {
  const target = event.target as HTMLElement | null;
  const tag = target?.tagName;

  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
    return;
  }

  if (event.code === 'Escape') {
    if (physics.running) {
      event.preventDefault();
      stopEngine();
    }
    return;
  }

  if (!event.repeat) {
    if (
      (event.shiftKey && event.code === 'ArrowUp') ||
      event.code === 'PageUp' ||
      event.code === 'NumpadAdd' ||
      event.code === 'KeyE'
    ) {
      event.preventDefault();
      shiftUp();
      return;
    }

    if (
      (event.shiftKey && event.code === 'ArrowDown') ||
      event.code === 'PageDown' ||
      event.code === 'NumpadSubtract' ||
      event.code === 'KeyQ'
    ) {
      event.preventDefault();
      shiftDown();
      return;
    }

    if (event.code === 'KeyN') {
      event.preventDefault();
      setNeutral();
      return;
    }
  }

  if (event.repeat) {
    return;
  }

  if (brakeKeys.has(event.code) && !event.shiftKey) {
    if (!physics.running && physics.speedKmh < 0.5) {
      return;
    }

    event.preventDefault();
    heldBrakeKeys.add(event.code);
    syncBrakeInput();
    return;
  }

  if (!throttleKeys.has(event.code) || event.shiftKey) {
    return;
  }

  if (event.code === 'Space' && tag === 'BUTTON') {
    return;
  }

  if (!physics.running) {
    return;
  }

  event.preventDefault();
  heldThrottleKeys.add(event.code);
  syncThrottleInput();
});

window.addEventListener('keyup', (event) => {
  if (heldThrottleKeys.delete(event.code)) {
    syncThrottleInput();
  }
  if (heldBrakeKeys.delete(event.code)) {
    syncBrakeInput();
  }
});

window.addEventListener('blur', releasePedals);

volume.addEventListener('input', syncVolume);
brightness.addEventListener('input', syncBrightness);
aggressiveness.addEventListener('input', syncTuning);
pops.addEventListener('input', syncTuning);
stututu.addEventListener('input', syncTuning);
stututuPitch.addEventListener('input', syncTuning);
whistle.addEventListener('input', syncTuning);
blow.addEventListener('input', syncTuning);
brapRateInput.addEventListener('input', syncTuning);

langButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const next = button.dataset.lang;

    if (next === 'fr' || next === 'en') {
      applyLanguage(next);
    }
  });
});

architecture.addEventListener('change', () => {
  applyPreset(getEnginePreset(architecture.value));
});

exhaust.addEventListener('change', () => {
  applyExhaust(exhaust.value);
});

induction.addEventListener('change', () => {
  applyInduction(induction.value);
});

exportRpmInput.addEventListener('input', () => {
  exportRpmCustom = true;
  if (!exportThrottleCustom) {
    const targetRpm = clamp(
      Number(exportRpmInput.value) || currentPreset.idle,
      300,
      currentPreset.limiter,
    );
    const autoThrottle =
      targetRpm <= currentPreset.idle * 1.05
        ? 0
        : Math.round(
            clamp(
              (targetRpm - currentPreset.idle) /
                Math.max(currentPreset.limiter - currentPreset.idle, 1),
              0,
              1,
            ) * 85,
          );
    exportThrottleInput.value = String(autoThrottle);
  }
  markExportOutdated();
  updateExportUi();
});

exportIdleBtn.addEventListener('click', () => {
  exportRpmCustom = false;
  exportThrottleCustom = false;
  exportRpmInput.value = String(currentPreset.idle);
  exportThrottleInput.value = '0';
  markExportOutdated();
  updateExportUi();
});

exportThrottleInput.addEventListener('input', () => {
  exportThrottleCustom = true;
  markExportOutdated();
  updateExportUi();
});

const onExportOptionChange = (): void => {
  markExportOutdated();
  updateExportUi();
};

exportCyclesSelect.addEventListener('change', onExportOptionChange);
exportRateSelect.addEventListener('change', onExportOptionChange);
exportBitsSelect.addEventListener('change', onExportOptionChange);
exportChannelsSelect.addEventListener('change', onExportOptionChange);
exportFadeInput.addEventListener('input', onExportOptionChange);
exportNormalizeInput.addEventListener('change', onExportOptionChange);
exportSmplInput.addEventListener('change', onExportOptionChange);

exportGenerateBtn.addEventListener('click', () => {
  void onGenerateLoop();
});

exportPreviewBtn.addEventListener('click', () => {
  void onToggleLoopPreview();
});

exportWavBtn.addEventListener('click', onDownloadWav);
exportMp3Btn.addEventListener('click', onDownloadMp3);
exportJsonBtn.addEventListener('click', onDownloadJson);

window.addEventListener('resize', () => {
  drawWaveform(exportWaveform, renderedLoop?.channels ?? null);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    releasePedals();
    stopLoopPreview();
    audio.setVolume(0);
  } else {
    lastTime = performance.now();

    if (audio.initialized) {
      void audio.resume().catch(() => {
        /* The next user gesture will resume the context. */
      });
    }
  }
});

if (import.meta.env.DEV) {
  Object.assign(window, {
    __engineLab: {
      physics,
      audio,
      tick,
      start: (): void => {
        physics.start();
        updateUi(true);
      },
      stop: (): void => {
        physics.stop();
        updateUi(true);
      },
      throttle: (value: number): void => {
        physics.setThrottle(value);
      },
      brake: (value: number): void => {
        physics.setBrake(value);
      },
      gear: (value: number): void => {
        physics.setGear(value);
        updateUi(true);
      },
      preset: (id: string): void => {
        applyPreset(getEnginePreset(id));
      },
    },
  });
}

applyLanguage(lang);

if (!boot.classList.contains('is-hidden')) {
  bootStart.focus({ preventScroll: true });
}

lastTime = performance.now();
requestAnimationFrame(frame);
