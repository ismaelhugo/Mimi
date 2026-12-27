import { useCallback, useEffect, useRef, useState } from 'react';
import type { SensitivityPreset } from '../components/VuMeterArc';
import { generateRoomCode } from '../lib/roomCode';
import { createSignalingAdapter } from '../services/signaling/createSignalingAdapter';
import { PairingGate } from '../services/signaling/pairingGate';
import type {
  RoomPresencePeer,
  SignalingAdapter,
  SignalingMessage,
  TelemetryPayload,
} from '../services/signaling/types';
import { parseRtcStats, type ConnectionMode } from '../services/webrtc/connectionStats';
import { buildIceServers } from '../services/webrtc/iceConfig';
import {
  getCameraConstraints,
  replaceVideoTrack,
  type CameraFacing,
} from '../services/webrtc/mediaConstraints';

const MAX_COLLISION_RETRIES = 5;
const PRESENCE_SETTLE_MS = 120;
const STATS_POLL_MS = 3000;
const WINDOW_TICK_MS = 1000;
const DATA_CHANNEL_LABEL = 'mimi-telemetry';

interface BatteryManagerLike {
  level: number;
  charging: boolean;
}

interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<BatteryManagerLike>;
}

function createPeerId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatCameraError(error: unknown): string {
  if (typeof navigator !== 'undefined' && !navigator.mediaDevices?.getUserMedia) {
    return 'Câmera indisponível neste navegador ou contexto sem HTTPS.';
  }

  const name = error instanceof Error ? error.name : '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Permissão de câmera ou microfone negada. Libere o acesso nas configurações do navegador.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Nenhuma câmera ou microfone foi encontrado neste aparelho.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Não foi possível iniciar a câmera porque ela pode estar em uso por outro app.';
  }
  return 'Não foi possível acessar a câmera neste aparelho. Verifique as permissões e o uso de HTTPS.';
}

async function readBatteryInfo(): Promise<{ batteryPercent: number | null; charging: boolean | null }> {
  try {
    const nav = navigator as NavigatorWithBattery;
    if (typeof nav.getBattery !== 'function') {
      return { batteryPercent: null, charging: null };
    }
    const battery = await nav.getBattery();
    return {
      batteryPercent: Math.round(battery.level * 100),
      charging: battery.charging,
    };
  } catch {
    return { batteryPercent: null, charging: null };
  }
}

export interface CameraSessionState {
  roomCode: string;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  localStream: MediaStream | null;
  micMuted: boolean;
  connectedMonitors: number;
  rttMs: number | null;
  statusLabel: string;
  isReconnecting: boolean;
  sensitivity: SensitivityPreset;
  pairingWindowSecondsLeft: number;
  cameraError: string | null;
  toggleMic: () => void;
  switchCamera: () => Promise<void>;
  reopenPairingWindow: () => void;
}

export function useCameraSession(
  initialRoomCode: string,
  wakeLockActive: boolean,
): CameraSessionState {
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [connectedMonitors, setConnectedMonitors] = useState(0);
  const [rttMs, setRttMs] = useState<number | null>(null);
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('unknown');
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [sensitivity, setSensitivity] = useState<SensitivityPreset>('medium');
  const [pairingWindowSecondsLeft, setPairingWindowSecondsLeft] = useState(300);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef<boolean>(true);
  const facingRef = useRef<CameraFacing>('environment');
  const adapterRef = useRef<SignalingAdapter | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const dataChannelsRef = useRef<Map<string, RTCDataChannel>>(new Map());
  const gateRef = useRef<PairingGate>(new PairingGate());
  const peerIdRef = useRef<string>(createPeerId('cam'));
  const micMutedRef = useRef<boolean>(micMuted);
  const wakeLockActiveRef = useRef<boolean>(wakeLockActive);
  const statsRef = useRef<{ connectionMode: ConnectionMode; rttMs: number | null }>({
    connectionMode: 'unknown',
    rttMs: null,
  });

  const buildTelemetryPayload = useCallback(async (): Promise<TelemetryPayload> => {
    const { batteryPercent, charging } = await readBatteryInfo();
    return {
      batteryPercent,
      charging,
      connectionMode: statsRef.current.connectionMode,
      rttMs: statsRef.current.rttMs,
      windowSecondsLeft: gateRef.current.getWindowSecondsLeft(),
      activeMonitors: gateRef.current.getActiveCount(),
    };
  }, []);

  const broadcastTelemetry = useCallback(async () => {
    const payload = await buildTelemetryPayload();
    const serialized = JSON.stringify(payload);

    for (const channel of dataChannelsRef.current.values()) {
      if (channel.readyState === 'open') {
        try {
          channel.send(serialized);
        } catch {
          // Channel may have closed mid-iteration
        }
      }
    }

    const adapter = adapterRef.current;
    if (adapter) {
      adapter
        .send({
          type: 'telemetry',
          from: peerIdRef.current,
          payload,
        })
        .catch(() => {
          // Ignore signaling telemetry errors when offline/unmounted
        });
    }
  }, [buildTelemetryPayload]);

  // Synchronize micMuted & wakeLockActive via refs without tearing down WebRTC/signaling (FIX 3)
  useEffect(() => {
    micMutedRef.current = micMuted;
    wakeLockActiveRef.current = wakeLockActive;

    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getAudioTracks()) {
        track.enabled = !micMuted;
      }
    }

    void broadcastTelemetry();
  }, [micMuted, wakeLockActive, broadcastTelemetry]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setRoomCode(initialRoomCode);
  }, [initialRoomCode]);

  useEffect(() => {
    let disposed = false;
    const iceServers = buildIceServers();
    const peerId = peerIdRef.current;
    const peers = peersRef.current;
    const dataChannels = dataChannelsRef.current;
    const pendingCandidates = new Map<string, RTCIceCandidateInit[]>();

    const closePeer = (remotePeerId: string) => {
      pendingCandidates.delete(remotePeerId);
      const dc = dataChannels.get(remotePeerId);
      if (dc) {
        try {
          dc.close();
        } catch {
          // Ignore close errors
        }
        dataChannels.delete(remotePeerId);
      }

      const pc = peers.get(remotePeerId);
      if (pc) {
        try {
          pc.close();
        } catch {
          // Ignore close errors
        }
        peers.delete(remotePeerId);
      }

      gateRef.current.removeMonitor(remotePeerId);
      if (!disposed) {
        setConnectedMonitors(gateRef.current.getActiveCount());
      }
    };

    const createOfferForMonitor = async (
      adapter: SignalingAdapter,
      remotePeerId: string,
    ) => {
      const existing = peers.get(remotePeerId);
      if (existing) {
        closePeer(remotePeerId);
      }
      pendingCandidates.delete(remotePeerId);

      if (typeof RTCPeerConnection === 'undefined') return;

      const pc = new RTCPeerConnection({ iceServers });
      peers.set(remotePeerId, pc);

      const localStream = streamRef.current;
      if (localStream) {
        for (const track of localStream.getTracks()) {
          pc.addTrack(track, localStream);
        }
      }

      try {
        const dc = pc.createDataChannel(DATA_CHANNEL_LABEL);
        dc.onopen = () => {
          void broadcastTelemetry();
        };
        dataChannels.set(remotePeerId, dc);
      } catch {
        // Ignore data channel creation errors in limited environments
      }

      pc.onicecandidate = (event) => {
        if (!event.candidate || disposed) return;
        void adapter
          .send({
            type: 'ice-candidate',
            from: peerId,
            to: remotePeerId,
            candidate: event.candidate.toJSON(),
          })
          .catch(() => {});
      };

      pc.onconnectionstatechange = () => {
        if (disposed) return;
        const state = pc.connectionState;
        if (state === 'connected') {
          setIsReconnecting(false);
          setConnectedMonitors(gateRef.current.getActiveCount());
          void broadcastTelemetry();
        } else if (state === 'disconnected') {
          setIsReconnecting(true);
        } else if (state === 'closed' || state === 'failed') {
          setIsReconnecting(false);
          closePeer(remotePeerId);
        }
      };

      try {
        const offer = await pc.createOffer();
        if (disposed) {
          closePeer(remotePeerId);
          return;
        }

        await pc.setLocalDescription(offer);
        if (disposed) {
          closePeer(remotePeerId);
          return;
        }

        await adapter.send({
          type: 'offer',
          from: peerId,
          to: remotePeerId,
          sdp: offer,
        });
      } catch {
        closePeer(remotePeerId);
      }
    };

    const restartIceForMonitor = async (
      adapter: SignalingAdapter,
      remotePeerId: string,
    ) => {
      const pc = peers.get(remotePeerId);
      if (!pc) {
        await createOfferForMonitor(adapter, remotePeerId);
        return;
      }

      try {
        const offer = await pc.createOffer({ iceRestart: true });
        if (disposed || peers.get(remotePeerId) !== pc) return;

        await pc.setLocalDescription(offer);
        if (disposed || peers.get(remotePeerId) !== pc) return;

        await adapter.send({
          type: 'offer',
          from: peerId,
          to: remotePeerId,
          sdp: offer,
        });
      } catch {
        await createOfferForMonitor(adapter, remotePeerId);
      }
    };

    const handleSignalingMessage = async (
      adapter: SignalingAdapter,
      msg: SignalingMessage,
    ) => {
      if (disposed || msg.from === peerId) return;
      if (msg.to && msg.to !== peerId) return;

      try {
        switch (msg.type) {
          case 'join-request': {
            const decision = gateRef.current.evaluateJoin(msg.from, msg.reconnectToken);
            if (!decision.allowed) {
              await adapter.send({
                type: 'join-rejected',
                from: peerId,
                to: msg.from,
                reason: decision.reason,
              });
              return;
            }

            if (decision.replacedPeerId) {
              closePeer(decision.replacedPeerId);
            }

            if (!disposed) {
              setConnectedMonitors(gateRef.current.getActiveCount());
            }

            await adapter.send({
              type: 'join-accepted',
              from: peerId,
              to: msg.from,
              reconnectToken: decision.reconnectToken,
            });
            if (disposed) return;

            await createOfferForMonitor(adapter, msg.from);
            break;
          }
          case 'answer': {
            const pc = peers.get(msg.from);
            if (!pc) return;
            try {
              await pc.setRemoteDescription(msg.sdp);
              const queued = pendingCandidates.get(msg.from) ?? [];
              pendingCandidates.delete(msg.from);
              for (const candidate of queued) {
                try {
                  await pc.addIceCandidate(candidate);
                } catch {
                  // Ignore late candidate errors
                }
              }
            } catch {
              // Ignore stale SDP answer errors
            }
            break;
          }
          case 'ice-candidate': {
            const pc = peers.get(msg.from);
            if (!pc || !pc.remoteDescription) {
              const list = pendingCandidates.get(msg.from) ?? [];
              list.push(msg.candidate);
              pendingCandidates.set(msg.from, list);
              return;
            }
            try {
              await pc.addIceCandidate(msg.candidate);
            } catch {
              // Ignore late candidate errors
            }
            break;
          }
          case 'ice-restart-request': {
            setIsReconnecting(true);
            await restartIceForMonitor(adapter, msg.from);
            break;
          }
          case 'sensitivity-sync': {
            if (
              msg.sensitivity === 'low' ||
              msg.sensitivity === 'medium' ||
              msg.sensitivity === 'high'
            ) {
              setSensitivity(msg.sensitivity);
            }
            break;
          }
          case 'bye': {
            closePeer(msg.from);
            break;
          }
          default:
            break;
        }
      } catch {
        if (msg.type === 'join-request') {
          closePeer(msg.from);
        }
      }
    };

    const start = async () => {
      gateRef.current = new PairingGate();
      setPairingWindowSecondsLeft(gateRef.current.getWindowSecondsLeft());
      setCameraError(null);

      // 1. Capture local media safely with thermal constraints (640x480 @ 15fps)
      if (!navigator.mediaDevices?.getUserMedia) {
        if (!disposed) {
          setCameraError('Câmera indisponível neste navegador ou contexto sem HTTPS.');
        }
      } else {
        try {
          const stream = await navigator.mediaDevices.getUserMedia(
            getCameraConstraints(facingRef.current),
          );
          if (disposed) {
            for (const track of stream.getTracks()) track.stop();
            return;
          }

          for (const track of stream.getAudioTracks()) {
            track.enabled = !micMutedRef.current;
          }

          streamRef.current = stream;
          setLocalStream(stream);
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => {
              // Ignore autoplay rejection on muted preview
            });
          }
        } catch (error) {
          if (!disposed) {
            setCameraError(formatCameraError(error));
          }
          return;
        }
      }

      if (disposed) return;

      // 2. Connect signaling with room code collision check (up to 5 attempts)
      let activeCode = initialRoomCode;
      let activeAdapter: SignalingAdapter | null = null;
      let latestPeers: RoomPresencePeer[] = [];
      let unsubscribePresence: (() => void) | null = null;
      let unsubscribeMessage: (() => void) | null = null;

      for (let attempt = 0; attempt < MAX_COLLISION_RETRIES; attempt += 1) {
        const adapter = createSignalingAdapter(activeCode);
        latestPeers = [];

        unsubscribePresence = adapter.onPresenceChange((presencePeers) => {
          latestPeers = presencePeers;
        });

        await adapter.connect({
          peerId,
          role: 'camera',
          joinedAt: Date.now(),
        });

        if (disposed) {
          unsubscribePresence?.();
          await adapter.disconnect();
          return;
        }

        // Wait briefly for presence state to settle
        await new Promise<void>((resolve) => {
          setTimeout(resolve, PRESENCE_SETTLE_MS);
        });

        if (disposed) {
          unsubscribePresence?.();
          await adapter.disconnect();
          return;
        }

        const hasCameraCollision = latestPeers.some(
          (peer) => peer.role === 'camera' && peer.peerId !== peerId,
        );

        if (!hasCameraCollision || attempt === MAX_COLLISION_RETRIES - 1) {
          activeAdapter = adapter;
          break;
        }

        unsubscribePresence?.();
        await adapter.disconnect();
        if (disposed) return;
        activeCode = generateRoomCode();
      }

      if (!activeAdapter || disposed) {
        unsubscribePresence?.();
        if (activeAdapter) await activeAdapter.disconnect();
        return;
      }

      adapterRef.current = activeAdapter;
      setRoomCode(activeCode);

      unsubscribeMessage = activeAdapter.onMessage((msg) => {
        void handleSignalingMessage(activeAdapter!, msg).catch(() => {});
      });

      return () => {
        unsubscribeMessage?.();
        unsubscribePresence?.();
      };
    };

    let detachListeners: (() => void) | undefined;
    void start()
      .then((cleanup) => {
        detachListeners = cleanup;
      })
      .catch(() => {
        if (!disposed) {
          setCameraError(
            'Não foi possível iniciar a transmissão da câmera. Tente novamente.',
          );
        }
      });

    const windowTimer = setInterval(() => {
      if (!disposed) {
        setPairingWindowSecondsLeft(gateRef.current.getWindowSecondsLeft());
      }
    }, WINDOW_TICK_MS);

    const statsTimer = setInterval(() => {
      if (disposed) return;
      const firstPc = peers.values().next().value;
      if (!firstPc || typeof firstPc.getStats !== 'function') {
        statsRef.current = { connectionMode: 'unknown', rttMs: null };
        setConnectionMode('unknown');
        setRttMs(null);
        return;
      }

      firstPc
        .getStats()
        .then((report) => {
          if (disposed) return;
          const parsed = parseRtcStats(report.values());
          statsRef.current = parsed;
          setConnectionMode(parsed.connectionMode);
          setRttMs(parsed.rttMs);
          void broadcastTelemetry();
        })
        .catch(() => {
          // Ignore transient stats errors
        });
    }, STATS_POLL_MS);

    const handleOffline = () => {
      if (disposed) return;
      setIsReconnecting(true);
    };

    const triggerRecovery = () => {
      if (disposed) return;
      const adapter = adapterRef.current;
      if (!adapter) return;

      const unhealthyPeers = Array.from(peers.entries()).filter(
        ([, pc]) => pc.connectionState === 'disconnected' || pc.connectionState === 'failed',
      );

      if (unhealthyPeers.length > 0) {
        setIsReconnecting(true);
        for (const [remotePeerId] of unhealthyPeers) {
          void restartIceForMonitor(adapter, remotePeerId).catch(() => {});
        }
      } else {
        setIsReconnecting(false);
      }
    };

    const handleOnline = () => {
      triggerRecovery();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerRecovery();
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      disposed = true;
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(windowTimer);
      clearInterval(statsTimer);
      detachListeners?.();

      const adapter = adapterRef.current;
      adapterRef.current = null;
      if (adapter) {
        void adapter.send({ type: 'bye', from: peerId }).catch(() => {});
        void adapter.disconnect().catch(() => {});
      }

      for (const remotePeerId of Array.from(peers.keys())) {
        closePeer(remotePeerId);
      }

      const stream = streamRef.current;
      streamRef.current = null;
      setLocalStream(null);
      if (stream) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
      }
    };
  }, [initialRoomCode, broadcastTelemetry]);

  const toggleMic = useCallback(() => {
    setMicMuted((prev) => !prev);
  }, []);

  const switchCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Câmera indisponível neste navegador ou contexto sem HTTPS.');
      return;
    }

    const nextFacing: CameraFacing =
      facingRef.current === 'environment' ? 'user' : 'environment';
    const hasExistingStream = streamRef.current !== null;
    const constraints: MediaStreamConstraints = hasExistingStream
      ? { video: getCameraConstraints(nextFacing).video, audio: false }
      : getCameraConstraints(nextFacing);

    try {
      const nextStream = await navigator.mediaDevices.getUserMedia(constraints);
      if (!mountedRef.current) {
        for (const track of nextStream.getTracks()) track.stop();
        return;
      }

      const nextVideoTrack = nextStream.getVideoTracks()[0];
      if (!nextVideoTrack) {
        for (const track of nextStream.getTracks()) track.stop();
        return;
      }

      await replaceVideoTrack(peersRef.current.values(), nextVideoTrack);
      if (!mountedRef.current) {
        for (const track of nextStream.getTracks()) track.stop();
        return;
      }

      const currentStream = streamRef.current;
      if (currentStream) {
        for (const oldVideoTrack of currentStream.getVideoTracks()) {
          currentStream.removeTrack(oldVideoTrack);
          oldVideoTrack.stop();
        }
        currentStream.addTrack(nextVideoTrack);

        // Stop any duplicate audio tracks if streamRef was populated while switching
        for (const extraAudio of nextStream.getAudioTracks()) {
          extraAudio.stop();
        }
      } else {
        for (const track of nextStream.getAudioTracks()) {
          track.enabled = !micMutedRef.current;
        }
        streamRef.current = nextStream;
        setLocalStream(nextStream);
      }

      facingRef.current = nextFacing;
      if (videoRef.current && streamRef.current) {
        videoRef.current.srcObject = streamRef.current;
      }
      setCameraError(null);
    } catch (error) {
      if (!mountedRef.current) return;
      setCameraError(formatCameraError(error));
    }
  }, []);

  const reopenPairingWindow = useCallback(() => {
    gateRef.current.reopenWindow();
    setPairingWindowSecondsLeft(gateRef.current.getWindowSecondsLeft());
    void broadcastTelemetry();
  }, [broadcastTelemetry]);

  const statusLabel = cameraError
    ? 'Erro na câmera'
    : isReconnecting
      ? 'Reconectando...'
      : connectedMonitors > 0
        ? connectionMode === 'relay'
          ? 'Transmitindo · P2P Relé'
          : 'Transmitindo · P2P Local'
        : 'Aguardando monitor';

  return {
    roomCode,
    videoRef,
    localStream,
    micMuted,
    connectedMonitors,
    rttMs,
    statusLabel,
    isReconnecting,
    sensitivity,
    pairingWindowSecondsLeft,
    cameraError,
    toggleMic,
    switchCamera,
    reopenPairingWindow,
  };
}
