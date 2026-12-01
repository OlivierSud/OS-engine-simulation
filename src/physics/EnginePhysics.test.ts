import { describe, expect, it } from 'vitest';
import { I4_ENGINE } from '../config/engines';
import { EnginePhysics } from './EnginePhysics';

const STEP = 1 / 60;

function run(physics: EnginePhysics, seconds: number): void {
  const steps = Math.round(seconds / STEP);

  for (let index = 0; index < steps; index += 1) {
    physics.update(STEP);
  }
}

function startAndSettle(): EnginePhysics {
  const physics = new EnginePhysics(I4_ENGINE);
  physics.start();
  run(physics, 4);

  return physics;
}

describe('EnginePhysics — I4', () => {
  it('starts and settles at the configured idle', () => {
    const physics = new EnginePhysics(I4_ENGINE);
    physics.start();

    expect(physics.starting).toBe(true);

    run(physics, 4);

    expect(physics.starting).toBe(false);
    expect(physics.rpm).toBeGreaterThanOrEqual(I4_ENGINE.idle - 30);
    expect(physics.rpm).toBeLessThanOrEqual(I4_ENGINE.idle + 30);
    expect(physics.throttle).toBe(0);
  });

  it('responds to a throttle press within 150 ms', () => {
    const physics = startAndSettle();
    const idleRpm = physics.rpm;
    physics.setThrottle(1);
    run(physics, 0.15);

    expect(physics.rpm).toBeGreaterThan(idleRpm + 100);
  });

  it('revs from idle to the limiter in 1.5–3 seconds', () => {
    const physics = startAndSettle();
    physics.setThrottle(1);

    let elapsed = 0;
    let reached = false;

    while (elapsed < 5 && !reached) {
      physics.update(STEP);
      elapsed += STEP;
      reached = physics.rpm >= I4_ENGINE.limiter - 50;
    }

    expect(reached).toBe(true);
    expect(elapsed).toBeGreaterThanOrEqual(1.5);
    expect(elapsed).toBeLessThanOrEqual(3);
  });

  it('bounces at the limiter without diverging', () => {
    const physics = startAndSettle();
    physics.setThrottle(1);

    while (physics.rpm < I4_ENGINE.limiter - 50) {
      physics.update(STEP);
    }

    let minimum = Number.POSITIVE_INFINITY;
    let maximum = 0;

    for (let index = 0; index < 600; index += 1) {
      physics.update(STEP);
      minimum = Math.min(minimum, physics.rpm);
      maximum = Math.max(maximum, physics.rpm);
    }

    expect(minimum).toBeGreaterThan(I4_ENGINE.softLimiter - 100);
    expect(maximum).toBeLessThan(I4_ENGINE.limiter + 100);
    expect(physics.limiterActive).toBe(true);
  });

  it('returns to idle after releasing the throttle', () => {
    const physics = startAndSettle();
    physics.setThrottle(1);
    run(physics, 2);
    physics.setThrottle(0);
    run(physics, 6);

    expect(physics.rpm).toBeGreaterThanOrEqual(I4_ENGINE.idle - 30);
    expect(physics.rpm).toBeLessThanOrEqual(I4_ENGINE.idle + 30);
    expect(Number.isFinite(physics.rpm)).toBe(true);
  });

  it('stops completely and can restart', () => {
    const physics = startAndSettle();
    physics.stop();
    run(physics, 5);

    expect(physics.rpm).toBe(0);
    expect(physics.running).toBe(false);

    physics.start();
    run(physics, 4);

    expect(physics.running).toBe(true);
    expect(physics.rpm).toBeGreaterThanOrEqual(I4_ENGINE.idle - 30);
    expect(physics.rpm).toBeLessThanOrEqual(I4_ENGINE.idle + 30);
  });
});
