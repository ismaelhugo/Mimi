import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { RoomPresencePeer, SignalingAdapter, SignalingMessage } from './types';

export interface SupabaseAdapterConfig {
  url: string;
  anonKey: string;
  roomCode: string;
}

function normalizeSupabaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed;
  }
}

export class SupabaseSignalingAdapter implements SignalingAdapter {
  readonly transport = 'supabase' as const;

  private readonly client: SupabaseClient;
  private readonly channelName: string;
  private channel: RealtimeChannel | null = null;
  private cancelPendingConnect: (() => void) | null = null;
  private messageHandlers = new Set<(message: SignalingMessage) => void>();
  private presenceHandlers = new Set<(peers: RoomPresencePeer[]) => void>();

  constructor(config: SupabaseAdapterConfig) {
    this.client = createClient(normalizeSupabaseUrl(config.url), config.anonKey.trim(), {
      realtime: {
        params: {
          eventsPerSecond: 20,
        },
      },
    });
    this.channelName = `mimi-room-${config.roomCode}`;
  }

  async connect(peer: RoomPresencePeer): Promise<void> {
    if (this.channel) {
      await this.disconnect();
    }

    const channel = this.client.channel(this.channelName, {
      config: {
        broadcast: { self: false },
        presence: { key: peer.peerId },
      },
    });

    this.channel = channel;

    channel.on('broadcast', { event: 'signal' }, ({ payload }) => {
      if (this.channel !== channel) return;
      if (
        payload &&
        typeof payload === 'object' &&
        typeof (payload as Record<string, unknown>).type === 'string' &&
        typeof (payload as Record<string, unknown>).from === 'string'
      ) {
        this.messageHandlers.forEach((handler) => handler(payload as SignalingMessage));
      }
    });

    const emitPresence = () => {
      if (this.channel !== channel) return;
      const state = channel.presenceState<RoomPresencePeer>();
      const peers: RoomPresencePeer[] = [];
      for (const entries of Object.values(state)) {
        const first = entries[0];
        if (first && first.peerId && first.role) {
          peers.push({
            peerId: first.peerId,
            role: first.role,
            joinedAt: first.joinedAt,
          });
        }
      }
      this.presenceHandlers.forEach((handler) => handler(peers));
    };

    channel
      .on('presence', { event: 'sync' }, emitPresence)
      .on('presence', { event: 'join' }, emitPresence)
      .on('presence', { event: 'leave' }, emitPresence);

    await new Promise<void>((resolve, reject) => {
      let settled = false;

      const settleResolve = () => {
        if (settled) return;
        settled = true;
        if (this.cancelPendingConnect === cancel) {
          this.cancelPendingConnect = null;
        }
        resolve();
      };

      const settleReject = (error: unknown) => {
        if (settled) return;
        settled = true;
        if (this.cancelPendingConnect === cancel) {
          this.cancelPendingConnect = null;
        }
        reject(error);
      };

      const cancel = () => {
        settleReject(new Error('Supabase Realtime connect cancelled'));
      };

      this.cancelPendingConnect = cancel;

      channel.subscribe(async (status) => {
        if (this.channel !== channel) {
          settleReject(new Error('Supabase Realtime connect superseded'));
          return;
        }

        if (status === 'SUBSCRIBED') {
          try {
            await channel.track(peer);
            if (this.channel !== channel) {
              settleReject(new Error('Supabase Realtime connect cancelled during track'));
              return;
            }
            settleResolve();
          } catch (error) {
            if (this.channel === channel) {
              this.channel = null;
              void this.client.removeChannel(channel);
            }
            settleReject(error);
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          if (this.channel === channel) {
            this.channel = null;
            void this.client.removeChannel(channel);
          }
          settleReject(new Error(`Supabase Realtime channel error: ${status}`));
        } else if (status === 'CLOSED' && !settled) {
          if (this.channel === channel) {
            this.channel = null;
            void this.client.removeChannel(channel);
          }
          settleReject(new Error('Supabase Realtime channel closed before subscribing'));
        }
      });
    });
  }

  async disconnect(): Promise<void> {
    if (this.cancelPendingConnect) {
      const cancel = this.cancelPendingConnect;
      this.cancelPendingConnect = null;
      cancel();
    }
    if (!this.channel) return;
    const active = this.channel;
    this.channel = null;
    try {
      await active.untrack();
    } catch {
      // Ignore untrack failures during teardown
    }
    await this.client.removeChannel(active);
  }

  async send(message: SignalingMessage): Promise<void> {
    if (!this.channel) return;
    await this.channel.send({
      type: 'broadcast',
      event: 'signal',
      payload: message,
    });
  }

  onMessage(handler: (message: SignalingMessage) => void): () => void {
    this.messageHandlers.add(handler);
    return () => {
      this.messageHandlers.delete(handler);
    };
  }

  onPresenceChange(handler: (peers: RoomPresencePeer[]) => void): () => void {
    this.presenceHandlers.add(handler);
    return () => {
      this.presenceHandlers.delete(handler);
    };
  }
}
