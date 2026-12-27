import type { RejectReason } from './types';

export const MAX_MONITORS = 2;
export const PAIRING_WINDOW_MS = 5 * 60 * 1000;

export type JoinDecision =
  | { allowed: true; reconnectToken: string; replacedPeerId?: string }
  | { allowed: false; reason: RejectReason };

function createReconnectToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `tok-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export class PairingGate {
  private windowExpiresAt: number;
  private activeMonitors = new Set<string>();
  private authorizedTokens = new Set<string>();
  private tokenToPeer = new Map<string, string>();

  constructor(now = Date.now()) {
    this.windowExpiresAt = now + PAIRING_WINDOW_MS;
  }

  evaluateJoin(peerId: string, reconnectToken?: string, now = Date.now()): JoinDecision {
    if (reconnectToken && this.authorizedTokens.has(reconnectToken)) {
      const prevPeerId = this.tokenToPeer.get(reconnectToken);
      if (prevPeerId && prevPeerId !== peerId) {
        this.activeMonitors.delete(prevPeerId);
      }
      if (!this.activeMonitors.has(peerId) && this.activeMonitors.size >= MAX_MONITORS) {
        return { allowed: false, reason: 'room_full' };
      }
      this.tokenToPeer.set(reconnectToken, peerId);
      this.activeMonitors.add(peerId);
      return {
        allowed: true,
        reconnectToken,
        replacedPeerId: prevPeerId && prevPeerId !== peerId ? prevPeerId : undefined,
      };
    }

    if (this.activeMonitors.size >= MAX_MONITORS) {
      return { allowed: false, reason: 'room_full' };
    }

    if (now > this.windowExpiresAt) {
      return { allowed: false, reason: 'window_closed' };
    }

    const issued = createReconnectToken();
    this.authorizedTokens.add(issued);
    this.tokenToPeer.set(issued, peerId);
    this.activeMonitors.add(peerId);
    return { allowed: true, reconnectToken: issued };
  }

  getWindowSecondsLeft(now = Date.now()): number {
    return Math.max(0, Math.ceil((this.windowExpiresAt - now) / 1000));
  }

  getActiveCount(): number {
    return this.activeMonitors.size;
  }

  reopenWindow(now = Date.now()): void {
    this.windowExpiresAt = now + PAIRING_WINDOW_MS;
  }

  removeMonitor(peerId: string): void {
    this.activeMonitors.delete(peerId);
  }
}
