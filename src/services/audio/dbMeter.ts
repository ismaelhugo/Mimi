export const CRY_SUSTAIN_MS = 1200;

export function calculateRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSquares = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const sample = samples[i];
    sumSquares += sample * sample;
  }
  return Math.sqrt(sumSquares / samples.length);
}

export function rmsToDisplayDb(rms: number): number {
  if (!Number.isFinite(rms) || rms <= 0) return 0;
  const dbFs = 20 * Math.log10(rms);
  const display = Math.round(90 + dbFs);
  if (display < 0) return 0;
  if (display > 90) return 90;
  return display;
}

export class CryThresholdTracker {
  private readonly sustainMs: number;
  private aboveSinceMs: number | null = null;

  constructor(sustainMs = CRY_SUSTAIN_MS) {
    this.sustainMs = sustainMs;
  }

  update(levelDb: number, thresholdDb: number, nowMs = Date.now()): boolean {
    if (levelDb >= thresholdDb) {
      if (this.aboveSinceMs === null) {
        this.aboveSinceMs = nowMs;
      }
      return nowMs - this.aboveSinceMs >= this.sustainMs;
    }

    this.aboveSinceMs = null;
    return false;
  }

  reset(): void {
    this.aboveSinceMs = null;
  }
}
