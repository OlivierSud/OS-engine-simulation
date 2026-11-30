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
  idle: 850,
  limiter: 6800,
  softLimiter: 6600,
  exhaust: {
    lowpassHz: 2200,
    drive: 1.6,
    bodyGainDb: 4.5,
    presenceGainDb: 2.5,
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

  constructor() {
    super();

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
      pop: new Biquad(),
    };

    this.popEnv = 0;
    this.tickEnv = 0;
    this.limiterPhase = 0;
    this.lopePhase = 0;
    this.stereoBuffer = new Float32Array(24);
    this.stereoIndex = 0;
    this.cylinderTrim = [1, 1, 1, 1];

    this.configure(this.config);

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

    this.config = {
      ...this.config,
      ...config,
      exhaust: {
        ...this.config.exhaust,
        ...(config.exhaust || {}),
      },
    };

    const count = this.config.firingOffsets.length;
    this.cylinderTrim = new Array(count)
      .fill(1)
      .map(() => 0.9 + Math.random() * 0.2);

    Object.values(this.filters).forEach((filter) => filter.reset());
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
    const cutoff =
      exhaust.lowpassHz * (0.58 + 0.84 * brightnessAverage) + 900 * throttleAverage;

    this.filters.hp.highpass(fs, 34, 0.7);
    this.filters.body.peaking(fs, 108, 0.9, exhaust.bodyGainDb);
    this.filters.presence.peaking(fs, 310, 1.15, exhaust.presenceGainDb);
    this.filters.lowpass.lowpass(fs, cutoff, 0.72);
    this.filters.intake.bandpass(fs, 620 + 260 * throttleAverage, 0.8);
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
      const omega = (rpm * TWO_PI) / 60;

      this.crankPhase += omega / fs;
      if (this.crankPhase >= FOUR_PI) {
        this.crankPhase -= FOUR_PI;
      }

      let pulses = 0;

      if (omega > 1) {
        const inverseOmega = 1 / omega;
        const tauFast = 0.0015 + 0.0019 * (1 - throttle);
        const tauSlow = 0.008 + 0.009 * (1 - throttle);

        for (let c = 0; c < offsets.length; c += 1) {
          let delta = this.crankPhase - offsets[c];
          if (delta < 0) {
            delta += FOUR_PI;
          }

          const time = delta * inverseOmega;
          if (time > 0.09) {
            continue;
          }

          const envelopeFast = Math.exp(-time / tauFast);
          const envelopeSlow = Math.exp(-time / tauSlow);
          const noise = this.random();

          const pulse =
            envelopeFast *
              (0.52 * Math.sin(TWO_PI * 190 * time) + 0.34 * noise) +
            envelopeSlow * 0.72 * Math.sin(TWO_PI * 78 * time);

          pulses += pulse * this.cylinderTrim[c];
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
          pulseNormalization * (0.55 + 0.5 * throttle) * 1.45 * rpmGain;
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
          this.popEnv = 0.75;
        }
      }

      if (
        throttle < 0.06 &&
        rpm > config.idle * 1.45 &&
        this.random() > 0.99998
      ) {
        this.popEnv = 0.45 + this.random() * 0.4;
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

      const currentDrive = drive + 0.7 * throttle;
      signal = Math.tanh(signal * currentDrive) / satNormalizer;

      const intake =
        this.filters.intake.process(this.random()) *
        (0.015 + 0.09 * throttle) *
        (0.5 + rpm / Math.max(config.limiter, 1));

      const mechanical =
        (this.random() - this.random()) *
        this.tickEnv *
        (0.015 + 0.02 * throttle);

      const pop = this.filters.pop.process(this.random()) * this.popEnv * 0.9;

      signal = signal + intake + mechanical + pop;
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
