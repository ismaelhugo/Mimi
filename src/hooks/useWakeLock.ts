import { useEffect, useState } from 'react';

export type WakeLockMode = 'none' | 'native' | 'video-fallback';

export interface WakeLockState {
  active: boolean;
  mode: WakeLockMode;
  warning: string | null;
}

const FALLBACK_WARNING =
  'Não foi possível manter a tela acesa automaticamente. Ajuste o bloqueio automático do aparelho.';

// Minimal silent 1x1 MP4 data URI for iOS Safari/legacy NoSleep fallback
const SILENT_LOOP_MP4_DATA_URI =
  'data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAAIZnJlZQAAAu1tZGF0AAACrgYF//+q3EXpvebZSLeWLNgg2SPu73gyNjQgLSBjb3JlIDE0OCByMjY0MyA1YzY1NzA0IC0gSC4yNjQvTVBFRy00IEFWQyBjb2RlYyAtIENvcHlyaWdodCAyMDAzLTIwMTYgLSBodHRwOi8vd3d3LnZpZGVvbGFuLm9yZy94MjY0Lmh0bWwgLSBv';

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
}

export function useWakeLock(enabled: boolean): WakeLockState {
  const [state, setState] = useState<WakeLockState>({
    active: false,
    mode: 'none',
    warning: null,
  });

  useEffect(() => {
    if (!enabled) {
      setState({ active: false, mode: 'none', warning: null });
      return;
    }

    let cancelled = false;
    let sentinel: WakeLockSentinelLike | null = null;
    let fallbackVideo: HTMLVideoElement | null = null;

    const cleanupVideoFallback = () => {
      if (!fallbackVideo) return;
      try {
        fallbackVideo.pause();
      } catch {
        // Ignore pause errors in non-media environments
      }
      fallbackVideo.removeAttribute('src');
      fallbackVideo.remove();
      fallbackVideo = null;
    };

    const startVideoFallback = async (): Promise<boolean> => {
      if (cancelled || typeof document === 'undefined') return false;
      cleanupVideoFallback();

      try {
        const video = document.createElement('video');
        video.setAttribute('playsinline', '');
        video.playsInline = true;
        video.muted = true;
        video.loop = true;
        video.setAttribute('aria-hidden', 'true');
        video.style.position = 'fixed';
        video.style.width = '1px';
        video.style.height = '1px';
        video.style.opacity = '0';
        video.style.pointerEvents = 'none';
        video.src = SILENT_LOOP_MP4_DATA_URI;
        document.body.appendChild(video);
        fallbackVideo = video;

        const playPromise = video.play?.();
        if (playPromise && typeof playPromise.then === 'function') {
          await playPromise;
        } else {
          // Environment without real media playback (e.g. jsdom)
          cleanupVideoFallback();
          return false;
        }

        if (cancelled) {
          cleanupVideoFallback();
          return false;
        }

        setState({ active: true, mode: 'video-fallback', warning: null });
        return true;
      } catch {
        cleanupVideoFallback();
        return false;
      }
    };

    const handleRelease = () => {
      if (!cancelled) {
        sentinel = null;
      }
    };

    const acquire = async () => {
      if (cancelled) return;
      const wakeLockApi =
        typeof navigator !== 'undefined'
          ? (navigator as { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> } }).wakeLock
          : undefined;

      if (wakeLockApi && typeof wakeLockApi.request === 'function') {
        try {
          const nextSentinel = await wakeLockApi.request('screen');
          if (cancelled) {
            void nextSentinel.release()?.catch?.(() => {});
            return;
          }
          if (sentinel && sentinel !== nextSentinel) {
            sentinel.removeEventListener?.('release', handleRelease);
            void sentinel.release()?.catch?.(() => {});
          }
          sentinel = nextSentinel;
          sentinel.addEventListener?.('release', handleRelease);
          cleanupVideoFallback();
          setState({ active: true, mode: 'native', warning: null });
          return;
        } catch {
          if (cancelled) return;
          // Fall through to silent looping MP4 fallback
        }
      }

      const fallbackOk = await startVideoFallback();
      if (cancelled) return;
      if (!fallbackOk) {
        setState({ active: false, mode: 'none', warning: FALLBACK_WARNING });
      }
    };

    const handleVisibilityChange = () => {
      if (cancelled) return;
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };

    void acquire();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel) {
        sentinel.removeEventListener?.('release', handleRelease);
        void sentinel.release()?.catch?.(() => {});
        sentinel = null;
      }
      cleanupVideoFallback();
    };
  }, [enabled]);

  return state;
}
