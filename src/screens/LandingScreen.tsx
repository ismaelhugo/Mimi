import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BellRing,
  Cpu,
  HeartHandshake,
  Moon,
  Pause,
  Play,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { MimiLogo } from '../components/MimiLogo';
import { LandingCanvas } from '../landing/components/LandingCanvas';
import { SimulatedVuPreview } from '../landing/components/SimulatedVuPreview';
import { SCENE_CHAPTERS } from '../landing/scenesContent';
import type { MascotAssetOptions, SceneIndex } from '../landing/types';

const DEFAULT_MIMI_ASSET: MascotAssetOptions = {
  glbUrl: '/mimi-3d.glb',
  targetHeight: 1.98,
};

const DEFAULT_MOM_ASSET: MascotAssetOptions = {
  glbUrl: '/mom-mimi.glb',
  targetHeight: 2.75,
};

export interface LandingScreenProps {
  onOpenApp: () => void;
  /** Optional `.glb` config for Mimi (defaults to `/mimi-3d.glb`). */
  mimiAsset?: MascotAssetOptions;
  /** Optional `.glb` config for Lua Mãe (defaults to `/mom-mimi.glb`). */
  momAsset?: MascotAssetOptions;
}

function getSystemReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function computeScrollProgress(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') return 0;
  const maxScroll = Math.max(
    document.documentElement.scrollHeight - window.innerHeight,
    1,
  );
  return Math.min(1, Math.max(0, window.scrollY / maxScroll));
}

function progressToSceneIndex(progress: number): SceneIndex {
  if (progress < 0.165) return 0;
  if (progress < 0.34) return 1;
  if (progress < 0.52) return 2;
  if (progress < 0.70) return 3;
  if (progress < 0.89) return 4;
  return 5;
}

export function LandingScreen({
  onOpenApp,
  mimiAsset = DEFAULT_MIMI_ASSET,
  momAsset = DEFAULT_MOM_ASSET,
}: LandingScreenProps) {
  const scrollProgressRef = useRef(0);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const noiseResetTimerRef = useRef<number | null>(null);

  const [activeScene, setActiveScene] = useState<SceneIndex>(0);
  const [systemReducedMotion, setSystemReducedMotion] = useState<boolean>(() =>
    getSystemReducedMotion(),
  );
  const [userPausedMotion, setUserPausedMotion] = useState(false);

  const [noiseTriggerCount, setNoiseTriggerCount] = useState(0);
  const [noiseActive, setNoiseActive] = useState(false);
  const [simulatedDb, setSimulatedDb] = useState(34);
  const [noiseAnnouncement, setNoiseAnnouncement] = useState('');

  const effectiveReducedMotion = systemReducedMotion || userPausedMotion;

  // Listen to OS prefers-reduced-motion changes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => {
      setSystemReducedMotion(event.matches);
    };
    mq.addEventListener?.('change', onChange);
    return () => {
      mq.removeEventListener?.('change', onChange);
    };
  }, []);

  // Track scroll progress smoothly without heavy React state churn
  useEffect(() => {
    const syncScroll = () => {
      const progress = computeScrollProgress();
      scrollProgressRef.current = progress;
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress})`;
      }
      const nextScene = progressToSceneIndex(progress);
      setActiveScene((prev) => (prev === nextScene ? prev : nextScene));
    };

    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('resize', syncScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', syncScroll);
      window.removeEventListener('resize', syncScroll);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (noiseResetTimerRef.current !== null) {
        window.clearTimeout(noiseResetTimerRef.current);
      }
    };
  }, []);

  const scrollToSection = useCallback(
    (sectionId: string) => {
      const el = document.getElementById(sectionId);
      if (!el) return;
      el.scrollIntoView({
        behavior: effectiveReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    },
    [effectiveReducedMotion],
  );

  const handleSimulateNoise = useCallback(() => {
    setNoiseTriggerCount((n) => n + 1);
    setNoiseActive(true);
    setSimulatedDb(76);
    setNoiseAnnouncement(
      'Ruído simulado: 76 decibéis. Ondas sonoras coral-rosa enviadas ao celular da Lua Mãe.',
    );

    if (noiseResetTimerRef.current !== null) {
      window.clearTimeout(noiseResetTimerRef.current);
    }

    noiseResetTimerRef.current = window.setTimeout(() => {
      setNoiseActive(false);
      setSimulatedDb(34);
      setNoiseAnnouncement('Quarto calmo novamente em 34 decibéis.');
      noiseResetTimerRef.current = null;
    }, 2400);
  }, []);

  const isOledScene = activeScene === 4;

  return (
    <div className="relative min-h-screen text-text-primary">
      {/* Single fixed Three.js scrollytelling canvas (with automatic static fallback) */}
      <LandingCanvas
        scrollProgressRef={scrollProgressRef}
        activeScene={activeScene}
        reducedMotion={effectiveReducedMotion}
        noiseTriggerCount={noiseTriggerCount}
        noiseActive={noiseActive}
        mimiAsset={mimiAsset}
        momAsset={momAsset}
      />

      {/* Skip link for keyboard navigation */}
      <a
        href="#conteudo-principal"
        className="visually-hidden fixed left-4 top-4 z-50 rounded-full bg-accent-lavender px-4 py-2 text-sm font-bold text-on-primary shadow-lg focus:not-sr-only"
      >
        Pular para o conteúdo
      </a>

      {/* Fixed minimal twilight header */}
      <header
        className={`fixed inset-x-0 top-0 z-30 border-b transition-colors duration-500 ${
          isOledScene
            ? 'border-white/10 bg-bg-oled/85 backdrop-blur-md'
            : 'border-border-subtle bg-bg-deep/75 backdrop-blur-md'
        }`}
      >
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => scrollToSection('cena-hero')}
            className="inline-flex min-h-11 items-center gap-2 rounded-full pr-2 text-left transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-lavender"
            aria-label="Mimi, voltar ao topo"
          >
            <MimiLogo size={36} />
            <span className="text-[20px] leading-none font-extrabold tracking-[-0.02em] text-text-primary">
              mimi
            </span>
          </button>

          {/* Desktop chapter navigation */}
          <nav
            aria-label="Capítulos da história"
            className="hidden items-center gap-1 rounded-full border border-border-subtle bg-bg-surface-soft px-1.5 py-1 lg:flex"
          >
            {SCENE_CHAPTERS.map((chapter) => {
              const isActive = activeScene === chapter.index;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => scrollToSection(`cena-${chapter.id}`)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`min-h-9 rounded-full px-3 text-[12px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-lavender ${
                    isActive
                      ? 'bg-accent-lavender text-on-primary'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  {chapter.navLabel}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {/* WCAG 2.2.2 Pause / Resume motion control */}
            <button
              type="button"
              onClick={() => setUserPausedMotion((prev) => !prev)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border-subtle bg-bg-surface/70 px-3 text-[12px] font-bold text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-lavender"
              aria-label={
                effectiveReducedMotion
                  ? 'Retomar animações 3D'
                  : 'Pausar animações 3D'
              }
            >
              {effectiveReducedMotion ? (
                <Play className="h-3.5 w-3.5 text-accent-gold" aria-hidden="true" />
              ) : (
                <Pause className="h-3.5 w-3.5 text-accent-lavender-soft" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {effectiveReducedMotion ? 'Retomar 3D' : 'Pausar 3D'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenApp}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-accent-lavender px-4 py-2 text-[14px] font-bold text-on-primary transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-lavender-soft"
            >
              Abrir o Mimi
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Compositor-only scroll progress bar */}
        <div className="h-[2px] w-full bg-white/5" aria-hidden="true">
          <div
            ref={progressBarRef}
            className="h-full w-full origin-left"
            style={{
              transform: 'scaleX(0)',
              background:
                'linear-gradient(90deg, #7C5CFF 0%, #F5A67E 55%, #F9CE8C 100%)',
            }}
          />
        </div>
      </header>

      {/* Scrolling Story Overlay */}
      <main id="conteudo-principal" className="relative z-10">
        {/* CENA 1 — HERO (Céu de Nuvens) */}
        <section
          id="cena-hero"
          className="mx-auto flex min-h-[105svh] w-full max-w-6xl flex-col justify-end px-4 pb-16 pt-28 sm:px-6 md:justify-center md:pb-12"
        >
          <div className="max-w-lg rounded-[28px] border border-border-subtle bg-bg-deep/70 p-6 shadow-2xl backdrop-blur-md sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-gold/30 bg-bg-surface/80 px-3 py-1 text-[12px] font-bold tracking-[0.04em] text-accent-gold">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {SCENE_CHAPTERS[0].eyebrow}
            </span>

            <h1 className="mt-4 text-[44px] leading-[1.08] font-extrabold tracking-[-0.03em] text-text-primary sm:text-[56px]">
              {SCENE_CHAPTERS[0].title}
            </h1>

            <p className="mt-4 text-[17px] leading-[1.6] font-semibold text-text-secondary sm:text-[18px]">
              {SCENE_CHAPTERS[0].description}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenApp}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent-lavender px-6 py-3 text-[16px] font-bold text-on-primary transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-lavender-soft"
              >
                Abrir o Mimi
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('cena-camera')}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border-subtle bg-bg-surface/80 px-5 py-3 text-[15px] font-bold text-text-primary transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-lavender"
              >
                Como funciona
                <ArrowDown className="h-4 w-4 text-accent-peach" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-6 flex items-center gap-2 text-[12px] font-bold tracking-[0.03em] text-text-muted">
              <ShieldCheck className="h-4 w-4 shrink-0 text-status-calm" aria-hidden="true" />
              Sem cadastro · Sem mensalidade · 100% no seu Wi-Fi
            </p>
          </div>

          <div className="mt-8 flex justify-center md:mt-14">
            <span className="mimi-scroll-hint inline-flex items-center gap-2 rounded-full border border-border-subtle bg-bg-deep/65 px-4 py-1.5 text-[12px] font-bold text-text-secondary backdrop-blur-sm">
              Role para acompanhar o Mimi
              <ArrowDown className="h-3.5 w-3.5 text-accent-gold" aria-hidden="true" />
            </span>
          </div>
        </section>

        {/* CENA 2 — HORA DE MIMIR (Modo Câmera + Hardware Antigo) */}
        <section
          id="cena-camera"
          className="mx-auto flex min-h-[115svh] w-full max-w-6xl flex-col justify-end px-4 py-20 sm:px-6 md:justify-center"
        >
          <article className="max-w-lg rounded-[24px] border border-border-subtle bg-bg-deep/75 p-6 backdrop-blur-md sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-bg-surface px-3 py-1 text-[12px] font-bold tracking-[0.04em] text-accent-gold">
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              {SCENE_CHAPTERS[1].eyebrow}
            </span>

            <h2 className="mt-4 text-[26px] leading-[1.2] font-extrabold tracking-[-0.02em] text-text-primary sm:text-[32px]">
              {SCENE_CHAPTERS[1].title}
            </h2>

            <p className="mt-3 text-[15px] leading-[1.65] font-semibold text-text-secondary">
              {SCENE_CHAPTERS[1].description}
            </p>

            <dl className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {SCENE_CHAPTERS[1].highlights?.map((item) => (
                <div
                  key={item.label}
                  className="rounded-[16px] border border-border-subtle bg-bg-surface/75 p-3"
                >
                  <dt className="text-[11px] font-bold tracking-[0.04em] text-text-muted uppercase">
                    {item.label}
                  </dt>
                  <dd className="tabular-nums mt-1 text-[13px] font-extrabold text-accent-gold">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        </section>

        {/* CENA 3 — ESCORREGADOR DE NUVENS (Privacidade P2P / WebRTC) */}
        <section
          id="cena-privacy"
          className="mx-auto flex min-h-[115svh] w-full max-w-6xl flex-col items-end justify-end px-4 py-20 sm:px-6 md:justify-center"
        >
          <article className="w-full max-w-lg rounded-[24px] border border-border-subtle bg-bg-deep/78 p-6 backdrop-blur-md sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-bg-surface px-3 py-1 text-[12px] font-bold tracking-[0.04em] text-accent-peach">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {SCENE_CHAPTERS[2].eyebrow}
            </span>

            <h2 className="mt-4 text-[26px] leading-[1.2] font-extrabold tracking-[-0.02em] text-text-primary sm:text-[32px]">
              {SCENE_CHAPTERS[2].title}
            </h2>

            <p className="mt-3 text-[15px] leading-[1.65] font-semibold text-text-secondary">
              {SCENE_CHAPTERS[2].description}
            </p>

            <dl className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {SCENE_CHAPTERS[2].highlights?.map((item) => (
                <div
                  key={item.label}
                  className="rounded-[16px] border border-border-subtle bg-bg-surface/75 p-3"
                >
                  <dt className="text-[11px] font-bold tracking-[0.04em] text-text-muted uppercase">
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-[13px] font-extrabold text-accent-peach">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="mt-4 flex items-center gap-2 rounded-[14px] border border-status-calm/25 bg-bg-mid/75 px-3.5 py-2.5 text-[12px] font-bold text-status-calm">
              <Wifi className="h-4 w-4 shrink-0" aria-hidden="true" />
              No mesmo Wi-Fi, o vídeo nem sai do roteador da sua casa.
            </p>
          </article>
        </section>

        {/* CENA 4 — CAI NO CELULAR DA MÃE (Modo Monitor) */}
        <section
          id="cena-monitor"
          className="mx-auto flex min-h-[115svh] w-full max-w-6xl flex-col justify-end px-4 py-20 sm:px-6 md:justify-center"
        >
          <article className="max-w-lg rounded-[24px] border border-border-subtle bg-bg-deep/75 p-6 backdrop-blur-md sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-bg-surface px-3 py-1 text-[12px] font-bold tracking-[0.04em] text-accent-lavender-soft">
              <Smartphone className="h-3.5 w-3.5 text-accent-lavender" aria-hidden="true" />
              {SCENE_CHAPTERS[3].eyebrow}
            </span>

            <h2 className="mt-4 text-[26px] leading-[1.2] font-extrabold tracking-[-0.02em] text-text-primary sm:text-[32px]">
              {SCENE_CHAPTERS[3].title}
            </h2>

            <p className="mt-3 text-[15px] leading-[1.65] font-semibold text-text-secondary">
              {SCENE_CHAPTERS[3].description}
            </p>

            {/* Pareamento visual preview matching HomeScreen's 6-digit code */}
            <div className="mt-5 flex items-center justify-between gap-3 rounded-[18px] border border-outline/30 bg-bg-deep/85 px-4 py-3">
              <div>
                <p className="text-[11px] font-bold tracking-[0.04em] text-text-muted uppercase">
                  Código de pareamento
                </p>
                <p className="tabular-nums text-[24px] leading-tight font-extrabold tracking-[4px] text-accent-gold">
                  482-193
                </p>
              </div>
              <span className="rounded-full bg-status-calm/15 px-3 py-1 text-[12px] font-bold text-status-calm">
                P2P Local
              </span>
            </div>

            <dl className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {SCENE_CHAPTERS[3].highlights?.map((item) => (
                <div
                  key={item.label}
                  className="rounded-[16px] border border-border-subtle bg-bg-surface/75 p-3"
                >
                  <dt className="text-[11px] font-bold tracking-[0.04em] text-text-muted uppercase">
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-[13px] font-extrabold text-text-primary">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        </section>

        {/* CENA 5 — MADRUGADA & ALERTA (Modo Noturno OLED + VU Meter + Simular ruído) */}
        <section
          id="cena-night-alert"
          className="mx-auto flex min-h-[120svh] w-full max-w-6xl flex-col items-end justify-end px-4 py-20 sm:px-6 md:justify-center"
        >
          <article className="w-full max-w-lg rounded-[24px] border border-white/12 bg-bg-oled/82 p-6 shadow-2xl backdrop-blur-md sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-rose/35 bg-accent-rose/10 px-3 py-1 text-[12px] font-bold tracking-[0.04em] text-accent-rose">
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              {SCENE_CHAPTERS[4].eyebrow}
            </span>

            <h2 className="mt-4 text-[26px] leading-[1.2] font-extrabold tracking-[-0.02em] text-text-primary sm:text-[32px]">
              {SCENE_CHAPTERS[4].title}
            </h2>

            <p className="mt-3 text-[15px] leading-[1.65] font-semibold text-text-secondary">
              {SCENE_CHAPTERS[4].description}
            </p>

            <div className="mt-5">
              <SimulatedVuPreview db={simulatedDb} alertActive={noiseActive} />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleSimulateNoise}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full px-5 py-3 text-[15px] font-extrabold text-on-primary transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-rose"
                style={{
                  background: 'linear-gradient(90deg, #F5A67E 0%, #E85D88 100%)',
                }}
              >
                <BellRing className="h-4 w-4" aria-hidden="true" />
                Simular ruído
              </button>
            </div>

            <p className="sr-only" role="status" aria-live="polite">
              {noiseAnnouncement}
            </p>

            <dl className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {SCENE_CHAPTERS[4].highlights?.map((item) => (
                <div
                  key={item.label}
                  className="rounded-[16px] border border-white/10 bg-white/[0.03] p-3"
                >
                  <dt className="text-[11px] font-bold tracking-[0.04em] text-text-muted uppercase">
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-[13px] font-extrabold text-accent-rose">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        </section>

        {/* CENA 6 — ENCERRAMENTO (Open Source & CTA) */}
        <section
          id="cena-open-source"
          className="mx-auto flex min-h-[105svh] w-full max-w-4xl flex-col items-center justify-end px-4 pb-12 pt-28 text-center sm:px-6"
        >
          <article className="w-full max-w-2xl rounded-[28px] border border-border-subtle bg-bg-deep/78 p-7 shadow-2xl backdrop-blur-md sm:p-10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-gold/30 bg-bg-surface/80 px-3.5 py-1 text-[12px] font-bold tracking-[0.04em] text-accent-gold">
              <HeartHandshake className="h-3.5 w-3.5" aria-hidden="true" />
              {SCENE_CHAPTERS[5].eyebrow}
            </span>

            <h2 className="mt-4 text-[28px] leading-[1.18] font-extrabold tracking-[-0.02em] text-text-primary sm:text-[38px]">
              {SCENE_CHAPTERS[5].title}
            </h2>

            <p className="mx-auto mt-3 max-w-xl text-[15px] leading-[1.65] font-semibold text-text-secondary sm:text-[16px]">
              {SCENE_CHAPTERS[5].description}
            </p>

            <dl className="mx-auto mt-6 grid max-w-lg grid-cols-3 gap-2.5 text-center">
              {SCENE_CHAPTERS[5].highlights?.map((item) => (
                <div
                  key={item.label}
                  className="rounded-[16px] border border-border-subtle bg-bg-surface/75 p-3"
                >
                  <dt className="text-[11px] font-bold tracking-[0.04em] text-text-muted uppercase">
                    {item.label}
                  </dt>
                  <dd className="mt-1 text-[13px] font-extrabold text-accent-gold">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onOpenApp}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent-lavender px-7 py-3 text-[16px] font-bold text-on-primary transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-lavender-soft"
              >
                Abrir o Mimi agora
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('cena-hero')}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border-subtle bg-bg-surface/75 px-5 py-3 text-[14px] font-bold text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-lavender"
              >
                <ArrowUp className="h-4 w-4" aria-hidden="true" />
                Voltar ao início
              </button>
            </div>
          </article>

          <footer className="mt-8 pb-4 text-center text-[12px] font-bold text-text-muted">
            Mimi — Babá Eletrônica Web P2P · Open Source sob licença{' '}
            <span className="text-text-secondary">AGPL-3.0</span>
          </footer>
        </section>
      </main>
    </div>
  );
}

export default LandingScreen;
