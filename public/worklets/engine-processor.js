/* eslint-disable */
/**
 * Procedural engine DSP.
 *
 * This file is loaded with `audioWorklet.addModule()` and must stay autonomous:
 * no imports, no bundler-only syntax. It is intentionally plain JavaScript so
 * that it can also be loaded by an OfflineAudioContext later.
 *
 * Signal chain:
 *   per-cylinder combustion pulses
 *     -> high-pass (remove DC / sub)
 *     -> low-mid body resonance
 *     -> presence resonance
 *     -> low-pass (exhaust / muffler)
 *     -> saturation
 *     -> + intake noise + mechanical ticks + overrun pops
 *     -> master volume
 *     -> subtle stereo width
 */

const TWO_PI = Math.PI * 2;
const FOUR_PI = Math.PI * 4;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

class Biquad {
  constructor() {
    this.b0 = 1;
    this.b1 = 0;
    this.b2 = 0;
    this.a1 = 0;
    this.a2 = 0;
    this.z1 = 0;
    this.z2 = 0;
  }

  set(b0, b1, b2, a1, a2) {
    this.b0 = b0;
    this.b1 = b1;
    this.b2 = b2;
    this.a1 = a1;
    this.a2 = a2;
  }

  reset() {
    this.z1 = 0;
    this.z2 = 0;
  }

  highpass(sampleRate, frequency, q) {
    const f = clamp(frequency, 10, sampleRate * 0.45);
    const w = (TWO_PI * f) / sampleRate;
    const c = Math.cos(w);
    const s = Math.sin(w);
    const alpha = s / (2 * q);
    const a0 = 1 + alpha;

    this.set(
      (1 + c) / 2 / a0,
      -(1 + c) / a0,
      (1 + c) / 2 / a0,
      (-2 * c) / a0,
      (1 - alpha) / a0,
    );
  }

  lowpass(sampleRate, frequency, q) {
    const f = clamp(frequency, 10, sampleRate * 0.45);
    const w = (TWO_PI * f) / sampleRate;
    const c = Math.cos(w);
    const s = Math.sin(w);
    const alpha = s / (2 * q);
    const a0 = 1 + alpha;

    this.set(
      (1 - c) / 2 / a0,
      (1 - c) / a0,
      (1 - c) / 2 / a0,
      (-2 * c) / a0,
      (1 - alpha) / a0,
    );
  }

  bandpass(sampleRate, frequency, q) {
    const f = clamp(frequency, 10, sampleRate * 0.45);
    const w = (TWO_PI * f) / sampleRate;
    const c = Math.cos(w);
    const s = Math.sin(w);
    const alpha = s / (2 * q);
    const a0 = 1 + alpha;

    this.set(
      alpha / a0,
      0,
      -alpha / a0,
      (-2 * c) / a0,
      (1 - alpha) / a0,
    );
  }

  peaking(sampleRate, frequency, q, gainDb) {
    const f = clamp(frequency, 10, sampleRate * 0.45);
    const A = Math.pow(10, gainDb / 40);
    const w = (TWO_PI * f) / sampleRate;
    const c = Math.cos(w);
    const s = Math.sin(w);
    const alpha = s / (2 * q);
    const a0 = 1 + alpha / A;

    this.set(
      (1 + alpha * A) / a0,
      (-2 * c) / a0,
      (1 - alpha * A) / a0,
      (-2 * c) / a0,
      (1 - alpha / A) / a0,
    );
  }

  process(input) {
    const output = this.b0 * input + this.z1;
    this.z1 = this.b1 * input + this.z2 - this.a1 * output;
    this.z2 = this.b2 * input - this.a2 * output;
    return output;
  }
}

const DEFAULT_CONFIG = {
  cylinders: 4,
  firingOffsets: [0, Math.PI, TWO_PI, Math.PI * 3],
  banks: [0, 0, 0, 0],
  bankGains: [1, 1],
  bankDelays: [0, 0],
  pulseSharpness: 1,
  pulseTone: 1,
  idleBrap: 0,
  rotorWhine: 0,
  idle: 850,
  limiter: 6800,
  softLimiter: 6600,
  exhaust: {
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
    induction: 'na',
    popAmount: 0.05,
    turboWhistle: 0,
    flutterAmount: 0,
    flutterPitch: 0.5,
    blowAmount: 0,
  },
};

class EngineProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      {
        name: 'rpm',
        defaultValue: 850,
        minValue: 0,
        maxValue: 12000,
        automationRate: 'a-rate',
      },
      {
        name: 'throttle',
        defaultValue: 0,
        minValue: 0,
        maxValue: 1,
        automationRate: 'a-rate',
      },
      {
        name: 'volume',
        defaultValue: 0,
        minValue: 0,
        maxValue: 1,
        automationRate: 'k-rate',
      },
      {
        name: 'brightness',
        defaultValue: 0.5,
        minValue: 0,
        maxValue: 1,
        automationRate: 'a-rate',
      },
    ];
  }

  constructor(options) {
    super(options);

    this.config = {
      ...DEFAULT_CONFIG,
      exhaust: { ...DEFAULT_CONFIG.exhaust },
    };

    this.crankPhase = 0;
    this.camPhase = 0;
    this.smoothRpm = 0;
    this.smoothThrottle = 0;
    this.smoothBrightness = 0.5;
    this.noiseState = 0x9e3779b9 | 0;

    this.filters = {
      hp: new Biquad(),
      body: new Biquad(),
      presence: new Biquad(),
      lowpass: new Biquad(),
      intake: new Biquad(),
      whistle: new Biquad(),
      flutter: new Biquad(),
      brap: new Biquad(),
      gargle: new Biquad(),
      pop: new Biquad(),
    };

    this.popEnv = 0;
    this.tickEnv = 0;
    this.limiterPhase = 0;
    this.lopePhase = 0;
    this.turboSpin = 0;
    this.flutterEnv = 0;
    this.flutterPhase = 0;
    this.flutterCooldown = 0;
    this.boostArmed = false;
    this.superchargerPhase = 0;
    this.turboTonePhase = 0;
    this.rotorWhinePhase = 0;
    this.brapPhase = 0;
    this.brapSlowPhase = 0;
    this.brapSubPhase = 0;
    this.gargleEnv = 0;
    this.brapRebound = 0;
    this.brapAccent = 1;
    this.brapRateJitter = 1;
    this.burbleEnv = 0;
    this.burbleTime = 0;
    this.burbleFreqSpan = 160;
    this.burbleWait = 0.09;
    this.burbleBurstLeft = 0;
    this.stereoBuffer = new Float32Array(24);
    this.stereoIndex = 0;
    this.cylinderTrim = [1, 1, 1, 1];
    this.fireGain = [1, 1, 1, 1];
    this.fireDelayJitter = [0, 0, 0, 0];

    const initialConfig =
      options && options.processorOptions && options.processorOptions.config;
    this.configure(initialConfig || this.config);

    this.port.onmessage = (event) => {
      const data = event.data;

      if (data && data.type === 'config') {
        this.configure(data.config);
      }
    };
  }

  configure(config) {
    if (!config) {
      return;
    }

    const previousInduction = this.config.exhaust.induction;
    this.config = {
      ...this.config,
      ...config,
      exhaust: {
        ...this.config.exhaust,
        ...(config.exhaust || {}),
      },
    };

    if (previousInduction !== this.config.exhaust.induction) {
      this.turboSpin = 0;
      this.flutterEnv = 0;
      this.boostArmed = false;
      this.flutterCooldown = 0;
    }

    const hasSeed = typeof config.seed === 'number';
    if (hasSeed) {
      this.noiseState = (config.seed | 0) || 0x9e3779b9;
    }

    if (typeof config.initialRpm === 'number') {
      this.smoothRpm = config.initialRpm;
      this.crankPhase = 0;
      this.camPhase = 0;
      this.lopePhase = 0;
      this.brapPhase = 0;
      this.brapSlowPhase = 0;
      this.brapSubPhase = 0;
      this.gargleEnv = 0;
      this.brapRebound = 0;
      this.brapAccent = 1;
      this.brapRateJitter = 1;
      this.burbleEnv = 0;
      this.burbleTime = 0;
      this.burbleFreqSpan = 160;
      this.burbleWait = 0.09;
      this.burbleBurstLeft = 0;
      this.turboSpin = 0;
      this.flutterEnv = 0;
      this.flutterPhase = 0;
      this.flutterCooldown = 0;
      this.boostArmed = false;
      this.popEnv = 0;
      this.tickEnv = 0;
      this.limiterPhase = 0;
      this.superchargerPhase = 0;
      this.turboTonePhase = 0;
      this.rotorWhinePhase = 0;
      this.stereoBuffer.fill(0);
      this.stereoIndex = 0;
      Object.values(this.filters).forEach((filter) => filter.reset());
    }

    if (typeof config.initialThrottle === 'number') {
      this.smoothThrottle = config.initialThrottle;
    }

    if (
      typeof config.initialRpm === 'number' &&
      this.config.exhaust.induction === 'turbo'
    ) {
      const idle = Math.max(1, this.config.idle || 850);
      this.turboSpin =
        clamp((config.initialRpm - idle * 1.4) / 3200, 0, 1) *
        clamp(this.smoothThrottle * 1.35, 0, 1);
    }

    if (typeof config.initialBrightness === 'number') {
      this.smoothBrightness = config.initialBrightness;
    }

    const count = this.config.firingOffsets.length;

    if (this.fireGain.length !== count) {
      this.fireGain = new Array(count).fill(1);
      this.fireDelayJitter = new Array(count).fill(0);
    } else if (typeof config.initialRpm === 'number') {
      this.fireGain.fill(1);
      this.fireDelayJitter.fill(0);
    }

    if (hasSeed) {
      this.cylinderTrim = new Array(count)
        .fill(1)
        .map(() => 0.9 + ((this.random() + 1) * 0.5) * 0.2);
    } else if (this.cylinderTrim.length !== count) {
      this.cylinderTrim = new Array(count)
        .fill(1)
        .map(() => 0.9 + Math.random() * 0.2);
    }
  }

  random() {
    let x = this.noiseState;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.noiseState = x;
    return x / 2147483648;
  }

  process(_inputs, outputs, parameters) {
    const output = outputs[0];

    if (!output || output.length === 0) {
      return true;
    }

    const left = output[0];
    const right = output[1] || output[0];
    const frames = left.length;
    const fs = sampleRate;
    const config = this.config;

    const rpmParam = parameters.rpm;
    const throttleParam = parameters.throttle;
    const volumeParam = parameters.volume;
    const brightnessParam = parameters.brightness;

    const rpmEnd = rpmParam[rpmParam.length - 1];
    const throttleEnd = throttleParam[throttleParam.length - 1];
    const brightnessEnd = brightnessParam[brightnessParam.length - 1];

    const rpmAverage = (rpmParam[0] + rpmEnd) * 0.5;
    const throttleAverage = (throttleParam[0] + throttleEnd) * 0.5;
    const brightnessAverage = (brightnessParam[0] + brightnessEnd) * 0.5;

    const exhaust = config.exhaust;
    const induction = exhaust.induction ?? 'na';
    const turboWhistle = exhaust.turboWhistle ?? 0;
    const popAmount = exhaust.popAmount ?? 0;
    const idleBrap = config.idleBrap ?? 0;
    const brapRateNorm = clamp(config.brapRate ?? 0.4, 0, 1);
    const rotorWhine = config.rotorWhine ?? 0;
    const flutterAmount = exhaust.flutterAmount ?? 0;
    const flutterPitch = clamp(exhaust.flutterPitch ?? 0.5, 0, 1);
    const blowAmount = clamp(exhaust.blowAmount ?? 0, 0, 1);
    const turboMuffle =
      induction === 'turbo'
        ? Math.max(0.35, 1 - 0.55 * turboWhistle)
        : induction === 'supercharged'
          ? Math.max(0.65, 1 - 0.15 * turboWhistle)
          : 1;
    const crossBank =
      exhaust.xPipe === 'x' ? 0.16 : exhaust.xPipe === 'h' ? 0.08 : 0;
    const collectorTone = exhaust.collector === '4-1' ? 1.03 : 0.97;
    const collectorSharpness = exhaust.collector === '4-1' ? 0.94 : 1.04;
    const unequalDelay = exhaust.primaryLength === 'unequal' ? 0.00035 : 0;
    const cutoff =
      exhaust.lowpassHz *
        (0.58 + 0.84 * brightnessAverage) *
        (exhaust.cat ? 0.92 : 1) *
        (exhaust.muffler ? 0.92 : 1) +
      900 * throttleAverage;

    this.filters.hp.highpass(fs, 34, 0.7);
    this.filters.body.peaking(
      fs,
      exhaust.resonator ? 145 : 108,
      0.9,
      exhaust.bodyGainDb - (exhaust.resonator ? 2.5 : 0),
    );
    this.filters.presence.peaking(fs, 310, 1.15, exhaust.presenceGainDb);
    this.filters.lowpass.lowpass(fs, cutoff, 0.72);
    this.filters.intake.bandpass(fs, 620 + 260 * throttleAverage, 0.8);
    const whistleFrequency =
      induction === 'turbo'
        ? 4200 + 2600 * clamp(this.turboSpin, 0, 1)
        : induction === 'supercharged'
          ? 4200 + 3000 * clamp(rpmAverage / Math.max(config.limiter, 1), 0, 1)
          : 6000;
    const flutterFreq = 450 * Math.pow(12, flutterPitch);
    const flutterQ = 1.55 + 0.45 * flutterPitch;
    const flutterGain = clamp(Math.sqrt(1800 / flutterFreq), 0.7, 1.7);
    this.filters.whistle.bandpass(fs, whistleFrequency, 2.2);
    this.filters.flutter.bandpass(fs, flutterFreq, flutterQ);
    this.filters.brap.bandpass(fs, 340, 1.35);
    this.filters.gargle.bandpass(fs, 165, 1.4);
    this.filters.pop.bandpass(fs, 950, 0.85);

    const volume = volumeParam[0];
    const limiterStart = config.limiter - 220;
    const offsets = config.firingOffsets;
    const drive = exhaust.drive;
    const satNormalizer = Math.tanh(drive) || 1;

    for (let i = 0; i < frames; i += 1) {
      const rawRpm = rpmParam.length > 1 ? rpmParam[i] : rpmParam[0];
      const rawThrottle =
        throttleParam.length > 1 ? throttleParam[i] : throttleParam[0];
      const rawBrightness =
        brightnessParam.length > 1 ? brightnessParam[i] : brightnessParam[0];

      this.smoothRpm += (rawRpm - this.smoothRpm) * 0.0035;
      this.smoothThrottle += (rawThrottle - this.smoothThrottle) * 0.007;
      this.smoothBrightness +=
        (rawBrightness - this.smoothBrightness) * 0.0035;

      const rpm = this.smoothRpm;
      const throttle = this.smoothThrottle;
      const spoolTarget =
        induction === 'turbo'
          ? clamp((rpm - config.idle * 1.4) / 3200, 0, 1) *
            clamp(throttle * 1.35, 0, 1)
          : 0;
      this.turboSpin += (spoolTarget - this.turboSpin) * 0.00008;

      if (rawThrottle > 0.45 && rpm > config.idle * 2) {
        this.boostArmed = true;
      }

      if (this.boostArmed && rawThrottle < 0.08) {
        if (
          flutterAmount > 0 &&
          this.flutterCooldown <= 0 &&
          (induction !== 'turbo' || this.turboSpin > 0.18)
        ) {
          const chance = 0.7 + 0.2 * clamp(flutterAmount, 0, 1);

          if ((this.random() + 1) * 0.5 < chance) {
            this.flutterEnv =
              flutterAmount * (0.55 + ((this.random() + 1) * 0.5) * 0.35);
            this.flutterPhase = 0;
            this.flutterCooldown = 3 + ((this.random() + 1) * 0.5) * 3;
            this.filters.flutter.z1 = 0;
            this.filters.flutter.z2 = 0;
          }
        }

        this.boostArmed = false;
      }

      this.flutterCooldown = Math.max(0, this.flutterCooldown - 1 / fs);
      const rpmProgress = clamp((rpm - config.idle) / 2200, 0, 1);
      const rpmFade = 1 - rpmProgress * rpmProgress * (3 - 2 * rpmProgress);
      const brapWindow =
        idleBrap * rpmFade * (1 - 0.35 * clamp(throttle, 0, 1));
      let brapGate = 0;

      if (brapWindow > 0.001) {
        this.brapSlowPhase += (TWO_PI * 0.35) / fs;
        if (this.brapSlowPhase >= TWO_PI) {
          this.brapSlowPhase -= TWO_PI;
        }

        const baseBrapHz = 2.0 + 7.0 * brapRateNorm;
        const accelBoost =
          1 + 2.6 * rpmProgress + 0.65 * clamp(throttle, 0, 1);
        const brapHz =
          baseBrapHz *
          accelBoost *
          this.brapRateJitter *
          (1 + 0.08 * Math.sin(this.brapSlowPhase));
        this.brapPhase += brapHz / fs;
        if (this.brapPhase >= 1) {
          this.brapPhase -= 1;
          const r1 = 0.5 * (this.random() + 1);
          const r2 = 0.5 * (this.random() + 1);
          this.brapAccent = 0.78 + 0.42 * r1;
          this.brapRateJitter = 0.87 + 0.28 * r2;
        }

        // First speed up the brap-pause cadence, then widen duty smoothly into continuous snarl
        const duty = clamp(
          0.35 + 0.65 * Math.pow(rpmProgress, 1.55),
          0.35,
          1,
        );
        if (duty >= 0.99) {
          brapGate = 1;
        } else if (this.brapPhase < duty) {
          const u = this.brapPhase / duty;
          // Fast attack, rapid multi-pulse burst plateau, crisp release into a deep overlap pause
          const rise = clamp(u / 0.12, 0, 1);
          const fall = clamp((1 - u) / 0.18, 0, 1);
          const env =
            0.5 * (1 - Math.cos(Math.PI * rise)) *
            0.5 * (1 - Math.cos(Math.PI * fall));
          brapGate = env * this.brapAccent;
        }
      }

      const omega = (rpm * TWO_PI) / 60;

      this.crankPhase += omega / fs;
      if (this.crankPhase >= FOUR_PI) {
        this.crankPhase -= FOUR_PI;
      }

      let pulses = 0;
      let brap = 0;

      if (omega > 1) {
        const inverseOmega = 1 / omega;
        const sharpness =
          (config.pulseSharpness ?? 1) * collectorSharpness;
        const tone = 190 * (config.pulseTone ?? 1) * collectorTone;
        const bodyTone = 78 * (0.8 + 0.2 * (config.pulseTone ?? 1));
        const tauFast = (0.0015 + 0.0019 * (1 - throttle)) * sharpness;
        const tauSlow = (0.008 + 0.009 * (1 - throttle)) * sharpness;
        const fastNoiseMix = 0.34 * (1 - 0.85 * brapWindow);

        for (let c = 0; c < offsets.length; c += 1) {
          let delta = this.crankPhase - offsets[c];
          if (delta < 0) {
            delta += FOUR_PI;
          }

          const bank = config.banks[c] ?? 0;
          const otherBank = 1 - bank;
          const delay =
            (config.bankDelays[bank] ?? 0) + unequalDelay * bank;
          const time = delta * inverseOmega - delay;
          if (time < 0 || time > 0.09) {
            continue;
          }

          const envelopeFast = Math.exp(-time / tauFast);
          const envelopeSlow = Math.exp(-time / tauSlow);
          const noise = this.random();

          const pulse =
            envelopeFast *
              (0.52 * Math.sin(TWO_PI * tone * time) + fastNoiseMix * noise) +
            envelopeSlow * 0.72 * Math.sin(TWO_PI * bodyTone * time);

          // Tailpipe "blup" resonance: downward-sweeping pressure pulse with warm pipe harmonics, no white-noise static
          const blupPhi =
            TWO_PI * (76 * time + (135 / 32) * (1 - Math.exp(-time * 32)));
          const rawRotaryBlup =
            0.68 * Math.sin(blupPhi) +
            0.34 * Math.sin(2 * blupPhi) +
            0.14 * Math.sin(3 * blupPhi);
          const brapRotaryPulse =
            brapWindow > 0.01
              ? Math.exp(-time / (tauSlow * 0.95)) *
                brapWindow *
                Math.tanh(rawRotaryBlup * 1.55) *
                0.86
              : 0;

          const bankGain =
            (config.bankGains[bank] ?? 1) * (1 - crossBank) +
            (config.bankGains[otherBank] ?? 1) * crossBank;
          pulses += (pulse + brapRotaryPulse) * this.cylinderTrim[c] * bankGain;
        }

        const firingFrequency = (rpm / 120) * offsets.length;
        const pulseNormalization = 1 / (1 + firingFrequency * 0.012);
        const rpmGain =
          0.9 +
          0.3 *
            clamp(
              (rpm - 900) / Math.max(config.limiter - 900, 1),
              0,
              1,
            );
        pulses *=
          pulseNormalization * (0.55 + 0.5 * throttle) * 1.45 * rpmGain * turboMuffle;
      }

      if (brapWindow > 0.001) {
        this.brapSubPhase += (TWO_PI * (64 + 34 * brapGate)) / fs;
        if (this.brapSubPhase >= TWO_PI) {
          this.brapSubPhase -= TWO_PI;
        }

        // Rhythmic, syncopated soft tailpipe "blup-pop" burble (never metronomic or harsh white noise)
        this.burbleWait -= 1 / fs;
        if (this.burbleWait <= 0) {
          const rPitch = 0.5 * (this.random() + 1);
          const rAmp = 0.5 * (this.random() + 1);
          const rGap = 0.5 * (this.random() + 1);
          this.burbleTime = 0;
          this.burbleFreqSpan = 125 + 85 * rPitch;
          this.burbleEnv =
            (0.65 + 0.5 * rAmp) * (0.2 + 0.8 * Math.min(brapGate, 1));

          if (this.burbleBurstLeft > 0) {
            this.burbleBurstLeft -= 1;
            this.burbleWait = (0.042 + 0.038 * rGap) / (1 + 0.8 * rpmProgress);
          } else {
            const roll = 0.5 * (this.random() + 1);
            this.burbleBurstLeft = roll > 0.72 ? 2 : roll > 0.35 ? 1 : 0;
            this.burbleWait = (0.12 + 0.24 * rGap) / (1 + 0.9 * rpmProgress);
          }
        }

        let tailBurble = 0;
        if (this.burbleEnv > 0.002) {
          this.burbleTime += 1 / fs;
          const bt = this.burbleTime;
          const burblePhi =
            TWO_PI *
            (86 * bt + (this.burbleFreqSpan / 48) * (1 - Math.exp(-bt * 48)));
          const burbleWave =
            0.78 * Math.sin(burblePhi) + 0.28 * Math.sin(2 * burblePhi);
          tailBurble = Math.tanh(burbleWave * 1.45) * this.burbleEnv * 0.2;
          this.burbleEnv *= 0.996;
        } else {
          this.burbleEnv = 0;
        }

        const exhaustBlupRes =
          this.filters.gargle.process(
            Math.tanh(
              (0.75 * Math.sin(this.brapSubPhase) +
                0.35 * Math.sin(2 * this.brapSubPhase)) *
                1.5,
            ),
          ) * 0.65;

        const brapEnvelope =
          (1 - 0.96 * brapWindow) +
          (1.38 - 0.44 * rpmProgress) * brapWindow * brapGate;

        pulses *= brapEnvelope;
        pulses += exhaustBlupRes * 0.26 * brapWindow * brapGate;
        brap =
          (exhaustBlupRes * (0.008 + 0.31 * brapGate) + tailBurble) *
          brapWindow;
      }

      this.lopePhase += (TWO_PI * 1.7) / fs;
      if (this.lopePhase >= TWO_PI) {
        this.lopePhase -= TWO_PI;
      }

      if (throttle < 0.08) {
        pulses *= 1 + 0.02 * Math.sin(this.lopePhase);
      }

      // limiter gate: only when the driver is actually on the throttle
      if (rpm > limiterStart && throttle > 0.15) {
        this.limiterPhase += 14 / fs;
        if (this.limiterPhase >= 1) {
          this.limiterPhase -= 1;
        }

        pulses *= this.limiterPhase < 0.5 ? 1 : 0.35;

        if (this.random() > 0.997) {
          this.popEnv = 0.75 * popAmount;
        }
      }

      if (
        popAmount > 0 &&
        throttle < 0.06 &&
        rpm > config.idle * 1.45 &&
        this.random() > 0.99998
      ) {
        this.popEnv = (0.45 + this.random() * 0.4) * popAmount;
      }

      this.camPhase += rpm / 120 / fs;
      if (this.camPhase >= 1) {
        this.camPhase -= 1;
        this.tickEnv = 1;
      }

      this.tickEnv *= 0.9975;
      this.popEnv *= 0.999;

      let signal = this.filters.hp.process(pulses);
      signal = this.filters.body.process(signal);
      signal = this.filters.presence.process(signal);
      signal = this.filters.lowpass.process(signal);

      const currentDrive =
        drive + 0.7 * throttle + 0.65 * brapWindow * brapGate;
      signal = Math.tanh(signal * currentDrive) / satNormalizer;

      const intake =
        this.filters.intake.process(this.random()) *
        (0.0025 + 0.024 * throttle) *
        (0.5 + rpm / Math.max(config.limiter, 1)) *
        (1 - 0.55 * brapWindow * (1 - clamp(brapGate, 0, 1)));

      const superchargeLevel =
        induction === 'supercharged'
          ? turboWhistle *
            (0.2 + 0.8 * throttle) *
            clamp(rpm / Math.max(config.limiter, 1), 0.15, 1)
          : 0;
      const turboLevel =
        induction === 'turbo' ? turboWhistle * this.turboSpin : superchargeLevel;
      const whistle =
        this.filters.whistle.process(this.random()) *
        turboLevel *
        0.22 *
        blowAmount;

      const turboToneFrequency =
        3200 + 4200 * clamp(this.turboSpin, 0, 1);
      this.turboTonePhase += (TWO_PI * turboToneFrequency) / fs;
      if (this.turboTonePhase >= TWO_PI) {
        this.turboTonePhase -= TWO_PI;
      }

      const turboTone =
        induction === 'turbo'
          ? Math.sin(this.turboTonePhase) *
            turboWhistle *
            this.turboSpin *
            0.07
          : 0;

      const superchargeToneFrequency =
        3600 +
        6200 * clamp(rpm / Math.max(config.limiter, 1), 0, 1);
      this.superchargerPhase += (TWO_PI * superchargeToneFrequency) / fs;
      if (this.superchargerPhase >= TWO_PI) {
        this.superchargerPhase -= TWO_PI;
      }

      const superchargeTone =
        induction === 'supercharged'
          ? Math.sin(this.superchargerPhase) *
            turboWhistle *
            (0.15 + 0.85 * throttle) *
            0.045
          : 0;

      const rotorFreq =
        1150 + 2350 * clamp(rpm / Math.max(config.limiter, 1), 0, 1);
      this.rotorWhinePhase += (TWO_PI * rotorFreq) / fs;
      if (this.rotorWhinePhase >= TWO_PI) {
        this.rotorWhinePhase -= TWO_PI;
      }

      const rotorTone =
        rotorWhine > 0
          ? Math.sin(this.rotorWhinePhase) *
            rotorWhine *
            (0.045 + 0.035 * throttle) *
            clamp(rpm / 850, 0.25, 1.15)
          : 0;

      let flutter = 0;

      if (this.flutterEnv > 0.0005) {
        this.flutterPhase += (3.5 + 11.5 * flutterPitch) / fs;
        if (this.flutterPhase >= 1) {
          this.flutterPhase -= 1;
        }

        const gate = Math.pow(
          Math.max(0, Math.sin(TWO_PI * this.flutterPhase)),
          5,
        );
        flutter =
          this.filters.flutter.process(this.random()) *
          this.flutterEnv *
          gate *
          0.95 *
          flutterGain;
        this.flutterEnv *= 0.99992;
      } else {
        this.flutterEnv = 0;
      }

      const mechanical =
        (this.random() - this.random()) *
        this.tickEnv *
        (0.015 + 0.02 * throttle) *
        (1 - 0.97 * brapWindow);

      const pop = this.filters.pop.process(this.random()) * this.popEnv * 0.9;

      signal =
        signal +
        intake +
        whistle +
        turboTone +
        superchargeTone +
        rotorTone +
        brap +
        mechanical +
        pop +
        flutter;
      signal *= volume;

      if (!Number.isFinite(signal)) {
        signal = 0;
      }

      signal = clamp(signal, -1, 1);

      const delayed = this.stereoBuffer[this.stereoIndex];
      this.stereoBuffer[this.stereoIndex] = signal;
      this.stereoIndex = (this.stereoIndex + 1) % this.stereoBuffer.length;

      left[i] = signal;
      right[i] = signal * 0.88 + delayed * 0.12;
    }

    return true;
  }
}

registerProcessor('engine-processor', EngineProcessor);
