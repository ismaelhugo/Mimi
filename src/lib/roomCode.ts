export const ROOM_CODE_LENGTH = 6;

export function sanitizeRoomCode(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  return new RegExp(`^\\d{${ROOM_CODE_LENGTH}}$`).test(code);
}

export function generateRoomCode(): string {
  const buffer = new Uint32Array(1);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(buffer);
    return String(buffer[0] % 1_000_000).padStart(ROOM_CODE_LENGTH, '0');
  }
  return String(Math.floor(Math.random() * 1_000_000)).padStart(ROOM_CODE_LENGTH, '0');
}

export function formatRoomCode(raw: string): string {
  const digits = sanitizeRoomCode(raw);
  if (digits.length <= 3) return digits;
  return `${digits.slice(0, 3)}-${digits.slice(3)}`;
}

export function parseRoomCodeFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const raw = params.get('room');
  if (!raw) return null;
  const digits = sanitizeRoomCode(raw);
  return isValidRoomCode(digits) ? digits : null;
}

export function buildRoomLink(origin: string, code: string): string {
  const digits = sanitizeRoomCode(code);
  const url = new URL(origin);
  url.searchParams.set('room', digits);
  return url.toString();
}
