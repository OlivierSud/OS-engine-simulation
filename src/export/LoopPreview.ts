/**
 * Seamless `AudioBufferSourceNode` loop preview player for rendered audio.
 */
export class LoopPreview {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private playing = false;
  private startedAt = 0;
  private loopDuration = 1;

  get isPlaying(): boolean {
    return this.playing;
  }

  get currentLoopNumber(): number {
    if (!this.playing || !this.ctx || this.loopDuration <= 0) {
      return 0;
    }

    const elapsed = Math.max(0, this.ctx.currentTime - this.startedAt);
    return Math.floor(elapsed / this.loopDuration) + 1;
  }

  async start(
    channels: readonly Float32Array[],
    sampleRate: number,
    volume: number,
  ): Promise<void> {
    this.stop();

    const AudioCtx =
      window.AudioContext ??
      (window as typeof window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioCtx) {
      throw new Error('Web Audio API is not supported by this browser.');
    }

    if (!this.ctx || this.ctx.sampleRate !== sampleRate) {
      if (this.ctx) {
        void this.ctx.close();
      }
      this.ctx = new AudioCtx({ sampleRate });
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    const frameCount = channels[0]?.length ?? 0;
    if (frameCount === 0) {
      return;
    }

    const buffer = this.ctx.createBuffer(channels.length, frameCount, sampleRate);
    channels.forEach((data, index) => {
      buffer.copyToChannel(new Float32Array(data), index);
    });

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const gain = this.ctx.createGain();
    gain.gain.value = Math.min(1, Math.max(0, volume));

    source.connect(gain).connect(this.ctx.destination);
    source.start(0);

    this.source = source;
    this.gainNode = gain;
    this.startedAt = this.ctx.currentTime;
    this.loopDuration = frameCount / sampleRate;
    this.playing = true;
  }

  setVolume(volume: number): void {
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(
        Math.min(1, Math.max(0, volume)),
        this.ctx.currentTime,
        0.03,
      );
    }
  }

  stop(): void {
    if (this.source) {
      try {
        this.source.stop();
      } catch {
        /* Source may already be stopped. */
      }
      this.source.disconnect();
      this.source = null;
    }

    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }

    this.playing = false;
  }

  dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
