export const RESTLESSNESS_CONTINUOUS_MS = 3500;
export const RESTLESSNESS_PEAK_WINDOW_MS = 30_000;
export const RESTLESSNESS_PEAK_MIN_MS = 600;
export const RESTLESSNESS_PEAKS_REQUIRED = 3;
export const RESTLESSNESS_COOLDOWN_MS = 60_000;

export interface RestlessnessResult {
  triggered: boolean;
  reason: 'continuous' | 'peaks' | null;
  peakDb: number;
}

export interface RestlessnessDetectorOptions {
  continuousMs?: number;
  peakWindowMs?: number;
  peakMinMs?: number;
  peaksRequired?: number;
  cooldownMs?: number;
}

export class RestlessnessDetector {
  private readonly continuousMs: number;
  private readonly peakWindowMs: number;
  private readonly peakMinMs: number;
  private readonly peaksRequired: number;
  private readonly cooldownMs: number;

  private aboveSinceMs: number | null = null;
  private currentPeakDb = 0;
  private currentPeakCounted = false;
  private peakTimestamps: number[] = [];
  private lastTriggeredAtMs: number | null = null;

  constructor(options: RestlessnessDetectorOptions = {}) {
    this.continuousMs = options.continuousMs ?? RESTLESSNESS_CONTINUOUS_MS;
    this.peakWindowMs = options.peakWindowMs ?? RESTLESSNESS_PEAK_WINDOW_MS;
    this.peakMinMs = options.peakMinMs ?? RESTLESSNESS_PEAK_MIN_MS;
    this.peaksRequired = options.peaksRequired ?? RESTLESSNESS_PEAKS_REQUIRED;
    this.cooldownMs = options.cooldownMs ?? RESTLESSNESS_COOLDOWN_MS;
  }

  update(levelDb: number, thresholdDb: number, nowMs = Date.now()): RestlessnessResult {
    this.prunePeaks(nowMs);

    const inCooldown =
      this.lastTriggeredAtMs !== null && nowMs - this.lastTriggeredAtMs < this.cooldownMs;

    if (levelDb >= thresholdDb) {
      if (this.aboveSinceMs === null) {
        this.aboveSinceMs = nowMs;
        this.currentPeakDb = levelDb;
        this.currentPeakCounted = false;
      } else if (levelDb > this.currentPeakDb) {
        this.currentPeakDb = levelDb;
      }

      const elapsed = nowMs - this.aboveSinceMs;

      if (!this.currentPeakCounted && elapsed >= this.peakMinMs) {
        this.currentPeakCounted = true;
        this.peakTimestamps.push(nowMs);
      }

      if (inCooldown) {
        return { triggered: false, reason: null, peakDb: this.currentPeakDb };
      }

      if (elapsed >= this.continuousMs) {
        return this.fire('continuous', nowMs);
      }

      if (this.peakTimestamps.length >= this.peaksRequired) {
        return this.fire('peaks', nowMs);
      }

      return { triggered: false, reason: null, peakDb: this.currentPeakDb };
    }

    this.aboveSinceMs = null;
    this.currentPeakDb = 0;
    this.currentPeakCounted = false;
    return { triggered: false, reason: null, peakDb: 0 };
  }

  reset(): void {
    this.aboveSinceMs = null;
    this.currentPeakDb = 0;
    this.currentPeakCounted = false;
    this.peakTimestamps = [];
    this.lastTriggeredAtMs = null;
  }

  private prunePeaks(nowMs: number): void {
    const cutoff = nowMs - this.peakWindowMs;
    while (this.peakTimestamps.length > 0 && this.peakTimestamps[0] < cutoff) {
      this.peakTimestamps.shift();
    }
  }

  private fire(reason: 'continuous' | 'peaks', nowMs: number): RestlessnessResult {
    const peakDb = this.currentPeakDb;
    this.lastTriggeredAtMs = nowMs;
    this.peakTimestamps = [];
    this.aboveSinceMs = null;
    this.currentPeakDb = 0;
    this.currentPeakCounted = false;
    return { triggered: true, reason, peakDb };
  }
}
