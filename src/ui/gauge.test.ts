import { describe, expect, it } from 'vitest';
import { angleForRpm, GAUGE_MAX_RPM, GAUGE_REDLINE_RPM } from './gauge';

describe('tachometer scale', () => {
  it('maps 0, 4000 and 8000 rpm to the two ends and the top of the dial', () => {
    expect(angleForRpm(0)).toBeCloseTo(-120, 5);
    expect(angleForRpm(GAUGE_MAX_RPM / 2)).toBeCloseTo(0, 5);
    expect(angleForRpm(GAUGE_MAX_RPM)).toBeCloseTo(120, 5);
  });

  it('places idle and redline at the expected angles', () => {
    expect(angleForRpm(850)).toBeCloseTo(-94.5, 5);
    expect(angleForRpm(GAUGE_REDLINE_RPM)).toBeCloseTo(84, 5);
  });

  it('clamps values outside the dial instead of letting the needle overshoot', () => {
    expect(angleForRpm(-500)).toBeCloseTo(-120, 5);
    expect(angleForRpm(GAUGE_MAX_RPM + 2500)).toBeCloseTo(120, 5);
  });
});
