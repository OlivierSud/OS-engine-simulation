const TWO_PI = Math.PI * 2;

export interface DrivetrainConfig {
  gearRatios: readonly number[];
  finalDrive: number;
  shiftTimeS: number;
}

export const DEFAULT_DRIVETRAIN_CONFIG: DrivetrainConfig = {
  gearRatios: [3.45, 2.05, 1.42, 1.08, 0.86, 0.71],
  finalDrive: 3.9,
  shiftTimeS: 0.14,
};

export type ShiftDirection = 'up' | 'down' | 'none';

/**
 * Six-speed manual/sequential transmission with shift delay, clutch state,
 * and downshift rev-match target calculation.
 */
export class Drivetrain {
  /** 0 = Neutral, 1..gearRatios.length = forward gear. */
  gear = 0;
  clutch = 0;
  shiftTimer = 0;
  shiftDirection: ShiftDirection = 'none';

  constructor(public readonly config: DrivetrainConfig = DEFAULT_DRIVETRAIN_CONFIG) {}

  get maxGear(): number {
    return this.config.gearRatios.length;
  }

  get shifting(): boolean {
    return this.shiftTimer > 0;
  }

  get gearLabel(): string {
    return this.gear === 0 ? 'N' : String(this.gear);
  }

  getTotalRatio(gear = this.gear): number {
    if (gear <= 0 || gear > this.maxGear) {
      return 0;
    }

    return this.config.gearRatios[gear - 1] * this.config.finalDrive;
  }

  shiftUp(): boolean {
    if (this.gear >= this.maxGear) {
      return false;
    }

    return this.engageGear(this.gear + 1, 'up');
  }

  shiftDown(): boolean {
    if (this.gear <= 0) {
      return false;
    }

    return this.engageGear(this.gear - 1, 'down');
  }

  setNeutral(): boolean {
    if (this.gear === 0) {
      return false;
    }

    this.gear = 0;
    this.shiftTimer = 0;
    this.shiftDirection = 'none';
    this.clutch = 0;
    return true;
  }

  setGear(targetGear: number): boolean {
    const clamped = Math.max(0, Math.min(this.maxGear, Math.round(targetGear)));

    if (clamped === this.gear) {
      return false;
    }

    if (clamped === 0) {
      return this.setNeutral();
    }

    const direction: ShiftDirection = clamped > this.gear ? 'up' : 'down';
    return this.engageGear(clamped, direction);
  }

  coupledRpm(speedMs: number, wheelRadiusM: number, gear = this.gear): number {
    const ratio = this.getTotalRatio(gear);
    if (ratio <= 0 || speedMs <= 0) {
      return 0;
    }

    const wheelOmega = speedMs / wheelRadiusM;
    return ((wheelOmega * ratio) * 60) / TWO_PI;
  }

  reflectedInertiaKgM2(massKg: number, wheelRadiusM: number): number {
    const ratio = this.getTotalRatio();
    if (ratio <= 0) {
      return 0;
    }

    return (massKg * wheelRadiusM * wheelRadiusM) / (ratio * ratio);
  }

  stepShift(dt: number): void {
    if (this.shiftTimer <= 0) {
      this.shiftTimer = 0;
      this.shiftDirection = 'none';
      return;
    }

    this.shiftTimer = Math.max(0, this.shiftTimer - dt);
    if (this.shiftTimer === 0) {
      this.shiftDirection = 'none';
    }
  }

  private engageGear(targetGear: number, direction: ShiftDirection): boolean {
    const wasNeutral = this.gear === 0;
    this.gear = targetGear;
    this.shiftDirection = wasNeutral ? 'none' : direction;
    this.shiftTimer = wasNeutral ? 0.05 : this.config.shiftTimeS;
    this.clutch = 0;
    return true;
  }
}
