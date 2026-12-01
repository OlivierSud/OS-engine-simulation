import type { EngineSpec } from '../config/engines';

const TWO_PI = Math.PI * 2;
const FIXED_STEP = 1 / 240;
const MAX_STEPS = 32;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Minimal but credible four-stroke engine model.
 *
 * The model is intentionally focused on what the sound needs:
 * - a stable idle;
 * - a free-revving neutral behaviour;
 * - a limiter that cuts torque and bounces;
 * - a believable shutdown.
 */
export class EnginePhysics {
  rpm = 0;
  throttle = 0;
  running = false;
  starting = false;

  private throttleTarget = 0;
  private starterTime = 0;
  private cutTimer = 0;
  private accumulator = 0;

  constructor(public spec: EngineSpec) {}

  setSpec(spec: EngineSpec): void {
    this.spec = spec;

    if (this.rpm > spec.limiter) {
      this.rpm = spec.limiter;
    }
  }

  get limiterActive(): boolean {
    return this.running && (this.rpm >= this.spec.softLimiter || this.cutTimer > 0);
  }

  start(): void {
    if (this.running) return;

    this.running = true;
    this.starting = this.rpm < this.spec.idle * 0.8;
    this.starterTime = 0;
    this.throttleTarget = 0;
    this.cutTimer = 0;
    this.accumulator = 0;
  }

  stop(): void {
    this.running = false;
    this.starting = false;
    this.throttleTarget = 0;
  }

  setThrottle(value: number): void {
    this.throttleTarget = clamp(value, 0, 1);
  }

  update(dtSeconds: number): void {
    this.accumulator += clamp(dtSeconds, 0, 0.08);

    let steps = 0;
    while (this.accumulator >= FIXED_STEP && steps < MAX_STEPS) {
      this.step(FIXED_STEP);
      this.accumulator -= FIXED_STEP;
      steps += 1;
    }

    if (steps >= MAX_STEPS) {
      this.accumulator = 0;
    }
  }

  private step(h: number): void {
    const target = this.running ? this.throttleTarget : 0;
    // A real throttle body opens in well under 100 ms. Keeping this fast is
    // important: a slow ramp here reads as input latency in both the gauge and
    // the sound, before the engine inertia has even had a chance to respond.
    const rate = target > this.throttle ? 14 : 16;
    const maxDelta = rate * h;
    this.throttle += clamp(target - this.throttle, -maxDelta, maxDelta);

    if (this.starting) {
      this.starterTime += h;
      if (this.rpm >= this.spec.idle * 0.88 || this.starterTime > 2.2) {
        this.starting = false;
      }
    }

    const normalizedRpm = this.rpm / this.spec.peakTorqueRpm;
    const torqueCurve = clamp(
      1 - 0.55 * (normalizedRpm - 1) * (normalizedRpm - 1),
      0.35,
      1,
    );

    let torque = 0;
    const reactivity = this.spec.reactivity ?? 1;
    const torqueScale = this.spec.peakTorqueNm / 190;

    if (this.running) {
      if (this.starting) {
        torque += 65;
      }

      torque += this.throttle * this.spec.peakTorqueNm * torqueCurve;

      if (this.throttle < 0.08) {
        const idleError = this.spec.idle - this.rpm;
        const idleThrottle = clamp(0.11 + idleError * 0.0032, 0, 0.48);
        torque += idleThrottle * this.spec.peakTorqueNm * torqueCurve;
      }

      if (this.rpm >= this.spec.limiter) {
        this.cutTimer = 0.09;
      }

      if (this.cutTimer > 0) {
        this.cutTimer -= h;
        torque = 0;
      }

      const closedThrottle = clamp(1 - this.throttle * 1.25, 0, 1);
      if (closedThrottle > 0) {
        const rpmAboveIdle = Math.max(0, this.rpm - this.spec.idle);
        const overrunFactor = clamp(rpmAboveIdle / 750, 0, 1);
        torque -=
          closedThrottle *
          torqueScale *
          reactivity *
          (95 * overrunFactor + rpmAboveIdle * 0.018);
      }
    } else {
      torque -= Math.max(60, this.spec.peakTorqueNm * 0.45);
    }

    const friction = this.rpm > 1 ? 9 + this.rpm * 0.0035 : 4;
    const pumping = this.rpm > 1 ? (1 - this.throttle) * this.rpm * 0.0022 : 0;
    const netTorque = torque - friction - pumping;
    const omega = (this.rpm * TWO_PI) / 60;
    const nextOmega = Math.max(0, omega + (netTorque / this.spec.inertiaKgM2) * h);

    this.rpm = (nextOmega * 60) / TWO_PI;

    if (this.rpm < 0.5) {
      this.rpm = 0;
    }
  }
}
