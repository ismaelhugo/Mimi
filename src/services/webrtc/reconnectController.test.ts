import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RETRY_DELAYS_MS,
  SIGNAL_LOST_TIMEOUT_MS,
  ReconnectController,
} from './reconnectController';

describe('ReconnectController', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('retries with backoff 1s -> 2s -> 4s -> 8s and fires onSignalLost after 30s', () => {
    const onRetry = vi.fn();
    const onSignalLost = vi.fn();
    const controller = new ReconnectController({ onRetry, onSignalLost });

    expect(RETRY_DELAYS_MS).toEqual([1000, 2000, 4000, 8000]);
    expect(SIGNAL_LOST_TIMEOUT_MS).toBe(30_000);

    controller.markDisconnected();

    vi.advanceTimersByTime(999);
    expect(onRetry).toHaveBeenCalledTimes(0);

    vi.advanceTimersByTime(1); // 1000ms
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenLastCalledWith(1);

    vi.advanceTimersByTime(2000); // 3000ms
    expect(onRetry).toHaveBeenCalledTimes(2);
    expect(onRetry).toHaveBeenLastCalledWith(2);

    vi.advanceTimersByTime(4000); // 7000ms
    expect(onRetry).toHaveBeenCalledTimes(3);
    expect(onRetry).toHaveBeenLastCalledWith(3);

    vi.advanceTimersByTime(8000); // 15000ms
    expect(onRetry).toHaveBeenCalledTimes(4);
    expect(onRetry).toHaveBeenLastCalledWith(4);

    // Next retry stays capped at 8s (23000ms)
    vi.advanceTimersByTime(8000);
    expect(onRetry).toHaveBeenCalledTimes(5);
    expect(onRetry).toHaveBeenLastCalledWith(5);

    expect(onSignalLost).not.toHaveBeenCalled();

    // Reach 30s total disconnected
    vi.advanceTimersByTime(7000);
    expect(onSignalLost).toHaveBeenCalledTimes(1);
  });

  it('cancels retry and signal-lost timers when markConnected() is called before 30s', () => {
    const onRetry = vi.fn();
    const onSignalLost = vi.fn();
    const controller = new ReconnectController({ onRetry, onSignalLost });

    controller.markDisconnected();
    vi.advanceTimersByTime(1000);
    expect(onRetry).toHaveBeenCalledTimes(1);

    controller.markConnected();

    vi.advanceTimersByTime(60_000);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onSignalLost).not.toHaveBeenCalled();
  });
});
