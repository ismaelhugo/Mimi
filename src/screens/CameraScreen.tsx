import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Leaf,
  Mic,
  MicOff,
  Moon,
  PhoneOff,
  SwitchCamera,
  Timer,
  Users,
} from 'lucide-react';
import { OledOverlay } from '../components/OledOverlay';
import { StatusBadge, type BadgeTone } from '../components/StatusBadge';
import { buildRoomLink, formatRoomCode } from '../lib/roomCode';

interface CameraScreenProps {
  roomCode: string;
  stream?: MediaStream | null;
  connectedMonitors?: number;
  maxMonitors?: number;
  pairingSecondsLeft?: number;
  rttMs?: number | null;
  statusLabel?: string;
  isReconnecting?: boolean;
  onExtendPairing?: () => void;
  micMuted?: boolean;
  onToggleMic?: () => void;
  onFlipCamera?: () => void;
  wakeLockWarning?: string | null;
  errorMessage?: string | null;
  nightMode?: boolean;
  onNightModeChange?: (active: boolean) => void;
  onEnd: () => void;
}

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CameraScreen({
  roomCode,
  stream = null,
  connectedMonitors = 0,
  maxMonitors = 2,
  pairingSecondsLeft = 300,
  rttMs = null,
  statusLabel,
  isReconnecting = false,
  onExtendPairing,
  micMuted = false,
  onToggleMic,
  onFlipCamera,
  wakeLockWarning = null,
  errorMessage = null,
  nightMode,
  onNightModeChange,
  onEnd,
}: CameraScreenProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [localOledActive, setLocalOledActive] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const confirmEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const oledActive = nightMode ?? localOledActive;

  function setOledActive(next: boolean) {
    if (onNightModeChange) {
      onNightModeChange(next);
    } else {
      setLocalOledActive(next);
    }
  }

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (confirmEndTimerRef.current !== null) {
        clearTimeout(confirmEndTimerRef.current);
      }
    };
  }, []);

  function handleEndClick() {
    if (confirmEnd) {
      if (confirmEndTimerRef.current !== null) {
        clearTimeout(confirmEndTimerRef.current);
        confirmEndTimerRef.current = null;
      }
      setConfirmEnd(false);
      onEnd();
      return;
    }

    setConfirmEnd(true);
    if (confirmEndTimerRef.current !== null) {
      clearTimeout(confirmEndTimerRef.current);
    }
    confirmEndTimerRef.current = setTimeout(() => {
      setConfirmEnd(false);
      confirmEndTimerRef.current = null;
    }, 4000);
  }

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (videoEl.srcObject !== stream) {
      videoEl.srcObject = stream;
    }
    if (stream) {
      videoEl.play().catch(() => {
        // Ignore autoplay rejection on muted preview
      });
    }
  }, [stream]);

  const formattedCode = formatRoomCode(roomCode);
  const pairingOpen = pairingSecondsLeft > 0;
  const canExtend = !pairingOpen && connectedMonitors < maxMonitors;

  const badgeTone: BadgeTone = errorMessage
    ? 'alert'
    : isReconnecting
      ? 'warn'
      : connectedMonitors > 0
        ? 'calm'
        : 'warn';
  const badgeLabel =
    statusLabel ??
    (errorMessage
      ? 'Erro'
      : isReconnecting
        ? 'Reconectando...'
        : connectedMonitors > 0
          ? `Transmitindo · P2P Local`
          : 'Aguardando monitor');

  async function handleCopyLink() {
    const link = buildRoomLink(window.location.origin, roomCode);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable on insecure contexts
    }
  }

  return (
    <main className="twilight-sky safe-screen flex flex-col justify-between text-text-primary">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-between gap-6 md:max-w-2xl lg:max-w-5xl lg:gap-6 lg:px-4">
        {/* Barra Superior */}
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            aria-label={`Copiar link da sala ${formattedCode}`}
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-outline/25 bg-bg-surface px-4 py-2 text-text-primary transition-colors duration-[180ms] hover:bg-surface-hover"
          >
            <span className="tabular-nums text-[16px] leading-[22px] font-bold text-accent-gold">
              {copied ? 'Copiado!' : `Sala ${formattedCode}`}
            </span>
            {copied ? (
              <Check className="h-[18px] w-[18px] text-accent-gold" aria-hidden="true" />
            ) : (
              <Copy className="h-[18px] w-[18px] text-text-secondary" aria-hidden="true" />
            )}
          </button>

          <StatusBadge tone={badgeTone} label={badgeLabel} />
        </header>

        {/* Prévia da Câmera + Modo Noturno e Controles (1 coluna no mobile, 2 colunas no desktop) */}
        <div className="flex flex-1 flex-col justify-between gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-stretch lg:gap-6">
          <div className="flex flex-col gap-4 lg:min-h-0">
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-accent-rose/40 bg-accent-rose/15 px-4 py-3 text-xs font-semibold text-accent-lavender-soft"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-accent-rose" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            {wakeLockWarning && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-accent-gold/30 bg-accent-gold/10 px-4 py-3 text-xs font-semibold text-accent-gold">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{wakeLockWarning}</span>
              </div>
            )}

            <article className="flex w-full flex-col gap-4 rounded-[24px] border border-outline/25 bg-bg-surface p-4 lg:flex-1">
              <div className="relative h-56 w-full overflow-hidden rounded-[16px] bg-bg-deep md:h-80 lg:h-full lg:min-h-[380px] lg:flex-1">
                <video
                  ref={videoRef}
                  playsInline
                  autoPlay
                  muted
                  className={`h-full w-full object-cover lg:object-contain ${oledActive ? 'hidden' : ''}`}
                />
                {!stream && !oledActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-text-secondary">
                    <Users className="h-8 w-8 opacity-40" aria-hidden="true" />
                    <span className="text-xs font-semibold">
                      Preview econômico (640×480 @ 15fps) aguardando câmera.
                    </span>
                  </div>
                )}

                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-bg-oled/80 px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 text-text-primary">
                    <Leaf className="h-4 w-4 text-accent-peach" aria-hidden="true" />
                    <span className="tabular-nums text-[12px] leading-[16px] font-bold">
                      Modo econômico · 15 fps · Tela ativa
                    </span>
                  </span>
                  <span className="tabular-nums text-[11px] font-bold text-text-secondary">
                    {connectedMonitors}/{maxMonitors}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  {micMuted ? (
                    <MicOff className="h-5 w-5 text-accent-rose" aria-hidden="true" />
                  ) : (
                    <Mic className="h-5 w-5 text-status-calm" aria-hidden="true" />
                  )}
                  <span className="text-[14px] leading-[21px] text-text-secondary">
                    {micMuted ? 'Microfone silenciado' : 'Microfone captando som ambiente'}
                  </span>
                </div>
                <span className="tabular-nums text-[12px] leading-[16px] font-bold text-accent-gold">
                  {rttMs !== null ? `${rttMs}ms` : formatCountdown(pairingSecondsLeft)}
                </span>
              </div>

              {canExtend && (
                <button
                  type="button"
                  onClick={onExtendPairing}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-[16px] border border-accent-lavender/40 bg-accent-lavender/20 px-4 py-2.5 text-sm font-bold text-accent-lavender-soft transition hover:bg-accent-lavender/30"
                >
                  <Timer className="h-4 w-4" aria-hidden="true" />
                  Liberar novo monitor (+5 min)
                </button>
              )}
            </article>
          </div>

          {/* Coluna Direita: Modo Noturno + Controles */}
          <div className="flex flex-1 flex-col justify-between gap-6 lg:flex-none">
            {/* Ação Principal: Modo Noturno (Tela Preta) */}
            <section
              aria-label="Economia de bateria e escuridão do quarto"
              className="flex flex-col gap-4 rounded-[24px] border border-outline/25 bg-bg-surface p-6 text-center lg:flex-1 lg:justify-center"
            >
              <button
                type="button"
                onClick={() => setOledActive(true)}
                className="inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-accent-lavender px-6 py-3.5 text-[16px] leading-[22px] font-bold text-on-primary transition-opacity duration-[180ms] hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-lavender-soft"
              >
                <Moon className="h-[22px] w-[22px]" aria-hidden="true" />
                <span>Modo Noturno (Tela Preta)</span>
              </button>

              <p className="text-[14px] leading-[21px] text-text-secondary">
                Deixa a tela totalmente preta para manter o quarto escuro e economizar bateria durante a madrugada.
              </p>
            </section>

            {/* Controles Circulares Secundários */}
            <footer className="flex items-center justify-center gap-8 pb-2 lg:rounded-[24px] lg:border lg:border-outline/25 lg:bg-bg-surface lg:p-6 lg:pb-6">
              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={onFlipCamera}
                  aria-label="Inverter câmera"
                  className="flex h-12 w-12 items-center justify-center rounded-full border border-outline/30 bg-bg-surface text-text-primary transition-colors duration-[180ms] hover:bg-surface-hover"
                >
                  <SwitchCamera className="h-[22px] w-[22px]" aria-hidden="true" />
                </button>
                <span className="text-[12px] leading-[16px] font-bold text-text-secondary">Inverter</span>
              </div>

              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={onToggleMic}
                  aria-pressed={micMuted}
                  aria-label={micMuted ? 'Ativar microfone' : 'Silenciar microfone'}
                  className={`flex h-12 w-12 items-center justify-center rounded-full transition-opacity duration-[180ms] hover:opacity-90 ${
                    micMuted
                      ? 'bg-accent-lavender-soft text-on-primary-container'
                      : 'border border-outline/30 bg-bg-surface text-text-primary'
                  }`}
                >
                  {micMuted ? (
                    <MicOff className="h-[22px] w-[22px]" aria-hidden="true" />
                  ) : (
                    <Mic className="h-[22px] w-[22px]" aria-hidden="true" />
                  )}
                </button>
                <span className="text-[12px] leading-[16px] font-bold text-text-secondary">
                  {micMuted ? 'Mudo' : 'Mic'}
                </span>
              </div>

              <div className="flex flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={handleEndClick}
                  aria-label={confirmEnd ? 'Confirmar encerramento da sessão' : 'Encerrar sessão'}
                  className={`flex h-12 w-12 items-center justify-center rounded-full transition-all duration-[180ms] hover:opacity-90 ${
                    confirmEnd
                      ? 'bg-accent-rose text-on-primary-container ring-2 ring-accent-lavender-soft ring-offset-2 ring-offset-bg-deep'
                      : 'bg-accent-rose text-on-primary-container'
                  }`}
                >
                  <PhoneOff className="h-[22px] w-[22px]" aria-hidden="true" />
                </button>
                <span className="text-[12px] leading-[16px] font-bold text-accent-rose">
                  {confirmEnd ? 'Confirmar' : 'Encerrar'}
                </span>
              </div>
            </footer>
          </div>
        </div>
      </div>

      <OledOverlay
        active={oledActive}
        requireDoubleTap
        message="Modo Noturno ativo · Toque duas vezes para acender"
        onDismiss={() => setOledActive(false)}
      />
    </main>
  );
}
