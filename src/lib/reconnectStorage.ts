import { sanitizeRoomCode } from './roomCode';

export const RECONNECT_TTL_MS = 12 * 60 * 60 * 1000;

interface StoredReconnectToken {
  token: string;
  savedAt: number;
}

function storageKey(roomCode: string): string {
  return `mimi:reconnect:${sanitizeRoomCode(roomCode)}`;
}

export function saveReconnectToken(roomCode: string, token: string): void {
  try {
    const payload: StoredReconnectToken = { token, savedAt: Date.now() };
    localStorage.setItem(storageKey(roomCode), JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function getValidReconnectToken(roomCode: string): string | null {
  const key = storageKey(roomCode);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredReconnectToken>;
    if (typeof parsed.token !== 'string' || typeof parsed.savedAt !== 'number') {
      localStorage.removeItem(key);
      return null;
    }
    if (Date.now() - parsed.savedAt > RECONNECT_TTL_MS) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed.token;
  } catch {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore cleanup errors
    }
    return null;
  }
}

export function clearReconnectToken(roomCode: string): void {
  try {
    localStorage.removeItem(storageKey(roomCode));
  } catch {
    // Ignore cleanup errors
  }
}
