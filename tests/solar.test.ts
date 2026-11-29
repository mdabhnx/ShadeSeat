import { describe, expect, it } from 'vitest';

import { sunAt, sunTimes } from '../src/domain/solar.js';

const DHAKA = { lat: 23.78, lon: 90.405 };

describe('sunAt', () => {
  /**
   * Analytic solar-noon altitude is `90 - |latitude - declination|`.
   * At the June solstice (declination +23.44°) and Dhaka's 23.78°N that is
   * 89.66°, because Dhaka sits almost exactly under the solstice sun.
   */
  it('matches the analytic June solstice noon altitude', () => {
    const sun = sunAt(new Date('2025-06-21T06:00:00Z'), DHAKA);
    expect(sun.altitude).toBeCloseTo(89.66, 1);
    expect(sun.isUp).toBe(true);
  });

  /** `90 - (23.78 + 23.44)` = 42.78°. */
  it('matches the analytic December solstice noon altitude', () => {
    const sun = sunAt(new Date('2025-12-21T06:00:00Z'), DHAKA);
    expect(sun.altitude).toBeCloseTo(42.79, 1);
  });

  it('reports azimuth clockwise from north', () => {
    // Mid-afternoon: sun is west of due south, so azimuth sits in 180..360.
    const afternoon = sunAt(new Date('2025-06-21T12:00:00Z'), DHAKA); // 18:00 Dhaka
    expect(afternoon.azimuth).toBeGreaterThan(270);
    expect(afternoon.azimuth).toBeLessThan(320);

    // Morning: sun is east of due south, so azimuth sits in 0..180.
    const morning = sunAt(new Date('2025-06-21T00:00:00Z'), DHAKA); // 06:00 Dhaka
    expect(morning.azimuth).toBeGreaterThan(50);
    expect(morning.azimuth).toBeLessThan(110);
  });

  it('is below the horizon at local midnight', () => {
    const sun = sunAt(new Date('2025-06-21T18:30:00Z'), DHAKA); // 00:30 Dhaka
    expect(sun.altitude).toBeLessThan(0);
    expect(sun.isUp).toBe(false);
  });

  it('rises in the east-north-east near the June solstice', () => {
    const sunrise = sunTimes(new Date('2025-06-21T06:00:00Z'), DHAKA).sunrise;
    expect(sunrise).not.toBeNull();
    const sun = sunAt(sunrise!, DHAKA);
    expect(sun.azimuth).toBeGreaterThan(55);
    expect(sun.azimuth).toBeLessThan(75);
  });
});

describe('sunTimes', () => {
  it('gives realistic Dhaka sunrise and sunset in June', () => {
    const { sunrise, sunset } = sunTimes(new Date('2025-06-21T06:00:00Z'), DHAKA);
    expect(sunrise).not.toBeNull();
    expect(sunset).not.toBeNull();

    const toDhakaHour = (d: Date): number =>
      (d.getUTCHours() + d.getUTCMinutes() / 60 + 6) % 24;

    // Dhaka in late June: roughly 05:10 and 18:48 local.
    expect(toDhakaHour(sunrise!)).toBeGreaterThan(4.9);
    expect(toDhakaHour(sunrise!)).toBeLessThan(5.5);
    expect(toDhakaHour(sunset!)).toBeGreaterThan(18.5);
    expect(toDhakaHour(sunset!)).toBeLessThan(19.2);
  });
});
