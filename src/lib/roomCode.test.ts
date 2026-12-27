import { describe, expect, it } from 'vitest';
import {
  buildRoomLink,
  formatRoomCode,
  generateRoomCode,
  isValidRoomCode,
  parseRoomCodeFromSearch,
  ROOM_CODE_LENGTH,
  sanitizeRoomCode,
} from './roomCode';

describe('roomCode helpers', () => {
  it('generateRoomCode produces a 6-digit code that passes isValidRoomCode', () => {
    for (let i = 0; i < 20; i += 1) {
      const code = generateRoomCode();
      expect(code).toHaveLength(ROOM_CODE_LENGTH);
      expect(code).toMatch(/^\d{6}$/);
      expect(isValidRoomCode(code)).toBe(true);
    }
  });

  it('sanitizeRoomCode strips non-digits and clamps to 6 digits', () => {
    expect(sanitizeRoomCode('482-193abc99')).toBe('482193');
    expect(sanitizeRoomCode('12a3')).toBe('123');
    expect(sanitizeRoomCode('')).toBe('');
  });

  it('formatRoomCode inserts a hyphen after the first 3 digits when longer than 3', () => {
    expect(formatRoomCode('482193')).toBe('482-193');
    expect(formatRoomCode('482')).toBe('482');
    expect(formatRoomCode('4821')).toBe('482-1');
    expect(formatRoomCode('482-193abc')).toBe('482-193');
  });

  it('parseRoomCodeFromSearch extracts a valid 6-digit room code or returns null', () => {
    expect(parseRoomCodeFromSearch('?room=482-193')).toBe('482193');
    expect(parseRoomCodeFromSearch('?room=482193&foo=bar')).toBe('482193');
    expect(parseRoomCodeFromSearch('?room=1234')).toBeNull();
    expect(parseRoomCodeFromSearch('')).toBeNull();
  });

  it('buildRoomLink builds a shareable URL with the room query param', () => {
    expect(buildRoomLink('https://mimi.exemplo.com', '482193')).toBe(
      'https://mimi.exemplo.com/?room=482193',
    );
    expect(buildRoomLink('https://mimi.exemplo.com/', '482-193')).toBe(
      'https://mimi.exemplo.com/?room=482193',
    );
  });
});
