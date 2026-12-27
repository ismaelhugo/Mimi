import * as THREE from 'three';
import type { MascotAssetOptions, MascotMood } from '../../types';
import { getSharedGltfLoader } from '../gltfLoader';
import {
  MIMI_PALETTE,
  createClayMaterial,
  createCrescentShape,
  createSoftGlowTexture,
  disposeObjectTree,
} from '../materials';

export interface MimiMoonUpdateParams {
  time: number;
  mood: MascotMood;
  /** 0..1 intensity when transforming into a luminous P2P signal in Scene 3. */
  signalGlow: number;
  /** 0..1 intensity when stirring/alerting in Scene 5. */
  alertIntensity: number;
  /** Subtle pointer look target in [-1, 1]. */
  lookX: number;
  lookY: number;
  reducedMotion: boolean;
}

/**
 * Isolated 3D Mascot: **Mimi**.
 *
 * Etapa 1 renders a lightweight Soft 3D / Clay procedural placeholder matching `MimiLogo.tsx`.
 * Etapa 2 can pass `glbUrl` in options (or call `loadGlb(url)`) to seamlessly swap in a custom
 * `.glb` model without changing any scroll, camera, or scene logic.
 */
export class MimiMoonMascot {
  public readonly group = new THREE.Group();
  private readonly innerRig = new THREE.Group();
  private readonly placeholderRoot = new THREE.Group();
  private readonly glbRoot = new THREE.Group();

  private readonly bodyMaterial: THREE.MeshStandardMaterial;
  private readonly glbMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly cheekMaterial: THREE.MeshStandardMaterial;
  private readonly haloSprite: THREE.Sprite | null;
  private readonly signalShell: THREE.Mesh;
  private readonly signalShellMat: THREE.MeshBasicMaterial;
  private readonly sleepingEye: THREE.Mesh;
  private readonly openEyeGroup: THREE.Group;
  private readonly alertEye: THREE.Mesh;
  private readonly calmSmile: THREE.Mesh;
  private readonly whimperMouth: THREE.Mesh;
  private readonly sleepSparkles: THREE.Group;

  private readonly targetHeight: number;
  private readonly tmpColor = new THREE.Color();
  private readonly goldColor = new THREE.Color(MIMI_PALETTE.accentGold);
  private readonly peachColor = new THREE.Color(MIMI_PALETTE.accentPeach);
  private readonly lavenderColor = new THREE.Color(MIMI_PALETTE.accentLavender);
  private readonly roseColor = new THREE.Color(MIMI_PALETTE.accentRose);
  private readonly creamColor = new THREE.Color(MIMI_PALETTE.accentCream);

  private disposed = false;
  private waitingForGlb = false;
  private glbReveal = 1;

  constructor(options: MascotAssetOptions = {}) {
    this.group.name = 'MimiMoonMascot';
    this.targetHeight = options.targetHeight ?? 1.98;

    this.group.add(this.innerRig);
    this.innerRig.add(this.placeholderRoot);
    this.innerRig.add(this.glbRoot);

    // 1. Soft 3D Clay Crescent Body
    const crescentShape = createCrescentShape(0.86, 0.42);
    const bodyGeometry = new THREE.ExtrudeGeometry(crescentShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.16,
      bevelSize: 0.12,
      bevelSegments: 5,
      curveSegments: 24,
    });
    bodyGeometry.center();

    this.bodyMaterial = createClayMaterial({
      color: MIMI_PALETTE.accentGold,
      emissive: MIMI_PALETTE.accentPeach,
      emissiveIntensity: 0.22,
      roughness: 0.72,
      metalness: 0.04,
    });

    const bodyMesh = new THREE.Mesh(bodyGeometry, this.bodyMaterial);
    bodyMesh.name = 'MimiCrescentPlaceholder';
    this.placeholderRoot.add(bodyMesh);

    // 2. Expressive Face (mounted cleanly on the front clay cheek of the crescent)
    const faceGroup = new THREE.Group();
    faceGroup.position.set(-0.34, -0.02, 0.31);
    this.placeholderRoot.add(faceGroup);

    const inkMat = createClayMaterial({
      color: MIMI_PALETTE.faceInk,
      roughness: 0.65,
      metalness: 0.05,
    });

    // Sleeping / cozy closed arc eye (matches MimiLogo)
    const closedEyeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.11, 0.05, 0),
      new THREE.Vector3(0, -0.025, 0.015),
      new THREE.Vector3(0.11, 0.05, 0),
    ]);
    this.sleepingEye = new THREE.Mesh(
      new THREE.TubeGeometry(closedEyeCurve, 12, 0.024, 8, false),
      inkMat,
    );
    this.sleepingEye.position.set(0, 0.06, 0);
    faceGroup.add(this.sleepingEye);

    // Open curious eye (Hero / Scene 1)
    this.openEyeGroup = new THREE.Group();
    this.openEyeGroup.position.set(0, 0.06, 0);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), inkMat);
    pupil.scale.set(1, 1.12, 0.55);
    const sparkle = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 8, 8),
      new THREE.MeshBasicMaterial({ color: MIMI_PALETTE.accentCream }),
    );
    sparkle.position.set(0.024, 0.026, 0.032);
    this.openEyeGroup.add(pupil, sparkle);
    faceGroup.add(this.openEyeGroup);

    // Alert squint chevron eye (Scene 5 whimper/restless)
    const alertEyeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.1, 0.0, 0),
      new THREE.Vector3(0.01, 0.055, 0.015),
      new THREE.Vector3(-0.09, 0.1, 0),
    ]);
    this.alertEye = new THREE.Mesh(
      new THREE.TubeGeometry(alertEyeCurve, 10, 0.023, 8, false),
      inkMat,
    );
    this.alertEye.position.set(0.02, 0.02, 0);
    this.alertEye.visible = false;
    faceGroup.add(this.alertEye);

    // Rosy cheek blush
    this.cheekMaterial = createClayMaterial({
      color: MIMI_PALETTE.accentRose,
      emissive: MIMI_PALETTE.accentRose,
      emissiveIntensity: 0.18,
      roughness: 0.88,
      transparent: true,
      opacity: 0.65,
    });
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), this.cheekMaterial);
    cheek.scale.set(1.3, 0.72, 0.35);
    cheek.position.set(-0.08, -0.09, -0.005);
    faceGroup.add(cheek);

    // Calm tiny smile
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.055, 0.01, 0),
      new THREE.Vector3(0, -0.025, 0.01),
      new THREE.Vector3(0.06, 0.012, 0),
    ]);
    this.calmSmile = new THREE.Mesh(
      new THREE.TubeGeometry(smileCurve, 10, 0.017, 6, false),
      inkMat,
    );
    this.calmSmile.position.set(0.09, -0.11, 0);
    faceGroup.add(this.calmSmile);

    // Tiny "o" mouth for restless / noise alert moment
    this.whimperMouth = new THREE.Mesh(
      new THREE.TorusGeometry(0.038, 0.015, 8, 16),
      inkMat,
    );
    this.whimperMouth.position.set(0.09, -0.12, 0.005);
    this.whimperMouth.visible = false;
    faceGroup.add(this.whimperMouth);

    // 3. Soft Moon Halo Glow (always behind crescent)
    const glowTex = createSoftGlowTexture(
      'rgba(249, 206, 140, 0.52)',
      'rgba(124, 92, 255, 0.22)',
      128,
    );
    if (glowTex) {
      const spriteMat = new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.haloSprite = new THREE.Sprite(spriteMat);
      this.haloSprite.scale.set(3.4, 3.4, 1);
      this.haloSprite.position.set(0, 0, -0.4);
      this.innerRig.add(this.haloSprite);
    } else {
      this.haloSprite = null;
    }

    // 4. Translucent Luminous Signal Aura (peaks during Scene 3 cloud slide)
    this.signalShellMat = new THREE.MeshBasicMaterial({
      color: MIMI_PALETTE.accentLavender,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.signalShell = new THREE.Mesh(
      new THREE.SphereGeometry(1.12, 20, 16),
      this.signalShellMat,
    );
    this.innerRig.add(this.signalShell);

    // 5. Little golden sleep sparkles (visible when sleeping in Scene 2)
    this.sleepSparkles = new THREE.Group();
    const starGeo = new THREE.OctahedronGeometry(0.07, 0);
    const starMat = new THREE.MeshBasicMaterial({
      color: MIMI_PALETTE.accentGold,
      transparent: true,
      opacity: 0.85,
    });
    const sparkleOffsets = [
      [0.65, 0.72, 0.15, 0.85],
      [0.95, 1.02, 0.05, 1.1],
      [1.22, 1.32, -0.05, 0.7],
    ];
    for (const [x, y, z, s] of sparkleOffsets) {
      const m = new THREE.Mesh(starGeo, starMat);
      m.position.set(x, y, z);
      m.scale.setScalar(s);
      this.sleepSparkles.add(m);
    }
    this.sleepSparkles.visible = false;
    this.innerRig.add(this.sleepSparkles);

    if (options.glbUrl) {
      // Hide procedural placeholder while the real `.glb` loads so users never see a mesh swap
      this.placeholderRoot.visible = false;
      this.waitingForGlb = true;
      this.glbReveal = 0;
      this.glbRoot.scale.setScalar(0.001);
      void this.loadGlb(options.glbUrl, options.onModelLoaded);
    }
  }

  /**
   * Stage 2 integration hook: dynamically loads a `.glb` model via Three.js `GLTFLoader`
   * and swaps out the procedural placeholder cleanly.
   */
  public async loadGlb(url: string, onLoaded?: () => void): Promise<void> {
    try {
      const loader = await getSharedGltfLoader();
      const gltf = await loader.loadAsync(url);
      if (this.disposed) return;

      disposeObjectTree(this.glbRoot);
      this.glbRoot.clear();
      this.glbMaterials.length = 0;

      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const scale = this.targetHeight / maxDim;

      model.scale.setScalar(scale);
      model.position.sub(center.multiplyScalar(scale));

      // Tune Tripo/PBR clay materials for Mimi's dark twilight & OLED scenes (no HDRI envMap)
      model.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        obj.castShadow = false;
        obj.receiveShadow = false;

        const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of matList) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.metalness = Math.min(mat.metalness, 0.12);
            mat.roughness = THREE.MathUtils.clamp(mat.roughness, 0.65, 0.92);
            mat.emissive.setHex(MIMI_PALETTE.accentPeach);
            mat.emissiveIntensity = 0.12;
            mat.needsUpdate = true;
            this.glbMaterials.push(mat);
          }
        }
      });

      this.glbRoot.add(model);
      this.placeholderRoot.visible = false;
      this.waitingForGlb = false;
      this.glbReveal = 0.01;
      onLoaded?.();
    } catch {
      // Fallback to procedural placeholder only if `.glb` fails to load
      this.waitingForGlb = false;
      this.glbReveal = 1;
      this.placeholderRoot.visible = true;
    }
  }

  public update({
    time,
    mood,
    signalGlow,
    alertIntensity,
    lookX,
    lookY,
    reducedMotion,
  }: MimiMoonUpdateParams): void {
    const motionScale = reducedMotion ? 0 : 1;

    // Facial expression selection (applies to procedural placeholder)
    const isSleeping = mood === 'sleeping' || mood === 'peaceful' || mood === 'cozy';
    const isRestless = mood === 'restless' && alertIntensity > 0.15;

    this.openEyeGroup.visible = mood === 'curious' || mood === 'signal';
    this.sleepingEye.visible = isSleeping || (mood === 'restless' && !isRestless);
    this.alertEye.visible = isRestless;
    this.calmSmile.visible = !isRestless;
    this.whimperMouth.visible = isRestless;

    // Gentle breathing & floating inside innerRig
    const bobY = Math.sin(time * 1.65) * 0.11 * motionScale;
    const tiltZ = Math.sin(time * 1.1) * 0.06 * motionScale;

    // Restless wiggle when alerting in Scene 5
    const wiggleZ = isRestless
      ? Math.sin(time * 11) * 0.14 * alertIntensity * (reducedMotion ? 0.15 : 1)
      : 0;
    const wiggleY = isRestless
      ? Math.abs(Math.sin(time * 6)) * 0.08 * alertIntensity * motionScale
      : 0;

    this.innerRig.position.set(0, bobY + wiggleY, 0);
    this.innerRig.rotation.set(
      lookY * 0.18 * motionScale,
      lookX * 0.28 * motionScale,
      tiltZ + wiggleZ,
    );

    // Subtle breathing scale + smooth initial bloom when `.glb` finishes loading
    const breath = 1 + Math.sin(time * 2.1) * 0.022 * motionScale;
    this.innerRig.scale.set(breath, 1 / Math.sqrt(breath), breath);

    if (!this.waitingForGlb && this.glbReveal < 1) {
      this.glbReveal = reducedMotion ? 1 : Math.min(1, this.glbReveal + 0.09);
      const eased = 1 - Math.pow(1 - this.glbReveal, 3);
      this.glbRoot.scale.setScalar(Math.max(0.001, eased));
    }

    // Luminous color shifting for Scene 3 P2P slide (lavender -> peach -> gold) & Scene 5 rose alert
    let targetEmissiveColor = this.peachColor;
    let placeholderEmissive = mood === 'peaceful' ? 0.28 : 0.2;
    let glbEmissive = mood === 'restless' ? 0.06 : mood === 'peaceful' ? 0.18 : 0.12;

    if (signalGlow > 0.02) {
      const cycle = (Math.sin(time * 2.4) + 1) * 0.5;
      if (cycle < 0.5) {
        this.tmpColor.lerpColors(this.lavenderColor, this.peachColor, cycle * 2);
      } else {
        this.tmpColor.lerpColors(this.peachColor, this.goldColor, (cycle - 0.5) * 2);
      }
      targetEmissiveColor = this.tmpColor;
      placeholderEmissive = 0.26 + signalGlow * 0.85;
      glbEmissive = 0.14 + signalGlow * 0.42;
      this.signalShellMat.color.copy(this.tmpColor);
      this.signalShellMat.opacity = signalGlow * 0.28;
      this.signalShell.scale.setScalar(1.0 + signalGlow * 0.28 + Math.sin(time * 4) * 0.05 * motionScale);
    } else if (alertIntensity > 0.02) {
      this.tmpColor.lerpColors(this.peachColor, this.roseColor, Math.min(1, alertIntensity));
      targetEmissiveColor = this.tmpColor;
      placeholderEmissive = 0.22 + alertIntensity * 0.65;
      glbEmissive = 0.08 + alertIntensity * 0.48;
      this.signalShellMat.color.copy(this.roseColor);
      this.signalShellMat.opacity = alertIntensity * 0.22;
      this.signalShell.scale.setScalar(1.0 + alertIntensity * 0.3);
    } else {
      this.signalShellMat.opacity = 0;
    }

    this.bodyMaterial.emissive.copy(targetEmissiveColor);
    this.bodyMaterial.emissiveIntensity = placeholderEmissive;

    for (const glbMat of this.glbMaterials) {
      glbMat.emissive.copy(targetEmissiveColor);
      glbMat.emissiveIntensity = glbEmissive;
    }

    if (this.haloSprite) {
      const haloMat = this.haloSprite.material;
      const readyFactor = this.waitingForGlb ? 0.35 : 0.35 + this.glbReveal * 0.65;
      if (alertIntensity > 0.05) {
        haloMat.color.copy(this.roseColor).lerp(this.creamColor, 0.35);
        haloMat.opacity = (0.6 + alertIntensity * 0.35) * readyFactor;
      } else if (signalGlow > 0.05) {
        haloMat.color.copy(this.tmpColor);
        haloMat.opacity = (0.75 + signalGlow * 0.2) * readyFactor;
      } else {
        haloMat.color.setHex(0xffffff);
        haloMat.opacity = (mood === 'restless' ? 0.45 : 0.8) * readyFactor;
      }
    }

    // Sleep sparkles float up gently in Scene 2
    this.sleepSparkles.visible = mood === 'sleeping' && !this.waitingForGlb;
    if (this.sleepSparkles.visible) {
      this.sleepSparkles.children.forEach((child, idx) => {
        const phase = time * 1.1 + idx * 1.15;
        child.position.y = 0.65 + idx * 0.28 + Math.sin(phase) * 0.09 * motionScale;
        child.rotation.z = phase * 0.6 * motionScale;
      });
    }
  }

  public dispose(): void {
    this.disposed = true;
    disposeObjectTree(this.group);
  }
}
