function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export interface VehicleConfig {
  massKg: number;
  wheelRadiusM: number;
  dragAreaM2: number;
  rollingResistanceCoeff: number;
  maxBrakeForceN: number;
}

export const DEFAULT_VEHICLE_CONFIG: VehicleConfig = {
  massKg: 1320,
  wheelRadiusM: 0.32,
  dragAreaM2: 0.68,
  rollingResistanceCoeff: 0.015,
  maxBrakeForceN: 10500,
};

const AIR_DENSITY = 1.225;
const GRAVITY = 9.81;

/**
 * Longitudinal vehicle model: mass, wheel radius, rolling resistance,
 * aerodynamic drag, and braking force.
 */
export class Vehicle {
  speedMs = 0;
  brake = 0;
  private brakeTarget = 0;

  constructor(public readonly config: VehicleConfig = DEFAULT_VEHICLE_CONFIG) {}

  get speedKmh(): number {
    return this.speedMs * 3.6;
  }

  get wheelAngularVelocity(): number {
    return this.speedMs / this.config.wheelRadiusM;
  }

  setBrake(value: number): void {
    this.brakeTarget = clamp(value, 0, 1);
  }

  reset(): void {
    this.speedMs = 0;
    this.brake = 0;
    this.brakeTarget = 0;
  }

  updateBrake(dt: number): void {
    const rate = this.brakeTarget > this.brake ? 14 : 18;
    const maxDelta = rate * dt;
    this.brake += clamp(this.brakeTarget - this.brake, -maxDelta, maxDelta);
  }

  /**
   * Computes total longitudinal resistive force (N) opposing forward motion.
   */
  resistiveForce(): number {
    if (this.speedMs <= 0.001) {
      return 0;
    }

    const aeroDrag =
      0.5 * AIR_DENSITY * this.config.dragAreaM2 * this.speedMs * this.speedMs;
    const rolling =
      this.config.rollingResistanceCoeff * this.config.massKg * GRAVITY;
    const braking = this.brake * this.config.maxBrakeForceN;

    return aeroDrag + rolling + braking;
  }

  integrate(driveForceN: number, dt: number): void {
    const netForce = driveForceN - this.resistiveForce();
    const accel = netForce / this.config.massKg;
    this.speedMs = Math.max(0, this.speedMs + accel * dt);

    if (this.speedMs < 0.01 && driveForceN <= 0 && this.brake > 0.05) {
      this.speedMs = 0;
    }
  }
}
