import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Battery,
  Bell,
  BellOff,
  Moon,
  Settings,
  Share,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MonitorSettingsSheet } from '../components/MonitorSettingsSheet';
import { OledOverlay } from '../components/OledOverlay';
import { StatusBadge, type BadgeTone } from '../components/StatusBadge';
import {
  SENSITIVITY_THRESHOLDS,
  VuMeterArc,
  type SensitivityPreset,
} from '../components/VuMeterArc';
import { formatRoomCode } from '../lib/roomCode';
import { needsIosInstallForPush, type PushStatus } from '../services/push/pushClient';

interface MonitorScreenProps {
  roomCode: string;
  stream?: MediaStream | null;
  statusLabel?: string;
  statusTone?: BadgeTone;
  needsAudioUnlock?: boolean;
  onUnlockAudio?: () => void;
  audioDb?: number;
  batteryPercent?: number | null;
  signalLost?: boolean;
  cameraOffline?: boolean;
  errorMessage?: string | null;
  sensitivity?: SensitivityPreset;
  onSensitivityChange?: (preset: SensitivityPreset) => void;
  soundAlertEnabled?: boolean;
  onSoundAlertChange?: (enabled: boolean) => void;
  signalLossAlarmEnabled?: boolean;
  onSignalLossAlarmChange?: (enabled: boolean) => void;
  nightMode?: boolean;
  onNightModeChange?: (active: boolean) => void;
  pushStatus?: PushStatus;
  pushBusy?: boolean;
  pushError?: string | null;
  onTogglePush?: () => void;
  onTestSound?: () => void;
  onLeave: () => void;
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function MonitorScreen({
  roomCode,
  stream = null,
  statusLabel = 'Aguardando',
  statusTone = 'warn',
  needsAudioUnlock = false,
  onUnlockAudio,
  audioDb = 24,
  batteryPercent = null,
  signalLost = false,
  cameraOffline = false,
  errorMessage = null,
  sensitivity: controlledSensitivity,
  onSensitivityChange,
  soundAlertEnabled: controlledSoundAlertEnabled,
  onSoundAlertChange,
  signalLossAlarmEnabled: controlledSignalLossAlarmEnabled,
  onSignalLossAlarmChange,
  nightMode,
  onNightModeChange,
  pushStatus,
  pushBusy,
  pushError,
  onTogglePush,
  onTestSound,
  onLeave,
}: MonitorScreenProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [roomLabel, setRoomLabel] = useState('Quarto do Bebê');
  const [localSensitivity, setLocalSensitivity] = useState<SensitivityPreset>('medium');
  const [audioMuted, setAudioMuted] = useState(false);
  const [localSoundAlertEnabled, setLocalSoundAlertEnabled] = useState(true);
  const [localSignalLossAlarmEnabled, setLocalSignalLossAlarmEnabled] = useState(true);
  const [localOledActive, setLocalOledActive] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [iosBannerDismissed, setIosBannerDismissed] = useState(false);
  const [clock, setClock] = useState(() => formatClock(new Date()));

  const showIosPushBanner = !iosBannerDismissed && needsIosInstallForPush();

  const oledActive = nightMode ?? localOledActive;

  function setOledActive(next: boolean) {
    if (onNightModeChange) {
      onNightModeChange(next);
    } else {
      setLocalOledActive(next);
    }
  }

  const sensitivity = controlledSensitivity ?? localSensitivity;
  const soundAlertEnabled = controlledSoundAlertEnabled ?? localSoundAlertEnabled;
  const signalLossAlarmEnabled = controlledSignalLossAlarmEnabled ?? localSignalLossAlarmEnabled;

  function handleSensitivityChange(preset: SensitivityPreset) {
    if (onSensitivityChange) {
      onSensitivityChange(preset);
    } else {
      setLocalSensitivity(preset);
    }
  }

  function handleToggleSoundAlert() {
    const next = !soundAlertEnabled;
    if (onSoundAlertChange) {
      onSoundAlertChange(next);
    } else {
      setLocalSoundAlertEnabled(next);
    }
  }

  function handleSignalLossAlarmChange(enabled: boolean) {
    if (onSignalLossAlarmChange) {
      onSignalLossAlarmChange(enabled);
    } else {
      setLocalSignalLossAlarmEnabled(enabled);
    }
  }

  useEffect(() => {
    const timer = window.setInterval(() => setClock(formatClock(new Date())), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (videoEl.srcObject !== stream) {
      videoEl.srcObject = stream;
    }
    if (!stream) return;

    if (needsAudioUnlock) {
      videoEl.muted = true;
      videoEl.play().catch(() => {
        // Autoplay may still be blocked until explicit user gesture
      });
      return;
    }

    videoEl.muted = audioMuted;
    videoEl.play().catch(() => {
      // Fallback to muted playback so live video renders immediately on iOS WebKit
      videoEl.muted = true;
      setAudioMuted(true);
      videoEl.play().catch(() => {});
    });
  }, [stream, needsAudioUnlock, audioMuted]);

  const { thresholdDb } = SENSITIVITY_THRESHOLDS[sensitivity];
  const alertActive = audioDb >= thresholdDb;
  const formattedCode = formatRoomCode(roomCode);
  const alertBannerText =
    errorMessage ||
    (cameraOffline
      ? 'A câmera perdeu conexão. Tentando reconectar...'
      : signalLost
        ? 'Sinal perdido com a câmera. Tentando reconectar...'
        : null);

  return (
    <main className="twilight-sky safe-screen flex flex-col justify-between text-text-primary">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-between gap-4">
        {/* Barra Superior */}
        <header className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="tabular-nums truncate text-[18px] leading-[24px] font-bold text-text-primary">
              {roomLabel} · #{formattedCode}
            </h1>
            <div className="mt-1">
              <StatusBadge
                tone={alertBannerText ? 'alert' : statusTone}
                label={signalLost ? 'Sem sinal' : statusLabel}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Abrir configurações"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-outline/30 bg-bg-surface text-text-primary transition-colors duration-[180ms] hover:bg-surface-hover"
          >
            <Settings className="h-[22px] w-[22px]" aria-hidden="true" />
          </button>
        </header>

        {/* Conteúdo Principal */}
        <div className="flex flex-col gap-4">
          {needsAudioUnlock && (
            <button
              type="button"
              onClick={() => {
                videoRef.current?.play().catch(() => {});
                onUnlockAudio?.();
              }}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-accent-lavender px-4 py-3 text-[16px] font-bold text-on-primary transition-opacity duration-[180ms] hover:opacity-90"
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
              Ativar som e alertas
            </button>
          )}

          {alertBannerText && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-[16px] border border-accent-rose/40 bg-accent-rose/15 px-4 py-3 text-xs font-semibold text-accent-lavender-soft"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent-rose" aria-hidden="true" />
              <span>{alertBannerText}</span>
            </div>
          )}

          {showIosPushBanner && (
            <div
              role="note"
              className="flex items-start gap-2.5 rounded-[16px] border border-outline/25 bg-bg-surface px-3.5 py-2.5 text-xs font-semibold text-text-secondary"
            >
              <Share className="mt-0.5 h-4 w-4 shrink-0 text-accent-peach" aria-hidden="true" />
              <span className="flex-1 leading-relaxed">
                Para receber alertas com o app fechado no iPhone, toque em{' '}
                <strong className="text-text-primary">Compartilhar</strong> e escolha{' '}
                <strong className="text-text-primary">Adicionar à Tela de Início</strong>.
              </span>
              <button
                type="button"
                onClick={() => setIosBannerDismissed(true)}
                aria-label="Dispensar aviso"
                className="shrink-0 rounded-full p-1 text-text-muted transition hover:text-text-primary"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Card de Vídeo ao Vivo */}
          <article className="w-full rounded-[24px] border border-outline/25 bg-bg-surface p-2">
            <div className="relative h-52 w-full overflow-hidden rounded-[16px] bg-bg-deep">
              <video
                ref={videoRef}
                playsInline
                autoPlay
                muted={audioMuted}
                className="h-full w-full object-cover"
              />

              {!stream && (
                <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-xs font-semibold text-text-secondary">
                  Aguardando transmissão da câmera...
                </div>
              )}

              <div className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-full bg-bg-oled/80 px-2.5 py-1">
                <span className="h-2 w-2 rounded-full bg-status-calm" aria-hidden="true" />
                <span className="tabular-nums text-[12px] leading-[16px] font-bold text-text-primary">
                  {clock}
                </span>
              </div>

              {typeof batteryPercent === 'number' && (
                <div className="pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-bg-oled/80 px-2.5 py-1">
                  <Battery className="h-[15px] w-[15px] text-accent-gold" aria-hidden="true" />
                  <span className="tabular-nums text-[12px] leading-[16px] font-bold text-text-primary">
                    {Math.round(batteryPercent)}%
                  </span>
                </div>
              )}
            </div>
          </article>

          {/* VU Meter Arc */}
          <VuMeterArc
            db={audioDb}
            sensitivity={sensitivity}
            onSensitivityChange={handleSensitivityChange}
            alertActive={alertActive}
          />
        </div>

        {/* Controles Circulares Inferiores */}
        <footer className="flex items-center justify-center gap-8 pb-1">
          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => setOledActive(true)}
              aria-label="Modo Noturno"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-outline/30 bg-bg-surface text-text-primary transition-colors duration-[180ms] hover:bg-surface-hover"
            >
              <Moon className="h-[22px] w-[22px]" aria-hidden="true" />
            </button>
            <span className="text-[12px] leading-[16px] font-bold text-text-secondary">
              Modo Noturno
            </span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={() => {
                videoRef.current?.play().catch(() => {});
                if (needsAudioUnlock && onUnlockAudio) {
                  onUnlockAudio();
                } else {
                  setAudioMuted((prev) => !prev);
                }
              }}
              aria-pressed={!audioMuted}
              aria-label={audioMuted ? 'Áudio Mudo' : 'Áudio Ativo'}
              className={`flex h-16 w-16 items-center justify-center rounded-full transition-transform duration-[180ms] active:scale-95 ${
                audioMuted
                  ? 'border border-outline/30 bg-bg-surface text-text-secondary'
                  : 'bg-accent-lavender text-on-primary'
              }`}
            >
              {audioMuted ? (
                <VolumeX className="h-7 w-7" aria-hidden="true" />
              ) : (
                <Volume2 className="h-7 w-7" aria-hidden="true" />
              )}
            </button>
            <span className="text-[12px] leading-[16px] font-bold text-text-primary">
              {audioMuted ? 'Áudio Mudo' : 'Áudio Ativo'}
            </span>
          </div>

          <div className="flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={handleToggleSoundAlert}
              aria-pressed={soundAlertEnabled}
              aria-label="Alerta Sonoro"
              className={`flex h-12 w-12 items-center justify-center rounded-full transition-opacity duration-[180ms] hover:opacity-90 ${
                soundAlertEnabled
                  ? 'bg-accent-lavender-soft text-on-primary-container'
                  : 'border border-outline/30 bg-bg-surface text-text-muted'
              }`}
            >
              {soundAlertEnabled ? (
                <Bell className="h-[22px] w-[22px]" aria-hidden="true" />
              ) : (
                <BellOff className="h-[22px] w-[22px]" aria-hidden="true" />
              )}
            </button>
            <span className="text-[12px] leading-[16px] font-bold text-text-secondary">
              Alerta Sonoro
            </span>
          </div>
        </footer>
      </div>

      <MonitorSettingsSheet
        open={settingsOpen}
        roomLabel={roomLabel}
        onRoomLabelChange={setRoomLabel}
        signalLossAlarmEnabled={signalLossAlarmEnabled}
        onSignalLossAlarmChange={handleSignalLossAlarmChange}
        pushStatus={pushStatus}
        pushBusy={pushBusy}
        pushError={pushError}
        onTogglePush={onTogglePush}
        onTestSound={() => onTestSound?.()}
        onLeaveRoom={() => {
          setSettingsOpen(false);
          onLeave();
        }}
        onClose={() => setSettingsOpen(false)}
      />

      <OledOverlay
        active={oledActive}
        alertActive={alertActive || signalLost || cameraOffline}
        message="Modo noturno ativo — toque para ver o monitor"
        onDismiss={() => setOledActive(false)}
      />
    </main>
  );
}
