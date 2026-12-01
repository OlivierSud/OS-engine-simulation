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
import { EnginePhysics } from './physics/EnginePhysics';
import { buildGauge, updateGauge } from './ui/gauge';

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
const aggressivenessOut = byId<HTMLOutputElement>('aggressiveness-out');
const popsOut = byId<HTMLOutputElement>('pops-out');
const stututuOut = byId<HTMLOutputElement>('stututu-out');
const stututuPitchOut = byId<HTMLOutputElement>('stututuPitch-out');
const whistleOut = byId<HTMLOutputElement>('whistle-out');
const blowOut = byId<HTMLOutputElement>('blow-out');
const specGrid = byId<HTMLDivElement>('spec-grid');
const engineDescription = byId<HTMLParagraphElement>('engine-description');
const langButtons = document.querySelectorAll<HTMLButtonElement>('[data-lang]');

let currentPreset = I4_ENGINE;
let currentExhaustId: ExhaustId = currentPreset.exhaust.id;
let currentInductionId: InductionId = 'na';
const exhaustTuning = new Map<ExhaustId, ExhaustTuning>();
const inductionTuning = new Map<InductionId, InductionTuning>();
const physics = new EnginePhysics(currentPreset);
const audio = new EngineAudio();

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
    };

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
    currentPreset,
    getTunedExhaust(currentExhaustId),
    getTunedInduction(currentInductionId),
  );
}

function syncTuningControls(): void {
  const exhaustConfig = getTunedExhaust(currentExhaustId);
  const inductionConfig = getTunedInduction(currentInductionId);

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
  aggressivenessOut.textContent = `${aggressiveness.value}%`;
  popsOut.textContent = `${pops.value}%`;
  stututuOut.textContent = `${stututu.value}%`;
  stututuPitchOut.textContent = `${stututuPitch.value}%`;
  whistleOut.textContent = `${whistle.value}%`;
  blowOut.textContent = `${blow.value}%`;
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

  if (audio.initialized) {
    audio.setConfig(buildDspConfig());
  }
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

function setThrottleHeld(value: boolean): void {
  if (value && !physics.running) {
    return;
  }

  physics.setThrottle(value ? 1 : 0);
  throttlePad.classList.toggle('is-active', value);
}

function setBrakeHeld(value: boolean): void {
  if (value && !physics.running && physics.speedKmh < 0.5) {
    return;
  }

  physics.setBrake(value ? 1 : 0);
  brakePad.classList.toggle('is-active', value);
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
  setThrottleHeld(false);
  setBrakeHeld(false);
  physics.stop();
  updateUi(true);
}

async function startEngine(): Promise<void> {
  if (physics.running) {
    return;
  }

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
  storageSet(STORAGE_VOLUME, volume.value);
}

function syncBrightness(): void {
  brightnessValue = Number(brightness.value) / 100;
  brightnessOut.textContent = `${Math.round(brightnessValue * 100)}%`;
  audio.setBrightness(brightnessValue);
  storageSet(STORAGE_BRIGHTNESS, brightness.value);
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
  throttlePad.setPointerCapture(event.pointerId);
  setThrottleHeld(true);
  (document.activeElement as HTMLElement | null)?.blur();
});

const releaseThrottle = (): void => {
  setThrottleHeld(false);
};

const releaseBrake = (): void => {
  setBrakeHeld(false);
};

const releasePedals = (): void => {
  releaseThrottle();
  releaseBrake();
};

throttlePad.addEventListener('pointerup', releaseThrottle);
throttlePad.addEventListener('pointercancel', releaseThrottle);
throttlePad.addEventListener('lostpointercapture', releaseThrottle);
brakePad.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 || brakePad.disabled) {
    return;
  }

  event.preventDefault();
  brakePad.setPointerCapture(event.pointerId);
  setBrakeHeld(true);
  (document.activeElement as HTMLElement | null)?.blur();
});
brakePad.addEventListener('pointerup', releaseBrake);
brakePad.addEventListener('pointercancel', releaseBrake);
brakePad.addEventListener('lostpointercapture', releaseBrake);
brakePad.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('pointerup', releasePedals);
window.addEventListener('pointercancel', releasePedals);
throttlePad.addEventListener('contextmenu', (event) => event.preventDefault());

gearDown.addEventListener('click', () => {
  shiftDown();
  gearDown.blur();
});

gearNeutral.addEventListener('click', () => {
  setNeutral();
  gearNeutral.blur();
});

gearUp.addEventListener('click', () => {
  shiftUp();
  gearUp.blur();
});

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
    setBrakeHeld(true);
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
  setThrottleHeld(true);
});

window.addEventListener('keyup', (event) => {
  if (throttleKeys.has(event.code)) {
    setThrottleHeld(false);
  }
  if (brakeKeys.has(event.code)) {
    setBrakeHeld(false);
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

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    releasePedals();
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
