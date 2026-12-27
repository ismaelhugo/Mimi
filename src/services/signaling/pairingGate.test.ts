import { describe, expect, it } from 'vitest';
import {
  MAX_MONITORS,
  PAIRING_WINDOW_MS,
  PairingGate,
} from './pairingGate';

describe('PairingGate', () => {
  it('accepts up to 2 monitors within the 5 min window and rejects the 3rd with room_full', () => {
    const start = 1_000_000;
    const gate = new PairingGate(start);

    expect(MAX_MONITORS).toBe(2);
    expect(PAIRING_WINDOW_MS).toBe(5 * 60 * 1000);

    const first = gate.evaluateJoin('mon-1', undefined, start + 1_000);
    expect(first.allowed).toBe(true);
    if (first.allowed) {
      expect(first.reconnectToken).toBeTruthy();
      expect(first.replacedPeerId).toBeUndefined();
    }

    const second = gate.evaluateJoin('mon-2', undefined, start + 2_000);
    expect(second.allowed).toBe(true);
    if (second.allowed) {
      expect(second.reconnectToken).toBeTruthy();
      expect(second.replacedPeerId).toBeUndefined();
    }

    expect(gate.getActiveCount()).toBe(2);

    const third = gate.evaluateJoin('mon-3', undefined, start + 3_000);
    expect(third).toEqual({ allowed: false, reason: 'room_full' });
  });

  it('rejects a new monitor after 5 min with window_closed, but allows reconnect with a valid reconnectToken', () => {
    const start = 1_000_000;
    const gate = new PairingGate(start);

    const first = gate.evaluateJoin('mon-1', undefined, start + 1_000);
    expect(first.allowed).toBe(true);
    if (!first.allowed) return;

    gate.removeMonitor('mon-1');
    expect(gate.getActiveCount()).toBe(0);

    const afterExpiry = start + PAIRING_WINDOW_MS + 1;
    expect(gate.getWindowSecondsLeft(afterExpiry)).toBe(0);

    const newcomer = gate.evaluateJoin('mon-2', undefined, afterExpiry);
    expect(newcomer).toEqual({ allowed: false, reason: 'window_closed' });

    const reconnecting = gate.evaluateJoin('mon-1-new', first.reconnectToken, afterExpiry);
    expect(reconnecting).toEqual({
      allowed: true,
      reconnectToken: first.reconnectToken,
      replacedPeerId: 'mon-1',
    });
    expect(gate.getActiveCount()).toBe(1);
  });

  it('reopenWindow() allows new monitors again for +5 minutes', () => {
    const start = 1_000_000;
    const gate = new PairingGate(start);

    const afterExpiry = start + PAIRING_WINDOW_MS + 10_000;
    expect(gate.evaluateJoin('mon-1', undefined, afterExpiry)).toEqual({
      allowed: false,
      reason: 'window_closed',
    });

    gate.reopenWindow(afterExpiry);
    expect(gate.getWindowSecondsLeft(afterExpiry)).toBe(300);

    const joined = gate.evaluateJoin('mon-1', undefined, afterExpiry + 1_000);
    expect(joined.allowed).toBe(true);

    const stillClosedLater = gate.evaluateJoin('mon-2', undefined, afterExpiry + PAIRING_WINDOW_MS + 1);
    expect(stillClosedLater).toEqual({ allowed: false, reason: 'window_closed' });
  });

  it('FIX 2: allows Monitor 1 to reconnect with new peerId when 2/2 monitors are active and replaces the zombie slot', () => {
    const start = 1_000_000;
    const gate = new PairingGate(start);

    const mon1 = gate.evaluateJoin('mon-1-old', undefined, start + 1_000);
    const mon2 = gate.evaluateJoin('mon-2', undefined, start + 2_000);
    expect(mon1.allowed).toBe(true);
    expect(mon2.allowed).toBe(true);
    if (!mon1.allowed || !mon2.allowed) return;

    expect(gate.getActiveCount()).toBe(2);

    // Monitor 1 refreshes page: new peerId, same reconnectToken, while 2/2 slots are still active
    const mon1Reconnect = gate.evaluateJoin('mon-1-new', mon1.reconnectToken, start + 10_000);
    expect(mon1Reconnect).toEqual({
      allowed: true,
      reconnectToken: mon1.reconnectToken,
      replacedPeerId: 'mon-1-old',
    });
    expect(gate.getActiveCount()).toBe(2);

    // A 3rd unknown monitor must still be rejected as room_full
    const stranger = gate.evaluateJoin('mon-3', undefined, start + 11_000);
    expect(stranger).toEqual({ allowed: false, reason: 'room_full' });
  });
});
