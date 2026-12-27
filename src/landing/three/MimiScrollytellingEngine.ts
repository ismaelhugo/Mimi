import * as THREE from 'three';
import type { MascotAssetOptions, MascotMood, SceneIndex } from '../types';
import { MIMI_PALETTE, disposeObjectTree } from './materials';
import { MimiMoonMascot } from './mascots/MimiMoonMascot';
import { MomMoonMascot } from './mascots/MomMoonMascot';
import {
  createCloudBed,
  createFluffyCloud,
  createMomLoungeCloud,
  createP2PCloudSlide,
  type P2PCloudSlideRig,
} from './props/clouds';
import {
  createMonitorPhone,
  createOldCameraPhone,
  type CameraPhoneRig,
  type MonitorPhoneRig,
} from './props/phones';
import { SoundWaveArcs, StarField } from './props/soundWaves';

export interface ScrollytellingEngineOptions {
  canvas: HTMLCanvasElement;
  initialReducedMotion?: boolean;
  /** Stage 2 hook: pass `.glb` options for Mimi without altering scroll logic. */
  mimiAsset?: MascotAssetOptions;
  /** Stage 2 hook: pass `.glb` options for Lua Mãe without altering scroll logic. */
  momAsset?: MascotAssetOptions;
  onWebGLContextLost?: () => void;
}

/**
 * Safely checks whether WebGL is supported in the current browser/runtime (returns false in jsdom).
 */
export function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      testCanvas.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch {
    return false;
  }
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Smooth 0 -> 1 -> 0 parabolic arc pulse during a transition window `[start, end]`. */
function transitionArc(p: number, start: number, end: number): number {
  if (p <= start || p >= end) return 0;
  const t = (p - start) / (end - start);
  return Math.sin(t * Math.PI);
}

/** Bell-shaped scene weight peaking cleanly inside `[start, end]`. */
function scenePresence(p: number, start: number, peakStart: number, peakEnd: number, end: number): number {
  if (p <= start || p >= end) return 0;
  if (p < peakStart) return smoothstep(start, peakStart, p);
  if (p > peakEnd) return 1 - smoothstep(peakEnd, end, p);
  return 1;
}

/**
 * Core lightweight Three.js Scrollytelling Engine for Mimi's `/sobre` landing page.
 *
 * Renders a single fixed WebGL `<canvas>` synchronized with scroll progress `[0..1]` across
 * all 6 scenes, with cloud banks masking transitions, OLED darkness in Scene 5, and interactive
 * coral-rose sound wave bursts.
 */
export class MimiScrollytellingEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;

  private readonly ambientLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly mascotLight: THREE.PointLight;
  private readonly rimLight: THREE.PointLight;
  private readonly fog: THREE.FogExp2;

  private readonly mimi: MimiMoonMascot;
  private readonly mom: MomMoonMascot;
  private readonly starField: StarField;
  private readonly soundWaves: SoundWaveArcs;

  private readonly heroCloudsGroup = new THREE.Group();
  private readonly transitionCloudGroup = new THREE.Group();
  private readonly transitionPairs: Array<{
    left: THREE.Group;
    right: THREE.Group;
    centerP: number;
    width: number;
  }> = [];

  private readonly scene2Group = new THREE.Group();
  private readonly cameraPhone: CameraPhoneRig;
  private readonly slideRig: P2PCloudSlideRig;
  private readonly scene4Group = new THREE.Group();
  private readonly monitorPhone: MonitorPhoneRig;
  private readonly momCloud: THREE.Group;

  private readonly bgDeep = new THREE.Color(MIMI_PALETTE.bgDeep);
  private readonly bgMid = new THREE.Color(MIMI_PALETTE.bgMid);
  private readonly bgTwilight = new THREE.Color(MIMI_PALETTE.bgTwilightEnd);
  private readonly bgOled = new THREE.Color(MIMI_PALETTE.bgOled);
  private readonly bgColor = new THREE.Color(MIMI_PALETTE.bgDeep);

  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpLook = new THREE.Vector3();
  private readonly tmpMimiPos = new THREE.Vector3();

  private targetProgress = 0;
  private smoothProgress = 0;
  private pointerX = 0;
  private pointerY = 0;
  private smoothPointerX = 0;
  private smoothPointerY = 0;
  private reducedMotion = false;
  private noisePulseAt = -10_000;
  private isCompact = false;

  private rafId: number | null = null;
  private startTime = performance.now();
  private disposed = false;

  private readonly handleVisibilityChange: () => void;
  private readonly handleContextLost: (e: Event) => void;

  constructor(options: ScrollytellingEngineOptions) {
    this.canvas = options.canvas;
    this.reducedMotion = Boolean(options.initialReducedMotion);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'default',
    });
    // Capped at DPR 2 per Mimi's old-device thermal & battery philosophy
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = false;

    this.camera = new THREE.PerspectiveCamera(44, 1, 0.1, 80);
    this.camera.position.set(0, 0.2, 7.6);

    this.scene.background = this.bgColor;
    this.fog = new THREE.FogExp2(MIMI_PALETTE.bgDeep, 0.042);
    this.scene.fog = this.fog;

    // Soft Clay Night Lighting (balanced for Tripo PBR .glb & clay props, no real-time shadow maps)
    this.ambientLight = new THREE.HemisphereLight(0xd2c4ff, 0x22194d, 1.25);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xffe9c8, 1.45);
    this.keyLight.position.set(3.2, 4.8, 6.8);
    this.scene.add(this.keyLight);

    this.mascotLight = new THREE.PointLight(MIMI_PALETTE.accentCream, 1.85, 11, 1.4);
    this.scene.add(this.mascotLight);

    this.rimLight = new THREE.PointLight(MIMI_PALETTE.accentLavender, 1.35, 14, 1.5);
    this.rimLight.position.set(-4.2, 2.8, -1.8);
    this.scene.add(this.rimLight);

    // 1. Starfield
    this.starField = new StarField(190);
    this.scene.add(this.starField.points);

    // 2. Mascots (always isolated & Stage-2 `.glb` ready)
    this.mimi = new MimiMoonMascot(options.mimiAsset);
    this.scene.add(this.mimi.group);

    this.mom = new MomMoonMascot(options.momAsset);
    this.scene.add(this.mom.group);

    // Shared puff geometry owned by this engine instance (safely disposed on unmount)
    const puffGeometry = new THREE.SphereGeometry(1, 14, 12);

    // 3. Scene 1 Hero Clouds
    const heroCloudDefs: Array<[number, number, number, number, number]> = [
      [-3.3, -1.55, -1.8, 1.25, MIMI_PALETTE.cloudIndigo],
      [3.6, -1.35, -1.4, 1.35, MIMI_PALETTE.cloudTwilight],
      [-2.1, 1.9, -3.5, 1.15, MIMI_PALETTE.cloudLavender],
      [2.5, 1.65, -2.9, 1.05, MIMI_PALETTE.cloudTwilight],
      [0.4, -2.15, -0.6, 1.5, MIMI_PALETTE.cloudIndigo],
      [-4.2, 0.4, -3.0, 1.2, MIMI_PALETTE.cloudIndigo],
    ];
    heroCloudDefs.forEach(([x, y, z, s, c], idx) => {
      const cloud = createFluffyCloud({
        color: c,
        emissive: MIMI_PALETTE.bgMid,
        emissiveIntensity: 0.08,
        scale: s,
        seed: idx + 1,
        puffGeometry,
      });
      cloud.position.set(x, y, z);
      cloud.userData = { baseX: x, baseY: y, baseZ: z, baseScale: s };
      this.heroCloudsGroup.add(cloud);
    });
    this.scene.add(this.heroCloudsGroup);

    // 4. Scene 2 Props: Cloud Bed + Old Camera Phone
    const bed = createCloudBed(puffGeometry);
    bed.position.set(0, -0.82, 0);
    this.scene2Group.add(bed);

    this.cameraPhone = createOldCameraPhone();
    this.cameraPhone.group.position.set(2.05, -0.15, 0.55);
    this.cameraPhone.group.rotation.set(-0.08, -0.52, 0.05);
    this.scene2Group.add(this.cameraPhone.group);
    this.scene2Group.visible = false;
    this.scene.add(this.scene2Group);

    // 5. Scene 3 Props: Cloud Slide + Gray Server Clouds
    this.slideRig = createP2PCloudSlide(puffGeometry);
    this.slideRig.group.visible = false;
    this.scene.add(this.slideRig.group);

    // 6. Scene 4 & 5 Props: Mom's Lounge Cloud + Monitor Phone + 3D Sound Waves
    this.momCloud = createMomLoungeCloud(puffGeometry);
    this.momCloud.position.set(0.35, -1.35, -0.35);
    this.scene4Group.add(this.momCloud);

    this.monitorPhone = createMonitorPhone();
    this.monitorPhone.group.position.set(-0.65, -0.05, 0.35);
    this.monitorPhone.group.rotation.set(-0.05, 0.22, -0.04);
    this.scene4Group.add(this.monitorPhone.group);
    this.scene4Group.visible = false;
    this.scene.add(this.scene4Group);

    this.soundWaves = new SoundWaveArcs(5);
    this.scene.add(this.soundWaves.group);

    // 7. Transition Cloud Banks (mask scene cuts smoothly between chapters)
    const boundaries = [0.165, 0.34, 0.52, 0.70, 0.89];
    boundaries.forEach((centerP, idx) => {
      const left = createFluffyCloud({
        color: idx === 3 ? MIMI_PALETTE.bgDeep : MIMI_PALETTE.cloudTwilight,
        emissive: idx === 3 ? MIMI_PALETTE.bgOled : MIMI_PALETTE.accentLavender,
        emissiveIntensity: idx === 3 ? 0.02 : 0.07,
        scale: 1.95,
        seed: 200 + idx * 2,
        puffGeometry,
      });
      const right = createFluffyCloud({
        color: idx === 3 ? MIMI_PALETTE.bgDeep : MIMI_PALETTE.cloudIndigo,
        emissive: idx === 3 ? MIMI_PALETTE.bgOled : MIMI_PALETTE.bgMid,
        emissiveIntensity: idx === 3 ? 0.02 : 0.07,
        scale: 2.05,
        seed: 201 + idx * 2,
        puffGeometry,
      });
      this.transitionCloudGroup.add(left, right);
      this.transitionPairs.push({ left, right, centerP, width: 0.075 });
    });
    this.scene.add(this.transitionCloudGroup);

    this.handleVisibilityChange = () => {
      if (document.hidden) {
        this.stopLoop();
      } else if (!this.disposed) {
        this.startLoop();
      }
    };

    this.handleContextLost = (event: Event) => {
      event.preventDefault();
      this.stopLoop();
      options.onWebGLContextLost?.();
    };

    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);

    this.resize();
    this.renderFrame(performance.now());
    this.startLoop();
  }

  public setScrollProgress(progress: number): void {
    this.targetProgress = THREE.MathUtils.clamp(progress, 0, 1);
    if (this.reducedMotion) {
      this.smoothProgress = this.targetProgress;
      this.renderFrame(performance.now());
    }
  }

  public setPointer(normX: number, normY: number): void {
    this.pointerX = THREE.MathUtils.clamp(normX, -1, 1);
    this.pointerY = THREE.MathUtils.clamp(normY, -1, 1);
  }

  public setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
    if (value) {
      this.smoothProgress = this.targetProgress;
      this.smoothPointerX = 0;
      this.smoothPointerY = 0;
    }
    this.renderFrame(performance.now());
  }

  public triggerNoisePulse(): void {
    this.noisePulseAt = performance.now();
    if (this.reducedMotion) {
      this.renderFrame(performance.now());
    }
  }

  public resize(): void {
    if (this.disposed) return;
    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;
    this.isCompact = width < 768;

    this.camera.aspect = width / Math.max(height, 1);
    this.camera.fov = this.isCompact ? 54 : 43;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
  }

  private startLoop(): void {
    if (this.rafId !== null || this.disposed) return;
    const tick = (now: number) => {
      if (this.disposed) return;
      this.renderFrame(now);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private getActiveSceneIndex(p: number): SceneIndex {
    if (p < 0.165) return 0;
    if (p < 0.34) return 1;
    if (p < 0.52) return 2;
    if (p < 0.70) return 3;
    if (p < 0.89) return 4;
    return 5;
  }

  private renderFrame(now: number): void {
    const elapsedSec = (now - this.startTime) / 1000;
    const motion = this.reducedMotion ? 0 : 1;

    // Smooth scroll & pointer interpolation (instant under reduced motion)
    if (this.reducedMotion) {
      this.smoothProgress = this.targetProgress;
      this.smoothPointerX = 0;
      this.smoothPointerY = 0;
    } else {
      this.smoothProgress += (this.targetProgress - this.smoothProgress) * 0.12;
      this.smoothPointerX += (this.pointerX - this.smoothPointerX) * 0.08;
      this.smoothPointerY += (this.pointerY - this.smoothPointerY) * 0.08;
    }

    const p = this.smoothProgress;

    // Normalized presence weights for each of the 6 scenes
    const w0 = scenePresence(p, -0.1, 0.0, 0.13, 0.21);
    const w1 = scenePresence(p, 0.13, 0.20, 0.31, 0.38);
    const w2 = scenePresence(p, 0.31, 0.38, 0.49, 0.56);
    const w3 = scenePresence(p, 0.49, 0.56, 0.67, 0.74);
    const w4 = scenePresence(p, 0.67, 0.74, 0.86, 0.92);
    const w5 = scenePresence(p, 0.86, 0.92, 1.0, 1.1);

    // Interactive coral-rose noise pulse envelope (2.4s smooth wave, never > 3 flashes/sec)
    const pulseAgeSec = (now - this.noisePulseAt) / 1000;
    const manualPulse =
      pulseAgeSec >= 0 && pulseAgeSec < 2.4
        ? Math.sin((pulseAgeSec / 2.4) * Math.PI)
        : 0;
    const ambientNightPulse =
      w4 > 0.05 ? (this.reducedMotion ? 0.24 : 0.18 + 0.14 * Math.sin(elapsedSec * 1.4)) : 0;
    const alertIntensity = THREE.MathUtils.clamp(w4 * (ambientNightPulse + manualPulse * 0.92), 0, 1);

    // Desktop vs mobile focal framing offsets (keeps 3D hero clear of HTML copy)
    const stageX = this.isCompact ? 0 : 1.35;
    const stageLeftX = this.isCompact ? 0 : -1.25;
    const stageY = this.isCompact ? 0.65 : 0.05;

    // --- Atmosphere, Background & OLED Darkness ---
    // Smoothly darken to true OLED #05040A during Scene 5
    const oledMix = w4;
    const twilightMix = THREE.MathUtils.clamp(w0 * 0.7 + w1 * 0.9 + w3 * 0.75 + w5 * 0.35, 0, 1);
    this.bgColor.lerpColors(this.bgDeep, this.bgMid, twilightMix * 0.65);
    this.bgColor.lerp(this.bgTwilight, w2 * 0.35);
    this.bgColor.lerp(this.bgOled, oledMix);
    this.fog.color.copy(this.bgColor);
    this.fog.density = THREE.MathUtils.lerp(0.038, 0.062, oledMix);

    this.ambientLight.intensity = THREE.MathUtils.lerp(1.25, 0.24, oledMix);
    this.keyLight.intensity = THREE.MathUtils.lerp(1.45, 0.28 + alertIntensity * 0.35, oledMix);
    this.rimLight.intensity = THREE.MathUtils.lerp(1.35, 0.22 + alertIntensity * 0.65, oledMix);

    // --- Stars ---
    const starBrightness = w5 * 0.92 + w0 * 0.42 + (w1 + w2 + w3) * 0.24 + w4 * 0.06;
    this.starField.update(elapsedSec, starBrightness, this.reducedMotion);

    // --- Scene 1: Hero Clouds (glide smoothly outward & shrink away, zero pop) ---
    this.heroCloudsGroup.visible = w0 > 0.005;
    if (this.heroCloudsGroup.visible) {
      const exit0 = 1 - w0;
      this.heroCloudsGroup.position.set(
        stageX * 0.4 + this.smoothPointerX * 0.25 * motion,
        stageY * 0.5,
        0,
      );
      this.heroCloudsGroup.children.forEach((cloud, i) => {
        const { baseX, baseY, baseZ, baseScale } = cloud.userData as {
          baseX: number;
          baseY: number;
          baseZ: number;
          baseScale: number;
        };
        const dirX = baseX >= 0 ? 1 : -1;
        const bob = Math.sin(elapsedSec * 0.55 + i * 1.4) * 0.14 * motion;
        cloud.position.set(
          baseX + dirX * exit0 * 3.4,
          baseY - exit0 * 2.8 + bob,
          baseZ - exit0 * 1.6,
        );
        cloud.scale.setScalar(Math.max(0.001, baseScale * w0));
      });
    }

    // --- Scene 2: Cloud Bed + Old Camera Phone (smooth glide up on enter, drift away on exit) ---
    const enter2 = smoothstep(0.11, 0.21, p);
    const exit2 = smoothstep(0.30, 0.39, p);
    const vis2 = THREE.MathUtils.clamp(enter2 * (1 - exit2), 0, 1);
    this.scene2Group.visible = vis2 > 0.005;
    if (this.scene2Group.visible) {
      this.scene2Group.position.set(
        stageX * 0.95 + (1 - enter2) * 1.8 - exit2 * 2.4,
        stageY - 0.15 - (1 - enter2) * 2.9 - exit2 * 2.2,
        -(1 - enter2) * 2.2 - exit2 * 2.8,
      );
      this.scene2Group.scale.setScalar(Math.max(0.001, vis2));
      // Highlight lens ring as we push into Scene 3
      const lensZoom = smoothstep(0.28, 0.37, p);
      this.cameraPhone.lensRingMaterial.emissiveIntensity = 0.55 + lensZoom * 1.4;
    }

    // --- Scene 3: P2P Cloud Slide & Gray Server Clouds (staggered arrival & departure) ---
    const slideAnchorX = this.isCompact ? 0 : stageLeftX * 0.45;
    const enter3 = smoothstep(0.28, 0.40, p);
    const exit3 = smoothstep(0.49, 0.59, p);
    this.slideRig.group.position.set(slideAnchorX, stageY + 0.1, 0);
    this.slideRig.updateTransition(enter3, exit3, elapsedSec, motion);

    // --- Scene 4, 5 & 6: Mom's Lounge Cloud + Monitor Phone (smooth glide & scale) ---
    const momCloudEnter = smoothstep(0.49, 0.59, p);
    this.scene4Group.visible = momCloudEnter > 0.005;
    if (this.scene4Group.visible) {
      const phoneExit = smoothstep(0.84, 0.92, p);
      const phoneVis = THREE.MathUtils.clamp(momCloudEnter * (1 - phoneExit), 0, 1);
      this.monitorPhone.group.visible = phoneVis > 0.005;
      this.monitorPhone.group.scale.setScalar(Math.max(0.001, phoneVis));

      // Smooth continuous horizontal transition from Scene 4 -> Scene 5 -> Scene 6 (no jumps)
      const cluster4X = stageX * 0.85;
      const cluster5X = this.isCompact ? 0.45 : -1.05;
      const clusterX = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(cluster4X, cluster5X, w4),
        0,
        w5,
      );
      const clusterY = THREE.MathUtils.lerp(stageY - 0.1, stageY + 0.95, w5);
      this.scene4Group.position.set(
        clusterX + (1 - momCloudEnter) * 2.6,
        clusterY - (1 - momCloudEnter) * 2.6,
        -(1 - momCloudEnter) * 2.0,
      );

      // Mom's cloud smoothly blooms in from below-right & centers under both moons in Scene 6
      const cloudBaseScale = momCloudEnter;
      this.momCloud.scale.set(
        Math.max(0.001, 2.1 * cloudBaseScale),
        Math.max(0.001, 0.95 * cloudBaseScale),
        Math.max(0.001, 1.35 * cloudBaseScale),
      );
      this.momCloud.position.set(
        THREE.MathUtils.lerp(0.35, 0, w5),
        -1.35,
        -0.45,
      );

      // Position monitor phone smoothly in Scene 4 (holding Mimi), Scene 5 (receiving waves), & exit into Scene 6
      const phoneX = this.isCompact
        ? THREE.MathUtils.lerp(-0.4, 0.45, w4)
        : THREE.MathUtils.lerp(-0.55, 0.85, w4);
      this.monitorPhone.group.position.set(
        phoneX + phoneExit * 1.8,
        -0.05 - phoneExit * 2.2,
        0.35 - phoneExit * 1.5,
      );
      this.monitorPhone.group.rotation.y = THREE.MathUtils.lerp(0.2, -0.35, w4);
      this.monitorPhone.updateAlert(alertIntensity, w4);
    }

    // --- Mascot Choreography: Mimi (ALWAYS visible on screen!) ---
    let mood: MascotMood = 'curious';
    const activeScene = this.getActiveSceneIndex(p);
    if (activeScene === 0) mood = 'curious';
    else if (activeScene === 1) mood = 'sleeping';
    else if (activeScene === 2) mood = 'signal';
    else if (activeScene === 3) mood = 'cozy';
    else if (activeScene === 4) mood = 'restless';
    else mood = 'peaceful';

    // Compute Mimi target world position per scene (always safely framed on screen)
    const s0Pos = new THREE.Vector3(stageX, stageY + 0.15, 0.65);
    const s1Pos = new THREE.Vector3(stageX * 0.95 - 0.34, stageY - 0.18, 0.38);

    // Scene 3: Mimi slides continuously along the P2P cloud slide curve
    const slideT = smoothstep(0.35, 0.53, p);
    const slidePt = this.slideRig.slideCurve.getPoint(slideT);
    const s2Pos = new THREE.Vector3(
      slidePt.x + slideAnchorX,
      slidePt.y + stageY + 0.35,
      slidePt.z + 0.25,
    );

    // Scene 4: Mimi pops cleanly into Mom's monitor phone screen
    const s3PhoneX = (this.isCompact ? -0.4 : -0.55) + stageX * 0.85;
    const s3Pos = new THREE.Vector3(s3PhoneX, stageY - 0.05, 0.92);

    // Scene 5: Mimi on the left in OLED darkness sending arched sound waves to Mom's phone
    const s4Pos = new THREE.Vector3(
      this.isCompact ? -1.1 : -2.65,
      stageY + 0.08,
      0.62,
    );

    // Scene 6: Mimi nestled lovingly beside Mom Moon high under the starry sky
    const s5Pos = new THREE.Vector3(-0.82, stageY + 1.05, 0.52);

    // Blend Mimi's position across active scene weights
    const weightSum = Math.max(w0 + w1 + w2 + w3 + w4 + w5, 0.001);
    this.tmpMimiPos
      .set(0, 0, 0)
      .addScaledVector(s0Pos, w0)
      .addScaledVector(s1Pos, w1)
      .addScaledVector(s2Pos, w2)
      .addScaledVector(s3Pos, w3)
      .addScaledVector(s4Pos, w4)
      .addScaledVector(s5Pos, w5)
      .divideScalar(weightSum);

    // Expressive transition arcs between every pair of scenes so Mimi gracefully hops, dives, and settles
    const arc12 = transitionArc(p, 0.12, 0.23); // Float & tuck into bed
    const arc23 = transitionArc(p, 0.31, 0.41); // Wake-up hop into P2P cloud slide
    const arc34 = transitionArc(p, 0.50, 0.60); // Playful leap out of slide into Mom's phone
    const arc45 = transitionArc(p, 0.68, 0.77); // Glide out into OLED night scene
    const arc56 = transitionArc(p, 0.87, 0.95); // Peaceful float to cuddle beside Mom

    const arcLiftY =
      (arc12 * 0.34 + arc23 * 0.52 + arc34 * 0.56 + arc45 * 0.36 + arc56 * 0.34) * motion;
    const arcPopZ = (arc23 * 0.45 + arc34 * 0.55 + arc45 * 0.35) * motion;

    this.tmpMimiPos.y += arcLiftY;
    this.tmpMimiPos.z += arcPopZ;

    // Guarantee Mimi NEVER leaves the visible viewport on mobile or desktop
    const maxVisibleX = this.isCompact ? 1.55 : 3.25;
    this.tmpMimiPos.x = THREE.MathUtils.clamp(this.tmpMimiPos.x, -maxVisibleX, maxVisibleX);
    this.tmpMimiPos.y = THREE.MathUtils.clamp(this.tmpMimiPos.y, -1.55, 2.2);

    this.mimi.group.position.copy(this.tmpMimiPos);

    // Scale Mimi gently smaller inside Mom's phone screen (Scene 4), full presence elsewhere
    const mimiScale =
      (w0 * 1.08 + w1 * 0.92 + w2 * 0.86 + w3 * 0.56 + w4 * 0.88 + w5 * 0.94) / weightSum;
    this.mimi.group.scale.setScalar(mimiScale);

    // Continuous 3D pose adaptation per scene:
    // - Scene 1 (Hero): upright, gently angled toward copy
    // - Scene 2 (Hora de Mimir): lies comfortably sideways on the cloud pillow (rotZ ~ +1.05 rad)
    // - Scene 3 (P2P Slide): banks forward dynamically down the cloud slide
    // - Scene 4 (Monitor Phone): upright & cozy inside Mom's screen
    // - Scene 5 (OLED Night): semi-reclined facing Mom's phone on the right
    // - Scene 6 (Starry Finale): upright, tilting lovingly toward Mom Moon
    const baseRotX =
      (w0 * 0.0 + w1 * 0.22 + w2 * 0.24 + w3 * 0.02 + w4 * 0.1 + w5 * 0.0) / weightSum;
    const baseRotY =
      (w0 * -0.18 + w1 * 0.26 + w2 * 0.36 + w3 * 0.14 + w4 * 0.34 + w5 * 0.16) / weightSum;
    const baseRotZ =
      (w0 * 0.04 + w1 * 1.05 + w2 * -0.44 + w3 * 0.04 + w4 * 0.34 + w5 * -0.14) / weightSum;

    // Joyful 3D spin / flourish transitions when launching into Scene 3 & leaping into Scene 4
    const spin23 = smoothstep(0.31, 0.41, p);
    const spinFlourishY =
      (spin23 > 0 && spin23 < 1 ? spin23 * Math.PI * 2 : 0) * motion +
      arc12 * 0.42 * motion +
      arc34 * -0.65 * motion +
      arc56 * 0.28 * motion;
    const pitchFlourishX = (arc23 * -0.22 + arc34 * 0.24) * motion;

    this.mimi.group.rotation.set(
      baseRotX + pitchFlourishX,
      baseRotY + spinFlourishY,
      baseRotZ,
    );

    this.mimi.update({
      time: elapsedSec,
      mood,
      signalGlow: w2,
      alertIntensity,
      lookX: this.smoothPointerX * (w0 + w5 * 0.5),
      lookY: this.smoothPointerY * (w0 + w5 * 0.5),
      reducedMotion: this.reducedMotion,
    });

    // Warm mascot fill light follows Mimi smoothly (positioned slightly front-left to sculpt the face)
    this.mascotLight.position.set(
      this.tmpMimiPos.x + 0.35,
      this.tmpMimiPos.y + 0.55,
      this.tmpMimiPos.z + 2.5,
    );
    this.mascotLight.intensity = THREE.MathUtils.lerp(1.85, 0.9 + alertIntensity * 1.25, oledMix);

    // --- Mom Moon Choreography (Scenes 4, 5, 6 — mirrored to cradle Mimi from the right) ---
    const momPresence = Math.max(w3, w4 * 0.95, w5);
    const momS3 = new THREE.Vector3(
      (this.isCompact ? 1.15 : 1.15) + stageX * 0.85,
      stageY + 0.12,
      -0.15,
    );
    const momS4 = new THREE.Vector3(
      this.isCompact ? 1.35 : 0.9,
      stageY + 0.15,
      -0.1,
    );
    const momS5 = new THREE.Vector3(0.92, stageY + 1.12, 0.2);

    const momSum = Math.max(w3 + w4 + w5, 0.001);
    this.mom.group.position
      .set(0, 0, 0)
      .addScaledVector(momS3, w3)
      .addScaledVector(momS4, w4)
      .addScaledVector(momS5, w5)
      .divideScalar(momSum);

    // Gentle cuddle tilt toward Mimi in Scene 6 (completing the "( )" embrace)
    this.mom.group.rotation.z = (w5 * 0.12) / momSum;

    this.mom.update({
      time: elapsedSec,
      presence: momPresence,
      alertAttention: alertIntensity,
      reducedMotion: this.reducedMotion,
    });

    // --- Scene 5 Arched 3D Sound Waves ---
    this.soundWaves.group.position.set(
      this.tmpMimiPos.x + 0.35,
      this.tmpMimiPos.y,
      this.tmpMimiPos.z - 0.1,
    );
    this.soundWaves.update(elapsedSec, w4, alertIntensity, this.reducedMotion);

    // --- Camera Choreography (smoothly frames Mimi throughout all 6 scenes without hiding it) ---
    const baseZ = this.isCompact ? 9.6 : 7.6;
    const lensZoom = scenePresence(p, 0.30, 0.345, 0.365, 0.41);

    const camX =
      this.smoothPointerX * 0.28 * motion +
      this.tmpMimiPos.x * 0.12 +
      lensZoom * (this.isCompact ? 0 : 0.45);
    const camY =
      0.15 +
      this.smoothPointerY * 0.18 * motion +
      w2 * 0.32 +
      w5 * 0.28;
    const camZ =
      baseZ -
      lensZoom * 1.15 +
      w2 * 0.25 -
      w5 * 0.3;

    this.tmpPos.set(camX, camY, camZ);
    this.camera.position.copy(this.tmpPos);

    this.tmpLook.set(
      this.tmpMimiPos.x * 0.12,
      stageY * 0.35 + w5 * 0.25,
      0,
    );
    this.camera.lookAt(this.tmpLook);

    // --- Transition Cloud Banks (soft clouds sweeping behind & around Mimi so Mimi stays visible) ---
    for (const pair of this.transitionPairs) {
      const dist = Math.abs(p - pair.centerP);
      const t = 1 - smoothstep(0, pair.width, dist);
      const visible = t > 0.01;
      pair.left.visible = visible;
      pair.right.visible = visible;

      if (visible) {
        // Frame the transition from the sides & softly behind Mimi (z < 0) so Mimi is never occluded
        const spread = THREE.MathUtils.lerp(7.8, this.isCompact ? 2.25 : 2.95, t);
        const edgeFade = smoothstep(0, 0.35, t);
        const z = -1.65;
        pair.left.position.set(-spread, -0.75 + (1 - t) * 0.55, z);
        pair.right.position.set(spread, -0.45 - (1 - t) * 0.45, z - 0.3);
        pair.left.scale.setScalar(Math.max(0.001, (1.35 + t * 0.75) * edgeFade));
        pair.right.scale.setScalar(Math.max(0.001, (1.4 + t * 0.8) * edgeFade));
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopLoop();

    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.mimi.dispose();
    this.mom.dispose();
    disposeObjectTree(this.scene);
    this.renderer.dispose();
  }
}
