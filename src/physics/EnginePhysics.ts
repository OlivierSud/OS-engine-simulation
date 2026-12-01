import type { EngineSpec } from '../config/engines';
import { Drivetrain } from './Drivetrain';
import { Vehicle } from './Vehicle';

const TWO_PI = Math.PI * 2;
const FIXED_STEP = 1 / 240;
const MAX_STEPS = 32;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Minimal but credible four-stroke engine + drivetrain + vehicle model.
 *
 * Supports both free-revving neutral (default) and loaded in-gear driving
 * with clutch slip at launch, shift delay, downshift rev-match, and braking.
 */
export class EnginePhysics {
  rpm = 0;
  throttle = 0;
  running = false;
  starting = false;

  readonly drivetrain = new Drivetrain();
  readonly vehicle = new Vehicle();

  autoShift = false;
  private autoShiftCooldown = 0;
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

  get gear(): number {
    return this.drivetrain.gear;
  }

  get gearLabel(): string {
    return this.drivetrain.gearLabel;
  }

  get speedKmh(): number {
    return this.vehicle.speedKmh;
  }

  get brake(): number {
    return this.vehicle.brake;
  }

  get shifting(): boolean {
    return this.drivetrain.shifting;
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
    this.drivetrain.clutch = 0;
  }

  setThrottle(value: number): void {
    this.throttleTarget = clamp(value, 0, 1);
  }

  setBrake(value: number): void {
    this.vehicle.setBrake(value);
  }

  setAutoShift(enabled: boolean): void {
    this.autoShift = enabled;
    this.autoShiftCooldown = 0;
  }

  shiftUp(): boolean {
    const changed = this.drivetrain.shiftUp();
    if (changed) {
      this.autoShiftCooldown = 1.0;
    }
    return changed;
  }

  shiftDown(): boolean {
    const changed = this.drivetrain.shiftDown();
    if (changed) {
      if (this.drivetrain.gear === 0) {
        this.autoShift = false;
      }
      this.autoShiftCooldown = 1.0;
    }
    return changed;
  }

  setNeutral(): boolean {
    this.autoShift = false;
    this.autoShiftCooldown = 0;
    return this.drivetrain.setNeutral();
  }

  setGear(gear: number): boolean {
    const changed = this.drivetrain.setGear(gear);
    if (changed) {
      if (this.drivetrain.gear === 0) {
        this.autoShift = false;
      }
      this.autoShiftCooldown = 1.0;
    }
    return changed;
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

  private computeThrottleTarget(): number {
    if (!this.running) {
      return 0;
    }

    if (this.drivetrain.shifting) {
      if (this.drivetrain.shiftDirection === 'up') {
        return 0;
      }

      if (this.drivetrain.shiftDirection === 'down') {
        const coupled = this.drivetrain.coupledRpm(
          this.vehicle.speedMs,
          this.vehicle.config.wheelRadiusM,
        );
        const matchTarget = clamp(coupled, this.spec.idle, this.spec.limiter);
        if (this.rpm < matchTarget) {
          return Math.max(
            this.throttleTarget,
            clamp((matchTarget - this.rpm) / 600, 0.25, 0.85),
          );
        }
      }
    }

    return this.throttleTarget;
  }

  private stepAutoShift(h: number): void {
    if (this.autoShiftCooldown > 0) {
      this.autoShiftCooldown = Math.max(0, this.autoShiftCooldown - h);
    }

    if (!this.autoShift || !this.running || this.drivetrain.shifting) {
      return;
    }

    if (this.drivetrain.gear === 0) {
      if (this.throttleTarget > 0.1 || this.vehicle.speedMs > 1) {
        this.drivetrain.shiftUp();
        this.autoShiftCooldown = 0.45;
      }
      return;
    }

    if (this.autoShiftCooldown > 0) {
      return;
    }

    const rpmSpan = Math.max(1000, this.spec.softLimiter - this.spec.idle);
    const upshiftRpm =
      this.spec.idle + rpmSpan * (0.45 + 0.5 * this.throttleTarget);

    if (
      this.drivetrain.gear < this.drivetrain.maxGear &&
      this.drivetrain.clutch > 0.85 &&
      this.vehicle.brake < 0.2 &&
      this.throttleTarget > 0.1 &&
      this.rpm >= upshiftRpm
    ) {
      this.drivetrain.shiftUp();
      this.autoShiftCooldown = 0.45;
      return;
    }

    if (this.drivetrain.gear > 1) {
      const lowerRpm = this.drivetrain.coupledRpm(
        this.vehicle.speedMs,
        this.vehicle.config.wheelRadiusM,
        this.drivetrain.gear - 1,
      );
      const safeDownshiftLimit = this.spec.softLimiter * 0.84;
      const lowRpmThreshold = this.spec.idle + rpmSpan * 0.24;
      const kickdownThreshold = this.spec.idle + rpmSpan * 0.52;
      const needsDownshift =
        this.rpm <= lowRpmThreshold ||
        (this.throttleTarget > 0.8 && this.rpm <= kickdownThreshold);

      if (needsDownshift && lowerRpm < safeDownshiftLimit) {
        this.drivetrain.shiftDown();
        this.autoShiftCooldown = 0.45;
      }
    }
  }

  private step(h: number): void {
    this.vehicle.updateBrake(h);
    this.drivetrain.stepShift(h);
    this.stepAutoShift(h);

    const target = this.computeThrottleTarget();
    // A real throttle body opens in well under 100 ms. Keeping this fast is
    // important: a slow ramp here reads as input latency in both the gauge and
    // the sound, before the engine inertia has even had a chance to respond.
    const rate = target > this.throttle ? 18 : 22;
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
        const reactivityScale = 0.65 + 0.35 * reactivity;
        torque -=
          closedThrottle *
          torqueScale *
          reactivityScale *
          (75 * overrunFactor + rpmAboveIdle * 0.014);
      }
    } else {
      torque -= Math.max(60, this.spec.peakTorqueNm * 0.45);
    }

    const friction = this.rpm > 1 ? 9 + this.rpm * 0.0035 : 4;
    const pumping = this.rpm > 1 ? (1 - this.throttle) * this.rpm * 0.0022 : 0;
    const engineNetTorque = torque - friction - pumping;
    const omega = (this.rpm * TWO_PI) / 60;

    const totalRatio = this.drivetrain.getTotalRatio();
    const coupled =
      this.running && totalRatio > 0 && !this.drivetrain.shifting;

    if (!coupled) {
      this.drivetrain.clutch = 0;
      this.vehicle.integrate(0, h);
      const nextOmega = Math.max(
        0,
        omega + (engineNetTorque / this.spec.inertiaKgM2) * h,
      );
      this.rpm = (nextOmega * 60) / TWO_PI;
    } else {
      const wheelRadius = this.vehicle.config.wheelRadiusM;
      const coupledRpm = this.drivetrain.coupledRpm(
        this.vehicle.speedMs,
        wheelRadius,
      );
      const coupledOmega = (coupledRpm * TWO_PI) / 60;

      const atLaunchStop =
        coupledRpm < this.spec.idle * 1.05 &&
        (this.throttle < 0.04 || this.vehicle.brake > 0.15);

      let targetClutch = 1;
      if (atLaunchStop) {
        targetClutch = 0;
      } else if (coupledRpm < this.spec.idle * 1.15) {
        const launchEngagement = clamp(
          (this.rpm - this.spec.idle * 0.78) / 1200,
          0.25,
          1,
        );
        targetClutch = launchEngagement * clamp(this.throttle * 2.2, 0.35, 1);
      }

      const clutchRate = targetClutch > this.drivetrain.clutch ? 9 : 14;
      this.drivetrain.clutch += clamp(
        targetClutch - this.drivetrain.clutch,
        -clutchRate * h,
        clutchRate * h,
      );

      const speedSynced = Math.abs(this.rpm - coupledRpm) < 180;
      const locked =
        this.drivetrain.clutch > 0.92 &&
        speedSynced &&
        coupledRpm >= this.spec.idle * 0.95;

      if (locked) {
        this.drivetrain.clutch = 1;
        const reflectedInertia = this.drivetrain.reflectedInertiaKgM2(
          this.vehicle.config.massKg,
          wheelRadius,
        );
        const totalInertia = this.spec.inertiaKgM2 + reflectedInertia;
        const resistiveTorque =
          (this.vehicle.resistiveForce() * wheelRadius) / totalRatio;
        const coupledNetTorque = engineNetTorque - resistiveTorque;
        const nextOmega = Math.max(0, omega + (coupledNetTorque / totalInertia) * h);

        this.rpm = (nextOmega * 60) / TWO_PI;
        this.vehicle.speedMs = Math.max(0, (nextOmega / totalRatio) * wheelRadius);
      } else {
        const maxClutchTorque = Math.max(300, this.spec.peakTorqueNm * 2.4);
        const slipRatio = clamp((omega - coupledOmega) / 55, -1, 1);
        const clutchTorque = this.drivetrain.clutch * maxClutchTorque * slipRatio;

        const nextOmega = Math.max(
          0,
          omega + ((engineNetTorque - clutchTorque) / this.spec.inertiaKgM2) * h,
        );
        this.rpm = (nextOmega * 60) / TWO_PI;

        const driveForce = (clutchTorque * totalRatio) / wheelRadius;
        this.vehicle.integrate(driveForce, h);
      }
    }

    if (this.rpm < 0.5) {
      this.rpm = 0;
    }
  }
}
