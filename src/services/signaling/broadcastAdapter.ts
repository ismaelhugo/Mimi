import type { RoomPresencePeer, SignalingAdapter, SignalingMessage } from './types';

type BroadcastEnvelope =
  | { kind: 'signal'; message: SignalingMessage }
  | { kind: 'presence-join'; peer: RoomPresencePeer }
  | { kind: 'presence-leave'; peerId: string }
  | { kind: 'presence-query'; from: string };

interface RoutedBusPacket {
  packetId: string;
  channelName: string;
  senderInstanceId: string;
  envelope: BroadcastEnvelope;
}

const MAX_SEEN_PACKETS = 250;

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isRoutedBusPacket(value: unknown): value is RoutedBusPacket {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.packetId === 'string' &&
    typeof record.channelName === 'string' &&
    typeof record.senderInstanceId === 'string' &&
    record.envelope !== null &&
    typeof record.envelope === 'object'
  );
}

export class BroadcastChannelSignalingAdapter implements SignalingAdapter {
  readonly transport = 'broadcast' as const;

  private readonly channelName: string;
  private readonly instanceId: string = createId();
  private channel: BroadcastChannel | null = null;
  private hotHandler: ((payload: unknown) => void) | null = null;
  private seenPackets = new Set<string>();
  private selfPeer: RoomPresencePeer | null = null;
  private peers = new Map<string, RoomPresencePeer>();
  private messageHandlers = new Set<(message: SignalingMessage) => void>();
  private presenceHandlers = new Set<(peers: RoomPresencePeer[]) => void>();

  constructor(roomCode: string) {
    this.channelName = `mimi-room-${roomCode}`;
  }

  private rememberPacket(packetId: string): void {
    this.seenPackets.add(packetId);
    if (this.seenPackets.size > MAX_SEEN_PACKETS) {
      const oldest = this.seenPackets.values().next().value;
      if (oldest !== undefined) {
        this.seenPackets.delete(oldest);
      }
    }
  }

  private publish(envelope: BroadcastEnvelope): void {
    const packet: RoutedBusPacket = {
      packetId: createId(),
      channelName: this.channelName,
      senderInstanceId: this.instanceId,
      envelope,
    };
    this.rememberPacket(packet.packetId);
    this.channel?.postMessage(packet);
    import.meta.hot?.send('mimi:bus', packet);
  }

  private handleEnvelope(data: BroadcastEnvelope): void {
    switch (data.kind) {
      case 'signal':
        this.messageHandlers.forEach((handler) => handler(data.message));
        break;
      case 'presence-join':
        this.peers.set(data.peer.peerId, data.peer);
        this.emitPresence();
        break;
      case 'presence-leave':
        if (this.peers.delete(data.peerId)) {
          this.emitPresence();
        }
        break;
      case 'presence-query':
        if (this.selfPeer && data.from !== this.selfPeer.peerId) {
          this.publish({
            kind: 'presence-join',
            peer: this.selfPeer,
          });
        }
        break;
    }
  }

  private handleIncomingRaw(raw: unknown): void {
    if (isRoutedBusPacket(raw)) {
      if (
        raw.channelName !== this.channelName ||
        raw.senderInstanceId === this.instanceId ||
        this.seenPackets.has(raw.packetId)
      ) {
        return;
      }
      this.rememberPacket(raw.packetId);
      this.handleEnvelope(raw.envelope);
      return;
    }

    if (raw && typeof raw === 'object' && 'kind' in raw) {
      this.handleEnvelope(raw as BroadcastEnvelope);
    }
  }

  async connect(peer: RoomPresencePeer): Promise<void> {
    if (this.channel) {
      await this.disconnect();
    }

    this.selfPeer = peer;
    this.peers.set(peer.peerId, peer);

    const channel = new BroadcastChannel(this.channelName);
    this.channel = channel;

    channel.onmessage = (event: MessageEvent<unknown>) => {
      this.handleIncomingRaw(event.data);
    };

    if (import.meta.hot) {
      const hotHandler = (payload: unknown) => {
        this.handleIncomingRaw(payload);
      };
      this.hotHandler = hotHandler;
      import.meta.hot.on('mimi:bus', hotHandler);
    }

    this.publish({ kind: 'presence-join', peer });
    this.publish({ kind: 'presence-query', from: peer.peerId });
    this.emitPresence();
  }

  async disconnect(): Promise<void> {
    if (this.channel && this.selfPeer) {
      this.publish({
        kind: 'presence-leave',
        peerId: this.selfPeer.peerId,
      });
    }

    if (this.hotHandler) {
      import.meta.hot?.off('mimi:bus', this.hotHandler);
      this.hotHandler = null;
    }

    this.channel?.close();
    this.channel = null;
    this.selfPeer = null;
    this.peers.clear();
  }

  async send(message: SignalingMessage): Promise<void> {
    if (!this.channel) return;
    this.publish({ kind: 'signal', message });
  }

  onMessage(handler: (message: SignalingMessage) => void): () => void {
    this.messageHandlers.add(handler);
    return () => {
      this.messageHandlers.delete(handler);
    };
  }

  onPresenceChange(handler: (peers: RoomPresencePeer[]) => void): () => void {
    this.presenceHandlers.add(handler);
    if (this.peers.size > 0) {
      handler(Array.from(this.peers.values()));
    }
    return () => {
      this.presenceHandlers.delete(handler);
    };
  }

  private emitPresence(): void {
    const snapshot = Array.from(this.peers.values());
    this.presenceHandlers.forEach((handler) => handler(snapshot));
  }
}
