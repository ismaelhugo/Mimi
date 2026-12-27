export const RETRY_DELAYS_MS = [1000, 2000, 4000, 8000] as const;
export const SIGNAL_LOST_TIMEOUT_MS = 30_000;

export interface ReconnectControllerOptions {
  onRetry: (attempt: number) => void;
  onSignalLost: () => void;
}

export class ReconnectController {
  private readonly onRetry: (attempt: number) => void;
  private readonly onSignalLost: () => void;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private lostTimer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private disconnected = false;

  constructor(options: ReconnectControllerOptions) {
    this.onRetry = options.onRetry;
    this.onSignalLost = options.onSignalLost;
  }

  markDisconnected(): void {
    if (this.disconnected) return;
    this.disconnected = true;
    this.attempt = 0;

    this.lostTimer = setTimeout(() => {
      this.onSignalLost();
    }, SIGNAL_LOST_TIMEOUT_MS);

    this.scheduleNextRetry();
  }

  markConnected(): void {
    this.disconnected = false;
    this.attempt = 0;
    this.clearTimers();
  }

  dispose(): void {
    this.markConnected();
  }

  private scheduleNextRetry(): void {
    if (!this.disconnected) return;
    const delay =
      RETRY_DELAYS_MS[Math.min(this.attempt, RETRY_DELAYS_MS.length - 1)];

    this.retryTimer = setTimeout(() => {
      if (!this.disconnected) return;
      this.attempt += 1;
      this.onRetry(this.attempt);
      this.scheduleNextRetry();
    }, delay);
  }

  private clearTimers(): void {
    if (this.retryTimer !== null) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    if (this.lostTimer !== null) {
      clearTimeout(this.lostTimer);
      this.lostTimer = null;
    }
  }
}
