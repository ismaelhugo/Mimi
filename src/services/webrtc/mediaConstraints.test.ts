import { describe, expect, it } from 'vitest';
import { getCameraConstraints } from './mediaConstraints';

describe('getCameraConstraints', () => {
  it('defaults to rear camera with thermal-safe 640x480 @ 15fps and audio processing', () => {
    expect(getCameraConstraints()).toEqual({
      video: {
        facingMode: 'environment',
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 15 },
      },
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
      },
    });
  });

  it('supports switching to front (user) camera while preserving thermal constraints', () => {
    expect(getCameraConstraints('user')).toEqual({
      video: {
        facingMode: 'user',
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 15 },
      },
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
      },
    });
  });
});
