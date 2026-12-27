import { useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { ChevronRight, Ear, Info, LogOut, RotateCcw, ShieldCheck, Video, Wifi } from 'lucide-react';
import { MimiLogo } from '../components/MimiLogo';
import { formatRoomCode, isValidRoomCode, sanitizeRoomCode } from '../lib/roomCode';
import type { SavedSession } from '../lib/sessionStorage';

interface HomeScreenProps {
  initialRoomCode?: string;
  savedSession?: SavedSession | null;
  onResumeSession?: (session: SavedSession) => void;
  onDiscardSession?: () => void;
  onOpenAbout?: () => void;
  onStartCamera: () => void;
  onJoinMonitor: (roomCode: string) => void;
}

export function HomeScreen({
  initialRoomCode = '',
  savedSession = null,
  onResumeSession,
  onDiscardSession,
  onOpenAbout,
  onStartCamera,
  onJoinMonitor,
}: HomeScreenProps) {
  const [rawCode, setRawCode] = useState(() => sanitizeRoomCode(initialRoomCode));
  const [validationError, setValidationError] = useState<string | null>(null);
  const codeInputRef = useRef<HTMLInputElement | null>(null);

  const formattedCode = formatRoomCode(rawCode);

  function handleCodeChange(value: string) {
    setRawCode(sanitizeRoomCode(value));
    if (validationError) setValidationError(null);
  }

  function handleMonitorCardClick() {
    if (isValidRoomCode(rawCode)) {
      onJoinMonitor(rawCode);
      return;
    }
    codeInputRef.current?.focus();
    codeInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isValidRoomCode(rawCode)) {
      setValidationError('Digite os 6 dígitos da sala.');
      return;
    }
    onJoinMonitor(rawCode);
  }

  function handleAboutClick(event: MouseEvent<HTMLAnchorElement>) {
    if (!onOpenAbout) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    onOpenAbout();
  }

  return (
    <main className="twilight-sky safe-screen relative flex flex-col justify-between overflow-hidden text-text-primary">
      {/* Céu estrelado discreto (exato do Stitch) */}
      <svg
        className="pointer-events-none absolute inset-x-0 top-0 h-56 w-full opacity-75"
        viewBox="0 0 390 220"
        preserveAspectRatio="xMidYMin slice"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="44" cy="36" r="1.4" fill="#F9CE8C" fillOpacity="0.7" />
        <circle cx="96" cy="64" r="1" fill="#EDE9FF" fillOpacity="0.5" />
        <circle cx="312" cy="42" r="1.5" fill="#F9CE8C" fillOpacity="0.75" />
        <circle cx="348" cy="88" r="1.1" fill="#EDE9FF" fillOpacity="0.55" />
        <circle cx="62" cy="128" r="1" fill="#EDE9FF" fillOpacity="0.4" />
        <circle cx="290" cy="116" r="1.2" fill="#F5A67E" fillOpacity="0.55" />
      </svg>

      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-between gap-6 md:max-w-xl lg:max-w-4xl lg:justify-center lg:gap-8 lg:px-4">
        {/* Cabeçalho da Marca */}
        <header className="flex flex-col items-center gap-2 pt-2 text-center">
          <MimiLogo size={64} />
          <div>
            <h1 className="font-brand text-[34px] leading-[1.25] font-normal text-text-primary">
              Mimi
            </h1>
            <p className="mt-1 text-[14px] leading-[21px] text-text-secondary">
              Escolha o papel deste dispositivo para começar
            </p>
          </div>
        </header>

        {/* Cartões de Seleção de Modo + Pareamento Rápido */}
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-stretch lg:gap-6">
          {savedSession && onResumeSession && (
            <article
              aria-label="Sessão anterior salva"
              className="flex flex-col gap-3 rounded-[24px] border border-accent-lavender/35 bg-bg-surface p-4 lg:col-span-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[12px] leading-[16px] font-bold tracking-[0.3px] text-accent-gold">
                    Sessão anterior · {savedSession.role === 'camera' ? 'Câmera' : 'Monitor'}
                  </p>
                  <p className="tabular-nums text-[16px] leading-[22px] font-bold text-text-primary">
                    Sala {formatRoomCode(savedSession.roomCode)}
                  </p>
                </div>
                {onDiscardSession && (
                  <button
                    type="button"
                    onClick={onDiscardSession}
                    className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border border-outline/30 bg-bg-deep/60 px-3 text-[12px] font-bold text-text-secondary transition hover:text-accent-rose"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    Sair da sala
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => onResumeSession(savedSession)}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-accent-lavender px-4 py-2.5 text-[15px] font-bold text-on-primary transition-opacity duration-[180ms] hover:opacity-90"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Retomar sala {formatRoomCode(savedSession.roomCode)}
              </button>
            </article>
          )}

          <section
            aria-label="Escolha o modo do dispositivo"
            className="grid grid-cols-1 gap-4 lg:flex lg:flex-col lg:justify-between"
          >
            <button
              type="button"
              onClick={onStartCamera}
              className="flex w-full items-center gap-4 rounded-[24px] border border-outline/25 bg-bg-surface p-6 text-left transition-colors duration-[180ms] hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-lavender lg:flex-1"
            >
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] border border-outline/20 bg-bg-deep text-accent-gold">
                <Video className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-[18px] leading-[24px] font-bold text-text-primary">
                  Modo Câmera (Bebê)
                </h2>
                <p className="text-[14px] leading-[21px] text-text-secondary">
                  Deixe este dispositivo no quarto
                </p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-text-secondary" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={handleMonitorCardClick}
              className="flex w-full items-center gap-4 rounded-[24px] border border-outline/25 bg-bg-surface p-6 text-left transition-colors duration-[180ms] hover:bg-surface-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-lavender lg:flex-1"
            >
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[16px] border border-outline/20 bg-bg-deep text-accent-peach">
                <Ear className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-[18px] leading-[24px] font-bold text-text-primary">
                  Modo Monitor (Pais)
                </h2>
                <p className="text-[14px] leading-[21px] text-text-secondary">
                  Acompanhe vídeo e som ao vivo
                </p>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 text-text-secondary" aria-hidden="true" />
            </button>
          </section>

          <article className="flex w-full flex-col gap-4 rounded-[24px] border border-outline/25 bg-bg-surface p-6 lg:justify-between">
            <header className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] leading-[22px] font-bold text-text-primary">
                  Pareamento rápido
                </h2>
                <p className="text-[14px] leading-[21px] text-text-secondary">
                  Entre com o código de 6 dígitos
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-bg-deep text-status-calm">
                <Wifi className="h-5 w-5" aria-hidden="true" />
              </span>
            </header>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
              <label className="flex w-full flex-col gap-1">
                <span className="text-[12px] leading-[16px] font-bold tracking-[0.3px] text-text-secondary">
                  Código da sala
                </span>
                <input
                  ref={codeInputRef}
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={formattedCode}
                  onChange={(event) => handleCodeChange(event.target.value)}
                  placeholder="000-000"
                  aria-label="Código da sala"
                  maxLength={7}
                  className="tabular-nums min-h-12 w-full rounded-[16px] border border-outline/40 bg-bg-deep px-4 py-2.5 text-center text-[28px] leading-[34px] font-extrabold tracking-[4px] text-accent-gold placeholder:text-outline/60 focus:border-accent-lavender focus:outline-none"
                />
              </label>

              {validationError && (
                <p className="-mt-2 text-center text-xs font-semibold text-accent-rose" role="alert">
                  {validationError}
                </p>
              )}

              <button
                type="submit"
                className="min-h-12 w-full rounded-full bg-accent-lavender px-6 py-3 text-[16px] leading-[22px] font-bold text-on-primary transition-opacity duration-[180ms] hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-lavender-soft"
              >
                Conectar à Sala
              </button>
            </form>
          </article>
        </div>

        {/* Rodapé de Privacidade + Link discreto para /sobre */}
        <footer className="relative flex flex-col items-center justify-center gap-2 pb-1 text-center">
          <div className="flex items-center justify-center gap-1.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-status-calm" aria-hidden="true" />
            <p className="text-[12px] leading-[16px] font-bold tracking-[0.3px] text-text-secondary">
              100% P2P no seu Wi-Fi · Nenhuma mídia salva em servidor
            </p>
          </div>
          <a
            href="/"
            onClick={handleAboutClick}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 text-[12px] leading-[16px] font-bold text-text-muted transition-colors hover:text-accent-lavender-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-lavender"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            Conheça o Mimi (como funciona)
          </a>
        </footer>
      </div>
    </main>
  );
}
