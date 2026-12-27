import { describe, expect, it } from 'vitest';
import {
  RESTLESSNESS_CONTINUOUS_MS,
  RESTLESSNESS_COOLDOWN_MS,
  RESTLESSNESS_PEAK_WINDOW_MS,
  RestlessnessDetector,
} from './restlessnessDetector';

describe('RestlessnessDetector', () => {
  it('ignores short noises below continuous threshold', () => {
    const detector = new RestlessnessDetector();
    expect(detector.update(72, 65, 1000).triggered).toBe(false);
    expect(detector.update(75, 65, 1400).triggered).toBe(false);
    expect(detector.update(40, 65, 1500).triggered).toBe(false);
  });

  it('triggers on continuous noise >= 3.5s', () => {
    const detector = new RestlessnessDetector();
    expect(detector.update(70, 65, 0).triggered).toBe(false);
    expect(detector.update(74, 65, RESTLESSNESS_CONTINUOUS_MS - 100).triggered).toBe(false);

    const res = detector.update(78, 65, RESTLESSNESS_CONTINUOUS_MS);
    expect(res.triggered).toBe(true);
    expect(res.reason).toBe('continuous');
    expect(res.peakDb).toBe(78);
  });

  it('triggers on 3 distinct peaks within 30s window', () => {
    const detector = new RestlessnessDetector();

    // Peak 1
    detector.update(70, 65, 0);
    expect(detector.update(70, 65, 700).triggered).toBe(false);
    detector.update(40, 65, 1000);

    // Peak 2
    detector.update(71, 65, 5000);
    expect(detector.update(71, 65, 5700).triggered).toBe(false);
    detector.update(40, 65, 6000);

    // Peak 3
    detector.update(72, 65, 10_000);
    const res = detector.update(73, 65, 10_700);
    expect(res.triggered).toBe(true);
    expect(res.reason).toBe('peaks');
    expect(res.peakDb).toBe(73);
  });

  it('does not count expired peaks outside 30s window', () => {
    const detector = new RestlessnessDetector();

    // Peak 1 (will expire)
    detector.update(70, 65, 0);
    detector.update(70, 65, 700);
    detector.update(40, 65, 1000);

    // Peak 2
    detector.update(70, 65, 20_000);
    detector.update(70, 65, 20_700);
    detector.update(40, 65, 21_000);

    // Peak 3 after Peak 1 expired
    detector.update(70, 65, RESTLESSNESS_PEAK_WINDOW_MS + 5000);
    expect(detector.update(70, 65, RESTLESSNESS_PEAK_WINDOW_MS + 5700).triggered).toBe(false);
  });

  it('respects 60s cooldown after firing', () => {
    const detector = new RestlessnessDetector();

    detector.update(75, 65, 0);
    expect(detector.update(75, 65, RESTLESSNESS_CONTINUOUS_MS).triggered).toBe(true);

    // During cooldown
    detector.update(80, 65, 10_000);
    expect(detector.update(80, 65, 10_000 + RESTLESSNESS_CONTINUOUS_MS).triggered).toBe(false);

    // Silence drops after cooldown sample, then new continuous noise starts
    const afterCooldown = RESTLESSNESS_CONTINUOUS_MS + RESTLESSNESS_COOLDOWN_MS + 1000;
    detector.update(40, 65, afterCooldown - 100);
    detector.update(80, 65, afterCooldown);
    expect(detector.update(80, 65, afterCooldown + RESTLESSNESS_CONTINUOUS_MS).triggered).toBe(true);
  });
});
