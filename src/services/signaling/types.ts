export type PeerRole = 'camera' | 'monitor';

export type RejectReason = 'room_full' | 'window_closed' | 'invalid_code';

export interface RoomPresencePeer {
  peerId: string;
  role: PeerRole;
  joinedAt: number;
}

export interface TelemetryPayload {
  batteryPercent: number | null;
  charging: boolean | null;
  connectionMode: 'lan' | 'relay' | 'unknown';
  rttMs: number | null;
  windowSecondsLeft: number;
  activeMonitors: number;
}

export type SignalingMessage =
  | {
      type: 'join-request';
      from: string;
      to?: string;
      reconnectToken?: string;
      deviceLabel?: string;
    }
  | {
      type: 'join-accepted';
      from: string;
      to: string;
      reconnectToken: string;
    }
  | {
      type: 'join-rejected';
      from: string;
      to: string;
      reason: RejectReason;
    }
  | {
      type: 'offer';
      from: string;
      to: string;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      type: 'answer';
      from: string;
      to: string;
      sdp: RTCSessionDescriptionInit;
    }
  | {
      type: 'ice-candidate';
      from: string;
      to: string;
      candidate: RTCIceCandidateInit;
    }
  | {
      type: 'ice-restart-request';
      from: string;
      to?: string;
    }
  | {
      type: 'sensitivity-sync';
      from: string;
      to?: string;
      sensitivity: 'low' | 'medium' | 'high';
    }
  | {
      type: 'telemetry';
      from: string;
      to?: string;
      payload: TelemetryPayload;
    }
  | {
      type: 'bye';
      from: string;
      to?: string;
    };

export interface SignalingAdapter {
  readonly transport: 'supabase' | 'broadcast';
  connect(peer: RoomPresencePeer): Promise<void>;
  disconnect(): Promise<void>;
  send(message: SignalingMessage): Promise<void>;
  onMessage(handler: (message: SignalingMessage) => void): () => void;
  onPresenceChange(handler: (peers: RoomPresencePeer[]) => void): () => void;
}
