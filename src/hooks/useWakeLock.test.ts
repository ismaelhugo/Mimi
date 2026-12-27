import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWakeLock } from './useWakeLock';

interface MockSentinel {
  released: boolean;
  release: ReturnType<typeof vi.fn>;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
}

function createMockSentinel(): MockSentinel {
  const sentinel: MockSentinel = {
    released: false,
    release: vi.fn().mockImplementation(async () => {
      sentinel.released = true;
    }),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
  return sentinel;
}

describe('useWakeLock', () => {
  const originalWakeLock = (navigator as Navigator & { wakeLock?: unknown }).wakeLock;

  afterEach(() => {
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: originalWakeLock,
    });
    vi.restoreAllMocks();
  });

  it('requests navigator.wakeLock.request("screen") when available and releases on unmount', async () => {
    const sentinel = createMockSentinel();
    const request = vi.fn().mockResolvedValue(sentinel);
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request },
    });

    const { result, unmount } = renderHook(() => useWakeLock(true));

    await waitFor(() => {
      expect(request).toHaveBeenCalledWith('screen');
      expect(result.current.active).toBe(true);
    });
    expect(result.current.mode).toBe('native');
    expect(result.current.warning).toBeNull();

    unmount();
    expect(sentinel.release).toHaveBeenCalledTimes(1);
  });

  it('does not request wake lock when disabled', () => {
    const request = vi.fn();
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request },
    });

    const { result } = renderHook(() => useWakeLock(false));
    expect(request).not.toHaveBeenCalled();
    expect(result.current.active).toBe(false);
    expect(result.current.mode).toBe('none');
  });

  it('re-acquires wake lock on visibilitychange when returning to visible', async () => {
    const first = createMockSentinel();
    const second = createMockSentinel();
    const request = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request },
    });

    renderHook(() => useWakeLock(true));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));

    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  });
});
