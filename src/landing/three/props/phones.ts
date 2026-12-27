import * as THREE from 'three';
import { MIMI_PALETTE, createClayMaterial } from '../materials';

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;

  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  return shape;
}

export interface CameraPhoneRig {
  group: THREE.Group;
  lensRingMaterial: THREE.MeshStandardMaterial;
  lensWorldOffset: THREE.Vector3;
}

/**
 * Lightweight Soft 3D old smartphone acting as the Baby Camera in Scene 2 & transition into Scene 3.
 */
export function createOldCameraPhone(): CameraPhoneRig {
  const group = new THREE.Group();
  group.name = 'OldCameraPhone';

  const bodyShape = createRoundedRectShape(1.18, 2.18, 0.2);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 3,
    curveSegments: 12,
  });
  bodyGeo.center();

  const bodyMat = createClayMaterial({
    color: MIMI_PALETTE.phoneBody,
    emissive: MIMI_PALETTE.bgMid,
    emissiveIntensity: 0.14,
    roughness: 0.62,
    metalness: 0.14,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  group.add(body);

  // Camera lens island on front-facing side (facing the baby & viewer)
  const islandShape = createRoundedRectShape(0.62, 0.62, 0.14);
  const islandGeo = new THREE.ExtrudeGeometry(islandShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  islandGeo.center();
  const island = new THREE.Mesh(
    islandGeo,
    createClayMaterial({
      color: MIMI_PALETTE.phoneBezel,
      roughness: 0.55,
      metalness: 0.18,
    }),
  );
  island.position.set(0, 0.48, 0.12);
  group.add(island);

  // Prominent camera lens ring (camera zooms through this entering Scene 3)
  const lensRingMaterial = createClayMaterial({
    color: MIMI_PALETTE.accentLavender,
    emissive: MIMI_PALETTE.accentLavender,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.25,
  });
  const lensOuter = new THREE.Mesh(
    new THREE.TorusGeometry(0.21, 0.045, 12, 24),
    lensRingMaterial,
  );
  lensOuter.position.set(0, 0.48, 0.17);
  group.add(lensOuter);

  const lensGlass = new THREE.Mesh(
    new THREE.CircleGeometry(0.18, 20),
    createClayMaterial({
      color: 0x0d0924,
      emissive: MIMI_PALETTE.accentLavender,
      emissiveIntensity: 0.28,
      roughness: 0.18,
      metalness: 0.4,
    }),
  );
  lensGlass.position.set(0, 0.48, 0.165);
  group.add(lensGlass);

  // Tiny warm gold status LED beside lens
  const recDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.048, 10, 10),
    new THREE.MeshBasicMaterial({ color: MIMI_PALETTE.accentGold }),
  );
  recDot.position.set(0.36, 0.82, 0.13);
  group.add(recDot);

  // Minimal clay stand propping the phone gently beside the cloud bed
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 0.12, 0.65),
    createClayMaterial({
      color: MIMI_PALETTE.cloudIndigo,
      roughness: 0.85,
    }),
  );
  stand.position.set(0, -1.12, -0.15);
  group.add(stand);

  return {
    group,
    lensRingMaterial,
    lensWorldOffset: new THREE.Vector3(0, 0.48, 0.17),
  };
}

export interface MonitorPhoneRig {
  group: THREE.Group;
  screenMaterial: THREE.MeshStandardMaterial;
  rimMaterial: THREE.MeshStandardMaterial;
  vuBarMaterial: THREE.MeshBasicMaterial;
  updateAlert: (alertIntensity: number, oledAmount: number) => void;
}

/**
 * Lightweight Soft 3D smartphone held on Mom Moon's cloud (Scenes 4 & 5: Modo Monitor).
 */
export function createMonitorPhone(): MonitorPhoneRig {
  const group = new THREE.Group();
  group.name = 'MomMonitorPhone';

  const bodyShape = createRoundedRectShape(1.62, 2.86, 0.26);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.045,
    bevelSegments: 3,
    curveSegments: 14,
  });
  bodyGeo.center();

  const rimMaterial = createClayMaterial({
    color: MIMI_PALETTE.phoneBody,
    emissive: MIMI_PALETTE.accentLavender,
    emissiveIntensity: 0.12,
    roughness: 0.58,
    metalness: 0.12,
  });
  const body = new THREE.Mesh(bodyGeo, rimMaterial);
  group.add(body);

  // Screen surface (recessed slightly so Mimi can nestle right inside the screen frame in Scene 4)
  const screenShape = createRoundedRectShape(1.42, 2.58, 0.18);
  const screenGeo = new THREE.ShapeGeometry(screenShape, 12);
  const screenMaterial = createClayMaterial({
    color: MIMI_PALETTE.bgMid,
    emissive: MIMI_PALETTE.bgSurface,
    emissiveIntensity: 0.55,
    roughness: 0.45,
    metalness: 0.05,
  });
  const screen = new THREE.Mesh(screenGeo, screenMaterial);
  screen.position.set(0, 0, 0.125);
  group.add(screen);

  // Top "P2P Local" status pill inside the monitor UI
  const pill = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.05, 0.48, 4, 8),
    new THREE.MeshBasicMaterial({ color: MIMI_PALETTE.statusCalm }),
  );
  pill.rotation.z = Math.PI / 2;
  pill.position.set(0, 1.05, 0.14);
  group.add(pill);

  // Bottom mini VU Meter arc bar inside the monitor screen
  const vuBarMaterial = new THREE.MeshBasicMaterial({
    color: MIMI_PALETTE.accentGold,
  });
  const vuArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.042, 8, 24, Math.PI),
    vuBarMaterial,
  );
  vuArc.position.set(0, -1.04, 0.14);
  group.add(vuArc);

  const calmRim = new THREE.Color(MIMI_PALETTE.accentLavender);
  const roseAlert = new THREE.Color(MIMI_PALETTE.accentRose);
  const goldCalm = new THREE.Color(MIMI_PALETTE.accentGold);
  const oledScreen = new THREE.Color(MIMI_PALETTE.bgOled);
  const midScreen = new THREE.Color(MIMI_PALETTE.bgSurface);
  const tmp = new THREE.Color();

  return {
    group,
    screenMaterial,
    rimMaterial,
    vuBarMaterial,
    updateAlert(alertIntensity: number, oledAmount: number) {
      const a = THREE.MathUtils.clamp(alertIntensity, 0, 1);
      const o = THREE.MathUtils.clamp(oledAmount, 0, 1);

      // Screen dims to OLED black in Scene 5, lighting up gently coral-rose on noise alert
      tmp.lerpColors(midScreen, oledScreen, o * 0.92);
      screenMaterial.color.copy(tmp);
      screenMaterial.emissive.lerpColors(tmp, roseAlert, a * 0.65);
      screenMaterial.emissiveIntensity = 0.42 * (1 - o * 0.72) + a * 0.75;

      rimMaterial.emissive.lerpColors(calmRim, roseAlert, a);
      rimMaterial.emissiveIntensity = 0.14 + a * 0.85;

      vuBarMaterial.color.lerpColors(goldCalm, roseAlert, a);
    },
  };
}
