import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomPresencePeer, SignalingAdapter, SignalingMessage } from '../services/signaling/types';
import { useMonitorSession } from './useMonitorSession';

function createMockAdapter(): SignalingAdapter {
  return {
    transport: 'broadcast',
    connect: vi.fn().mockResolvedValue(undefined),
    disconnect: vi.fn().mockResolvedValue(undefined),
    send: vi.fn().mockResolvedValue(undefined),
    onMessage: vi.fn((_handler: (msg: SignalingMessage) => void) => () => {}),
    onPresenceChange: vi.fn((_handler: (peers: RoomPresencePeer[]) => void) => () => {}),
  };
}

let mockAdapter: SignalingAdapter;

vi.mock('../services/signaling/createSignalingAdapter', () => ({
  createSignalingAdapter: () => mockAdapter,
}));

describe('useMonitorSession', () => {
  beforeEach(() => {
    mockAdapter = createMockAdapter();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('mounts cleanly in connecting state and disconnects on unmount', async () => {
    const { result, unmount } = renderHook(() => useMonitorSession('123456'));

    expect(result.current.videoRef).toBeDefined();
    expect(result.current.remoteStream).toBeNull();
    expect(result.current.statusLabel).toBe('Conectando...');
    expect(result.current.statusTone).toBe('warn');
    expect(result.current.errorMessage).toBeNull();
    expect(result.current.signalLost).toBe(false);
    expect(result.current.cameraBatteryPercent).toBeNull();

    await waitFor(() => {
      expect(mockAdapter.connect).toHaveBeenCalledTimes(1);
    });

    unmount();

    await waitFor(() => {
      expect(mockAdapter.disconnect).toHaveBeenCalledTimes(1);
    });
  });

  it('disconnects immediately if unmounted while adapter.connect is still pending', async () => {
    let resolveConnect: (() => void) | undefined;
    mockAdapter.connect = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveConnect = resolve;
        }),
    );

    const { unmount } = renderHook(() => useMonitorSession('654321'));

    unmount();
    resolveConnect?.();

    await waitFor(() => {
      expect(mockAdapter.disconnect).toHaveBeenCalled();
    });
    expect(mockAdapter.send).not.toHaveBeenCalled();
  });

  it('retries join-request after 2500ms while no offer has arrived', async () => {
    vi.useFakeTimers();
    const { unmount } = renderHook(() => useMonitorSession('295339'));

    await Promise.resolve();
    await Promise.resolve();
    expect(mockAdapter.send).toHaveBeenCalledTimes(1);
    expect(mockAdapter.send).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'join-request' }),
    );

    await vi.advanceTimersByTimeAsync(2500);
    expect(mockAdapter.send).toHaveBeenCalledTimes(2);
    expect(mockAdapter.send).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'join-request' }),
    );

    unmount();
  });

  it('sets cameraOffline after 4s grace period when camera leaves presence', async () => {
    vi.useFakeTimers();
    let presenceHandler: ((peers: RoomPresencePeer[]) => void) | undefined;
    mockAdapter.onPresenceChange = vi.fn((handler: (peers: RoomPresencePeer[]) => void) => {
      presenceHandler = handler;
      return () => {};
    });

    const { result, unmount } = renderHook(() => useMonitorSession('111999'));
    await Promise.resolve();

    act(() => {
      presenceHandler?.([{ peerId: 'cam-1', role: 'camera', joinedAt: Date.now() }]);
    });
    expect(result.current.cameraOffline).toBe(false);

    act(() => {
      presenceHandler?.([]);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3999);
    });
    expect(result.current.cameraOffline).toBe(false);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(result.current.cameraOffline).toBe(true);
    expect(result.current.statusLabel).toBe('Câmera desconectada');

    unmount();
  });
});
