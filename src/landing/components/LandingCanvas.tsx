import { useEffect, useRef, useState } from 'react';
import {
  MimiScrollytellingEngine,
  isWebGLAvailable,
} from '../three/MimiScrollytellingEngine';
import type { MascotAssetOptions, SceneIndex } from '../types';
import { LandingFallbackBackdrop } from './LandingFallbackBackdrop';

interface LandingCanvasProps {
  scrollProgressRef: React.RefObject<number>;
  activeScene: SceneIndex;
  reducedMotion: boolean;
  noiseTriggerCount: number;
  noiseActive: boolean;
  /** Stage 2 hook: pass `.glb` model options for Mimi. */
  mimiAsset?: MascotAssetOptions;
  /** Stage 2 hook: pass `.glb` model options for Lua Mãe. */
  momAsset?: MascotAssetOptions;
}

/**
 * Single fixed Three.js `<canvas>` synced with scroll progress, pointer parallax,
 * reduced-motion settings, and interactive noise pulses, with automatic WebGL fallback.
 */
export function LandingCanvas({
  scrollProgressRef,
  activeScene,
  reducedMotion,
  noiseTriggerCount,
  noiseActive,
  mimiAsset,
  momAsset,
}: LandingCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MimiScrollytellingEngine | null>(null);
  const [webglReady, setWebglReady] = useState<boolean>(() => isWebGLAvailable());

  useEffect(() => {
    if (!webglReady) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let engine: MimiScrollytellingEngine | null = null;
    try {
      engine = new MimiScrollytellingEngine({
        canvas,
        initialReducedMotion: reducedMotion,
        mimiAsset,
        momAsset,
        onWebGLContextLost: () => setWebglReady(false),
      });
      engine.setScrollProgress(scrollProgressRef.current);
      engineRef.current = engine;
    } catch {
      setWebglReady(false);
      return;
    }

    const onResize = () => engine?.resize();
    const onScroll = () => {
      engine?.setScrollProgress(scrollProgressRef.current);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      const nx = (event.clientX / w) * 2 - 1;
      const ny = -((event.clientY / h) * 2 - 1);
      engine?.setPointer(nx, ny);
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      engine?.dispose();
      engineRef.current = null;
    };
    // Intentionally initialize once per WebGL availability & Stage 2 asset URLs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglReady, mimiAsset?.glbUrl, momAsset?.glbUrl]);

  useEffect(() => {
    engineRef.current?.setReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    if (noiseTriggerCount > 0) {
      engineRef.current?.triggerNoisePulse();
    }
  }, [noiseTriggerCount]);

  if (!webglReady) {
    return (
      <LandingFallbackBackdrop activeScene={activeScene} noiseActive={noiseActive} />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
