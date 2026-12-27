import * as THREE from 'three';
import { MIMI_PALETTE, createSoftGlowTexture } from '../materials';

/**
 * 3D Arched Sound Waves for Scene 5 ("Madrugada & Alerta").
 * Pulses smoothly in a lavender -> gold -> coral-rose (#E85D88) gradient from Mimi toward Mom's phone.
 */
export class SoundWaveArcs {
  public readonly group = new THREE.Group();
  private readonly arcs: Array<{
    mesh: THREE.Mesh;
    material: THREE.MeshBasicMaterial;
    offset: number;
  }> = [];

  private readonly cLavender = new THREE.Color(MIMI_PALETTE.accentLavender);
  private readonly cGold = new THREE.Color(MIMI_PALETTE.accentGold);
  private readonly cRose = new THREE.Color(MIMI_PALETTE.accentRose);
  private readonly tmpColor = new THREE.Color();

  constructor(arcCount = 5) {
    this.group.name = 'SoundWaveArcs';
    const baseGeo = new THREE.TorusGeometry(1, 0.038, 8, 32, Math.PI * 0.56);

    for (let i = 0; i < arcCount; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: MIMI_PALETTE.accentLavender,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(baseGeo, mat);
      // Orient semicircular arc opening toward the right (+X, toward Mom's phone)
      mesh.rotation.z = -Math.PI * 0.28;
      this.group.add(mesh);
      this.arcs.push({
        mesh,
        material: mat,
        offset: i / arcCount,
      });
    }
  }

  public update(
    time: number,
    sceneWeight: number,
    alertIntensity: number,
    reducedMotion: boolean,
  ): void {
    this.group.visible = sceneWeight > 0.02;
    if (!this.group.visible) return;

    const speed = 0.38 + alertIntensity * 0.42;

    this.arcs.forEach((arc, index) => {
      // Under reduced motion, show evenly spaced static concentric arcs that gently brighten on alert
      const phase = reducedMotion
        ? (index + 0.5) / this.arcs.length
        : (time * speed + arc.offset) % 1;

      const radius = 0.72 + phase * 3.1;
      arc.mesh.scale.set(radius, radius * 0.85, 1);
      arc.mesh.position.x = phase * 1.15;

      // Smooth fade in/out along the wave lifespan (no harsh flashing)
      const envelope = Math.sin(phase * Math.PI);
      const baseOpacity = 0.22 + alertIntensity * 0.68;
      arc.material.opacity = envelope * baseOpacity * sceneWeight;

      // Gradient lavender -> gold -> coral-rose (#E85D88)
      if (alertIntensity > 0.2) {
        const roseBias = THREE.MathUtils.clamp(phase * 0.65 + alertIntensity * 0.65, 0, 1);
        if (roseBias < 0.45) {
          this.tmpColor.lerpColors(this.cGold, this.cRose, roseBias / 0.45);
        } else {
          this.tmpColor.copy(this.cRose);
        }
      } else if (phase < 0.5) {
        this.tmpColor.lerpColors(this.cLavender, this.cGold, phase * 2);
      } else {
        this.tmpColor.lerpColors(this.cGold, this.cRose, (phase - 0.5) * 2);
      }

      arc.material.color.copy(this.tmpColor);
    });
  }
}

/**
 * Lightweight starry sky Points layer (subtle in Scenes 1-4, dim in OLED Scene 5, vivid in Scene 6).
 */
export class StarField {
  public readonly points: THREE.Points;
  private readonly material: THREE.PointsMaterial;

  constructor(count = 190) {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      new THREE.Color(MIMI_PALETTE.accentGold),
      new THREE.Color(MIMI_PALETTE.accentLavenderSoft),
      new THREE.Color(MIMI_PALETTE.accentPeach),
    ];

    for (let i = 0; i < count; i++) {
      // Deterministic golden-angle sky distribution (no jitter across renders)
      const u = ((i * 0.61803398875) % 1) * 2 - 1;
      const theta = i * 2.399963229728653;
      const radius = 15 + (i % 7) * 2.4;
      const xy = Math.sqrt(Math.max(0, 1 - u * u));

      positions[i * 3] = Math.cos(theta) * xy * radius * 1.45;
      positions[i * 3 + 1] = u * radius * 0.95 + 1.2;
      positions[i * 3 + 2] = -6 - Math.abs(Math.sin(theta) * radius * 0.85);

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const glowTex = createSoftGlowTexture(
      'rgba(255, 250, 238, 1)',
      'rgba(249, 206, 140, 0.45)',
      64,
    );

    this.material = new THREE.PointsMaterial({
      size: 0.28,
      map: glowTex ?? undefined,
      vertexColors: true,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(geometry, this.material);
    this.points.name = 'NightStarField';
  }

  public update(time: number, brightness: number, reducedMotion: boolean): void {
    this.material.opacity = THREE.MathUtils.clamp(brightness, 0.03, 0.95);
    if (!reducedMotion) {
      this.points.rotation.z = Math.sin(time * 0.05) * 0.04;
      this.points.rotation.y = Math.cos(time * 0.035) * 0.05;
    }
  }
}
