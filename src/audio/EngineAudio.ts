import type { DspConfig } from '../config/engines';

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Owns the realtime audio graph.
 *
 * The synthesis itself lives in `public/worklets/engine-processor.js` so that the
 * exact same DSP can later be used by an OfflineAudioContext for WAV export.
 */
export class EngineAudio {
  private ctx: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private master: GainNode | null = null;
  private ready = false;
  private brightness = 0.5;
  private readonly lastParams = new Map<string, number>();

  get initialized(): boolean {
    return this.ready;
  }

  get contextState(): AudioContextState | 'unavailable' {
    return this.ctx?.state ?? 'unavailable';
  }

  async init(config: DspConfig): Promise<void> {
    if (this.ready) {
      this.setConfig(config);
      await this.resume();
      return;
    }

    const AudioContextCtor =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioContextCtor) {
      throw new Error('Web Audio API is not supported by this browser.');
    }

    if (typeof AudioWorkletNode === 'undefined') {
      throw new Error('AudioWorklet is not supported by this browser.');
    }

    const ctx = new AudioContextCtor({ latencyHint: 'interactive' });
    this.ctx = ctx;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      if (!ctx.audioWorklet) {
        throw new Error('AudioWorklet is not supported by this browser.');
      }

      const workletUrl = new URL(
        `${import.meta.env.BASE_URL}worklets/engine-processor.js`,
        window.location.href,
      ).href;

      await ctx.audioWorklet.addModule(workletUrl);

      const node = new AudioWorkletNode(ctx, 'engine-processor', {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        parameterData: {
          rpm: config.idle,
          throttle: 0,
          volume: 0,
          brightness: this.brightness,
        },
      });

      const master = ctx.createGain();
      master.gain.value = 1;

      node.connect(master).connect(ctx.destination);

      this.node = node;
      this.master = master;
      this.ready = true;
      this.lastParams.clear();
      this.setConfig(config);

      await this.resume();
    } catch (error) {
      this.node?.disconnect();
      this.master?.disconnect();
      this.node = null;
      this.master = null;
      this.ready = false;
      this.ctx = null;
      void ctx.close();
      throw error;
    }
  }

  async resume(): Promise<void> {
    if (this.ctx && this.ctx.state !== 'running') {
      await this.ctx.resume();
    }
  }

  setConfig(config: DspConfig): void {
    this.node?.port.postMessage({ type: 'config', config });
  }

  setRpm(rpm: number): void {
    this.setParam('rpm', rpm, 0.008, 0, 12000);
  }

  setThrottle(value: number): void {
    this.setParam('throttle', value, 0.01, 0, 1);
  }

  setVolume(value: number): void {
    this.setParam('volume', value, 0.06, 0, 1);
  }

  setBrightness(value: number): void {
    this.brightness = clamp(value, 0, 1);
    this.setParam('brightness', this.brightness, 0.08, 0, 1);
  }

  dispose(): void {
    this.node?.disconnect();
    this.master?.disconnect();

    if (this.ctx) {
      void this.ctx.close();
    }

    this.ctx = null;
    this.node = null;
    this.master = null;
    this.ready = false;
    this.lastParams.clear();
  }

  private setParam(
    name: string,
    value: number,
    timeConstant: number,
    min: number,
    max: number,
  ): void {
    if (!this.ctx || !this.node) {
      return;
    }

    const param = this.node.parameters.get(name);

    if (!param) {
      return;
    }

    const next = clamp(value, min, max);
    const previous = this.lastParams.get(name);

    if (previous !== undefined && Math.abs(previous - next) < 0.0001) {
      return;
    }

    this.lastParams.set(name, next);
    param.setTargetAtTime(next, this.ctx.currentTime, timeConstant);
  }
}
