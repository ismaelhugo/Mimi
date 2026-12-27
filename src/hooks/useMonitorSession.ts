import { useCallback, useEffect, useRef, useState } from 'react';
import type { BadgeTone } from '../components/StatusBadge';
import type { SensitivityPreset } from '../components/VuMeterArc';
import {
  getValidReconnectToken,
  saveReconnectToken,
} from '../lib/reconnectStorage';
import { createSignalingAdapter } from '../services/signaling/createSignalingAdapter';
import type {
  RejectReason,
  SignalingAdapter,
  SignalingMessage,
  TelemetryPayload,
} from '../services/signaling/types';
import { parseRtcStats } from '../services/webrtc/connectionStats';
import { buildIceServers, hasTurnServer } from '../services/webrtc/iceConfig';
import { ReconnectController } from '../services/webrtc/reconnectController';

const STATS_POLL_MS = 3000;
const CAMERA_OFFLINE_GRACE_MS = 4000;
const TELEMETRY_HEARTBEAT_TIMEOUT_MS = 15_000;
const DATA_CHANNEL_LABEL = 'mimi-telemetry';

function createPeerId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function rejectReasonMessage(reason: RejectReason): string {
  switch (reason) {
    case 'room_full':
      return 'Esta sala já atingiu o limite de 2 monitores conectados.';
    case 'window_closed':
      return 'A janela de pareamento da câmera está fechada. Toque em liberar na câmera.';
    case 'invalid_code':
      return 'Código de sala inválido. Verifique os 6 dígitos.';
  }
}

export interface MonitorSessionState {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  remoteStream: MediaStream | null;
  statusLabel: string;
  statusTone: BadgeTone;
  errorMessage: string | null;
  signalLost: boolean;
  cameraOffline: boolean;
  cameraBatteryPercent: number | null;
  sendSensitivity: (sensitivity: SensitivityPreset) => void;
}

export function useMonitorSession(roomCode: string): MonitorSessionState {
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [statusLabel, setStatusLabel] = useState('Conectando...');
  const [statusTone, setStatusTone] = useState<BadgeTone>('warn');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [signalLost, setSignalLost] = useState(false);
  const [cameraOffline, setCameraOffline] = useState(false);
  const [cameraBatteryPercent, setCameraBatteryPercent] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const adapterRef = useRef<SignalingAdapter | null>(null);
  const cameraPeerIdRef = useRef<string | null>(null);
  const peerIdRef = useRef<string>(createPeerId('mon'));
  const desiredSensitivityRef = useRef<SensitivityPreset>('medium');

  const sendSensitivity = useCallback((sensitivity: SensitivityPreset) => {
    desiredSensitivityRef.current = sensitivity;
    const adapter = adapterRef.current;
    if (!adapter) return;
    void adapter
      .send({
        type: 'sensitivity-sync',
        from: peerIdRef.current,
        to: cameraPeerIdRef.current ?? undefined,
        sensitivity,
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let disposed = false;
    let connected = false;
    let rejected = false;
    let hasSeenCamera = false;
    let lastTelemetryAt = 0;
    let cameraOfflineTimer: ReturnType<typeof setTimeout> | null = null;
    let pendingCandidates: RTCIceCandidateInit[] = [];
    const iceServers = buildIceServers();
    const peerId = peerIdRef.current;

    const clearCameraOfflineTimer = () => {
      if (cameraOfflineTimer !== null) {
        clearTimeout(cameraOfflineTimer);
        cameraOfflineTimer = null;
      }
    };

    const sendJoinRequest = async (adapter: SignalingAdapter) => {
      if (disposed) return;
      const reconnectToken = getValidReconnectToken(roomCode) ?? undefined;
      await adapter.send({
        type: 'join-request',
        from: peerId,
        reconnectToken,
      });
    };

    const sendIceRestartRequest = async (adapter: SignalingAdapter) => {
      if (disposed || !cameraPeerIdRef.current) return;
      await adapter.send({
        type: 'ice-restart-request',
        from: peerId,
        to: cameraPeerIdRef.current,
      });
    };

    const closePeerConnection = () => {
      pendingCandidates = [];
      const pc = pcRef.current;
      if (pc) {
        try {
          pc.close();
        } catch {
          // Ignore close errors
        }
        pcRef.current = null;
      }
    };

    const reconnect = new ReconnectController({
      onRetry: (attempt) => {
        if (disposed) return;
        const adapter = adapterRef.current;
        if (!adapter) return;

        setStatusLabel('Reconectando...');
        setStatusTone('warn');

        if (attempt === 1 && pcRef.current && cameraPeerIdRef.current) {
          void sendIceRestartRequest(adapter).catch(() => {});
        } else {
          void sendJoinRequest(adapter).catch(() => {});
        }
      },
      onSignalLost: () => {
        if (disposed) return;
        setSignalLost(true);
        setStatusLabel('Sem sinal');
        setStatusTone('alert');
      },
    });

    const handleTelemetry = (payload: Partial<TelemetryPayload>) => {
      if (disposed) return;
      lastTelemetryAt = Date.now();
      if (typeof payload.batteryPercent === 'number') {
        setCameraBatteryPercent(payload.batteryPercent);
      }
    };

    const adapter = createSignalingAdapter(roomCode);
    adapterRef.current = adapter;

    const unsubscribePresence = adapter.onPresenceChange((peers) => {
      if (disposed) return;
      const cameraPresent = peers.some((peer) => peer.role === 'camera');
      if (cameraPresent) {
        hasSeenCamera = true;
        clearCameraOfflineTimer();
        setCameraOffline((prev) => {
          if (prev) {
            setStatusLabel('Reconectando...');
            setStatusTone('warn');
            void sendJoinRequest(adapter).catch(() => {});
          }
          return false;
        });
        return;
      }

      if (hasSeenCamera && cameraOfflineTimer === null) {
        cameraOfflineTimer = setTimeout(() => {
          cameraOfflineTimer = null;
          if (disposed) return;
          setCameraOffline(true);
          setSignalLost(true);
          setStatusLabel('Câmera desconectada');
          setStatusTone('alert');
        }, CAMERA_OFFLINE_GRACE_MS);
      }
    });

    const handleMessage = async (msg: SignalingMessage) => {
      if (disposed || msg.from === peerId) return;
      if (msg.to && msg.to !== peerId) return;

      switch (msg.type) {
        case 'join-accepted': {
          rejected = false;
          hasSeenCamera = true;
          clearCameraOfflineTimer();
          setCameraOffline(false);
          cameraPeerIdRef.current = msg.from;
          saveReconnectToken(roomCode, msg.reconnectToken);
          setErrorMessage(null);
          void adapter
            .send({
              type: 'sensitivity-sync',
              from: peerId,
              to: msg.from,
              sensitivity: desiredSensitivityRef.current,
            })
            .catch(() => {});
          break;
        }
        case 'join-rejected': {
          rejected = true;
          setErrorMessage(rejectReasonMessage(msg.reason));
          setStatusLabel('Acesso recusado');
          setStatusTone('alert');
          break;
        }
        case 'offer': {
          if (typeof RTCPeerConnection === 'undefined') return;
          rejected = false;
          hasSeenCamera = true;
          clearCameraOfflineTimer();
          setCameraOffline(false);
          cameraPeerIdRef.current = msg.from;
          closePeerConnection();

          const pc = new RTCPeerConnection({ iceServers });
          pcRef.current = pc;
          pendingCandidates = [];
          let fallbackStream: MediaStream | null = null;

          pc.ontrack = (event) => {
            if (disposed || pcRef.current !== pc) return;
            let stream = event.streams[0];
            if (!stream) {
              if (!fallbackStream) fallbackStream = new MediaStream();
              if (!fallbackStream.getTracks().includes(event.track)) {
                fallbackStream.addTrack(event.track);
              }
              stream = fallbackStream;
            }
            setRemoteStream(stream);
            if (videoRef.current && videoRef.current.srcObject !== stream) {
              videoRef.current.srcObject = stream;
            }
          };

          pc.ondatachannel = (event) => {
            if (event.channel.label !== DATA_CHANNEL_LABEL) return;
            event.channel.onmessage = (messageEvent) => {
              if (disposed || pcRef.current !== pc || typeof messageEvent.data !== 'string') return;
              try {
                const parsed = JSON.parse(messageEvent.data) as Partial<TelemetryPayload>;
                handleTelemetry(parsed);
              } catch {
                // Ignore malformed telemetry packets
              }
            };
          };

          pc.onicecandidate = (event) => {
            if (!event.candidate || disposed || pcRef.current !== pc) return;
            void adapter
              .send({
                type: 'ice-candidate',
                from: peerId,
                to: msg.from,
                candidate: event.candidate.toJSON(),
              })
              .catch(() => {});
          };

          pc.onconnectionstatechange = () => {
            if (disposed || pcRef.current !== pc) return;
            const state = pc.connectionState;
            if (state === 'connected') {
              reconnect.markConnected();
              clearCameraOfflineTimer();
              setCameraOffline(false);
              setSignalLost(false);
              setErrorMessage(null);
              setStatusLabel('P2P Local');
              setStatusTone('calm');
            } else if (state === 'disconnected' || state === 'failed') {
              reconnect.markDisconnected();
              setStatusLabel('Reconectando...');
              setStatusTone('warn');
              if (state === 'failed' && !hasTurnServer(iceServers)) {
                setErrorMessage(
                  'Não foi possível conectar diretamente — verifique se os dois aparelhos estão no mesmo Wi-Fi.',
                );
              }
            }
          };

          try {
            await pc.setRemoteDescription(msg.sdp);
            if (disposed || pcRef.current !== pc) {
              if (pcRef.current !== pc) {
                try {
                  pc.close();
                } catch {
                  // Ignore close errors
                }
              }
              return;
            }

            const queued = pendingCandidates;
            pendingCandidates = [];
            for (const candidate of queued) {
              try {
                await pc.addIceCandidate(candidate);
              } catch {
                // Ignore late candidate errors
              }
            }

            const answer = await pc.createAnswer();
            if (disposed || pcRef.current !== pc) {
              return;
            }

            await pc.setLocalDescription(answer);
            if (disposed || pcRef.current !== pc) {
              return;
            }

            await adapter.send({
              type: 'answer',
              from: peerId,
              to: msg.from,
              sdp: answer,
            });
          } catch {
            if (pcRef.current === pc) {
              closePeerConnection();
            }
            if (!disposed) {
              reconnect.markDisconnected();
            }
          }
          break;
        }
        case 'ice-candidate': {
          const pc = pcRef.current;
          if (!pc || !pc.remoteDescription) {
            pendingCandidates.push(msg.candidate);
            return;
          }
          try {
            await pc.addIceCandidate(msg.candidate);
          } catch {
            // Ignore late candidate errors
          }
          break;
        }
        case 'telemetry': {
          handleTelemetry(msg.payload);
          break;
        }
        case 'bye': {
          if (!cameraPeerIdRef.current || msg.from === cameraPeerIdRef.current) {
            closePeerConnection();
            reconnect.markDisconnected();
            setStatusLabel('Reconectando...');
            setStatusTone('warn');
          }
          break;
        }
        default:
          break;
      }
    };

    const unsubscribeMessage = adapter.onMessage((msg) => {
      void handleMessage(msg).catch(() => {});
    });

    const start = async () => {
      await adapter.connect({
        peerId,
        role: 'monitor',
        joinedAt: Date.now(),
      });

      // FIX 5: bail out immediately if unmounted while connect() was pending
      if (disposed) {
        await adapter.disconnect();
        return;
      }

      connected = true;
      await sendJoinRequest(adapter);
    };

    void start().catch(() => {
      if (!disposed) {
        reconnect.markDisconnected();
      }
    });

    const joinRetryTimer = setInterval(() => {
      if (!disposed && connected && !rejected && !pcRef.current) {
        void sendJoinRequest(adapter).catch(() => {});
      }
    }, 2500);

    const statsTimer = setInterval(() => {
      if (disposed) return;
      const pc = pcRef.current;
      if (
        lastTelemetryAt > 0 &&
        Date.now() - lastTelemetryAt > TELEMETRY_HEARTBEAT_TIMEOUT_MS &&
        (!pc || pc.connectionState !== 'connected')
      ) {
        reconnect.markDisconnected();
      }
      if (!pc || pc.connectionState !== 'connected' || typeof pc.getStats !== 'function') {
        return;
      }

      pc.getStats()
        .then((report) => {
          if (disposed) return;
          const { connectionMode, rttMs } = parseRtcStats(report.values());
          const modeLabel = connectionMode === 'relay' ? 'P2P Relé' : 'P2P Local';
          setStatusLabel(rttMs !== null ? `${modeLabel} · ${rttMs}ms` : modeLabel);
          setStatusTone('calm');
        })
        .catch(() => {
          // Ignore transient stats errors
        });
    }, STATS_POLL_MS);

    const handleOffline = () => {
      if (disposed) return;
      setStatusLabel('Reconectando...');
      setStatusTone('warn');
      reconnect.markDisconnected();
    };

    const triggerRecovery = () => {
      if (disposed || !connected) return;
      const pc = pcRef.current;
      if (!pc || pc.connectionState !== 'connected') {
        setStatusLabel('Reconectando...');
        setStatusTone('warn');
        if (pc && cameraPeerIdRef.current) {
          void sendIceRestartRequest(adapter).catch(() => {});
        } else {
          void sendJoinRequest(adapter).catch(() => {});
        }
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
      clearCameraOfflineTimer();
      clearInterval(joinRetryTimer);
      clearInterval(statsTimer);
      reconnect.dispose();
      unsubscribePresence();
      unsubscribeMessage();
      closePeerConnection();
      adapterRef.current = null;
      if (connected) {
        void adapter.send({ type: 'bye', from: peerId }).catch(() => {});
      }
      void adapter.disconnect().catch(() => {});
    };
  }, [roomCode]);

  return {
    videoRef,
    remoteStream,
    statusLabel,
    statusTone,
    errorMessage,
    signalLost,
    cameraOffline,
    cameraBatteryPercent,
    sendSensitivity,
  };
}
