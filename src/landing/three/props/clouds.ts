import * as THREE from 'three';
import { MIMI_PALETTE, createClayMaterial } from '../materials';

export interface FluffyCloudOptions {
  color?: THREE.ColorRepresentation;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  scale?: number;
  opacity?: number;
  seed?: number;
  /** Optional shared sphere geometry owned by the current engine instance. */
  puffGeometry?: THREE.BufferGeometry;
}

/**
 * Creates a lightweight Soft 3D / Clay fluffy cloud from 6 overlapping low-poly spheres.
 */
export function createFluffyCloud({
  color = MIMI_PALETTE.cloudTwilight,
  emissive = MIMI_PALETTE.bgDeep,
  emissiveIntensity = 0.08,
  scale = 1,
  opacity = 1,
  seed = 1,
  puffGeometry,
}: FluffyCloudOptions = {}): THREE.Group {
  const geo = puffGeometry ?? new THREE.SphereGeometry(1, 14, 12);
  const group = new THREE.Group();
  const material = createClayMaterial({
    color,
    emissive,
    emissiveIntensity,
    roughness: 0.92,
    metalness: 0.02,
    transparent: opacity < 1,
    opacity,
  });

  const s1 = Math.sin(seed * 12.9898) * 0.14;
  const s2 = Math.cos(seed * 78.233) * 0.12;

  const puffs: Array<[number, number, number, number, number, number]> = [
    [0, 0.12, 0, 0.92, 0.72, 0.78],
    [-0.78, -0.05 + s1, 0.08, 0.68, 0.56, 0.62],
    [0.82, -0.04 + s2, -0.04, 0.72, 0.58, 0.64],
    [-0.36, 0.38, -0.08, 0.64, 0.56, 0.58],
    [0.42, 0.34, 0.12, 0.58, 0.5, 0.54],
    [0.05, -0.22, 0.18, 0.95, 0.44, 0.66],
  ];

  for (const [x, y, z, sx, sy, sz] of puffs) {
    const puff = new THREE.Mesh(geo, material);
    puff.position.set(x, y, z);
    puff.scale.set(sx, sy, sz);
    group.add(puff);
  }

  group.scale.setScalar(scale);
  return group;
}

/**
 * Plush cloud bed with a soft peach-lavender clay blanket for Scene 2 ("Hora de Mimir").
 */
export function createCloudBed(puffGeometry?: THREE.BufferGeometry): THREE.Group {
  const geo = puffGeometry ?? new THREE.SphereGeometry(1, 14, 12);
  const bed = new THREE.Group();
  bed.name = 'CloudBed';

  const baseCloud = createFluffyCloud({
    color: MIMI_PALETTE.cloudLavender,
    emissive: MIMI_PALETTE.bgMid,
    emissiveIntensity: 0.16,
    scale: 1.55,
    seed: 7,
    puffGeometry: geo,
  });
  baseCloud.scale.set(1.75, 0.85, 1.25);
  baseCloud.position.set(0, -0.45, 0);
  bed.add(baseCloud);

  // Soft pillow puff on left side
  const pillowMat = createClayMaterial({
    color: MIMI_PALETTE.accentLavenderSoft,
    emissive: MIMI_PALETTE.accentLavender,
    emissiveIntensity: 0.1,
    roughness: 0.9,
  });
  const pillow = new THREE.Mesh(geo, pillowMat);
  pillow.scale.set(0.68, 0.34, 0.55);
  pillow.position.set(-0.78, 0.08, 0.05);
  pillow.rotation.z = 0.18;
  bed.add(pillow);

  // Cozy warm peach clay blanket mound draped over the bed
  const blanketMat = createClayMaterial({
    color: MIMI_PALETTE.accentPeach,
    emissive: MIMI_PALETTE.accentLavender,
    emissiveIntensity: 0.12,
    roughness: 0.88,
  });
  const blanket = new THREE.Mesh(geo, blanketMat);
  blanket.scale.set(1.05, 0.36, 0.82);
  blanket.position.set(0.32, -0.02, 0.22);
  blanket.rotation.z = -0.08;
  bed.add(blanket);

  return bed;
}

export interface P2PCloudSlideRig {
  group: THREE.Group;
  slideCurve: THREE.CatmullRomCurve3;
  ribbonMaterial: THREE.MeshBasicMaterial;
  serverClouds: THREE.Group;
  /**
   * Smoothly animates all flanking slide clouds, ribbon, and distant gray server clouds
   * arriving (`enter: 0..1`) and parting (`exit: 0..1`) with zero abrupt popping.
   */
  updateTransition: (enter: number, exit: number, time: number, motion: number) => void;
}

function easeSmooth(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Dreamy cloud slide & luminous P2P lane for Scene 3 ("Escorregador de Nuvens"),
 * plus distant gray "cloud server" puffs that Mimi completely bypasses.
 */
export function createP2PCloudSlide(puffGeometry?: THREE.BufferGeometry): P2PCloudSlideRig {
  const geo = puffGeometry ?? new THREE.SphereGeometry(1, 14, 12);
  const group = new THREE.Group();
  group.name = 'P2PCloudSlide';

  // Compact, expressive 3D slide curve that keeps Mimi 100% inside the viewport on mobile & desktop
  const slideCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.1, 1.35, -1.6),
    new THREE.Vector3(-1.05, 0.55, -0.65),
    new THREE.Vector3(0.05, -0.15, 0.15),
    new THREE.Vector3(1.1, -0.58, 0.65),
    new THREE.Vector3(2.05, -0.82, 1.05),
  ]);

  // Luminous P2P tube with smooth vertex color gradient: lavender -> peach -> gold
  const tubeGeo = new THREE.TubeGeometry(slideCurve, 44, 0.22, 10, false);
  const posAttr = tubeGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cLav = new THREE.Color(MIMI_PALETTE.accentLavender);
  const cPeach = new THREE.Color(MIMI_PALETTE.accentPeach);
  const cGold = new THREE.Color(MIMI_PALETTE.accentGold);
  const tmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const t = THREE.MathUtils.clamp((x + 2.1) / 4.15, 0, 1);
    if (t < 0.5) {
      tmp.lerpColors(cLav, cPeach, t * 2);
    } else {
      tmp.lerpColors(cPeach, cGold, (t - 0.5) * 2);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  tubeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const ribbonMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
  });
  const ribbonMesh = new THREE.Mesh(tubeGeo, ribbonMaterial);
  ribbonMesh.position.y = -0.35;
  group.add(ribbonMesh);

  interface SlideCloudItem {
    node: THREE.Group;
    basePos: THREE.Vector3;
    baseScale: number;
    t: number;
    side: -1 | 1;
  }

  const wallClouds: SlideCloudItem[] = [];

  // Soft flanking cloud walls forming a cozy sky tunnel around the slide
  const wallSamples = 11;
  for (let i = 0; i < wallSamples; i++) {
    const t = i / (wallSamples - 1);
    const pt = slideCurve.getPoint(t);
    const tint = i % 2 === 0 ? MIMI_PALETTE.cloudLavender : MIMI_PALETTE.cloudTwilight;

    const leftScale = 0.72 + (i % 3) * 0.12;
    const leftWall = createFluffyCloud({
      color: tint,
      emissive: MIMI_PALETTE.accentLavender,
      emissiveIntensity: 0.08,
      scale: leftScale,
      seed: 20 + i,
      puffGeometry: geo,
    });
    const leftBase = new THREE.Vector3(pt.x - 0.75, pt.y - 0.65, pt.z - 0.95);
    leftWall.position.copy(leftBase);
    group.add(leftWall);
    wallClouds.push({ node: leftWall, basePos: leftBase, baseScale: leftScale, t, side: -1 });

    const rightScale = 0.68 + ((i + 1) % 3) * 0.12;
    const rightWall = createFluffyCloud({
      color: MIMI_PALETTE.cloudIndigo,
      emissive: MIMI_PALETTE.bgMid,
      emissiveIntensity: 0.06,
      scale: rightScale,
      seed: 40 + i,
      puffGeometry: geo,
    });
    const rightBase = new THREE.Vector3(pt.x + 0.85, pt.y - 0.85, pt.z + 0.95);
    rightWall.position.copy(rightBase);
    group.add(rightWall);
    wallClouds.push({ node: rightWall, basePos: rightBase, baseScale: rightScale, t, side: 1 });
  }

  // Distant dull grayish "server/cloud" puffs far from the P2P path
  const serverClouds = new THREE.Group();
  serverClouds.name = 'GrayServerClouds';
  const serverPositions: Array<[number, number, number, number]> = [
    [-3.4, 2.75, -5.8, 1.15],
    [2.9, 2.55, -5.2, 1.3],
    [4.6, 1.15, -4.6, 0.95],
  ];
  const ledGeo = new THREE.SphereGeometry(0.085, 8, 8);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x8f8ea8 });

  const serverItems: Array<{ node: THREE.Group; basePos: THREE.Vector3; baseScale: number }> = [];

  serverPositions.forEach(([x, y, z, s], idx) => {
    const puff = createFluffyCloud({
      color: MIMI_PALETTE.cloudGrayServer,
      emissive: MIMI_PALETTE.cloudGrayDark,
      emissiveIntensity: 0.05,
      scale: s,
      seed: 80 + idx,
      puffGeometry: geo,
    });
    const basePos = new THREE.Vector3(x, y, z);
    puff.position.copy(basePos);

    // Subtle geometric "server rack" bars embedded in the gray cloud
    const rackMat = createClayMaterial({
      color: MIMI_PALETTE.cloudGrayDark,
      roughness: 0.75,
    });
    const rack = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 0.42), rackMat);
    rack.position.set(0, -0.05, 0.58);
    puff.add(rack);

    const led1 = new THREE.Mesh(ledGeo, ledMat);
    led1.position.set(-0.18, 0.05, 0.81);
    const led2 = new THREE.Mesh(ledGeo, ledMat);
    led2.position.set(0.06, 0.05, 0.81);
    puff.add(led1, led2);

    serverClouds.add(puff);
    serverItems.push({ node: puff, basePos, baseScale: s });
  });

  group.add(serverClouds);

  const updateTransition = (enter: number, exit: number, time: number, motion: number) => {
    const presence = THREE.MathUtils.clamp(Math.min(enter, 1 - exit), 0, 1);
    group.visible = presence > 0.005;
    if (!group.visible) return;

    // Luminous P2P ribbon gently fades and breathes in/out
    ribbonMaterial.opacity = 0.82 * presence;
    const ribbonScale = THREE.MathUtils.lerp(0.65, 1, presence);
    ribbonMesh.scale.set(1, ribbonScale, ribbonScale);

    // Staggered organic arrival & departure of every flanking cloud along the slide
    for (let i = 0; i < wallClouds.length; i++) {
      const item = wallClouds[i];
      const localIn = easeSmooth(item.t * 0.36, item.t * 0.36 + 0.64, enter);
      const localOut = easeSmooth(item.t * 0.34, item.t * 0.34 + 0.66, exit);
      const vis = THREE.MathUtils.clamp(localIn * (1 - localOut), 0, 1);

      item.node.visible = vis > 0.005;
      if (!item.node.visible) continue;

      const driftIn = 1 - localIn;
      const driftOut = localOut;
      const floatY = Math.sin(time * 0.85 + i * 0.7) * 0.07 * motion;

      item.node.position.set(
        item.basePos.x + item.side * (driftIn * 3.4 + driftOut * 3.8),
        item.basePos.y - driftIn * 1.65 - driftOut * 1.85 + floatY,
        item.basePos.z - driftIn * 1.8 - driftOut * 1.6,
      );
      item.node.scale.setScalar(Math.max(0.001, item.baseScale * vis));
    }

    // Distant gray "server/cloud" puffs drift smoothly down from the upper sky & back up on exit
    serverItems.forEach((srv, idx) => {
      const srvIn = easeSmooth(idx * 0.1, idx * 0.1 + 0.75, enter);
      const srvOut = easeSmooth(idx * 0.08, idx * 0.08 + 0.75, exit);
      const vis = THREE.MathUtils.clamp(srvIn * (1 - srvOut), 0, 1);

      srv.node.visible = vis > 0.005;
      if (!srv.node.visible) return;

      const floatY = Math.sin(time * 0.65 + idx * 2.1) * 0.12 * motion;
      srv.node.position.set(
        srv.basePos.x + (srvOut - (1 - srvIn)) * 1.4,
        srv.basePos.y + (1 - srvIn) * 3.4 + srvOut * 3.4 + floatY,
        srv.basePos.z,
      );
      srv.node.scale.setScalar(Math.max(0.001, srv.baseScale * vis));
    });
  };

  return {
    group,
    slideCurve,
    ribbonMaterial,
    serverClouds,
    updateTransition,
  };
}

/**
 * Mom Moon's plush lounge cloud for Scenes 4 & 6.
 */
export function createMomLoungeCloud(puffGeometry?: THREE.BufferGeometry): THREE.Group {
  const cloud = createFluffyCloud({
    color: MIMI_PALETTE.cloudLavender,
    emissive: MIMI_PALETTE.bgSurface,
    emissiveIntensity: 0.14,
    scale: 1.9,
    seed: 109,
    puffGeometry,
  });
  cloud.scale.set(2.1, 0.95, 1.35);
  cloud.name = 'MomLoungeCloud';
  return cloud;
}
