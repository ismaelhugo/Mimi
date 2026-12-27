import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearReconnectToken,
  getValidReconnectToken,
  RECONNECT_TTL_MS,
  saveReconnectToken,
} from './reconnectStorage';

describe('reconnectStorage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useRealTimers();
  });

  it('returns saved token while within RECONNECT_TTL_MS (12h)', () => {
    vi.useFakeTimers();
    const start = new Date('2026-12-26T22:00:00Z').getTime();
    vi.setSystemTime(start);

    saveReconnectToken('482193', 'tok-abc-123');
    expect(getValidReconnectToken('482193')).toBe('tok-abc-123');

    vi.setSystemTime(start + RECONNECT_TTL_MS - 1000);
    expect(getValidReconnectToken('482193')).toBe('tok-abc-123');
  });

  it('returns null and clears entry after RECONNECT_TTL_MS has expired', () => {
    vi.useFakeTimers();
    const start = new Date('2026-12-26T22:00:00Z').getTime();
    vi.setSystemTime(start);

    saveReconnectToken('482193', 'tok-expired');
    vi.setSystemTime(start + RECONNECT_TTL_MS + 1);

    expect(getValidReconnectToken('482193')).toBeNull();
  });

  it('clearReconnectToken removes stored token', () => {
    saveReconnectToken('482193', 'tok-to-clear');
    expect(getValidReconnectToken('482193')).toBe('tok-to-clear');

    clearReconnectToken('482193');
    expect(getValidReconnectToken('482193')).toBeNull();
  });

  it('handles malformed JSON gracefully by returning null', () => {
    localStorage.setItem('mimi:reconnect:482193', '{invalid-json');
    expect(getValidReconnectToken('482193')).toBeNull();
  });
});
