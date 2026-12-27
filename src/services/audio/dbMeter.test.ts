import { describe, expect, it } from 'vitest';
import {
  CRY_SUSTAIN_MS,
  CryThresholdTracker,
  calculateRms,
  rmsToDisplayDb,
} from './dbMeter';

describe('dbMeter', () => {
  it('calculates RMS accurately for silence and square wave', () => {
    expect(calculateRms(new Float32Array([0, 0, 0, 0]))).toBe(0);
    expect(calculateRms(new Float32Array([0.5, -0.5, 0.5, -0.5]))).toBeCloseTo(0.5, 5);
    expect(calculateRms(new Float32Array([]))).toBe(0);
  });

  it('maps RMS values to display dB range [0, 90]', () => {
    expect(rmsToDisplayDb(0)).toBe(0);
    expect(rmsToDisplayDb(0.2)).toBeGreaterThan(50);
    expect(rmsToDisplayDb(1)).toBeLessThanOrEqual(90);
  });

  it('triggers CryThresholdTracker only after sustained level >= threshold for 1200ms and resets on drop', () => {
    expect(CRY_SUSTAIN_MS).toBe(1200);
    const tracker = new CryThresholdTracker(CRY_SUSTAIN_MS);

    expect(tracker.update(65, 60, 0)).toBe(false);
    expect(tracker.update(65, 60, 800)).toBe(false);
    expect(tracker.update(65, 60, 1199)).toBe(false);
    expect(tracker.update(65, 60, 1200)).toBe(true);

    // Dropping below threshold resets the sustain timer
    expect(tracker.update(40, 60, 1300)).toBe(false);
    expect(tracker.update(70, 60, 1400)).toBe(false);
    expect(tracker.update(70, 60, 2599)).toBe(false);
    expect(tracker.update(70, 60, 2600)).toBe(true);

    // Explicit reset clears state
    tracker.reset();
    expect(tracker.update(75, 60, 3000)).toBe(false);
  });
});
