export type SceneId =
  | 'hero'
  | 'camera'
  | 'privacy'
  | 'monitor'
  | 'night-alert'
  | 'open-source';

export type SceneIndex = 0 | 1 | 2 | 3 | 4 | 5;

export type MascotMood =
  | 'curious'
  | 'sleeping'
  | 'signal'
  | 'cozy'
  | 'restless'
  | 'peaceful';

export interface MascotAssetOptions {
  /**
   * Optional URL to a `.glb` / `.gltf` 3D model (Etapa 2).
   * When provided, the mascot automatically loads the model and hides the procedural placeholder
   * without requiring any changes to the scroll choreography.
   */
  glbUrl?: string;
  /** Target uniform scale after normalizing the loaded `.glb` bounding box. */
  targetHeight?: number;
  /** Optional callback once an external `.glb` model finishes loading. */
  onModelLoaded?: () => void;
}

export interface SceneChapter {
  index: SceneIndex;
  id: SceneId;
  navLabel: string;
  eyebrow: string;
  title: string;
  description: string;
  align: 'left' | 'right' | 'center';
  highlights?: Array<{ label: string; value: string }>;
}

export interface LandingEngineState {
  /** Normalized overall scroll progress in [0, 1]. */
  progress: number;
  /** Active chapter index 0..5. */
  activeScene: SceneIndex;
  /** Pointer normalized coordinates in [-1, 1]. */
  pointerX: number;
  pointerY: number;
  /** Timestamp (performance.now() ms) of the last simulated noise trigger. */
  noisePulseAt: number;
  /** Whether continuous motion is paused or reduced. */
  reducedMotion: boolean;
}
