import * as THREE from 'three';

/** Official Mimi palette tokens from DESIGN.md */
export const MIMI_PALETTE = {
  bgDeep: 0x120d29,
  bgMid: 0x1c153d,
  bgTwilightEnd: 0x241d52,
  bgSurface: 0x261e4f,
  bgOled: 0x05040a,
  accentLavender: 0x7c5cff,
  accentLavenderSoft: 0xede9ff,
  accentPeach: 0xf5a67e,
  accentGold: 0xf9ce8c,
  accentCream: 0xfff2dc,
  accentRose: 0xe85d88,
  statusCalm: 0x7ba7ff,
  cloudIndigo: 0x2a2159,
  cloudTwilight: 0x3f337d,
  cloudLavender: 0x5c4ba8,
  cloudWarm: 0x6f5396,
  cloudGrayServer: 0x454457,
  cloudGrayDark: 0x313042,
  phoneBody: 0x2b2452,
  phoneBezel: 0x151030,
  faceInk: 0x1c153d,
} as const;

export interface ClayMaterialOptions {
  color: THREE.ColorRepresentation;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
}

/**
 * Creates a soft clay / matte StandardMaterial aligned with Mimi's Soft 3D aesthetic.
 */
export function createClayMaterial({
  color,
  emissive = 0x000000,
  emissiveIntensity = 0,
  roughness = 0.84,
  metalness = 0.04,
  transparent = false,
  opacity = 1,
  side = THREE.FrontSide,
}: ClayMaterialOptions): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity,
    roughness,
    metalness,
    transparent,
    opacity,
    side,
  });
}

/**
 * Generates a soft radial glow texture on an offscreen canvas (used for subtle moon halos & stars).
 */
export function createSoftGlowTexture(
  innerHex: string,
  midHex: string,
  size = 128,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, innerHex);
  gradient.addColorStop(0.42, midHex);
  gradient.addColorStop(1, 'rgba(18, 13, 41, 0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds a rounded crescent moon 2D shape closely inspired by `MimiLogo.tsx`.
 */
export function createCrescentShape(outerRadius = 1, innerOffset = 0.44): THREE.Shape {
  const shape = new THREE.Shape();
  const segments = 48;

  // Outer arc (left side of crescent, from top horn around left belly to bottom horn)
  const startAngle = Math.PI * 0.28;
  const endAngle = Math.PI * 1.72;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const angle = startAngle + (endAngle - startAngle) * t;
    const x = Math.cos(angle) * outerRadius;
    const y = Math.sin(angle) * outerRadius;
    if (i === 0) {
      shape.moveTo(x, y);
    } else {
      shape.lineTo(x, y);
    }
  }

  // Inner carved arc returning from bottom horn to top horn
  const topHornX = Math.cos(startAngle) * outerRadius;
  const topHornY = Math.sin(startAngle) * outerRadius;
  const botHornX = Math.cos(endAngle) * outerRadius;
  const botHornY = Math.sin(endAngle) * outerRadius;

  const cx = innerOffset;
  const rInner = Math.hypot(topHornX - cx, topHornY);
  const innerStart = Math.atan2(botHornY, botHornX - cx);
  const innerEnd = Math.atan2(topHornY, topHornX - cx);

  // Sweep counter-clockwise from bottom horn through left side of inner circle up to top horn
  let delta = innerEnd - innerStart;
  if (delta > 0) {
    delta -= Math.PI * 2;
  }

  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const angle = innerStart + delta * t;
    const x = cx + Math.cos(angle) * rInner;
    const y = Math.sin(angle) * rInner;
    shape.lineTo(x, y);
  }

  shape.closePath();
  return shape;
}

/**
 * Safely disposes all geometries, materials, and textures in a Three.js Object3D subtree.
 */
export function disposeObjectTree(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      if (obj.geometry) {
        geometries.add(obj.geometry);
      }
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of matList) {
        if (!mat) continue;
        materials.add(mat);
        if ('map' in mat && mat.map instanceof THREE.Texture) textures.add(mat.map);
      }
    }
    if (obj instanceof THREE.Sprite && obj.material) {
      materials.add(obj.material);
      if (obj.material.map) textures.add(obj.material.map);
    }
  });

  textures.forEach((tex) => tex.dispose());
  materials.forEach((mat) => mat.dispose());
  geometries.forEach((geo) => geo.dispose());
}
