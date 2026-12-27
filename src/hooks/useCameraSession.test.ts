import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SignalingAdapter, SignalingMessage, RoomPresencePeer } from '../services/signaling/types';
import { useCameraSession } from './useCameraSession';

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

function createMockMediaStream() {
  const audioTrack = {
    kind: 'audio',
    enabled: true,
    stop: vi.fn(),
  } as unknown as MediaStreamTrack;
  const videoTrack = {
    kind: 'video',
    enabled: true,
    stop: vi.fn(),
  } as unknown as MediaStreamTrack;

  const stream = {
    getTracks: () => [videoTrack, audioTrack],
    getAudioTracks: () => [audioTrack],
    getVideoTracks: () => [videoTrack],
  } as unknown as MediaStream;

  return { stream, audioTrack, videoTrack };
}

describe('useCameraSession', () => {
  const originalMediaDevices = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices');

  beforeEach(() => {
    mockAdapter = createMockAdapter();
  });

  afterEach(() => {
    if (originalMediaDevices) {
      Object.defineProperty(navigator, 'mediaDevices', originalMediaDevices);
    } else {
      delete (navigator as { mediaDevices?: MediaDevices }).mediaDevices;
    }
    vi.restoreAllMocks();
  });

  it('exposes graceful PT-BR cameraError when navigator.mediaDevices is unavailable', async () => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: undefined,
    });

    const { result, unmount } = renderHook(() => useCameraSession('123456', false));

    await waitFor(() => {
      expect(result.current.cameraError).toBeTruthy();
    });

    expect(result.current.cameraError).toMatch(/câmera|HTTPS|disponível/i);
    expect(result.current.roomCode).toBe('123456');
    expect(result.current.connectedMonitors).toBe(0);
    unmount();
  });

  it('exposes graceful PT-BR cameraError when getUserMedia rejects', async () => {
    const permissionError = Object.assign(new Error('Permission denied'), {
      name: 'NotAllowedError',
    });
    const getUserMedia = vi.fn().mockRejectedValue(permissionError);

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    const { result, unmount } = renderHook(() => useCameraSession('123456', true));

    await waitFor(() => {
      expect(result.current.cameraError).toBeTruthy();
    });

    expect(result.current.cameraError).toMatch(/permissão/i);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('toggles micMuted without restarting getUserMedia or tearing down signaling', async () => {
    const { stream, audioTrack } = createMockMediaStream();
    const getUserMedia = vi.fn().mockResolvedValue(stream);

    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getUserMedia },
    });

    const { result, unmount } = renderHook(() => useCameraSession('123456', false));

    await waitFor(() => {
      expect(getUserMedia).toHaveBeenCalledTimes(1);
    });

    expect(result.current.micMuted).toBe(false);
    expect(audioTrack.enabled).toBe(true);

    act(() => {
      result.current.toggleMic();
    });

    expect(result.current.micMuted).toBe(true);
    expect(audioTrack.enabled).toBe(false);
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(mockAdapter.disconnect).not.toHaveBeenCalled();

    unmount();
  });
});
