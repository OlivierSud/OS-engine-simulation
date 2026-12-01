import { describe, expect, it } from 'vitest';
import { I4_ENGINE, V10_ENGINE, type EngineSpec } from '../config/engines';
import { Drivetrain } from './Drivetrain';
import { EnginePhysics } from './EnginePhysics';
import { Vehicle } from './Vehicle';

const STEP = 1 / 60;

function run(physics: EnginePhysics, seconds: number): void {
  const steps = Math.round(seconds / STEP);

  for (let i = 0; i < steps; i += 1) {
    physics.update(STEP);
    expect(physics.rpm).toBeGreaterThanOrEqual(0);
    expect(physics.vehicle.speedMs).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(physics.rpm)).toBe(true);
    expect(Number.isFinite(physics.vehicle.speedMs)).toBe(true);
  }
}

function startAndSettle(spec: EngineSpec = I4_ENGINE): EnginePhysics {
  const physics = new EnginePhysics(spec);
  physics.start();
  run(physics, 3.5);
  return physics;
}

describe('Drivetrain & Vehicle', () => {
  it('computes coherent gear ratios and coupled RPM from speed', () => {
    const drivetrain = new Drivetrain();
    const vehicle = new Vehicle();

    expect(drivetrain.gearLabel).toBe('N');
    expect(drivetrain.getTotalRatio()).toBe(0);

    drivetrain.shiftUp();
    expect(drivetrain.gear).toBe(1);
    expect(drivetrain.gearLabel).toBe('1');

    vehicle.speedMs = 15; // 54 km/h
    const firstRpm = drivetrain.coupledRpm(
      vehicle.speedMs,
      vehicle.config.wheelRadiusM,
    );
    drivetrain.setGear(2);
    const secondRpm = drivetrain.coupledRpm(
      vehicle.speedMs,
      vehicle.config.wheelRadiusM,
    );

    expect(firstRpm).toBeGreaterThan(5000);
    expect(secondRpm).toBeLessThan(firstRpm);
    expect(secondRpm).toBeGreaterThan(3000);
  });
});

describe('EnginePhysics — Phase 4 transmission & vehicle load', () => {
  it('accelerates the vehicle in 1st gear with RPM locked to speed', () => {
    const physics = startAndSettle(I4_ENGINE);
    physics.shiftUp();
    expect(physics.gear).toBe(1);

    physics.setThrottle(1);
    run(physics, 3.0);

    expect(physics.speedKmh).toBeGreaterThan(25);
    expect(physics.drivetrain.clutch).toBe(1);

    const expectedRpm = physics.drivetrain.coupledRpm(
      physics.vehicle.speedMs,
      physics.vehicle.config.wheelRadiusM,
    );
    expect(physics.rpm).toBeCloseTo(expectedRpm, 0);
  });

  it('shifts smoothly from 1st to 2nd and drops RPM to the taller ratio', () => {
    const physics = startAndSettle(I4_ENGINE);
    physics.setGear(1);
    physics.setThrottle(1);
    run(physics, 3.0);

    const speedBeforeShift = physics.speedKmh;
    const rpmBeforeShift = physics.rpm;

    expect(physics.shiftUp()).toBe(true);
    expect(physics.shifting).toBe(true);

    // Finish shift delay and settle into 2nd gear
    run(physics, 0.45);

    expect(physics.gear).toBe(2);
    expect(physics.shifting).toBe(false);
    expect(physics.rpm).toBeLessThan(rpmBeforeShift);
    expect(physics.speedKmh).toBeGreaterThan(speedBeforeShift * 0.9);
  });

  it('rev-matches on downshift without stalling or dipping', () => {
    const physics = startAndSettle(V10_ENGINE);
    physics.setGear(1);
    physics.setThrottle(1);
    run(physics, 1.8);
    physics.shiftUp();
    run(physics, 1.5);
    physics.shiftUp();
    run(physics, 1.5);

    expect(physics.gear).toBe(3);
    physics.setThrottle(0);
    run(physics, 0.4);
    const rpmInThird = physics.rpm;

    expect(physics.shiftDown()).toBe(true);
    run(physics, 0.08);
    expect(physics.shifting).toBe(true);

    run(physics, 0.35);
    expect(physics.gear).toBe(2);
    expect(physics.rpm).toBeGreaterThan(rpmInThird);
  });

  it('returns engine to idle when shifted to neutral at speed', () => {
    const physics = startAndSettle(I4_ENGINE);
    physics.setGear(1);
    physics.setThrottle(1);
    run(physics, 3.0);

    expect(physics.speedKmh).toBeGreaterThan(25);
    physics.setThrottle(0);
    physics.setNeutral();
    run(physics, 2.5);

    expect(physics.gear).toBe(0);
    expect(physics.speedKmh).toBeGreaterThan(10);
    expect(physics.rpm).toBeGreaterThanOrEqual(I4_ENGINE.idle - 40);
    expect(physics.rpm).toBeLessThanOrEqual(I4_ENGINE.idle + 40);
  });

  it('brakes smoothly to a halt in gear without stalling or negative RPM', () => {
    const physics = startAndSettle(I4_ENGINE);
    physics.setGear(1);
    physics.setThrottle(1);
    run(physics, 2.5);

    physics.setThrottle(0);
    physics.setBrake(1);
    run(physics, 3.0);

    expect(physics.speedKmh).toBe(0);
    expect(physics.running).toBe(true);
    expect(physics.rpm).toBeGreaterThanOrEqual(I4_ENGINE.idle - 40);
    expect(physics.rpm).toBeLessThanOrEqual(I4_ENGINE.idle + 40);
  });

  it('auto-shifts up from neutral through multiple gears on throttle and downshifts when slowing', () => {
    const physics = startAndSettle(V10_ENGINE);
    physics.setAutoShift(true);
    expect(physics.gear).toBe(0);

    physics.setThrottle(1);
    run(physics, 4.5);

    expect(physics.gear).toBeGreaterThanOrEqual(2);
    expect(physics.speedKmh).toBeGreaterThan(80);

    physics.setThrottle(0);
    physics.setBrake(1);
    run(physics, 4.0);

    expect(physics.gear).toBe(1);
    expect(physics.speedKmh).toBe(0);
    expect(physics.rpm).toBeGreaterThanOrEqual(V10_ENGINE.idle - 40);
  });
});
