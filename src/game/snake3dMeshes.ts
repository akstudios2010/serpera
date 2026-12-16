import * as THREE from 'three';
import { DEFAULT_BACKGROUND_ID, getBackgroundById } from './backgrounds';
import { getSkinById, type SnakeSkin } from './skins';
import {
  buildSmoothSnake3DSpine,
  directionToYaw,
  type Fruit3DType,
  type PowerUp3DKind,
  type Snake3DActor,
  type Snake3DHatStyle,
} from './snake3dEngine';
import type { BackgroundThemeId } from './types';

export interface ArenaEnvironment3D {
  group: THREE.Group;
  themeBaseHex: string;
  update: (timeSec: number) => void;
  dispose: () => void;
}

// ============================================================================
// Module-Scoped Shared Geometries & Materials (Zero GC / Fast Spawn)
// ============================================================================

const SHARED_SPHERE_GEO = new THREE.SphereGeometry(1, 14, 10);
const SHARED_CYLINDER_GEO = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false);
const SHARED_CONE_GEO = new THREE.ConeGeometry(1, 1, 12);
const SHARED_TORUS_GEO = new THREE.TorusGeometry(1, 0.24, 10, 20);
const SHARED_DISC_GEO = new THREE.CircleGeometry(1, 16);
const SHARED_RING_GEO = new THREE.RingGeometry(0.76, 1, 24);
const SHARED_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);
const SHARED_OCTAHEDRON_GEO = new THREE.OctahedronGeometry(1, 0);

// Stylized low-poly rounded snake body capsule-pod (LatheGeometry around Y)
const SHARED_SNAKE_POD_GEO = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0.0, -0.62),
    new THREE.Vector2(0.72, -0.52),
    new THREE.Vector2(0.95, -0.30),
    new THREE.Vector2(1.0, 0.0),
    new THREE.Vector2(0.95, 0.30),
    new THREE.Vector2(0.72, 0.52),
    new THREE.Vector2(0.0, 0.62),
  ],
  14,
);

// Stylized low-poly tapered snake tail tip (LatheGeometry tapering from base -Y to rounded tip +Y)
const SHARED_SNAKE_TAIL_GEO = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0.0, -0.36),
    new THREE.Vector2(0.86, -0.32),
    new THREE.Vector2(0.95, -0.1),
    new THREE.Vector2(0.76, 0.18),
    new THREE.Vector2(0.46, 0.44),
    new THREE.Vector2(0.18, 0.64),
    new THREE.Vector2(0.0, 0.72),
  ],
  14,
);

const SHARED_GEOMETRY_SET = new Set<THREE.BufferGeometry>([
  SHARED_SPHERE_GEO,
  SHARED_CYLINDER_GEO,
  SHARED_CONE_GEO,
  SHARED_TORUS_GEO,
  SHARED_DISC_GEO,
  SHARED_RING_GEO,
  SHARED_BOX_GEO,
  SHARED_OCTAHEDRON_GEO,
  SHARED_SNAKE_POD_GEO,
  SHARED_SNAKE_TAIL_GEO,
]);

const SHARED_CONTACT_SHADOW_MAT = new THREE.MeshBasicMaterial({
  color: 0x05060a,
  transparent: true,
  opacity: 0.38,
  depthWrite: false,
});

const SHARED_EYE_WHITE_MAT = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xe2e8f0,
  emissiveIntensity: 0.24,
  roughness: 0.2,
  metalness: 0.02,
});

const SHARED_PUPIL_MAT = new THREE.MeshStandardMaterial({
  color: 0x090b10,
  roughness: 0.15,
  metalness: 0.1,
});

const SHARED_TONGUE_MAT = new THREE.MeshStandardMaterial({
  color: 0xf43f5e,
  emissive: 0x9f1239,
  emissiveIntensity: 0.3,
  roughness: 0.32,
});

const SHARED_SHIELD_MAT = new THREE.MeshBasicMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.28,
  depthWrite: false,
});

const SHARED_DEATH_RING_MAT = new THREE.MeshBasicMaterial({
  color: 0xef4444,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.85,
  depthWrite: false,
});

const SHARED_FRUIT_MAT_CACHE = new Map<string, THREE.MeshStandardMaterial>();
function getFruitMat(
  key: string,
  colorHex: number,
  roughness = 0.34,
  metalness = 0.05,
): THREE.MeshStandardMaterial {
  let mat = SHARED_FRUIT_MAT_CACHE.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness,
      metalness,
    });
    SHARED_FRUIT_MAT_CACHE.set(key, mat);
  }
  return mat;
}

const SHARED_MATERIAL_SET = new Set<THREE.Material>([
  SHARED_CONTACT_SHADOW_MAT,
  SHARED_EYE_WHITE_MAT,
  SHARED_PUPIL_MAT,
  SHARED_TONGUE_MAT,
  SHARED_SHIELD_MAT,
  SHARED_DEATH_RING_MAT,
]);

function isSharedMaterial(mat: THREE.Material): boolean {
  if (SHARED_MATERIAL_SET.has(mat)) return true;
  for (const cached of SHARED_FRUIT_MAT_CACHE.values()) {
    if (cached === mat) return true;
  }
  return false;
}

export function disposeOwnedResources(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !SHARED_GEOMETRY_SET.has(mesh.geometry)) {
      geometries.add(mesh.geometry);
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (!isSharedMaterial(m)) {
          materials.add(m);
        }
      }
    }
  });

  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

// ============================================================================
// Procedural Tileable Open World Ground Texture (Synced with 2D BackgroundTheme)
// ============================================================================

export function createOpenWorldFloorTexture(
  themeId: BackgroundThemeId,
  gridSize: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const theme = getBackgroundById(themeId);
  const size = 256;
  const cellsPerTile = 4;
  const cellPx = size / cellsPerTile;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Rich dark interior floor blended cleanly from BackgroundTheme colors
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      10,
      size * 0.5,
      size * 0.5,
      size * 0.72,
    );
    grad.addColorStop(0, theme.secondaryColor);
    grad.addColorStop(1, theme.baseColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle tile seam grid lines matching Open World precision aesthetic
    ctx.strokeStyle = theme.boundaryColor;
    ctx.lineWidth = 1;
    for (let i = 0; i <= cellsPerTile; i++) {
      const pos = Math.round(i * cellPx) + 0.5;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(size, pos);
      ctx.stroke();
    }

    // Crisp glowing cell-center dots (identical visual cadence to Open World 2D)
    for (let gy = 0; gy < cellsPerTile; gy++) {
      for (let gx = 0; gx < cellsPerTile; gx++) {
        const cx = (gx + 0.5) * cellPx;
        const cy = (gy + 0.5) * cellPx;
        ctx.fillStyle = theme.gridColor;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
        ctx.fill();

        if ((gx + gy) % 2 === 0) {
          ctx.fillStyle = theme.accentColor;
          ctx.globalAlpha = 0.14;
          ctx.beginPath();
          ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(gridSize / cellsPerTile, gridSize / cellsPerTile);
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds the 3D arena synced directly with Open World mode:
 * - Exact [0..gridSize] x [0..gridSize] playable dimensions
 * - Theme-matched dotted dark interior floor + #090305 outer void
 * - Unmistakable Red Boundary Line (#EF4444 core + halo + #FCA5A5 highlight + beacons)
 */
export function buildOpenWorldArena3D(
  gridSize: number,
  backgroundId: BackgroundThemeId = DEFAULT_BACKGROUND_ID,
  maxAnisotropy = 4,
): ArenaEnvironment3D {
  const group = new THREE.Group();
  const half = gridSize / 2;
  const theme = getBackgroundById(backgroundId);

  // 1. Out-of-bounds crimson-obsidian void backdrop (#090305, matching Open World 2D)
  const voidGeo = new THREE.PlaneGeometry(gridSize + 190, gridSize + 190);
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x090305 });
  const voidFloor = new THREE.Mesh(voidGeo, voidMat);
  voidFloor.rotation.x = -Math.PI / 2;
  voidFloor.position.y = -0.05;
  group.add(voidFloor);

  // 2. Playable Open World floor plane textured cleanly via CanvasTexture
  const floorTex = createOpenWorldFloorTexture(backgroundId, gridSize, maxAnisotropy);
  const floorGeo = new THREE.PlaneGeometry(gridSize, gridSize);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorTex,
    roughness: 0.78,
    metalness: 0.08,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // 3. Red Lethal Arena Boundary Line (#EF4444 + translucent red halo + #FCA5A5 glint)
  const boundaryHaloMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const boundaryCoreMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.35,
    roughness: 0.28,
    metalness: 0.12,
  });
  const boundaryGlintMat = new THREE.MeshBasicMaterial({
    color: 0xfca5a5,
  });

  const haloWidth = 1.15;
  const coreWidth = 0.28;
  const coreHeight = 0.24;
  const glintWidth = 0.09;
  const spanFull = gridSize + coreWidth;

  const sideConfigs: {
    x: number;
    z: number;
    haloW: number;
    haloD: number;
    coreW: number;
    coreD: number;
    glintW: number;
    glintD: number;
  }[] = [
    // North (-Z)
    {
      x: 0,
      z: -half,
      haloW: gridSize + haloWidth,
      haloD: haloWidth,
      coreW: spanFull,
      coreD: coreWidth,
      glintW: spanFull,
      glintD: glintWidth,
    },
    // South (+Z)
    {
      x: 0,
      z: half,
      haloW: gridSize + haloWidth,
      haloD: haloWidth,
      coreW: spanFull,
      coreD: coreWidth,
      glintW: spanFull,
      glintD: glintWidth,
    },
    // West (-X)
    {
      x: -half,
      z: 0,
      haloW: haloWidth,
      haloD: gridSize + haloWidth,
      coreW: coreWidth,
      coreD: spanFull,
      glintW: glintWidth,
      glintD: spanFull,
    },
    // East (+X)
    {
      x: half,
      z: 0,
      haloW: haloWidth,
      haloD: gridSize + haloWidth,
      coreW: coreWidth,
      coreD: spanFull,
      glintW: glintWidth,
      glintD: spanFull,
    },
  ];

  for (const s of sideConfigs) {
    const halo = new THREE.Mesh(SHARED_BOX_GEO, boundaryHaloMat);
    halo.scale.set(s.haloW, 0.02, s.haloD);
    halo.position.set(s.x, 0.015, s.z);
    group.add(halo);

    const rail = new THREE.Mesh(SHARED_BOX_GEO, boundaryCoreMat);
    rail.scale.set(s.coreW, coreHeight, s.coreD);
    rail.position.set(s.x, coreHeight * 0.5, s.z);
    group.add(rail);

    const glint = new THREE.Mesh(SHARED_BOX_GEO, boundaryGlintMat);
    glint.scale.set(s.glintW, 0.035, s.glintD);
    glint.position.set(s.x, coreHeight + 0.015, s.z);
    group.add(glint);
  }

  // Subtle low glowing perimeter marker pylons every 4 cells (1 InstancedMesh draw call)
  const postStep = 4;
  const postPositions: [number, number][] = [];
  for (let p = -half; p <= half; p += postStep) {
    postPositions.push([p, -half], [p, half]);
  }
  for (let p = -half + postStep; p <= half - postStep; p += postStep) {
    postPositions.push([-half, p], [half, p]);
  }
  const postGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.52, 8);
  const postInst = new THREE.InstancedMesh(
    postGeo,
    boundaryCoreMat,
    postPositions.length,
  );
  const dummy = new THREE.Object3D();
  postPositions.forEach(([px, pz], idx) => {
    dummy.position.set(px, 0.26, pz);
    dummy.updateMatrix();
    postInst.setMatrixAt(idx, dummy.matrix);
  });
  postInst.instanceMatrix.needsUpdate = true;
  postInst.computeBoundingSphere();
  group.add(postInst);

  return {
    group,
    themeBaseHex: theme.baseColor,
    update: (timeSec: number) => {
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.1);
      boundaryHaloMat.opacity = 0.22 + pulse * 0.14;
      boundaryCoreMat.emissiveIntensity = 0.9 + pulse * 0.45;
    },
    dispose: () => {
      floorTex.dispose();
      disposeOwnedResources(group);
    },
  };
}

export const buildCastleArena3D = buildOpenWorldArena3D;

// ============================================================================
// Sleek Rounded 3D Fruits & Power-Ups (Shared Geometries & Cached Materials)
// ============================================================================

export function createFruit3DMesh(kind: Fruit3DType): THREE.Group {
  const g = new THREE.Group();

  const shadow = new THREE.Mesh(SHARED_DISC_GEO, SHARED_CONTACT_SHADOW_MAT);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.setScalar(0.32);
  shadow.position.y = 0.015;
  g.add(shadow);

  const body = new THREE.Group();
  body.name = 'fruit-body';

  const stemMat = getFruitMat('stem', 0x6b3e1b, 0.85, 0.02);
  const leafMat = getFruitMat('leaf', 0x22c55e, 0.5, 0.04);

  switch (kind) {
    case 'apple': {
      const redMat = getFruitMat('apple-red', 0xef4444, 0.28, 0.08);
      const orb = new THREE.Mesh(SHARED_SPHERE_GEO, redMat);
      orb.scale.set(0.27, 0.24, 0.27);
      orb.position.y = 0.26;
      const stem = new THREE.Mesh(SHARED_CYLINDER_GEO, stemMat);
      stem.scale.set(0.032, 0.14, 0.032);
      stem.position.y = 0.52;
      const leaf = new THREE.Mesh(SHARED_SPHERE_GEO, leafMat);
      leaf.scale.set(0.11, 0.04, 0.06);
      leaf.position.set(0.09, 0.53, 0);
      leaf.rotation.z = -0.35;
      body.add(orb, stem, leaf);
      break;
    }
    case 'strawberry': {
      const berryMat = getFruitMat('berry-red', 0xe11d48, 0.34, 0.05);
      const berry = new THREE.Mesh(SHARED_CONE_GEO, berryMat);
      berry.rotation.x = Math.PI;
      berry.scale.set(0.24, 0.38, 0.24);
      berry.position.y = 0.28;
      const crown = new THREE.Mesh(SHARED_SPHERE_GEO, leafMat);
      crown.scale.set(0.2, 0.07, 0.2);
      crown.position.y = 0.47;
      body.add(berry, crown);
      break;
    }
    case 'orange': {
      const orangeMat = getFruitMat('orange', 0xf97316, 0.38, 0.04);
      const orb = new THREE.Mesh(SHARED_SPHERE_GEO, orangeMat);
      orb.scale.set(0.26, 0.25, 0.26);
      orb.position.y = 0.26;
      const leaf = new THREE.Mesh(SHARED_SPHERE_GEO, leafMat);
      leaf.scale.set(0.1, 0.04, 0.06);
      leaf.position.set(0.08, 0.52, 0);
      leaf.rotation.z = -0.3;
      body.add(orb, leaf);
      break;
    }
    case 'banana': {
      const yellowMat = getFruitMat('banana', 0xfacc15, 0.35, 0.05);
      const mid = new THREE.Mesh(SHARED_SPHERE_GEO, yellowMat);
      mid.scale.set(0.26, 0.11, 0.11);
      mid.position.y = 0.24;
      const left = new THREE.Mesh(SHARED_SPHERE_GEO, yellowMat);
      left.scale.set(0.14, 0.09, 0.09);
      left.position.set(-0.19, 0.3, 0);
      left.rotation.z = -0.55;
      const right = new THREE.Mesh(SHARED_SPHERE_GEO, yellowMat);
      right.scale.set(0.14, 0.09, 0.09);
      right.position.set(0.19, 0.3, 0);
      right.rotation.z = 0.55;
      const tip = new THREE.Mesh(SHARED_SPHERE_GEO, stemMat);
      tip.scale.setScalar(0.055);
      tip.position.set(0.29, 0.37, 0);
      body.add(mid, left, right, tip);
      break;
    }
    case 'watermelon': {
      const rind = getFruitMat('melon-rind', 0x16a34a, 0.5, 0.04);
      const flesh = getFruitMat('melon-flesh', 0xf43f5e, 0.35, 0.04);
      const shell = new THREE.Mesh(SHARED_CYLINDER_GEO, rind);
      shell.scale.set(0.28, 0.1, 0.2);
      shell.position.y = 0.16;
      const wedge = new THREE.Mesh(SHARED_CONE_GEO, flesh);
      wedge.scale.set(0.24, 0.32, 0.18);
      wedge.position.y = 0.34;
      body.add(shell, wedge);
      break;
    }
    case 'grapes': {
      const grapeMat = getFruitMat('grape', 0x9333ea, 0.28, 0.08);
      const offsets: [number, number, number][] = [
        [0, 0.17, 0],
        [-0.09, 0.28, 0.07],
        [0.09, 0.28, 0.07],
        [0, 0.28, -0.09],
        [-0.08, 0.4, -0.04],
        [0.08, 0.4, 0.05],
      ];
      for (const [ox, oy, oz] of offsets) {
        const orb = new THREE.Mesh(SHARED_SPHERE_GEO, grapeMat);
        orb.scale.setScalar(0.1);
        orb.position.set(ox, oy, oz);
        body.add(orb);
      }
      const twig = new THREE.Mesh(SHARED_CYLINDER_GEO, stemMat);
      twig.scale.set(0.03, 0.12, 0.03);
      twig.position.y = 0.51;
      body.add(twig);
      break;
    }
    case 'pineapple': {
      const goldMat = getFruitMat('pine-gold', 0xeab308, 0.44, 0.06);
      const pine = new THREE.Mesh(SHARED_SPHERE_GEO, goldMat);
      pine.scale.set(0.21, 0.26, 0.21);
      pine.position.y = 0.27;
      const crown = new THREE.Mesh(SHARED_CONE_GEO, leafMat);
      crown.scale.set(0.16, 0.24, 0.16);
      crown.position.y = 0.58;
      body.add(pine, crown);
      break;
    }
    case 'cherry': {
      const cherryMat = getFruitMat('cherry-red', 0xdc2626, 0.24, 0.1);
      const c1 = new THREE.Mesh(SHARED_SPHERE_GEO, cherryMat);
      c1.scale.setScalar(0.125);
      c1.position.set(-0.12, 0.18, 0.04);
      const c2 = new THREE.Mesh(SHARED_SPHERE_GEO, cherryMat);
      c2.scale.setScalar(0.125);
      c2.position.set(0.12, 0.18, -0.04);
      const s1 = new THREE.Mesh(SHARED_CYLINDER_GEO, leafMat);
      s1.scale.set(0.022, 0.26, 0.022);
      s1.position.set(-0.06, 0.34, 0.02);
      s1.rotation.z = -0.35;
      const s2 = new THREE.Mesh(SHARED_CYLINDER_GEO, leafMat);
      s2.scale.set(0.022, 0.26, 0.022);
      s2.position.set(0.06, 0.34, -0.02);
      s2.rotation.z = 0.35;
      body.add(c1, c2, s1, s2);
      break;
    }
  }

  g.add(body);
  return g;
}

export function createPowerUp3DMesh(kind: PowerUp3DKind): THREE.Group {
  const g = new THREE.Group();
  const ringColor =
    kind === 'magnet'
      ? 0xf43f5e
      : kind === 'shield'
        ? 0x38bdf8
        : kind === 'speed'
          ? 0xc026d3
          : 0xfacc15;

  const ring = new THREE.Mesh(
    SHARED_RING_GEO,
    new THREE.MeshBasicMaterial({
      color: ringColor,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.scale.setScalar(0.5);
  ring.position.y = 0.025;
  g.add(ring);

  const iconGroup = new THREE.Group();
  iconGroup.name = 'powerup-icon';

  if (kind === 'magnet') {
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.75,
    });
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0x64748b,
      emissiveIntensity: 0.4,
    });
    const arc = new THREE.Mesh(SHARED_TORUS_GEO, redMat);
    arc.scale.setScalar(0.22);
    arc.position.y = 0.46;
    const tipL = new THREE.Mesh(SHARED_SPHERE_GEO, tipMat);
    tipL.scale.setScalar(0.09);
    tipL.position.set(-0.22, 0.64, 0);
    const tipR = new THREE.Mesh(SHARED_SPHERE_GEO, tipMat);
    tipR.scale.setScalar(0.09);
    tipR.position.set(0.22, 0.64, 0);
    iconGroup.add(arc, tipL, tipR);
  } else if (kind === 'shield') {
    const cyanMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.65,
    });
    const disc = new THREE.Mesh(SHARED_CYLINDER_GEO, cyanMat);
    disc.rotation.x = Math.PI / 2;
    disc.scale.set(0.26, 0.1, 0.3);
    disc.position.y = 0.46;
    const core = new THREE.Mesh(SHARED_SPHERE_GEO, coreMat);
    core.scale.setScalar(0.13);
    core.position.y = 0.46;
    iconGroup.add(disc, core);
  } else if (kind === 'speed') {
    const boltMat = new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xc026d3,
      emissiveIntensity: 1.0,
    });
    const topCone = new THREE.Mesh(SHARED_CONE_GEO, boltMat);
    topCone.scale.set(0.14, 0.32, 0.14);
    topCone.position.set(0.05, 0.56, 0);
    topCone.rotation.z = -0.45;
    const botCone = new THREE.Mesh(SHARED_CONE_GEO, boltMat);
    botCone.scale.set(0.14, 0.32, 0.14);
    botCone.position.set(-0.05, 0.34, 0);
    botCone.rotation.z = Math.PI - 0.45;
    iconGroup.add(topCone, botCone);
  } else {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.95,
      metalness: 0.42,
      roughness: 0.25,
    });
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xffffff,
      emissiveIntensity: 0.7,
    });
    const band = new THREE.Mesh(SHARED_TORUS_GEO, goldMat);
    band.rotation.x = Math.PI / 2;
    band.scale.setScalar(0.26);
    band.position.y = 0.4;
    for (let a = 0; a < 4; a++) {
      const ang = (a * Math.PI) / 2;
      const spike = new THREE.Mesh(SHARED_CONE_GEO, goldMat);
      spike.scale.set(0.08, 0.22, 0.08);
      spike.position.set(Math.cos(ang) * 0.24, 0.54, Math.sin(ang) * 0.24);
      iconGroup.add(spike);
    }
    const gem = new THREE.Mesh(SHARED_SPHERE_GEO, gemMat);
    gem.scale.setScalar(0.1);
    gem.position.y = 0.46;
    iconGroup.add(band, gem);
  }

  g.add(iconGroup);
  return g;
}

const SHARED_MYSTERY_TEX_CACHE = new Map<string, THREE.CanvasTexture>();

function getMysteryQuestionTexture(
  tier: 'normal' | 'epic' | 'premium',
): THREE.CanvasTexture {
  const existing = SHARED_MYSTERY_TEX_CACHE.get(tier);
  if (existing) return existing;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg =
      tier === 'premium' ? '#1e3a8a' : tier === 'epic' ? '#4c1d95' : '#0f172a';
    const border =
      tier === 'premium' ? '#facc15' : tier === 'epic' ? '#e879f9' : '#38bdf8';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = border;
    ctx.lineWidth = 10;
    ctx.strokeRect(7, 7, size - 14, size - 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 78px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', size / 2, size / 2 + 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  SHARED_MYSTERY_TEX_CACHE.set(tier, tex);
  return tex;
}

export function createWorldCollectible3DMesh(
  entityKind: 'chest' | 'mystery-box',
  tier: 'normal' | 'epic' | 'premium',
): THREE.Group {
  const g = new THREE.Group();

  const trimHex =
    tier === 'premium'
      ? 0xfacc15
      : tier === 'epic'
        ? entityKind === 'chest'
          ? 0xfde047
          : 0xe879f9
        : entityKind === 'chest'
          ? 0xf59e0b
          : 0x38bdf8;
  const bodyHex =
    entityKind === 'chest'
      ? tier === 'premium'
        ? 0x9a3412
        : tier === 'epic'
          ? 0x5b21b6
          : 0x78350f
      : tier === 'premium'
        ? 0x1e3a8a
        : tier === 'epic'
          ? 0x4c1d95
          : 0x0f172a;

  const shadow = new THREE.Mesh(SHARED_DISC_GEO, SHARED_CONTACT_SHADOW_MAT);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.setScalar(0.5);
  shadow.position.y = 0.015;
  g.add(shadow);

  const beamGeo = SHARED_CYLINDER_GEO;
  const beamMat = new THREE.MeshBasicMaterial({
    color: trimHex,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.scale.set(0.38, 3.6, 0.38);
  beam.position.y = 1.85;
  g.add(beam);

  const ring = new THREE.Mesh(
    SHARED_RING_GEO,
    new THREE.MeshBasicMaterial({
      color: trimHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.scale.setScalar(0.72);
  ring.position.y = 0.025;
  g.add(ring);

  const body = new THREE.Group();
  body.name = 'collectible-body';
  body.scale.setScalar(1.26);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyHex,
    roughness: 0.34,
    metalness: 0.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    emissive: trimHex,
    emissiveIntensity: 0.52,
    roughness: 0.24,
    metalness: 0.48,
  });

  if (entityKind === 'chest') {
    const base = new THREE.Mesh(SHARED_BOX_GEO, bodyMat);
    base.scale.set(0.74, 0.36, 0.52);
    base.position.y = 0.26;
    const lid = new THREE.Mesh(SHARED_CYLINDER_GEO, bodyMat);
    lid.rotation.z = Math.PI / 2;
    lid.scale.set(0.27, 0.76, 0.27);
    lid.position.y = 0.46;
    const goldSeam = new THREE.Mesh(SHARED_BOX_GEO, trimMat);
    goldSeam.scale.set(0.76, 0.06, 0.54);
    goldSeam.position.y = 0.43;
    const band1 = new THREE.Mesh(SHARED_BOX_GEO, trimMat);
    band1.scale.set(0.09, 0.52, 0.56);
    band1.position.set(-0.2, 0.36, 0);
    const band2 = new THREE.Mesh(SHARED_BOX_GEO, trimMat);
    band2.scale.set(0.09, 0.52, 0.56);
    band2.position.set(0.2, 0.36, 0);
    const lockPlate = new THREE.Mesh(SHARED_BOX_GEO, trimMat);
    lockPlate.scale.set(0.16, 0.2, 0.06);
    lockPlate.position.set(0, 0.39, 0.27);
    body.add(base, lid, goldSeam, band1, band2, lockPlate);
  } else {
    const qTex = getMysteryQuestionTexture(tier);
    const faceMat = new THREE.MeshStandardMaterial({
      map: qTex,
      roughness: 0.28,
      metalness: 0.2,
      emissive: trimHex,
      emissiveIntensity: 0.2,
    });
    const cube = new THREE.Mesh(SHARED_BOX_GEO, faceMat);
    cube.scale.setScalar(0.56);
    cube.position.y = 0.42;
    const halo = new THREE.Mesh(SHARED_TORUS_GEO, trimMat);
    halo.rotation.x = Math.PI / 2;
    halo.scale.setScalar(0.42);
    halo.position.y = 0.42;
    const crest = new THREE.Mesh(SHARED_OCTAHEDRON_GEO, trimMat);
    crest.scale.setScalar(0.14);
    crest.position.y = 0.84;
    body.add(cube, halo, crest);
  }

  g.add(body);
  return g;
}

// ============================================================================
// 2D-Faithful 3D Snake Models (24 Patterns · 11 Head Styles · 5 Tail Styles)
// ============================================================================

const SNAKE_BODY_RADIUS = 0.22;
const SNAKE_HEAD_RADIUS = 0.285;
const SNAKE_CENTER_Y = 0.21;
const SNAKE_TUBE_MAX_RINGS = 320;
const SNAKE_TUBE_RADIAL = 18;
const SNAKE_TUBE_RING_VERTS = SNAKE_TUBE_RADIAL + 1;
const SNAKE_TUBE_MAX_VERTS = SNAKE_TUBE_MAX_RINGS * SNAKE_TUBE_RING_VERTS;

const TUBE_COS = new Float32Array(SNAKE_TUBE_RING_VERTS);
const TUBE_SIN = new Float32Array(SNAKE_TUBE_RING_VERTS);
for (let j = 0; j < SNAKE_TUBE_RING_VERTS; j++) {
  const theta = (j / SNAKE_TUBE_RADIAL) * Math.PI * 2;
  TUBE_COS[j] = Math.cos(theta);
  TUBE_SIN[j] = Math.sin(theta);
}

/**
 * Generates outward-facing counter-clockwise triangle indices for the swept oval
 * snake tube (`(b - a) x (c - a)` aligns with +Right x +T = +Up on dorsal top).
 */
export function createSnakeTubeIndices(
  maxRings = SNAKE_TUBE_MAX_RINGS,
  radialSegments = SNAKE_TUBE_RADIAL,
): Uint16Array {
  const ringVerts = radialSegments + 1;
  const idx = new Uint16Array((maxRings - 1) * radialSegments * 6);
  let ptr = 0;
  for (let i = 0; i < maxRings - 1; i++) {
    const rowA = i * ringVerts;
    const rowB = (i + 1) * ringVerts;
    for (let j = 0; j < radialSegments; j++) {
      const a = rowA + j;
      const b = rowA + j + 1;
      const c = rowB + j;
      const d = rowB + j + 1;
      idx[ptr++] = a;
      idx[ptr++] = b;
      idx[ptr++] = c;
      idx[ptr++] = b;
      idx[ptr++] = d;
      idx[ptr++] = c;
    }
  }
  return idx;
}

const SHARED_TUBE_INDICES = createSnakeTubeIndices();

function createContinuousSnakeTubeGeo(): {
  geometry: THREE.BufferGeometry;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  posAttr: THREE.BufferAttribute;
  normAttr: THREE.BufferAttribute;
  uvAttr: THREE.BufferAttribute;
} {
  const positions = new Float32Array(SNAKE_TUBE_MAX_VERTS * 3);
  const normals = new Float32Array(SNAKE_TUBE_MAX_VERTS * 3);
  const uvs = new Float32Array(SNAKE_TUBE_MAX_VERTS * 2);

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const normAttr = new THREE.BufferAttribute(normals, 3);
  normAttr.setUsage(THREE.DynamicDrawUsage);
  const uvAttr = new THREE.BufferAttribute(uvs, 2);
  uvAttr.setUsage(THREE.DynamicDrawUsage);

  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('normal', normAttr);
  geometry.setAttribute('uv', uvAttr);
  geometry.setIndex(new THREE.BufferAttribute(SHARED_TUBE_INDICES, 1));
  geometry.setDrawRange(0, 0);

  return { geometry, positions, normals, uvs, posAttr, normAttr, uvAttr };
}

function createSnakeTailTipGeo(): THREE.BufferGeometry {
  const profile = [
    new THREE.Vector2(0.0, -0.34),
    new THREE.Vector2(0.94, -0.32),
    new THREE.Vector2(0.96, -0.08),
    new THREE.Vector2(0.74, 0.2),
    new THREE.Vector2(0.42, 0.46),
    new THREE.Vector2(0.14, 0.64),
    new THREE.Vector2(0.0, 0.72),
  ];
  return new THREE.LatheGeometry(profile, 16, Math.PI, Math.PI * 2);
}

function createExtrudedDiamondHeadGeo(): THREE.BufferGeometry {
  // Matches 2D diamond vertices in drawStyledHead: forward (+Z), sides (+-X), rear (-Z)
  // Shape lies in X-Y; rotated -PI/2 around X puts +Y -> -Z, so draw rear at +Y and snout at -Y
  const s = new THREE.Shape();
  s.moveTo(0, -1.24); // forward snout (+Z after -PI/2 X rot)
  s.lineTo(0.98, 0);
  s.lineTo(0, 0.96); // rear neck (-Z after -PI/2 X rot)
  s.lineTo(-0.98, 0);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    steps: 1,
    depth: 0.42,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

function createExtrudedPixelHeadGeo(): THREE.BufferGeometry {
  const w = 1.65;
  const h = 1.7;
  const r = 0.26;
  const x = -w / 2;
  const y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);

  const geo = new THREE.ExtrudeGeometry(s, {
    steps: 1,
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

function createShieldChevronGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.92);
  s.lineTo(0.84, 0.08);
  s.lineTo(0.46, 0.78);
  s.lineTo(-0.46, 0.78);
  s.lineTo(-0.84, 0.08);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    steps: 1,
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.center();
  return geo;
}

const SHARED_SMOOTH_TAIL_GEO = createSnakeTailTipGeo();
const SHARED_DIAMOND_HEAD_GEO = createExtrudedDiamondHeadGeo();
const SHARED_PIXEL_HEAD_GEO = createExtrudedPixelHeadGeo();
const SHARED_SHIELD_CHEVRON_GEO = createShieldChevronGeo();
const SHARED_HALF_TORUS_GEO = new THREE.TorusGeometry(1, 0.24, 10, 18, Math.PI * 1.15);

for (const g of [
  SHARED_SMOOTH_TAIL_GEO,
  SHARED_DIAMOND_HEAD_GEO,
  SHARED_PIXEL_HEAD_GEO,
  SHARED_SHIELD_CHEVRON_GEO,
  SHARED_HALF_TORUS_GEO,
]) {
  SHARED_GEOMETRY_SET.add(g);
}

interface SnakePatternTextures {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture | null;
}

const SHARED_SNAKE_TEXTURE_CACHE = new Map<string, SnakePatternTextures>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [120, 180, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function lerpHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const clamp = Math.max(0, Math.min(1, t));
  const r = Math.round(ar + (br - ar) * clamp);
  const g = Math.round(ag + (bg - ag) * clamp);
  const bl = Math.round(ab + (bb - ab) * clamp);
  return `rgb(${r},${g},${bl})`;
}

function hasEmissivePattern(skin: SnakeSkin): boolean {
  return (
    skin.patternType === 'neon' ||
    skin.patternType === 'circuit' ||
    skin.patternType === 'holographic' ||
    skin.patternType === 'galaxy' ||
    skin.patternType === 'flame' ||
    skin.patternType === 'magnetic-flux' ||
    skin.patternType === 'aegis-hex' ||
    skin.patternType === 'triple-harvest' ||
    skin.patternType === 'crystal' ||
    skin.patternType === 'glitch'
  );
}

function getSnakePatternTextures(skin: SnakeSkin): SnakePatternTextures {
  const cached = SHARED_SNAKE_TEXTURE_CACHE.get(skin.id);
  if (cached) return cached;

  const size = 256;
  const cells = 6; // 6 repeatable segments vertically
  const cellH = size / cells;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const needsGlow = hasEmissivePattern(skin);
  const glowCanvas = needsGlow ? document.createElement('canvas') : null;
  if (glowCanvas) {
    glowCanvas.width = size;
    glowCanvas.height = size;
  }
  const glowCtx = glowCanvas?.getContext('2d') ?? null;

  if (ctx) {
    // 1. Base fill matching 2D snake body + flank outline trim
    // UV mapping reminder (phiStart = PI):
    //   x = 128 (u = 0.5) => dorsal TOP center
    //   x = 64  (u = 0.25) & x = 192 (u = 0.75) => left & right lateral flanks (2D outline edge!)
    //   x = 0..56 / 200..256 => ventral belly
    ctx.fillStyle = skin.primaryColor;
    ctx.fillRect(0, 0, size, size);

    if (glowCtx) {
      glowCtx.fillStyle = '#000000';
      glowCtx.fillRect(0, 0, size, size);
    }

    const p = skin.patternType;

    // 2. Pattern fill across dorsal top & upper flanks (seamless along Y in 6 cells)
    if (p === 'solid') {
      ctx.fillStyle = skin.secondaryColor;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = skin.primaryColor;
      ctx.fillRect(72, 0, 112, size);
    } else if (p === 'two-tone') {
      ctx.fillStyle = skin.primaryColor;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = skin.secondaryColor;
      ctx.fillRect(92, 0, 72, size);
    } else if (p === 'neon') {
      ctx.fillStyle = skin.secondaryColor;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = skin.primaryColor;
      ctx.fillRect(74, 0, 108, size);
      // Crisp neon dorsal center filament matching renderer.ts:828
      ctx.fillStyle = skin.accentColor;
      ctx.fillRect(118, 0, 20, size);
      if (glowCtx) {
        glowCtx.fillStyle = skin.accentColor;
        glowCtx.fillRect(114, 0, 28, size);
      }
    } else if (p === 'striped') {
      for (let i = 0; i < cells; i++) {
        ctx.fillStyle = i % 2 === 0 ? skin.primaryColor : skin.secondaryColor;
        ctx.fillRect(0, i * cellH, size, cellH + 1);
      }
    } else if (p === 'alternating') {
      for (let i = 0; i < cells; i++) {
        ctx.fillStyle = i % 2 === 0 ? skin.primaryColor : skin.secondaryColor;
        ctx.fillRect(0, i * cellH, size, cellH + 1);
        ctx.fillStyle = skin.accentColor;
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.arc(128, (i + 0.5) * cellH, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    } else if (p === 'checker') {
      const colW = 32;
      for (let i = 0; i < cells; i++) {
        for (let col = 0; col < size / colW; col++) {
          ctx.fillStyle =
            (i + col) % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
          ctx.fillRect(col * colW, i * cellH, colW + 1, cellH + 1);
        }
      }
    } else if (p === 'dotted') {
      ctx.fillStyle = skin.primaryColor;
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < cells; i++) {
        if (i % 2 === 0) {
          const cy = (i + 0.5) * cellH;
          ctx.fillStyle = skin.secondaryColor;
          ctx.beginPath();
          ctx.arc(128, cy, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = skin.accentColor;
          ctx.beginPath();
          ctx.arc(128, cy, 7.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (p === 'gradient' || p === 'color-shifting') {
      for (let y = 0; y < size; y++) {
        const wave = 0.5 + 0.5 * Math.sin((y / size) * Math.PI * 2);
        ctx.fillStyle = lerpHex(skin.primaryColor, skin.secondaryColor, wave);
        ctx.fillRect(0, y, size, 1);
      }
      ctx.fillStyle = skin.accentColor;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(112, 0, 32, size);
      ctx.globalAlpha = 1;
    } else if (p === 'geometric') {
      ctx.fillStyle = skin.primaryColor;
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < cells; i++) {
        if (i % 2 === 0) {
          const cy = (i + 0.5) * cellH;
          ctx.fillStyle = skin.secondaryColor;
          ctx.beginPath();
          ctx.moveTo(128, cy - 18);
          ctx.lineTo(156, cy);
          ctx.lineTo(128, cy + 18);
          ctx.lineTo(100, cy);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = skin.accentColor;
          ctx.beginPath();
          ctx.arc(128, cy, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (p === 'pixel') {
      for (let i = 0; i < cells; i++) {
        const y0 = i * cellH;
        ctx.fillStyle = i % 3 === 0 ? skin.secondaryColor : skin.primaryColor;
        ctx.fillRect(0, y0, size, cellH + 1);
        ctx.fillStyle = skin.outlineColor;
        ctx.fillRect(66, y0 + cellH - 3, 124, 3);
        ctx.fillStyle = skin.accentColor;
        ctx.globalAlpha = 0.5;
        ctx.fillRect(92, y0 + 6, 48, 8);
        ctx.globalAlpha = 1;
      }
    } else if (p === 'rainbow' || p === 'holographic') {
      const sat = p === 'holographic' ? 88 : 94;
      const lit = p === 'holographic' ? 66 : 56;
      for (let i = 0; i < cells * 2; i++) {
        const hue = Math.round((i / (cells * 2)) * 360);
        ctx.fillStyle = `hsl(${hue}, ${sat}%, ${lit}%)`;
        ctx.fillRect(0, i * (cellH / 2), size, cellH / 2 + 1);
      }
      if (p === 'holographic') {
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.fillRect(108, 0, 40, size);
        if (glowCtx) {
          glowCtx.fillStyle = skin.accentColor;
          glowCtx.fillRect(96, 0, 64, size);
        }
      }
    } else if (p === 'metallic') {
      for (let i = 0; i < cells; i++) {
        ctx.fillStyle = i % 2 === 0 ? skin.primaryColor : skin.secondaryColor;
        ctx.fillRect(0, i * cellH, size, cellH + 1);
      }
      const sheen = ctx.createLinearGradient(76, 0, 180, 0);
      sheen.addColorStop(0, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, skin.accentColor);
      sheen.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = sheen;
      ctx.fillRect(76, 0, 104, size);
      ctx.globalAlpha = 1;
    } else if (p === 'color-block') {
      const palette = [skin.primaryColor, skin.secondaryColor, skin.accentColor];
      for (let i = 0; i < cells; i++) {
        ctx.fillStyle = palette[Math.floor(i / 2) % 3];
        ctx.fillRect(0, i * cellH, size, cellH + 1);
      }
    } else if (p === 'circuit') {
      ctx.fillStyle = skin.secondaryColor;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = skin.primaryColor;
      ctx.fillRect(68, 0, 120, size);
      ctx.strokeStyle = skin.accentColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(128, 0);
      ctx.lineTo(128, size);
      ctx.stroke();
      for (let i = 0; i < cells; i++) {
        const cy = (i + 0.5) * cellH;
        const dir = i % 2 === 0 ? -1 : 1;
        ctx.strokeStyle = skin.accentColor;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(128, cy);
        ctx.lineTo(128 + dir * 32, cy);
        ctx.stroke();
        ctx.fillStyle = skin.secondaryColor;
        ctx.beginPath();
        ctx.arc(128 + dir * 32, cy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = skin.accentColor;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        if (glowCtx) {
          glowCtx.strokeStyle = skin.accentColor;
          glowCtx.lineWidth = 5;
          glowCtx.beginPath();
          glowCtx.moveTo(128, cy);
          glowCtx.lineTo(128 + dir * 32, cy);
          glowCtx.stroke();
        }
      }
      if (glowCtx) {
        glowCtx.fillStyle = skin.accentColor;
        glowCtx.fillRect(125, 0, 6, size);
      }
    } else if (p === 'scales') {
      ctx.fillStyle = skin.primaryColor;
      ctx.fillRect(0, 0, size, size);
      for (let i = -1; i <= cells; i++) {
        const cy = (i + 0.5) * cellH;
        for (const ox of [94, 128, 162]) {
          ctx.fillStyle = i % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
          ctx.beginPath();
          ctx.arc(ox, cy, 20, 0, Math.PI, false);
          ctx.fill();
          ctx.strokeStyle = skin.accentColor;
          ctx.globalAlpha = 0.72;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(ox, cy - 2, 18, 0.15, Math.PI - 0.15, false);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    } else if (p === 'glitch') {
      ctx.fillStyle = skin.primaryColor;
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < cells; i++) {
        const y0 = i * cellH;
        const shift = ((i * 37) % 24) - 12;
        ctx.fillStyle = skin.secondaryColor;
        ctx.fillRect(80 + shift, y0 + 5, 92, 12);
        ctx.fillStyle = skin.accentColor;
        ctx.fillRect(96 - shift, y0 + 22, 68, 9);
        if (glowCtx) {
          glowCtx.fillStyle = skin.accentColor;
          glowCtx.fillRect(96 - shift, y0 + 22, 68, 9);
        }
      }
    } else if (p === 'galaxy') {
      for (let i = 0; i < cells; i++) {
        const t = 0.5 + 0.5 * Math.sin(i * 1.1);
        ctx.fillStyle = lerpHex(skin.primaryColor, skin.secondaryColor, t);
        ctx.fillRect(0, i * cellH, size, cellH + 1);
        const cy = (i + 0.5) * cellH;
        if (i % 2 === 0) {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(108 + (i % 3) * 18, cy - 6, 4.5, 0, Math.PI * 2);
          ctx.fill();
          if (glowCtx) {
            glowCtx.fillStyle = '#FFFFFF';
            glowCtx.beginPath();
            glowCtx.arc(108 + (i % 3) * 18, cy - 6, 5, 0, Math.PI * 2);
            glowCtx.fill();
          }
        }
        ctx.fillStyle = skin.accentColor;
        ctx.beginPath();
        ctx.arc(146 - (i % 2) * 28, cy + 7, 5.5, 0, Math.PI * 2);
        ctx.fill();
        if (glowCtx) {
          glowCtx.fillStyle = skin.accentColor;
          glowCtx.beginPath();
          glowCtx.arc(146 - (i % 2) * 28, cy + 7, 6, 0, Math.PI * 2);
          glowCtx.fill();
        }
      }
    } else if (p === 'flame') {
      for (let i = 0; i < cells; i++) {
        const cy = (i + 0.5) * cellH;
        ctx.fillStyle = lerpHex(skin.secondaryColor, skin.primaryColor, i % 2 === 0 ? 0.85 : 0.4);
        ctx.fillRect(0, i * cellH, size, cellH + 1);
        ctx.fillStyle = skin.accentColor;
        ctx.beginPath();
        ctx.arc(128, cy, 15, 0, Math.PI * 2);
        ctx.fill();
        if (glowCtx) {
          glowCtx.fillStyle = skin.accentColor;
          glowCtx.beginPath();
          glowCtx.arc(128, cy, 15, 0, Math.PI * 2);
          glowCtx.fill();
        }
      }
    } else if (p === 'crystal') {
      ctx.fillStyle = skin.primaryColor;
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < cells; i++) {
        const cy = (i + 0.5) * cellH;
        const r = 18;
        ctx.fillStyle = i % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = 128 + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = skin.accentColor;
        ctx.lineWidth = 3;
        ctx.stroke();
        if (glowCtx) {
          glowCtx.strokeStyle = skin.accentColor;
          glowCtx.lineWidth = 3;
          glowCtx.stroke();
        }
      }
    } else if (p === 'magnetic-flux') {
      for (let i = 0; i < cells; i++) {
        const cy = (i + 0.5) * cellH;
        ctx.fillStyle = i % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
        ctx.fillRect(0, i * cellH, size, cellH + 1);
        const arcColor = i % 2 === 0 ? skin.accentColor : '#F472B6';
        ctx.strokeStyle = arcColor;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(128, cy, 17, -Math.PI * 0.65, Math.PI * 0.65);
        ctx.stroke();
        if (glowCtx) {
          glowCtx.strokeStyle = arcColor;
          glowCtx.lineWidth = 5;
          glowCtx.beginPath();
          glowCtx.arc(128, cy, 17, -Math.PI * 0.65, Math.PI * 0.65);
          glowCtx.stroke();
        }
      }
    } else if (p === 'aegis-hex') {
      for (let i = 0; i < cells; i++) {
        const cy = (i + 0.5) * cellH;
        ctx.fillStyle = i % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
        ctx.fillRect(0, i * cellH, size, cellH + 1);
        const r = 18;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + Math.PI / 6;
          const px = 128 + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = i % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
        ctx.fill();
        ctx.strokeStyle = skin.accentColor;
        ctx.lineWidth = 3;
        ctx.stroke();
        if (i % 2 === 0) {
          ctx.fillStyle = '#FDE047';
          ctx.beginPath();
          ctx.arc(128, cy, 6, 0, Math.PI * 2);
          ctx.fill();
          if (glowCtx) {
            glowCtx.fillStyle = '#FDE047';
            glowCtx.beginPath();
            glowCtx.arc(128, cy, 6.5, 0, Math.PI * 2);
            glowCtx.fill();
          }
        }
      }
    } else if (p === 'triple-harvest') {
      const gems = ['#34D399', '#FB7185', '#FACC15'];
      for (let i = 0; i < cells; i++) {
        const cy = (i + 0.5) * cellH;
        ctx.fillStyle = i % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
        ctx.fillRect(0, i * cellH, size, cellH + 1);
        const gemColor = gems[i % 3];
        ctx.fillStyle = gemColor;
        ctx.beginPath();
        ctx.moveTo(128, cy - 14);
        ctx.lineTo(148, cy);
        ctx.lineTo(128, cy + 14);
        ctx.lineTo(108, cy);
        ctx.closePath();
        ctx.fill();
        if (glowCtx) {
          glowCtx.fillStyle = gemColor;
          glowCtx.beginPath();
          glowCtx.moveTo(128, cy - 14);
          glowCtx.lineTo(148, cy);
          glowCtx.lineTo(128, cy + 14);
          glowCtx.lineTo(108, cy);
          glowCtx.closePath();
          glowCtx.fill();
        }
      }
    }

    // 3. Crisp lateral 2D-matched outlineColor borders along left & right flanks!
    ctx.fillStyle = skin.outlineColor;
    ctx.fillRect(52, 0, 16, size);
    ctx.fillRect(188, 0, 16, size);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  map.needsUpdate = true;

  let emissiveMap: THREE.CanvasTexture | null = null;
  if (glowCanvas) {
    emissiveMap = new THREE.CanvasTexture(glowCanvas);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    emissiveMap.wrapS = THREE.RepeatWrapping;
    emissiveMap.wrapT = THREE.RepeatWrapping;
    emissiveMap.anisotropy = 4;
    emissiveMap.needsUpdate = true;
  }

  const entry: SnakePatternTextures = { map, emissiveMap };
  SHARED_SNAKE_TEXTURE_CACHE.set(skin.id, entry);
  return entry;
}

const _dirVec = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _rightVec = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();
const _quat = new THREE.Quaternion();

function setUprightSpineQuaternion(tx: number, tz: number): void {
  _dirVec.set(tx, 0, tz);
  if (_dirVec.lengthSq() < 1e-6) {
    _dirVec.set(1, 0, 0);
  } else {
    _dirVec.normalize();
  }
  // Right = Forward (tx, 0, tz) x WorldUp (0, 1, 0) = (-tz, 0, tx)
  // Basis (X=Right, Y=Forward, Z=Up) guarantees zero roll across all turns.
  _rightVec.set(-_dirVec.z, 0, _dirVec.x);
  _basisMat.makeBasis(_rightVec, _dirVec, _upAxis);
  _quat.setFromRotationMatrix(_basisMat);
}

export interface Snake3DVisual {
  root: THREE.Group;
  headGroup: THREE.Group;
  segments: { group: THREE.Group }[];
  shieldSphere: THREE.Mesh;
  primaryMat: THREE.MeshStandardMaterial;
  topMat: THREE.MeshStandardMaterial;
  update: (
    actor: Snake3DActor,
    gridSize: number,
    interpT: number,
    timeSec: number,
    dtSec?: number,
    deathProgress?: number,
  ) => void;
  dispose: () => void;
}

function buildHeadStyleDetails(
  headGroup: THREE.Group,
  skin: SnakeSkin,
  hatStyle: Snake3DHatStyle,
  primaryMat: THREE.MeshStandardMaterial,
  secondaryMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial,
  outlineMat: THREE.MeshStandardMaterial,
): { magnetWaveGroup: THREE.Group | null; fruitOrbitGroup: THREE.Group | null } {
  let magnetWaveGroup: THREE.Group | null = null;
  let fruitOrbitGroup: THREE.Group | null = null;

  // Base sculpted silhouette aligned with 2D drawStyledHead (always slightly wider than body)
  if (skin.headStyle === 'pixel') {
    const rim = new THREE.Mesh(SHARED_PIXEL_HEAD_GEO, outlineMat);
    rim.scale.set(0.355, 0.32, 0.35);
    rim.position.set(0, -0.014, 0.02);
    headGroup.add(rim);

    const core = new THREE.Mesh(SHARED_PIXEL_HEAD_GEO, primaryMat);
    core.scale.set(0.328, 0.31, 0.325);
    core.position.set(0, 0.008, 0.02);
    core.castShadow = true;
    core.receiveShadow = true;
    headGroup.add(core);

    const glint = new THREE.Mesh(SHARED_BOX_GEO, accentMat);
    glint.scale.set(0.2, 0.032, 0.26);
    glint.position.set(-0.075, 0.13, 0.0);
    headGroup.add(glint);
  } else if (skin.headStyle === 'diamond') {
    const rim = new THREE.Mesh(SHARED_DIAMOND_HEAD_GEO, outlineMat);
    rim.scale.set(0.35, 0.31, 0.355);
    rim.position.set(0, -0.014, 0.04);
    headGroup.add(rim);

    const core = new THREE.Mesh(SHARED_DIAMOND_HEAD_GEO, primaryMat);
    core.scale.set(0.322, 0.305, 0.33);
    core.position.set(0, 0.008, 0.04);
    core.castShadow = true;
    core.receiveShadow = true;
    headGroup.add(core);

    const gem = new THREE.Mesh(SHARED_DIAMOND_HEAD_GEO, accentMat);
    gem.scale.set(0.14, 0.16, 0.16);
    gem.position.set(0, 0.128, 0.04);
    headGroup.add(gem);
  } else {
    // Smooth wide arcade oval head matching 2D proportion (wider than body)
    const rim = new THREE.Mesh(SHARED_SPHERE_GEO, outlineMat);
    rim.scale.set(
      SNAKE_HEAD_RADIUS * 1.18,
      SNAKE_HEAD_RADIUS * 0.74,
      SNAKE_HEAD_RADIUS * 1.3,
    );
    rim.position.set(0, -0.015, 0.03);
    headGroup.add(rim);

    const cranium = new THREE.Mesh(SHARED_SPHERE_GEO, primaryMat);
    cranium.scale.set(
      SNAKE_HEAD_RADIUS * 1.1,
      SNAKE_HEAD_RADIUS * 0.8,
      SNAKE_HEAD_RADIUS * 1.22,
    );
    cranium.position.set(0, 0.006, 0.035);
    cranium.castShadow = true;
    cranium.receiveShadow = true;
    headGroup.add(cranium);

    const jaw = new THREE.Mesh(SHARED_SPHERE_GEO, secondaryMat);
    jaw.scale.set(
      SNAKE_HEAD_RADIUS * 0.84,
      SNAKE_HEAD_RADIUS * 0.36,
      SNAKE_HEAD_RADIUS * 0.96,
    );
    jaw.position.set(0, -0.075, 0.08);
    headGroup.add(jaw);

    if (skin.headStyle === 'split') {
      const rightCap = new THREE.Mesh(SHARED_SPHERE_GEO, secondaryMat);
      rightCap.scale.set(
        SNAKE_HEAD_RADIUS * 0.58,
        SNAKE_HEAD_RADIUS * 0.76,
        SNAKE_HEAD_RADIUS * 1.16,
      );
      rightCap.position.set(-SNAKE_HEAD_RADIUS * 0.44, 0.01, 0.035);
      headGroup.add(rightCap);
    } else if (skin.headStyle === 'striped') {
      const stripe = new THREE.Mesh(SHARED_SPHERE_GEO, secondaryMat);
      stripe.scale.set(
        SNAKE_HEAD_RADIUS * 0.34,
        SNAKE_HEAD_RADIUS * 0.2,
        SNAKE_HEAD_RADIUS * 0.92,
      );
      stripe.position.set(0, 0.165, 0.01);
      headGroup.add(stripe);
    } else if (skin.headStyle === 'visor') {
      const band = new THREE.Mesh(SHARED_BOX_GEO, secondaryMat);
      band.scale.set(SNAKE_HEAD_RADIUS * 1.56, 0.075, 0.155);
      band.position.set(0, 0.135, 0.14);
      const slit = new THREE.Mesh(SHARED_BOX_GEO, accentMat);
      slit.scale.set(SNAKE_HEAD_RADIUS * 1.38, 0.04, 0.075);
      slit.position.set(0, 0.155, 0.165);
      headGroup.add(band, slit);
    } else if (skin.headStyle === 'ringed') {
      const arch = new THREE.Mesh(SHARED_HALF_TORUS_GEO, accentMat);
      arch.rotation.x = Math.PI / 2;
      arch.rotation.z = Math.PI * 0.92;
      arch.scale.set(0.22, 0.22, 0.15);
      arch.position.set(0, 0.14, -0.08);
      headGroup.add(arch);
    } else if (skin.headStyle === 'crowned') {
      for (const [cx, cz, tilt] of [
        [-0.12, -0.1, -0.25],
        [0, -0.16, 0],
        [0.12, -0.1, 0.25],
      ] as [number, number, number][]) {
        const spike = new THREE.Mesh(SHARED_CONE_GEO, accentMat);
        spike.scale.set(0.055, 0.15, 0.055);
        spike.position.set(cx, 0.225, cz);
        spike.rotation.z = -tilt;
        headGroup.add(spike);
      }
      const crownBase = new THREE.Mesh(SHARED_TORUS_GEO, accentMat);
      crownBase.rotation.x = Math.PI / 2;
      crownBase.scale.set(0.15, 0.15, 0.12);
      crownBase.position.set(0, 0.175, -0.08);
      headGroup.add(crownBase);
    } else if (skin.headStyle === 'magnet-crest') {
      // Exact 2D twin U-prong magnet poles (#F43F5E crimson left, #38BDF8 cyan right, #F8FAFC tips)
      const northMat = new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xbe123c,
        emissiveIntensity: 0.45,
        roughness: 0.26,
        metalness: 0.35,
      });
      const southMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
        roughness: 0.26,
        metalness: 0.35,
      });
      const tipMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xe2e8f0,
        emissiveIntensity: 0.25,
        roughness: 0.2,
      });

      const leftProng = new THREE.Mesh(SHARED_HALF_TORUS_GEO, northMat);
      leftProng.rotation.x = Math.PI / 2;
      leftProng.rotation.z = 0.25;
      leftProng.scale.set(0.145, 0.145, 0.16);
      leftProng.position.set(0.21, 0.105, 0.13);

      const rightProng = new THREE.Mesh(SHARED_HALF_TORUS_GEO, southMat);
      rightProng.rotation.x = Math.PI / 2;
      rightProng.rotation.z = -0.25;
      rightProng.scale.set(0.145, 0.145, 0.16);
      rightProng.position.set(-0.21, 0.105, 0.13);

      const tipL = new THREE.Mesh(SHARED_SPHERE_GEO, tipMat);
      tipL.scale.setScalar(0.055);
      tipL.position.set(0.22, 0.11, 0.29);

      const tipR = new THREE.Mesh(SHARED_SPHERE_GEO, tipMat);
      tipR.scale.setScalar(0.055);
      tipR.position.set(-0.22, 0.11, 0.29);

      headGroup.add(leftProng, rightProng, tipL, tipR);

      magnetWaveGroup = new THREE.Group();
      const waveMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.6,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring1 = new THREE.Mesh(SHARED_RING_GEO, waveMat);
      ring1.rotation.x = -Math.PI / 2;
      ring1.scale.setScalar(0.45);
      ring1.position.set(0, -SNAKE_CENTER_Y + 0.03, 0.18);
      magnetWaveGroup.add(ring1);
      headGroup.add(magnetWaveGroup);
    } else if (skin.headStyle === 'shield-helm') {
      // Exact 2D armored chevron crest + gold #FDE047 central core
      const shieldPlate = new THREE.Mesh(SHARED_SHIELD_CHEVRON_GEO, secondaryMat);
      shieldPlate.scale.set(0.24, 0.26, 0.26);
      shieldPlate.position.set(0, 0.155, 0.02);
      const shieldTrim = new THREE.Mesh(SHARED_SHIELD_CHEVRON_GEO, accentMat);
      shieldTrim.scale.set(0.265, 0.2, 0.285);
      shieldTrim.position.set(0, 0.135, 0.02);

      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xfacc15,
        emissiveIntensity: 0.6,
        roughness: 0.2,
      });
      const core = new THREE.Mesh(SHARED_SPHERE_GEO, coreMat);
      core.scale.set(0.068, 0.042, 0.068);
      core.position.set(0, 0.195, -0.02);
      headGroup.add(shieldTrim, shieldPlate, core);
    } else if (skin.headStyle === 'tri-crown') {
      // Exact 2D #4C1D95 3-prong crown + Ruby #EF4444, Gold #FACC15, Emerald #34D399 gems
      const royalMat = new THREE.MeshStandardMaterial({
        color: 0x4c1d95,
        emissive: 0x3b0764,
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.4,
      });
      const gemColors = [0xef4444, 0xfacc15, 0x34d399];
      const prongPos: [number, number, number, number][] = [
        [-0.145, 0.22, -0.1, -0.3],
        [0, 0.25, -0.17, 0],
        [0.145, 0.22, -0.1, 0.3],
      ];
      prongPos.forEach(([px, py, pz, tilt], idx) => {
        const spike = new THREE.Mesh(SHARED_CONE_GEO, royalMat);
        spike.scale.set(0.056, 0.16, 0.056);
        spike.position.set(px, py, pz);
        spike.rotation.z = -tilt;
        headGroup.add(spike);

        const gemMat = new THREE.MeshStandardMaterial({
          color: gemColors[idx],
          emissive: gemColors[idx],
          emissiveIntensity: 0.65,
          roughness: 0.2,
        });
        const gem = new THREE.Mesh(SHARED_SPHERE_GEO, gemMat);
        gem.scale.setScalar(0.052);
        gem.position.set(px * 1.15, py + 0.075, pz);
        headGroup.add(gem);
      });

      // Orbiting 3-fruit harvest gems matching 2D skin preview
      fruitOrbitGroup = new THREE.Group();
      gemColors.forEach((hex, idx) => {
        const orbMat = new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.75,
          roughness: 0.2,
        });
        const orb = new THREE.Mesh(SHARED_SPHERE_GEO, orbMat);
        const angle = (idx * Math.PI * 2) / 3;
        orb.scale.setScalar(0.062);
        orb.position.set(Math.cos(angle) * 0.44, 0.08, Math.sin(angle) * 0.44);
        fruitOrbitGroup!.add(orb);
      });
      headGroup.add(fruitOrbitGroup);
    }
  }

  // Optional player hat accessory if distinct from built-in headStyle crown/horns
  if (
    hatStyle === 'crown' &&
    skin.headStyle !== 'crowned' &&
    skin.headStyle !== 'tri-crown'
  ) {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xa16207,
      emissiveIntensity: 0.4,
      roughness: 0.24,
      metalness: 0.55,
    });
    const band = new THREE.Mesh(SHARED_TORUS_GEO, goldMat);
    band.rotation.x = Math.PI / 2;
    band.scale.setScalar(0.13);
    band.position.set(0, 0.2, -0.02);
    headGroup.add(band);
  } else if (hatStyle === 'horns' && skin.headStyle !== 'magnet-crest') {
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.3,
    });
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(SHARED_CONE_GEO, hornMat);
      horn.scale.set(0.044, 0.14, 0.044);
      horn.position.set(side * 0.14, 0.22, -0.04);
      horn.rotation.z = -side * 0.35;
      headGroup.add(horn);
    }
  }

  return { magnetWaveGroup, fruitOrbitGroup };
}

export function createSnake3DVisual(actor: Snake3DActor): Snake3DVisual {
  const root = new THREE.Group();
  const skin = getSkinById(actor.skinId);

  const primaryColor = new THREE.Color(actor.color || skin.primaryColor);
  const secondaryColor = new THREE.Color(skin.secondaryColor);
  const accentColor = new THREE.Color(actor.accentColor || skin.accentColor);
  const outlineColor = new THREE.Color(skin.outlineColor);

  const textures = getSnakePatternTextures(skin);
  const isGlowingSkin = hasEmissivePattern(skin);

  // Patterned body material with full 24-pattern CanvasTexture & 2D outlineColor borders
  const bodyMatParams: THREE.MeshStandardMaterialParameters = {
    color: 0xffffff,
    map: textures.map,
    emissive: isGlowingSkin ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
    emissiveIntensity: skin.patternType === 'neon' ? 0.55 : isGlowingSkin ? 0.38 : 0,
    roughness: skin.patternType === 'metallic' ? 0.24 : 0.34,
    metalness: skin.patternType === 'metallic' ? 0.42 : 0.08,
  };
  if (textures.emissiveMap) {
    bodyMatParams.emissiveMap = textures.emissiveMap;
  }
  const bodyMat = new THREE.MeshStandardMaterial(bodyMatParams);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: skin.patternType === 'metallic' ? 0.25 : 0.32,
    metalness: skin.patternType === 'metallic' ? 0.38 : 0.08,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: secondaryColor,
    roughness: 0.36,
    metalness: skin.patternType === 'metallic' ? 0.3 : 0.05,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: isGlowingSkin ? accentColor : new THREE.Color(0x000000),
    emissiveIntensity: skin.patternType === 'neon' ? 0.5 : isGlowingSkin ? 0.3 : 0,
    roughness: 0.26,
    metalness: 0.14,
  });
  const outlineMat = new THREE.MeshStandardMaterial({
    color: outlineColor,
    roughness: 0.52,
    metalness: 0.05,
  });

  // 1. 2D-Faithful Sculpted Snake Head
  const headGroup = new THREE.Group();

  const { magnetWaveGroup, fruitOrbitGroup } = buildHeadStyleDetails(
    headGroup,
    skin,
    actor.hatStyle,
    primaryMat,
    secondaryMat,
    topMat,
    outlineMat,
  );

  // Subtle tongue tip
  const tongue = new THREE.Mesh(SHARED_CONE_GEO, SHARED_TONGUE_MAT);
  tongue.rotation.x = Math.PI / 2;
  tongue.scale.set(0.025, 0.12, 0.015);
  tongue.position.set(0, -0.032, 0.43);
  headGroup.add(tongue);

  // Iconic 2D-matched Dorsal-Forward Eyes + Crossed X Death Eyes
  const eyeMeshes: THREE.Mesh[] = [];
  const pupilMeshes: THREE.Mesh[] = [];
  const deathEyeGroups: THREE.Group[] = [];

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(SHARED_SPHERE_GEO, SHARED_EYE_WHITE_MAT);
    eye.scale.set(0.098, 0.068, 0.098);
    eye.position.set(side * 0.148, 0.168, 0.132);

    const pupil = new THREE.Mesh(SHARED_SPHERE_GEO, SHARED_PUPIL_MAT);
    pupil.scale.set(0.056, 0.048, 0.056);
    pupil.position.set(side * 0.15, 0.204, 0.152);

    const xGroup = new THREE.Group();
    xGroup.position.set(side * 0.148, 0.194, 0.14);
    xGroup.rotation.x = -0.35;
    const xBar1 = new THREE.Mesh(SHARED_BOX_GEO, SHARED_EYE_WHITE_MAT);
    xBar1.scale.set(0.135, 0.028, 0.032);
    xBar1.rotation.y = Math.PI / 4;
    const xBar2 = new THREE.Mesh(SHARED_BOX_GEO, SHARED_EYE_WHITE_MAT);
    xBar2.scale.set(0.135, 0.028, 0.032);
    xBar2.rotation.y = -Math.PI / 4;
    xGroup.add(xBar1, xBar2);
    xGroup.visible = false;

    eyeMeshes.push(eye);
    pupilMeshes.push(pupil);
    deathEyeGroups.push(xGroup);
    headGroup.add(eye, pupil, xGroup);
  }

  const headShadow = new THREE.Mesh(SHARED_DISC_GEO, SHARED_CONTACT_SHADOW_MAT);
  headShadow.rotation.x = -Math.PI / 2;
  headShadow.scale.setScalar(0.3);
  headShadow.position.set(0, -SNAKE_CENTER_Y + 0.015, 0);
  headGroup.add(headShadow);

  const shieldSphere = new THREE.Mesh(SHARED_SPHERE_GEO, SHARED_SHIELD_MAT);
  shieldSphere.scale.setScalar(0.54);
  shieldSphere.visible = false;
  headGroup.add(shieldSphere);

  // Infinite Shield permanent protective ring halo for Infinite Shield Snake
  let permanentShieldHalo: THREE.Mesh | null = null;
  if (skin.id === 'infinite-shield-snake') {
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    permanentShieldHalo = new THREE.Mesh(SHARED_RING_GEO, haloMat);
    permanentShieldHalo.rotation.x = -Math.PI / 2;
    permanentShieldHalo.scale.setScalar(0.64);
    permanentShieldHalo.position.set(0, -SNAKE_CENTER_Y + 0.032, 0);
    headGroup.add(permanentShieldHalo);
  }

  const deathRing = new THREE.Mesh(SHARED_RING_GEO, SHARED_DEATH_RING_MAT);
  deathRing.rotation.x = -Math.PI / 2;
  deathRing.scale.setScalar(0.62);
  deathRing.position.set(0, -SNAKE_CENTER_Y + 0.025, 0);
  deathRing.visible = false;
  headGroup.add(deathRing);

  root.add(headGroup);

  // 2. Seamless Continuous Swept Oval Tube Body + Styled Tail Tip (0 overlap seams!)
  const tube = createContinuousSnakeTubeGeo();
  const bodyMesh = new THREE.Mesh(tube.geometry, bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.frustumCulled = false;
  root.add(bodyMesh);

  const podShadows: THREE.Mesh[] = [];
  const segments: { group: THREE.Group }[] = [];

  const tailTipGroup = new THREE.Group();
  const tailBaseMat =
    skin.patternType === 'solid' || skin.patternType === 'two-tone'
      ? secondaryMat
      : primaryMat;
  const tailCone = new THREE.Mesh(SHARED_SMOOTH_TAIL_GEO, tailBaseMat);
  tailCone.castShadow = true;
  tailCone.receiveShadow = true;
  tailTipGroup.add(tailCone);

  if (skin.tailStyle === 'tipped') {
    const tipOrb = new THREE.Mesh(SHARED_SPHERE_GEO, topMat);
    tipOrb.scale.setScalar(0.82);
    tipOrb.position.set(0, 0.66, 0);
    tailTipGroup.add(tipOrb);
  } else if (skin.tailStyle === 'banded') {
    const band = new THREE.Mesh(SHARED_CYLINDER_GEO, secondaryMat);
    band.scale.set(0.92, 0.24, 0.92);
    band.position.set(0, 0.14, 0);
    const tipOrb = new THREE.Mesh(SHARED_SPHERE_GEO, topMat);
    tipOrb.scale.setScalar(0.75);
    tipOrb.position.set(0, 0.66, 0);
    tailTipGroup.add(band, tipOrb);
  } else if (skin.tailStyle === 'glow-tip') {
    const glowCore = new THREE.Mesh(SHARED_SPHERE_GEO, topMat);
    glowCore.scale.setScalar(0.84);
    glowCore.position.set(0, 0.66, 0);
    const auraMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const glowHalo = new THREE.Mesh(SHARED_SPHERE_GEO, auraMat);
    glowHalo.scale.setScalar(1.48);
    glowHalo.position.set(0, 0.66, 0);
    tailTipGroup.add(glowCore, glowHalo);
  } else if (skin.tailStyle === 'chevron') {
    const chevL = new THREE.Mesh(SHARED_BOX_GEO, topMat);
    chevL.scale.set(0.28, 0.56, 0.24);
    chevL.position.set(-0.34, 0.3, 0);
    chevL.rotation.z = -0.45;
    const chevR = new THREE.Mesh(SHARED_BOX_GEO, topMat);
    chevR.scale.set(0.28, 0.56, 0.24);
    chevR.position.set(0.34, 0.3, 0);
    chevR.rotation.z = 0.45;
    tailTipGroup.add(chevL, chevR);
  }

  tailTipGroup.visible = false;
  root.add(tailTipGroup);

  const ensureShadowPool = (needed: number) => {
    while (podShadows.length < needed) {
      const shadow = new THREE.Mesh(SHARED_DISC_GEO, SHARED_CONTACT_SHADOW_MAT);
      shadow.rotation.x = -Math.PI / 2;
      shadow.visible = false;
      root.add(shadow);
      podShadows.push(shadow);

      const proxyGroup = new THREE.Group();
      segments.push({ group: proxyGroup });
    }
  };

  ensureShadowPool(24);

  let visualYaw = directionToYaw(actor.direction);
  let wasAlive = actor.alive;

  const update = (
    current: Snake3DActor,
    gridSize: number,
    interpT: number,
    timeSec: number,
    dtSec = 1 / 60,
    deathProgress = 0,
  ) => {
    const isDeadPlayerVisible = !current.isBot && !current.alive;
    root.visible =
      (current.alive || isDeadPlayerVisible) && current.segments.length > 0;
    if (!root.visible) {
      wasAlive = false;
      return;
    }

    const half = gridSize / 2;
    const t = current.alive ? Math.max(0, Math.min(1, interpT)) : 1;
    const spine = buildSmoothSnake3DSpine(
      current.segments,
      current.prevSegments,
      half,
      t,
      {
        nodesPerSegment: 3.6,
        cornerRadius: 0.82,
        slitherAmp: 0,
        slitherPhase: 0,
      },
    );

    if (spine.length === 0) return;

    const dp = isDeadPlayerVisible
      ? Math.max(0, Math.min(1, deathProgress))
      : 0;
    const deathSquash = 1 - 0.28 * dp;
    const bodyCenterY = SNAKE_CENTER_Y * (1 - 0.22 * dp);

    // Update Head position & smooth shortest-angle yaw from crisp heading
    const headNode = spine[0];
    headGroup.position.set(headNode.x, bodyCenterY + 0.024, headNode.z);

    const targetYaw =
      typeof current.headYaw === 'number' && Number.isFinite(current.headYaw)
        ? current.headYaw
        : directionToYaw(current.direction);

    if (!wasAlive) {
      visualYaw = targetYaw;
    } else if (current.alive) {
      const clampedDt = Math.max(0.001, Math.min(0.05, dtSec));
      const deltaYaw = Math.atan2(
        Math.sin(targetYaw - visualYaw),
        Math.cos(targetYaw - visualYaw),
      );
      if (Math.abs(deltaYaw) < 0.002) {
        visualYaw = targetYaw;
      } else {
        const turnAlpha = 1 - Math.exp(-22 * clampedDt);
        visualYaw += deltaYaw * turnAlpha;
      }
    }
    wasAlive = current.alive;
    headGroup.rotation.y = visualYaw;
    headGroup.rotation.z = isDeadPlayerVisible ? 0.14 * dp : 0;
    headGroup.scale.set(1 + 0.05 * dp, deathSquash, 1);

    tongue.visible = current.alive;
    for (const em of eyeMeshes) {
      em.visible = current.alive;
    }
    for (const pm of pupilMeshes) {
      pm.visible = current.alive;
    }
    for (const xGrp of deathEyeGroups) {
      xGrp.visible = !current.alive;
    }

    if (magnetWaveGroup) {
      magnetWaveGroup.visible = current.alive;
      if (current.alive) {
        const pulse = 0.78 + 0.26 * Math.sin(timeSec * 5.2);
        magnetWaveGroup.scale.setScalar(pulse);
      }
    }
    if (fruitOrbitGroup) {
      fruitOrbitGroup.visible = current.alive;
      if (current.alive) {
        fruitOrbitGroup.rotation.y = timeSec * 2.4;
      }
    }
    if (permanentShieldHalo) {
      permanentShieldHalo.visible = current.alive;
      if (current.alive) {
        const haloPulse = 0.96 + 0.08 * Math.sin(timeSec * 4.5);
        permanentShieldHalo.scale.setScalar(0.64 * haloPulse);
      }
    }

    shieldSphere.visible = current.alive && current.shieldMs > 0;
    if (shieldSphere.visible) {
      const pulse = 0.54 * (1 + Math.sin(timeSec * 6) * 0.08);
      shieldSphere.scale.setScalar(pulse);
    }

    deathRing.visible = isDeadPlayerVisible;
    if (isDeadPlayerVisible) {
      const ringPulse = 0.56 + Math.sin(timeSec * 8) * 0.08 + dp * 0.16;
      deathRing.scale.setScalar(ringPulse);
      SHARED_DEATH_RING_MAT.opacity = 0.5 + 0.35 * (1 - dp * 0.5);
    }

    // Build seamless continuous swept oval tube along spine (zero seams / zero allocation)
    const totalNodes = spine.length;
    const ringCount = Math.min(SNAKE_TUBE_MAX_RINGS, totalNodes);
    if (ringCount >= 2) {
      bodyMesh.visible = true;
      const positions = tube.positions;
      const normals = tube.normals;
      const uvs = tube.uvs;

      let arcDist = 0;
      let prevX = spine[0].x;
      let prevZ = spine[0].z;

      for (let i = 0; i < ringCount; i++) {
        const srcIdx =
          ringCount === totalNodes
            ? i
            : i === ringCount - 1
              ? totalNodes - 1
              : Math.floor((i / (ringCount - 1)) * (totalNodes - 1));
        const node = spine[srcIdx];

        if (i > 0) {
          arcDist += Math.hypot(node.x - prevX, node.z - prevZ);
          prevX = node.x;
          prevZ = node.z;
        }

        const prevNode = spine[Math.max(0, srcIdx - 1)];
        const nextNode = spine[Math.min(totalNodes - 1, srcIdx + 1)];
        let tx = nextNode.x - prevNode.x;
        let tz = nextNode.z - prevNode.z;
        const tLen = Math.hypot(tx, tz);
        if (tLen > 1e-5) {
          tx /= tLen;
          tz /= tLen;
        } else {
          tx = node.tx;
          tz = node.tz;
        }

        // Orthonormal flat horizontal frame: Up = (0,1,0), Right = T x Up = (-tz, 0, tx)
        const rightX = -tz;
        const rightZ = tx;

        const uFrac = node.u;
        const tailTaper = uFrac > 0.7 ? 1 - ((uFrac - 0.7) / 0.3) * 0.46 : 1;
        const endRound = i === ringCount - 1 ? 0.96 : 1;
        const r = SNAKE_BODY_RADIUS * tailTaper * endRound;
        const rx = r * 1.16;
        const ry = r * 0.86 * deathSquash;
        const invRx = 1 / Math.max(0.01, rx);
        const invRy = 1 / Math.max(0.01, ry);
        const vCoord = -arcDist * 0.4;

        let vBase = i * SNAKE_TUBE_RING_VERTS * 3;
        let uvBase = i * SNAKE_TUBE_RING_VERTS * 2;
        for (let j = 0; j < SNAKE_TUBE_RING_VERTS; j++) {
          const dirX = -TUBE_SIN[j];
          const dirY = -TUBE_COS[j];

          const offsetX = rightX * (dirX * rx);
          const offsetZ = rightZ * (dirX * rx);
          positions[vBase] = node.x + offsetX;
          positions[vBase + 1] = bodyCenterY + dirY * ry;
          positions[vBase + 2] = node.z + offsetZ;

          let nx = rightX * (dirX * invRx);
          let ny = dirY * invRy;
          let nz = rightZ * (dirX * invRx);
          const nLen = Math.hypot(nx, ny, nz) || 1;
          nx /= nLen;
          ny /= nLen;
          nz /= nLen;

          normals[vBase] = nx;
          normals[vBase + 1] = ny;
          normals[vBase + 2] = nz;
          vBase += 3;

          uvs[uvBase] = j / SNAKE_TUBE_RADIAL;
          uvs[uvBase + 1] = vCoord;
          uvBase += 2;
        }
      }

      tube.posAttr.needsUpdate = true;
      tube.normAttr.needsUpdate = true;
      tube.uvAttr.needsUpdate = true;
      tube.geometry.setDrawRange(0, (ringCount - 1) * SNAKE_TUBE_RADIAL * 6);
    } else {
      bodyMesh.visible = false;
    }

    // Grounded contact shadows tucked cleanly inside the snake silhouette
    const shadowStep = 3;
    const neededShadows = Math.ceil(totalNodes / shadowStep);
    ensureShadowPool(neededShadows);
    let shadowIdx = 0;
    for (let i = 2; i < totalNodes - 1; i += shadowStep) {
      const node = spine[i];
      const uFrac = node.u;
      const tailTaper = uFrac > 0.7 ? 1 - ((uFrac - 0.7) / 0.3) * 0.48 : 1;
      const r = SNAKE_BODY_RADIUS * tailTaper;
      const shadow = podShadows[shadowIdx++];
      shadow.position.set(node.x, 0.012, node.z);
      shadow.scale.setScalar(r * 0.96);
      shadow.visible = true;
    }
    for (let k = shadowIdx; k < podShadows.length; k++) {
      podShadows[k].visible = false;
    }

    // Tapered styled tail tip at final spine node
    if (totalNodes >= 2) {
      const tailNode = spine[totalNodes - 1];
      const prevTail = spine[totalNodes - 2];
      let dtx = tailNode.x - prevTail.x;
      let dtz = tailNode.z - prevTail.z;
      if (dtx * dtx + dtz * dtz < 1e-6) {
        dtx = tailNode.tx;
        dtz = tailNode.tz;
      }
      setUprightSpineQuaternion(dtx, dtz);
      const tailR = SNAKE_BODY_RADIUS * 0.54;
      tailTipGroup.position.set(tailNode.x, bodyCenterY, tailNode.z);
      tailTipGroup.quaternion.copy(_quat);
      tailTipGroup.scale.set(tailR * 1.16, 0.52, tailR * 0.86 * deathSquash);
      tailTipGroup.visible = true;
    } else {
      tailTipGroup.visible = false;
    }
  };

  return {
    root,
    headGroup,
    segments,
    shieldSphere,
    primaryMat,
    topMat,
    update,
    dispose: () => {
      disposeOwnedResources(root);
    },
  };
}


