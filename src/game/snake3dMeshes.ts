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
  color: 0xf8fafc,
  roughness: 0.25,
  metalness: 0.04,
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

  const ring = new THREE.Mesh(
    SHARED_RING_GEO,
    new THREE.MeshBasicMaterial({
      color: trimHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.scale.setScalar(0.54);
  ring.position.y = 0.025;
  g.add(ring);

  const body = new THREE.Group();
  body.name = 'collectible-body';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyHex,
    roughness: 0.36,
    metalness: 0.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: trimHex,
    emissive: trimHex,
    emissiveIntensity: 0.45,
    roughness: 0.26,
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
      emissiveIntensity: 0.16,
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
// Stylized Low-Poly Curved 3D Snake Models (Rounded Pods + Tapered Tail)
// ============================================================================

const SNAKE_BODY_RADIUS = 0.215;
const SNAKE_HEAD_RADIUS = 0.255;
const SNAKE_CENTER_Y = 0.225;

const _dirVec = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

function getPatternMaterialIndex(skin: SnakeSkin, linkIdx: number): 0 | 1 | 2 {
  switch (skin.patternType) {
    case 'solid':
      return 0;
    case 'two-tone':
      return linkIdx % 6 < 3 ? 0 : 1;
    case 'striped':
    case 'alternating':
    case 'checker':
    case 'pixel':
    case 'color-block':
      return Math.floor(linkIdx / 2) % 2 === 0 ? 0 : 1;
    case 'dotted':
    case 'scales':
    case 'geometric':
      return linkIdx % 4 === 0 ? 2 : Math.floor(linkIdx / 2) % 2 === 0 ? 0 : 1;
    case 'neon':
    case 'circuit':
    case 'glitch':
    case 'holographic':
    case 'crystal':
    case 'magnetic-flux':
    case 'aegis-hex':
    case 'triple-harvest':
      return linkIdx % 5 === 2 ? 2 : Math.floor(linkIdx / 2) % 2 === 0 ? 0 : 1;
    case 'gradient':
    case 'metallic':
    case 'rainbow':
    case 'color-shifting':
    case 'galaxy':
    case 'flame':
      return (Math.floor(linkIdx / 2) % 3) as 0 | 1 | 2;
    default:
      return Math.floor(linkIdx / 2) % 2 === 0 ? 0 : 1;
  }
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

function buildRoundedHeadAccessory(
  hatStyle: Snake3DHatStyle,
  headStyle: SnakeSkin['headStyle'],
  accentColor: string,
): THREE.Group | null {
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: accentColor,
    emissiveIntensity: 0.28,
    roughness: 0.3,
    metalness: 0.25,
  });
  const acc = new THREE.Group();

  if (headStyle === 'crowned' || headStyle === 'tri-crown' || hatStyle === 'crown') {
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xa16207,
      emissiveIntensity: 0.45,
      roughness: 0.24,
      metalness: 0.55,
    });
    const ring = new THREE.Mesh(SHARED_TORUS_GEO, goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.scale.setScalar(0.14);
    ring.position.set(0, 0.23, -0.02);
    acc.add(ring);
    for (const hx of [-0.08, 0, 0.08]) {
      const spike = new THREE.Mesh(SHARED_CONE_GEO, goldMat);
      spike.scale.set(0.04, 0.11, 0.04);
      spike.position.set(hx, 0.29, 0.02);
      acc.add(spike);
    }
    accentMat.dispose();
    return acc;
  }

  if (hatStyle === 'horns' || headStyle === 'magnet-crest') {
    const hornMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.32,
      metalness: 0.12,
    });
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(SHARED_CONE_GEO, hornMat);
      horn.scale.set(0.048, 0.16, 0.048);
      horn.position.set(side * 0.14, 0.24, -0.02);
      horn.rotation.z = -side * 0.35;
      acc.add(horn);
    }
    accentMat.dispose();
    return acc;
  }

  if (headStyle === 'visor' || headStyle === 'shield-helm') {
    const visor = new THREE.Mesh(SHARED_TORUS_GEO, accentMat);
    visor.rotation.x = Math.PI / 2;
    visor.scale.set(0.22, 0.22, 0.16);
    visor.position.set(0, 0.07, 0.07);
    acc.add(visor);
    return acc;
  }

  accentMat.dispose();
  acc.clear();
  return null;
}

export function createSnake3DVisual(actor: Snake3DActor): Snake3DVisual {
  const root = new THREE.Group();
  const skin = getSkinById(actor.skinId);

  const primaryColor = new THREE.Color(actor.color || skin.primaryColor);
  const secondaryColor = new THREE.Color(skin.secondaryColor);
  const accentColor = new THREE.Color(actor.accentColor || skin.accentColor);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    roughness: 0.32,
    metalness: skin.patternType === 'metallic' ? 0.36 : 0.07,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: secondaryColor,
    roughness: 0.38,
    metalness: skin.patternType === 'metallic' ? 0.28 : 0.04,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive:
      skin.patternType === 'neon' ||
      skin.patternType === 'circuit' ||
      skin.patternType === 'holographic'
        ? accentColor
        : new THREE.Color(0x000000),
    emissiveIntensity: skin.patternType === 'neon' ? 0.35 : 0.1,
    roughness: 0.28,
    metalness: 0.1,
  });
  const paletteMats: [
    THREE.MeshStandardMaterial,
    THREE.MeshStandardMaterial,
    THREE.MeshStandardMaterial,
  ] = [primaryMat, secondaryMat, topMat];

  // 1. Sculpted Low-Poly Snake Head (8-12 clean parts + eyes + neck bridge)
  const headGroup = new THREE.Group();

  // Neck bridge smoothly connects cranium to first curved body pod
  const neckBridge = new THREE.Mesh(SHARED_SNAKE_POD_GEO, primaryMat);
  neckBridge.rotation.x = Math.PI / 2;
  neckBridge.scale.set(
    SNAKE_BODY_RADIUS * 1.02,
    0.26,
    SNAKE_BODY_RADIUS * 0.96,
  );
  neckBridge.position.set(0, -0.01, -0.15);
  neckBridge.castShadow = true;
  headGroup.add(neckBridge);

  // Cranium dome
  const cranium = new THREE.Mesh(SHARED_SPHERE_GEO, primaryMat);
  cranium.scale.set(
    SNAKE_HEAD_RADIUS * 1.04,
    SNAKE_HEAD_RADIUS * 0.82,
    SNAKE_HEAD_RADIUS * 1.12,
  );
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headGroup.add(cranium);

  // Upper snout
  const snout = new THREE.Mesh(SHARED_SPHERE_GEO, primaryMat);
  snout.scale.set(
    SNAKE_HEAD_RADIUS * 0.84,
    SNAKE_HEAD_RADIUS * 0.62,
    SNAKE_HEAD_RADIUS * 0.96,
  );
  snout.position.set(0, 0.0, 0.155);
  snout.castShadow = true;
  headGroup.add(snout);

  // Lower mandible jaw accent
  const jaw = new THREE.Mesh(SHARED_SPHERE_GEO, secondaryMat);
  jaw.scale.set(
    SNAKE_HEAD_RADIUS * 0.72,
    SNAKE_HEAD_RADIUS * 0.34,
    SNAKE_HEAD_RADIUS * 0.84,
  );
  jaw.position.set(0, -0.075, 0.145);
  headGroup.add(jaw);

  // Subtle tongue tip
  const tongue = new THREE.Mesh(SHARED_CONE_GEO, SHARED_TONGUE_MAT);
  tongue.rotation.x = Math.PI / 2;
  tongue.scale.set(0.028, 0.13, 0.016);
  tongue.position.set(0, -0.035, 0.41);
  headGroup.add(tongue);

  // Eyes, brow ridges, pupils & nostrils
  const eyeMeshes: THREE.Mesh[] = [];
  const pupilMeshes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(SHARED_SPHERE_GEO, primaryMat);
    brow.scale.set(0.075, 0.042, 0.088);
    brow.position.set(side * 0.14, 0.145, 0.11);
    brow.rotation.z = -side * 0.25;
    headGroup.add(brow);

    const eye = new THREE.Mesh(SHARED_SPHERE_GEO, SHARED_EYE_WHITE_MAT);
    eye.scale.setScalar(0.064);
    eye.position.set(side * 0.16, 0.1, 0.145);
    const pupil = new THREE.Mesh(SHARED_SPHERE_GEO, SHARED_PUPIL_MAT);
    pupil.scale.setScalar(0.036);
    pupil.position.set(side * 0.19, 0.11, 0.172);
    const nostril = new THREE.Mesh(SHARED_SPHERE_GEO, SHARED_PUPIL_MAT);
    nostril.scale.setScalar(0.016);
    nostril.position.set(side * 0.055, 0.025, 0.355);
    eyeMeshes.push(eye);
    pupilMeshes.push(pupil);
    headGroup.add(eye, pupil, nostril);
  }

  const headAcc = buildRoundedHeadAccessory(
    actor.hatStyle,
    skin.headStyle,
    actor.accentColor || skin.accentColor,
  );
  if (headAcc) headGroup.add(headAcc);

  const headShadow = new THREE.Mesh(SHARED_DISC_GEO, SHARED_CONTACT_SHADOW_MAT);
  headShadow.rotation.x = -Math.PI / 2;
  headShadow.scale.setScalar(0.36);
  headShadow.position.set(0, -SNAKE_CENTER_Y + 0.015, 0);
  headGroup.add(headShadow);

  const shieldSphere = new THREE.Mesh(SHARED_SPHERE_GEO, SHARED_SHIELD_MAT);
  shieldSphere.scale.setScalar(0.46);
  shieldSphere.visible = false;
  headGroup.add(shieldSphere);

  const deathRing = new THREE.Mesh(SHARED_RING_GEO, SHARED_DEATH_RING_MAT);
  deathRing.rotation.x = -Math.PI / 2;
  deathRing.scale.setScalar(0.62);
  deathRing.position.set(0, -SNAKE_CENTER_Y + 0.025, 0);
  deathRing.visible = false;
  headGroup.add(deathRing);

  root.add(headGroup);

  // 2. Pooled Smooth Low-Poly Lathe Pods + Tapered Tail along Curved Spine
  const bodyPods: THREE.Mesh[] = [];
  const podShadows: THREE.Mesh[] = [];
  const segments: { group: THREE.Group }[] = [];

  const tailTipMesh = new THREE.Mesh(SHARED_SNAKE_TAIL_GEO, secondaryMat);
  tailTipMesh.castShadow = true;
  tailTipMesh.receiveShadow = true;
  tailTipMesh.visible = false;
  root.add(tailTipMesh);

  const ensureBodyPool = (neededPods: number) => {
    while (bodyPods.length < neededPods) {
      const idx = bodyPods.length;
      const mat = paletteMats[getPatternMaterialIndex(skin, idx)];
      const pod = new THREE.Mesh(SHARED_SNAKE_POD_GEO, mat);
      pod.castShadow = true;
      pod.receiveShadow = true;
      pod.visible = false;
      root.add(pod);
      bodyPods.push(pod);

      // Contact shadow every 2nd pod to keep overdraw low
      const shadow = new THREE.Mesh(SHARED_DISC_GEO, SHARED_CONTACT_SHADOW_MAT);
      shadow.rotation.x = -Math.PI / 2;
      shadow.visible = false;
      root.add(shadow);
      podShadows.push(shadow);

      const proxyGroup = new THREE.Group();
      segments.push({ group: proxyGroup });
    }
  };

  ensureBodyPool(36);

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
        nodesPerSegment: 2.8,
        cornerRadius: 0.54,
        slitherAmp: current.alive ? 0.02 : 0,
        slitherPhase: timeSec * 5.2,
      },
    );

    if (spine.length === 0) return;
    ensureBodyPool(spine.length + 4);

    // Smooth death reaction when player hits hazard (stays visible on arena floor)
    const dp = isDeadPlayerVisible
      ? Math.max(0, Math.min(1, deathProgress))
      : 0;
    const deathSquash = 1 - 0.28 * dp;
    const bodyCenterY = SNAKE_CENTER_Y * (1 - 0.22 * dp);

    // Update sculpted Head position & smooth shortest-angle rotation
    const headNode = spine[0];
    headGroup.position.set(headNode.x, bodyCenterY + 0.015, headNode.z);

    // Blend heading toward front neck spine direction when curving smoothly
    const dirYaw =
      typeof current.headYaw === 'number' && Number.isFinite(current.headYaw)
        ? current.headYaw
        : directionToYaw(current.direction);
    const spineHeadYaw =
      spine.length >= 2
        ? Math.atan2(-headNode.tx, -headNode.tz)
        : dirYaw;
    const yawDiffCheck = Math.abs(
      Math.atan2(Math.sin(dirYaw - spineHeadYaw), Math.cos(dirYaw - spineHeadYaw)),
    );
    const targetYaw = yawDiffCheck < Math.PI * 0.45 ? spineHeadYaw : dirYaw;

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
        const turnAlpha = 1 - Math.exp(-20 * clampedDt);
        visualYaw += deltaYaw * turnAlpha;
      }
    }
    wasAlive = current.alive;
    headGroup.rotation.y = visualYaw;
    headGroup.rotation.z = isDeadPlayerVisible ? 0.16 * dp : 0;
    headGroup.scale.set(1 + 0.06 * dp, deathSquash, 1);

    tongue.visible = current.alive;
    for (const em of eyeMeshes) {
      em.scale.set(0.064, current.alive ? 0.064 : 0.022, 0.064);
    }
    for (const pm of pupilMeshes) {
      pm.visible = current.alive;
    }

    shieldSphere.visible = current.alive && current.shieldMs > 0;
    if (shieldSphere.visible) {
      const pulse = 0.46 * (1 + Math.sin(timeSec * 6) * 0.08);
      shieldSphere.scale.setScalar(pulse);
    }

    deathRing.visible = isDeadPlayerVisible;
    if (isDeadPlayerVisible) {
      const ringPulse = 0.56 + Math.sin(timeSec * 8) * 0.08 + dp * 0.16;
      deathRing.scale.setScalar(ringPulse);
      SHARED_DEATH_RING_MAT.opacity = 0.5 + 0.35 * (1 - dp * 0.5);
    }

    // Place overlapping curved low-poly pods from neck to tail
    const totalNodes = spine.length;
    const avgStepDist =
      totalNodes > 1
        ? Math.max(
            0.22,
            Math.min(
              0.56,
              Math.hypot(
                spine[1].x - spine[0].x,
                spine[1].z - spine[0].z,
              ) * 1.18,
            ),
          )
        : 0.42;
    const podLength = Math.max(0.4, avgStepDist * 1.56);

    for (let i = 0; i < bodyPods.length; i++) {
      const pod = bodyPods[i];
      const shadow = podShadows[i];

      // Node 0 sits right under the cranium/neck bridge; final node gets tapered tail cone
      if (i === 0 || i >= totalNodes - 1) {
        pod.visible = false;
        shadow.visible = false;
        continue;
      }

      const node = spine[i];
      const u = node.u;
      const tailTaper = u > 0.72 ? 1 - ((u - 0.72) / 0.28) * 0.44 : 1;
      const neckEase = u < 0.08 ? 0.94 + (u / 0.08) * 0.06 : 1;
      const r = SNAKE_BODY_RADIUS * tailTaper * neckEase;

      pod.position.set(node.x, bodyCenterY, node.z);
      _dirVec.set(node.tx, 0, node.tz).normalize();
      _quat.setFromUnitVectors(_upAxis, _dirVec);
      pod.quaternion.copy(_quat);
      pod.scale.set(r, podLength, r * deathSquash);
      pod.visible = true;

      if (i % 2 === 1) {
        shadow.position.set(node.x, 0.015, node.z);
        shadow.scale.setScalar(r * 1.35);
        shadow.visible = true;
      } else {
        shadow.visible = false;
      }
    }

    // Tapered low-poly tail tip at final spine node
    if (totalNodes >= 2) {
      const tailNode = spine[totalNodes - 1];
      const prevTail = spine[totalNodes - 2];
      _dirVec.set(tailNode.x - prevTail.x, 0, tailNode.z - prevTail.z);
      if (_dirVec.lengthSq() < 1e-6) {
        _dirVec.set(tailNode.tx, 0, tailNode.tz);
      }
      _dirVec.normalize();
      _quat.setFromUnitVectors(_upAxis, _dirVec);
      const tailR = SNAKE_BODY_RADIUS * 0.56;
      tailTipMesh.position.set(tailNode.x, bodyCenterY, tailNode.z);
      tailTipMesh.quaternion.copy(_quat);
      tailTipMesh.scale.set(tailR, 0.52, tailR * deathSquash);
      tailTipMesh.visible = true;
    } else {
      tailTipMesh.visible = false;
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

