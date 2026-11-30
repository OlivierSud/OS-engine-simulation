import './styles.css';
import { EngineAudio } from './audio/EngineAudio';
import { I4_ENGINE, toDspConfig } from './config/engines';
import { formatNumber, isLang, messages, translate, type Lang, type MessageKey } from './i18n';
import { EnginePhysics } from './physics/EnginePhysics';
import { buildGauge, updateGauge } from './ui/gauge';

const STORAGE_LANG = 'os-engine:lang';
const STORAGE_VOLUME = 'os-engine:volume';
const STORAGE_BRIGHTNESS = 'os-engine:brightness';

type RunState = 'off' | 'starting' | 'running' | 'stopping';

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

const boot = byId<HTMLDivElement>('boot');
const bootStart = byId<HTMLButtonElement>('boot-start');
const bootError = byId<HTMLParagraphElement>('boot-error');
const gauge = byId<SVGSVGElement>('gauge');
const rpmValue = byId<HTMLSpanElement>('rpm-value');
const gearValue = byId<HTMLElement>('gear-value');
const throttleValue = byId<HTMLElement>('throttle-value');
const throttleFill = byId<HTMLElement>('throttle-fill');
const stateValue = byId<HTMLSpanElement>('state-value');
const statusDot = byId<HTMLSpanElement>('status-dot');
const limiterBadge = byId<HTMLSpanElement>('limiter-badge');
const power = byId<HTMLButtonElement>('power');
const throttlePad = byId<HTMLButtonElement>('throttle-pad');
const volume = byId<HTMLInputElement>('volume');
const brightness = byId<HTMLInputElement>('brightness');
const volumeOut = byId<HTMLOutputElement>('volume-out');
const brightnessOut = byId<HTMLOutputElement>('brightness-out');
const architecture = byId<HTMLSelectElement>('architecture');
const exhaust = byId<HTMLSelectElement>('exhaust');
const langButtons = document.querySelectorAll<HTMLButtonElement>('[data-lang]');

const physics = new EnginePhysics(I4_ENGINE);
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
let lastThrottleText = '';

function t(key: MessageKey, vars?: Record<string, string | number>): string {
  return translate(lang, key, vars);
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

  document.querySelectorAll<HTMLElement>('[data-number]').forEach((element) => {
    const value = Number(element.dataset.number);

    if (Number.isFinite(value)) {
      element.textContent = formatNumber(value, next);
    }
  });

  const gaugeUnit = document.getElementById('gauge-unit');

  if (gaugeUnit) {
    gaugeUnit.textContent = t('gaugeUnit');
  }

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
  const throttleText = `${Math.round(physics.throttle * 100)}%`;

  if (force || rpmText !== lastRpmText) {
    rpmValue.textContent = rpmText;
    gauge.setAttribute('aria-label', t('rpmAria', { rpm: Math.round(displayRpm) }));
    lastRpmText = rpmText;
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

  const gearText = 'N';

  if (gearValue.textContent !== gearText) {
    gearValue.textContent = gearText;
  }

  const powerLabel = physics.running ? t('stopEngine') : t('startEngine');

  if (power.textContent !== powerLabel) {
    power.textContent = powerLabel;
  }

  power.disabled = audioStarting;
  throttlePad.disabled = !physics.running;
}

function stopEngine(): void {
  setThrottleHeld(false);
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
    await audio.init(toDspConfig(I4_ENGINE));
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

  displayRpm += (physics.rpm - displayRpm) * Math.min(1, dt * 12);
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

buildGauge(gauge);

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

throttlePad.addEventListener('pointerup', releaseThrottle);
throttlePad.addEventListener('pointercancel', releaseThrottle);
throttlePad.addEventListener('lostpointercapture', releaseThrottle);
window.addEventListener('pointerup', releaseThrottle);
window.addEventListener('pointercancel', releaseThrottle);
throttlePad.addEventListener('contextmenu', (event) => event.preventDefault());

const throttleKeys = new Set(['Space', 'KeyW', 'ArrowUp']);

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

  if (!throttleKeys.has(event.code) || event.repeat) {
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
});

window.addEventListener('blur', releaseThrottle);

volume.addEventListener('input', syncVolume);
brightness.addEventListener('input', syncBrightness);

langButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const next = button.dataset.lang;

    if (next === 'fr' || next === 'en') {
      applyLanguage(next);
    }
  });
});

architecture.addEventListener('change', () => {
  if (architecture.value !== 'i4') {
    architecture.value = 'i4';
  }
});

exhaust.addEventListener('change', () => {
  if (exhaust.value !== 'stock') {
    exhaust.value = 'stock';
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    releaseThrottle();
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
    },
  });
}

applyLanguage(lang);

if (!boot.classList.contains('is-hidden')) {
  bootStart.focus({ preventScroll: true });
}

lastTime = performance.now();
requestAnimationFrame(frame);
