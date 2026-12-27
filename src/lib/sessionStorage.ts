import type { SensitivityPreset } from '../components/VuMeterArc';
import type { PeerRole } from '../services/signaling/types';
import { isValidRoomCode, sanitizeRoomCode } from './roomCode';

export const SESSION_STORAGE_KEY = 'mimi:active-session';
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export interface SavedSession {
  roomCode: string;
  role: PeerRole;
  sensitivity: SensitivityPreset;
  nightMode: boolean;
  updatedAt: number;
}

function isValidRole(value: unknown): value is PeerRole {
  return value === 'camera' || value === 'monitor';
}

function isValidSensitivity(value: unknown): value is SensitivityPreset {
  return value === 'low' || value === 'medium' || value === 'high';
}

export function saveActiveSession(
  session: Omit<SavedSession, 'updatedAt'> & { updatedAt?: number },
): void {
  const sanitized = sanitizeRoomCode(session.roomCode);
  if (!isValidRoomCode(sanitized)) return;

  const payload: SavedSession = {
    roomCode: sanitized,
    role: session.role,
    sensitivity: isValidSensitivity(session.sensitivity) ? session.sensitivity : 'medium',
    nightMode: Boolean(session.nightMode),
    updatedAt: typeof session.updatedAt === 'number' ? session.updatedAt : Date.now(),
  };

  try {
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

export function getActiveSession(now = Date.now()): SavedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<SavedSession>;
    const sanitized = typeof parsed.roomCode === 'string' ? sanitizeRoomCode(parsed.roomCode) : '';

    if (
      !isValidRoomCode(sanitized) ||
      !isValidRole(parsed.role) ||
      typeof parsed.updatedAt !== 'number'
    ) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }

    if (now - parsed.updatedAt > SESSION_TTL_MS) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }

    return {
      roomCode: sanitized,
      role: parsed.role,
      sensitivity: isValidSensitivity(parsed.sensitivity) ? parsed.sensitivity : 'medium',
      nightMode: Boolean(parsed.nightMode),
      updatedAt: parsed.updatedAt,
    };
  } catch {
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Ignore cleanup errors
    }
    return null;
  }
}

export function patchActiveSession(
  patch: Partial<Omit<SavedSession, 'updatedAt'>>,
  now = Date.now(),
): void {
  const current = getActiveSession(now);
  if (!current) return;

  saveActiveSession({
    ...current,
    ...patch,
    updatedAt: now,
  });
}

export function clearActiveSession(): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Ignore cleanup errors
  }
}
