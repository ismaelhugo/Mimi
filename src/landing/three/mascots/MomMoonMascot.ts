import * as THREE from 'three';
import type { MascotAssetOptions } from '../../types';
import { getSharedGltfLoader } from '../gltfLoader';
import {
  MIMI_PALETTE,
  createClayMaterial,
  createCrescentShape,
  createSoftGlowTexture,
  disposeObjectTree,
} from '../materials';

export interface MomMoonUpdateParams {
  time: number;
  /** 0..1 visibility/presence scale across scenes 4..6. */
  presence: number;
  /** 0..1 gentle attentive lean when a noise pulse arrives in Scene 5. */
  alertAttention: number;
  reducedMotion: boolean;
}

/**
 * Isolated 3D Mascot: **Lua Mãe**.
 *
 * Etapa 1 uses a larger, warmer, comforting Soft 3D Clay crescent placeholder.
 * Etapa 2 can supply `glbUrl` (or call `loadGlb(url)`) to replace the placeholder with a `.glb`
 * without touching the scroll choreography.
 */
export class MomMoonMascot {
  public readonly group = new THREE.Group();
  private readonly innerRig = new THREE.Group();
  private readonly placeholderRoot = new THREE.Group();
  private readonly glbRoot = new THREE.Group();

  private readonly bodyMaterial: THREE.MeshStandardMaterial;
  private readonly glbMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly haloSprite: THREE.Sprite | null;
  private readonly targetHeight: number;
  private readonly warmColor = new THREE.Color(MIMI_PALETTE.accentPeach);
  private readonly lavenderSoftColor = new THREE.Color(MIMI_PALETTE.accentLavenderSoft);
  private readonly roseColor = new THREE.Color(MIMI_PALETTE.accentRose);
  private readonly tmpColor = new THREE.Color();

  private disposed = false;
  private waitingForGlb = false;
  private glbReveal = 1;

  constructor(options: MascotAssetOptions = {}) {
    this.group.name = 'MomMoonMascot';
    this.targetHeight = options.targetHeight ?? 2.7;

    this.group.add(this.innerRig);
    this.innerRig.add(this.placeholderRoot);
    this.innerRig.add(this.glbRoot);

    // Larger, softer crescent silhouette facing slightly left toward Mimi / phone
    const crescentShape = createCrescentShape(1.25, 0.58);
    const bodyGeometry = new THREE.ExtrudeGeometry(crescentShape, {
      depth: 0.36,
      bevelEnabled: true,
      bevelThickness: 0.22,
      bevelSize: 0.16,
      bevelSegments: 5,
      curveSegments: 28,
    });
    bodyGeometry.center();

    this.bodyMaterial = createClayMaterial({
      color: 0xf7cfa4,
      emissive: MIMI_PALETTE.accentPeach,
      emissiveIntensity: 0.18,
      roughness: 0.76,
      metalness: 0.03,
    });

    const bodyMesh = new THREE.Mesh(bodyGeometry, this.bodyMaterial);
    // Mirror horizontally so Mom Moon cradles/faces gently toward the left
    bodyMesh.scale.x = -1;
    bodyMesh.name = 'MomCrescentPlaceholder';
    this.placeholderRoot.add(bodyMesh);

    // Serene Mother Face (closed loving eyes + rosy blush + warm smile)
    const faceGroup = new THREE.Group();
    faceGroup.position.set(0.46, 0.02, 0.42);
    this.placeholderRoot.add(faceGroup);

    const inkMat = createClayMaterial({
      color: MIMI_PALETTE.faceInk,
      roughness: 0.65,
    });

    const eyeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.15, 0.04, 0),
      new THREE.Vector3(0, -0.045, 0.02),
      new THREE.Vector3(0.15, 0.04, 0),
    ]);
    const eyeMesh = new THREE.Mesh(
      new THREE.TubeGeometry(eyeCurve, 12, 0.028, 8, false),
      inkMat,
    );
    eyeMesh.position.set(0, 0.1, 0);
    faceGroup.add(eyeMesh);

    // Tiny eyelash flick
    const lash = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.05, 4, 6), inkMat);
    lash.position.set(0.16, 0.08, 0);
    lash.rotation.z = -0.65;
    faceGroup.add(lash);

    // Soft rosy blush
    const blush = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      createClayMaterial({
        color: MIMI_PALETTE.accentRose,
        emissive: MIMI_PALETTE.accentRose,
        emissiveIntensity: 0.14,
        roughness: 0.9,
        transparent: true,
        opacity: 0.55,
      }),
    );
    blush.scale.set(1.35, 0.7, 0.35);
    blush.position.set(0.08, -0.1, -0.01);
    faceGroup.add(blush);

    // Warm smile
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.09, 0.02, 0),
      new THREE.Vector3(0, -0.035, 0.015),
      new THREE.Vector3(0.09, 0.02, 0),
    ]);
    const smile = new THREE.Mesh(
      new THREE.TubeGeometry(smileCurve, 10, 0.022, 6, false),
      inkMat,
    );
    smile.position.set(-0.11, -0.14, 0);
    faceGroup.add(smile);

    // Soft lavender-warm halo behind Mom Moon (harmonizes with lilac clay .glb)
    const glowTex = createSoftGlowTexture(
      'rgba(237, 233, 255, 0.42)',
      'rgba(124, 92, 255, 0.2)',
      128,
    );
    if (glowTex) {
      const spriteMat = new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      this.haloSprite = new THREE.Sprite(spriteMat);
      this.haloSprite.scale.set(4.8, 4.8, 1);
      this.haloSprite.position.set(0, 0, -0.5);
      this.innerRig.add(this.haloSprite);
    } else {
      this.haloSprite = null;
    }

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
   * Stage 2 integration hook: loads a `.glb` model via `GLTFLoader` and swaps the placeholder.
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

      // Mirror horizontally on X so Mom Moon faces opposite to Mimi (cradling from the right)
      // while keeping her face on +Z toward the viewer.
      model.scale.set(-scale, scale, scale);
      model.position.set(
        center.x * scale,
        -center.y * scale,
        -center.z * scale,
      );

      // Tune Tripo/PBR lilac clay materials for Mimi's twilight & OLED scenes
      model.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        obj.castShadow = false;
        obj.receiveShadow = false;

        const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of matList) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.metalness = Math.min(mat.metalness, 0.12);
            mat.roughness = THREE.MathUtils.clamp(mat.roughness, 0.65, 0.92);
            mat.emissive.setHex(MIMI_PALETTE.accentLavenderSoft);
            mat.emissiveIntensity = 0.09;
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
      this.waitingForGlb = false;
      this.glbReveal = 1;
      this.placeholderRoot.visible = true;
    }
  }

  public update({ time, presence, alertAttention, reducedMotion }: MomMoonUpdateParams): void {
    this.group.visible = presence > 0.01;
    if (!this.group.visible) return;

    const motionScale = reducedMotion ? 0 : 1;
    const bob = Math.sin(time * 1.15 + 0.8) * 0.09 * motionScale;
    const sway = Math.sin(time * 0.85) * 0.04 * motionScale;

    const s = THREE.MathUtils.clamp(presence, 0.001, 1);
    this.innerRig.scale.setScalar(s);

    if (!this.waitingForGlb && this.glbReveal < 1) {
      this.glbReveal = reducedMotion ? 1 : Math.min(1, this.glbReveal + 0.09);
      const eased = 1 - Math.pow(1 - this.glbReveal, 3);
      this.glbRoot.scale.setScalar(Math.max(0.001, eased));
    }

    this.innerRig.position.set(0, bob, 0);
    // Gentle welcoming angle facing slightly left toward Mimi & the monitor phone,
    // leaning in attentively when an alert pulses in Scene 5
    this.innerRig.rotation.set(0, -0.14 - alertAttention * 0.18, sway + alertAttention * 0.1);

    this.tmpColor.lerpColors(this.warmColor, this.roseColor, alertAttention * 0.55);
    this.bodyMaterial.emissive.copy(this.tmpColor);
    this.bodyMaterial.emissiveIntensity = 0.16 + alertAttention * 0.25;

    if (this.glbMaterials.length > 0) {
      this.tmpColor.lerpColors(this.lavenderSoftColor, this.roseColor, alertAttention * 0.72);
      const glbIntensity = 0.09 + alertAttention * 0.36;
      for (const glbMat of this.glbMaterials) {
        glbMat.emissive.copy(this.tmpColor);
        glbMat.emissiveIntensity = glbIntensity;
      }
    }

    if (this.haloSprite) {
      const readyFactor = this.waitingForGlb ? 0.3 : 0.3 + this.glbReveal * 0.7;
      this.haloSprite.material.opacity = (0.58 + alertAttention * 0.28) * s * readyFactor;
    }
  }

  public dispose(): void {
    this.disposed = true;
    disposeObjectTree(this.group);
  }
}
