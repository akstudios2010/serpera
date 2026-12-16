import {
  directionVector,
  isOppositeDirection,
} from './engine';
import {
  getOpenWorldBaseIntervalMs,
  getOpenWorldBoundaryDistance,
  isInsideOpenWorld,
  OPEN_WORLD_COLS,
  OPEN_WORLD_INITIAL_SNAKE_LENGTH,
  OPEN_WORLD_MAX_POWERUPS,
  OPEN_WORLD_TARGET_MAX_FOODS,
  OPEN_WORLD_TARGET_MIN_FOODS,
  spawnFoodCluster,
  type FoodClusterTier,
  type OpenWorldBoundaryDistanceInfo,
} from './openWorldEngine';
import {
  ETERNAL_SHIELD_COOLDOWN_MS,
  ETERNAL_SHIELD_FLASH_MS,
  MAGNET_PULL_SPEED_CELLS_PER_SEC,
  MAGNET_RADIUS_CELLS,
  getFoodCountIncrement,
  getFoodRewardMultiplier,
} from './powerups';
import { DEFAULT_SKIN_ID, getSkinById, SNAKE_SKINS } from './skins';
import type {
  ActivePlayerAbilities,
  Direction,
  GridPoint,
  NaturalFoodId,
  SpeedPreset,
  WorldCollectibleItem,
} from './types';

export const SNAKE_3D_GRID_SIZE = OPEN_WORLD_COLS;
export const SNAKE_3D_BASE_STEP_MS = getOpenWorldBaseIntervalMs('standard');
export const SNAKE_3D_POWERUP_DURATION_MS = 10_000;
export const SNAKE_3D_BOT_RESPAWN_MS = 3_500;
export const SNAKE_3D_INITIAL_FOOD_COUNT = 260;
export const SNAKE_3D_MAX_POWERUPS = OPEN_WORLD_MAX_POWERUPS;
export const SNAKE_3D_INTRO_WIDE_HOLD_MS = 900;
export const SNAKE_3D_INTRO_ZOOM_MS = 1_650;

export type Snake3DIntroPhase = 'wide_hold' | 'zooming' | 'active';

export interface Snake3DInitOptions {
  botCount?: number;
  speedPreset?: SpeedPreset;
  skinId?: string;
  accentColor?: string;
  cinematicIntro?: boolean;
}

export const FRUIT_3D_TYPES = [
  'apple',
  'strawberry',
  'orange',
  'banana',
  'watermelon',
  'grapes',
  'pineapple',
  'cherry',
] as const;

export type Fruit3DType = (typeof FRUIT_3D_TYPES)[number];

export type PowerUp3DKind = 'magnet' | 'shield' | 'speed' | 'double-food';

export type Snake3DHatStyle = 'hat' | 'horns' | 'crown' | 'none';

export interface Vector2XZ {
  x: number;
  z: number;
}

export type HeadRelativeCommand =
  | 'FORWARD'
  | 'TURN_LEFT'
  | 'TURN_RIGHT'
  | 'BACKWARD';

export interface Snake3DActor {
  id: string;
  name: string;
  isBot: boolean;
  skinId?: string;
  color: string;
  accentColor: string;
  hatStyle: Snake3DHatStyle;
  segments: GridPoint[];
  prevSegments: GridPoint[];
  direction: Direction;
  headYaw: number;
  directionQueue: Direction[];
  score: number;
  pendingGrowth: number;
  moveAccumulatorMs: number;
  alive: boolean;
  respawnTimerMs: number;
  magnetMs: number;
  shieldMs: number;
  speedMs: number;
  doubleFoodMs: number;
  eternalShieldCooldownMs?: number;
  eternalShieldFlashMs?: number;
}

export interface Fruit3DItem {
  id: number;
  x: number;
  z: number;
  floatX: number;
  floatZ: number;
  kind: Fruit3DType;
  pulledById: string | null;
}

export interface PowerUp3DItem {
  id: number;
  x: number;
  z: number;
  kind: PowerUp3DKind;
  ttlMs: number;
}

export interface Snake3DState {
  matchId: string;
  gridSize: number;
  speedPreset?: SpeedPreset;
  introPhase: Snake3DIntroPhase;
  introElapsedMs: number;
  snakes: Snake3DActor[];
  fruits: Fruit3DItem[];
  nextFruitId: number;
  powerUps: PowerUp3DItem[];
  nextPowerUpId: number;
  powerUpSpawnTimerMs: number;
  worldCollectibles?: WorldCollectibleItem[];
  elapsedMs: number;
  kills: number;
  deathReason?: 'boundary' | 'collision' | 'self' | null;
  killerName?: string | null;
  status: 'playing' | 'gameover';
}

export interface Snake3DStepResult {
  state: Snake3DState;
  playerAte: { x: number; z: number; kind: Fruit3DType }[];
  playerFoodCountDelta?: number;
  playerPickedPowerUp: PowerUp3DKind | null;
  playerKilledBot: boolean;
  playerDied: boolean;
  eternalShieldTriggered?: boolean;
  hudChanged: boolean;
}

const ALL_DIRS: Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
let nextSnake3DMatchSeq = 1;
const POWERUP_3D_KINDS: PowerUp3DKind[] = [
  'magnet',
  'shield',
  'speed',
  'double-food',
];

function mapNaturalFoodToFruit3D(kind: NaturalFoodId): Fruit3DType {
  switch (kind) {
    case 'apple':
    case 'strawberry':
    case 'orange':
    case 'banana':
    case 'watermelon':
    case 'grapes':
    case 'pineapple':
    case 'cherry':
      return kind;
    case 'pear':
    case 'kiwi':
      return 'apple';
    case 'blueberry':
    case 'plum':
      return 'grapes';
    case 'mango':
    case 'peach':
      return 'orange';
    default:
      return 'apple';
  }
}

export function getSnake3DSpeedBaseMs(
  speedPreset: SpeedPreset = 'standard',
): number {
  return getOpenWorldBaseIntervalMs(speedPreset);
}

function getEffective3DStepMs(
  actor: Snake3DActor,
  speedPreset: SpeedPreset = 'standard',
): number {
  const base = getSnake3DSpeedBaseMs(speedPreset);
  if (actor.speedMs > 0) {
    return Math.round(base / 1.48);
  }
  return base;
}

function getTargetFruitPoolCount(gridSize: number): number {
  if (gridSize >= 100) {
    return Math.min(
      OPEN_WORLD_TARGET_MAX_FOODS,
      Math.max(OPEN_WORLD_TARGET_MIN_FOODS, Math.round(gridSize * 1.65)),
    );
  }
  return Math.max(14, Math.round(gridSize * 1.35));
}

function build3DOccupancyGrid(
  snakes: readonly Snake3DActor[],
  gridSize: number,
): Int32Array {
  const grid = new Int32Array(gridSize * gridSize);
  grid.fill(-1);
  for (let i = 0; i < snakes.length; i++) {
    const s = snakes[i];
    if (!s.alive) continue;
    for (const seg of s.segments) {
      if (isInsideOpenWorld(seg.x, seg.y, gridSize, gridSize)) {
        grid[seg.y * gridSize + seg.x] = i;
      }
    }
  }
  return grid;
}

function build3DFruitGrid(
  fruits: readonly Fruit3DItem[],
  gridSize: number,
): Int32Array {
  const grid = new Int32Array(gridSize * gridSize);
  grid.fill(-1);
  for (let i = 0; i < fruits.length; i++) {
    const f = fruits[i];
    if (isInsideOpenWorld(f.x, f.z, gridSize, gridSize)) {
      grid[f.z * gridSize + f.x] = i;
    }
  }
  return grid;
}

function createBotTemplate(
  index: number,
  playerSkinId: string,
): {
  id: string;
  name: string;
  skinId: string;
  color: string;
  accentColor: string;
  hatStyle: Snake3DHatStyle;
  startDir: Direction;
} {
  const pool = SNAKE_SKINS.filter((s) => s.id !== playerSkinId);
  const chosenSkin =
    pool.length > 0
      ? pool[(index * 7 + 3) % pool.length]
      : getSkinById(playerSkinId);
  const hats: Snake3DHatStyle[] = ['horns', 'crown', 'none', 'horns'];
  const dirs: Direction[] = ['RIGHT', 'LEFT', 'DOWN', 'UP'];
  return {
    id: `bot-${index + 1}`,
    name: `Bot ${index + 1}`,
    skinId: chosenSkin.id,
    color: chosenSkin.primaryColor,
    accentColor: chosenSkin.accentColor,
    hatStyle: hats[index % hats.length],
    startDir: dirs[index % dirs.length],
  };
}

function isCellOccupied3D(
  snakes: readonly Snake3DActor[],
  x: number,
  z: number,
): boolean {
  for (const s of snakes) {
    if (!s.alive) continue;
    for (const seg of s.segments) {
      if (seg.x === x && seg.y === z) return true;
    }
  }
  return false;
}

function spawnSafeSegments3D(
  gridSize: number,
  snakes: readonly Snake3DActor[],
  length: number,
  dir: Direction,
  rng: () => number,
): GridPoint[] {
  const v = directionVector(dir);
  const margin = Math.min(10, Math.floor(gridSize / 4));
  const usable = Math.max(1, gridSize - margin * 2);
  for (let attempt = 0; attempt < 100; attempt++) {
    const hx = margin + Math.floor(rng() * usable);
    const hz = margin + Math.floor(rng() * usable);
    let ok = true;
    // Require clear runway ahead of head inside Open World bounds
    for (let step = 1; step <= 6; step++) {
      const ax = hx + v.x * step;
      const az = hz + v.y * step;
      if (
        !isInsideOpenWorld(ax, az, gridSize, gridSize) ||
        isCellOccupied3D(snakes, ax, az)
      ) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    const segs: GridPoint[] = [];
    for (let i = 0; i < length; i++) {
      const sx = hx - v.x * i;
      const sz = hz - v.y * i;
      if (
        !isInsideOpenWorld(sx, sz, gridSize, gridSize) ||
        isCellOccupied3D(snakes, sx, sz)
      ) {
        ok = false;
        break;
      }
      segs.push({ x: sx, y: sz });
    }
    if (ok) return segs;
  }
  const fallbackHeadX = Math.max(length + 1, Math.min(gridSize - 3, Math.floor(gridSize / 2)));
  const fallbackHeadZ = Math.max(length + 1, Math.min(gridSize - 3, Math.floor(gridSize / 2)));
  const segs: GridPoint[] = [];
  for (let i = 0; i < length; i++) {
    segs.push({
      x: Math.max(0, Math.min(gridSize - 1, fallbackHeadX - v.x * i)),
      y: Math.max(0, Math.min(gridSize - 1, fallbackHeadZ - v.y * i)),
    });
  }
  return segs;
}

function appendClusteredFruits3D(
  gridSize: number,
  snakes: readonly Snake3DActor[],
  existingFruits: Fruit3DItem[],
  targetTotal: number,
  nextFruitIdStart: number,
  rng: () => number,
): number {
  const occupancy = build3DOccupancyGrid(snakes, gridSize);
  const foodGrid = build3DFruitGrid(existingFruits, gridSize);
  let nextId = nextFruitIdStart;
  let guard = 0;

  while (existingFruits.length < targetTotal && guard < 100) {
    guard += 1;
    const roll = rng();
    const tier: FoodClusterTier =
      roll < 0.45 ? 'small' : roll < 0.8 ? 'medium' : 'large';
    const batch = spawnFoodCluster(
      gridSize,
      gridSize,
      occupancy,
      foodGrid,
      nextId,
      tier,
      rng,
    );
    nextId = batch.nextFoodId;
    for (const f of batch.foods) {
      existingFruits.push({
        id: f.id,
        x: f.x,
        z: f.y,
        floatX: f.floatX,
        floatZ: f.floatY,
        kind: mapNaturalFoodToFruit3D(f.foodKind),
        pulledById: null,
      });
    }
  }
  return nextId;
}

export function createInitialSnake3DState(
  playerName = 'Player',
  playerColor?: string,
  rng: () => number = Math.random,
  gridSize: number = SNAKE_3D_GRID_SIZE,
  options?: Snake3DInitOptions,
): Snake3DState {
  const center = Math.floor(gridSize / 2);
  const skin = getSkinById(options?.skinId ?? DEFAULT_SKIN_ID);
  const resolvedPlayerColor = playerColor ?? skin.primaryColor;
  const accentColor = options?.accentColor ?? skin.accentColor;
  const initLen = OPEN_WORLD_INITIAL_SNAKE_LENGTH;

  const playerSegs: GridPoint[] = [];
  for (let i = 0; i < initLen; i++) {
    playerSegs.push({
      x: Math.max(0, Math.min(gridSize - 1, center - i)),
      y: center,
    });
  }

  const botCount = Math.max(
    0,
    Math.min(4, Math.round(options?.botCount ?? 4)),
  );
  const speedPreset: SpeedPreset = options?.speedPreset ?? 'standard';

  const player: Snake3DActor = {
    id: 'player',
    name: playerName.trim() || 'Player',
    isBot: false,
    skinId: skin.id,
    color: resolvedPlayerColor,
    accentColor,
    hatStyle: 'hat',
    segments: playerSegs,
    prevSegments: playerSegs.map((s) => ({ ...s })),
    direction: 'RIGHT',
    headYaw: directionToYaw('RIGHT'),
    directionQueue: [],
    score: 0,
    pendingGrowth: 0,
    moveAccumulatorMs: 0,
    alive: true,
    respawnTimerMs: 0,
    magnetMs: 0,
    shieldMs: 0,
    speedMs: 0,
    doubleFoodMs: 0,
    eternalShieldCooldownMs: 0,
    eternalShieldFlashMs: 0,
  };

  const snakes: Snake3DActor[] = [player];
  // Position first bots close enough to feel alive in the 160x160 world while honoring edge margins
  const spread = Math.max(10, Math.min(26, Math.floor(gridSize * 0.14)));
  const outerSpread = Math.max(12, Math.floor(gridSize * 0.28));
  const botAnchors = [
    { x: center + spread, z: Math.max(8, center - Math.floor(spread * 0.7)) },
    { x: Math.max(8, center - spread), z: Math.min(gridSize - 9, center + Math.floor(spread * 0.8)) },
    { x: Math.max(8, center - outerSpread), z: Math.max(8, center - outerSpread) },
    { x: Math.min(gridSize - 9, center + outerSpread), z: Math.min(gridSize - 9, center + outerSpread) },
  ];

  for (let b = 0; b < botCount; b++) {
    const tmpl = createBotTemplate(b, skin.id);
    const v = directionVector(tmpl.startDir);
    const anchor = botAnchors[b];
    const segs: GridPoint[] = [];
    for (let i = 0; i < initLen; i++) {
      segs.push({
        x: Math.max(1, Math.min(gridSize - 2, anchor.x - v.x * i)),
        y: Math.max(1, Math.min(gridSize - 2, anchor.z - v.y * i)),
      });
    }
    snakes.push({
      id: tmpl.id,
      name: tmpl.name,
      isBot: true,
      skinId: tmpl.skinId,
      color: tmpl.color,
      accentColor: tmpl.accentColor,
      hatStyle: tmpl.hatStyle,
      segments: segs,
      prevSegments: segs.map((s) => ({ ...s })),
      direction: tmpl.startDir,
      headYaw: directionToYaw(tmpl.startDir),
      directionQueue: [],
      score: 0,
      pendingGrowth: 0,
      moveAccumulatorMs: 0,
      alive: true,
      respawnTimerMs: 0,
      magnetMs: 0,
      shieldMs: 0,
      speedMs: 0,
      doubleFoodMs: 0,
    });
  }

  const fruits: Fruit3DItem[] = [];
  let nextFruitId = 1;

  // Seed a few immediate fruits ahead/near player spawn so opening View 1 & View 2 look lively
  const nearbyOffsets: [number, number, Fruit3DType][] = [
    [6, 0, 'apple'],
    [10, -3, 'banana'],
    [12, 4, 'orange'],
    [-5, -5, 'grapes'],
    [4, 6, 'strawberry'],
    [16, -2, 'watermelon'],
    [-7, 5, 'pineapple'],
    [8, -7, 'cherry'],
  ];
  for (const [dx, dz, kind] of nearbyOffsets) {
    const fx = center + dx;
    const fz = center + dz;
    if (
      isInsideOpenWorld(fx, fz, gridSize, gridSize) &&
      !isCellOccupied3D(snakes, fx, fz)
    ) {
      fruits.push({
        id: nextFruitId++,
        x: fx,
        z: fz,
        floatX: fx,
        floatZ: fz,
        kind,
        pulledById: null,
      });
    }
  }

  const targetFoodCount = getTargetFruitPoolCount(gridSize);
  nextFruitId = appendClusteredFruits3D(
    gridSize,
    snakes,
    fruits,
    targetFoodCount,
    nextFruitId,
    rng,
  );

  const powerUps: PowerUp3DItem[] = [
    {
      id: 1,
      x: Math.min(gridSize - 3, center + 9),
      z: Math.max(2, center - 6),
      kind: 'speed',
      ttlMs: 22_000,
    },
    {
      id: 2,
      x: Math.max(2, center - 9),
      z: Math.min(gridSize - 3, center + 7),
      kind: 'double-food',
      ttlMs: 22_000,
    },
  ];

  const cinematicIntro = Boolean(options?.cinematicIntro);

  return {
    matchId: `3d-${Date.now()}-${nextSnake3DMatchSeq++}`,
    gridSize,
    speedPreset,
    introPhase: cinematicIntro ? 'wide_hold' : 'active',
    introElapsedMs: 0,
    snakes,
    fruits,
    nextFruitId,
    powerUps,
    nextPowerUpId: 3,
    powerUpSpawnTimerMs: 7_500,
    worldCollectibles: [],
    elapsedMs: 0,
    kills: 0,
    deathReason: null,
    killerName: null,
    status: 'playing',
  };
}

export function directionToYaw(dir: Direction): number {
  const v = directionVector(dir);
  return Math.atan2(v.x, v.y);
}

export function getHeadForwardVector(yaw: number): Vector2XZ {
  return {
    x: Math.sin(yaw),
    z: Math.cos(yaw),
  };
}

export function getHeadRightVector(yaw: number): Vector2XZ {
  // Forward x WorldUp (0, 1, 0) in right-handed Y-up coordinates: (-fz, fx)
  const f = getHeadForwardVector(yaw);
  return {
    x: -f.z,
    z: f.x,
  };
}

export function getHeadLeftVector(yaw: number): Vector2XZ {
  // WorldUp x Forward = -Right = (fz, -fx)
  const r = getHeadRightVector(yaw);
  return {
    x: -r.x,
    z: -r.z,
  };
}

export function vectorXZToDirection(vec: Vector2XZ): Direction {
  if (Math.abs(vec.x) >= Math.abs(vec.z)) {
    return vec.x >= 0 ? 'RIGHT' : 'LEFT';
  }
  return vec.z >= 0 ? 'DOWN' : 'UP';
}

export function computeHeadRelativeDirection(
  headYaw: number,
  command: HeadRelativeCommand,
): Direction | null {
  if (command === 'FORWARD') {
    return vectorXZToDirection(getHeadForwardVector(headYaw));
  }
  if (command === 'TURN_LEFT') {
    return vectorXZToDirection(getHeadLeftVector(headYaw));
  }
  if (command === 'TURN_RIGHT') {
    return vectorXZToDirection(getHeadRightVector(headYaw));
  }
  // 180-degree reverse into the snake's own body is disabled
  return null;
}

export function getPlannedSnake3DHeadYaw(player: Snake3DActor): number {
  if (player.directionQueue.length > 0) {
    return directionToYaw(
      player.directionQueue[player.directionQueue.length - 1],
    );
  }
  const dirYaw = directionToYaw(player.direction);
  if (typeof player.headYaw === 'number' && Number.isFinite(player.headYaw)) {
    const yawDir = vectorXZToDirection(getHeadForwardVector(player.headYaw));
    if (yawDir === player.direction) {
      return player.headYaw;
    }
  }
  return dirYaw;
}

export function easeInOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

export const SNAKE_3D_CAMERA_BASE_POS_DAMPING = 26;
export const SNAKE_3D_CAMERA_BASE_YAW_DAMPING = 18;
/** Smooth 75-80% camera follow & rotation speed adjustment for 3D Snake gameplay */
export const SNAKE_3D_CAMERA_SPEED_SCALE = 0.775;
export const SNAKE_3D_CAMERA_POS_DAMPING =
  SNAKE_3D_CAMERA_BASE_POS_DAMPING * SNAKE_3D_CAMERA_SPEED_SCALE;
export const SNAKE_3D_CAMERA_YAW_DAMPING =
  SNAKE_3D_CAMERA_BASE_YAW_DAMPING * SNAKE_3D_CAMERA_SPEED_SCALE;

export function computeSnake3DCameraSmoothingAlphas(
  dtSec: number,
  speedScale = SNAKE_3D_CAMERA_SPEED_SCALE,
): { posAlpha: number; yawAlpha: number } {
  const clampedDt = Math.max(0.001, Math.min(0.05, dtSec));
  const safeScale = Math.max(0.1, Math.min(2, speedScale));
  return {
    posAlpha:
      1 - Math.exp(-SNAKE_3D_CAMERA_BASE_POS_DAMPING * safeScale * clampedDt),
    yawAlpha:
      1 - Math.exp(-SNAKE_3D_CAMERA_BASE_YAW_DAMPING * safeScale * clampedDt),
  };
}

export interface Snake3DDeathCameraPose {
  posX: number;
  posY: number;
  posZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  fov: number;
}

/**
 * Frames the defeated 3D snake inside the 3D Death Screen showcase from a dramatic
 * elevated 3/4 hero angle showing the head, curved segmented body, and impact surroundings.
 */
export function computeSnake3DDeathCameraPose(params: {
  headWorldX: number;
  headWorldZ: number;
  bodyCenterX: number;
  bodyCenterZ: number;
  bodyExtent: number;
  headYaw: number;
  orbitAngleRad?: number;
}): Snake3DDeathCameraPose {
  const {
    headWorldX,
    headWorldZ,
    bodyCenterX,
    bodyCenterZ,
    bodyExtent,
    headYaw,
    orbitAngleRad = 0,
  } = params;
  const targetX = headWorldX * 0.45 + bodyCenterX * 0.55;
  const targetZ = headWorldZ * 0.45 + bodyCenterZ * 0.55;
  const targetY = 0.24;

  const safeExtent = Number.isFinite(bodyExtent) ? Math.max(1, bodyExtent) : 2.5;
  const radius = Math.max(3.1, Math.min(6.4, 2.7 + safeExtent * 0.62));
  const posY = Math.max(1.85, Math.min(4.1, 1.55 + safeExtent * 0.36));
  const viewAngle = headYaw + Math.PI * 0.72 + orbitAngleRad;

  return {
    posX: targetX + Math.sin(viewAngle) * radius,
    posY,
    posZ: targetZ + Math.cos(viewAngle) * radius,
    targetX,
    targetY,
    targetZ,
    fov: 38,
  };
}

export interface Snake3DCameraPose {
  posX: number;
  posY: number;
  posZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  fov: number;
}

/**
 * Computes exact 3D camera placement across the three states:
 * - wide_hold (View 1): elevated 3/4 oblique diagonal overview framing snake, bots, fruits & arena
 * - zooming: smooth spherical/crane descent rotating around behind the snake without clipping
 * - active (View 2): low/medium behind-the-snake 3rd-person follow camera along headYaw
 */
export function computeSnake3DCameraPose(params: {
  headWorldX: number;
  headWorldZ: number;
  camYaw: number;
  introPhase: Snake3DIntroPhase;
  introElapsedMs: number;
}): Snake3DCameraPose {
  const { headWorldX, headWorldZ, camYaw, introPhase, introElapsedMs } = params;
  const fwd = getHeadForwardVector(camYaw);
  const right = getHeadRightVector(camYaw);

  // View 1 (wide oblique 3/4 overview tuned for scaled rounded snake + arena overview)
  const v1Back = 6.8;
  const v1Right = 10.6;
  const v1Height = 7.8;
  const v1Fov = 44;
  const v1TargetFwd = 1.6;
  const v1TargetY = 0.28;

  // View 2 (behind-the-snake 3rd-person chase camera aligned closely to scaled snake)
  const v2Back = 5.4;
  const v2Height = 2.65;
  const v2Fov = 50;
  const v2TargetFwd = 6.5;
  const v2TargetY = 0.36;

  let progress = 1;
  if (introPhase === 'wide_hold') {
    progress = 0;
  } else if (introPhase === 'zooming') {
    const raw =
      (introElapsedMs - SNAKE_3D_INTRO_WIDE_HOLD_MS) /
      Math.max(1, SNAKE_3D_INTRO_ZOOM_MS);
    progress = easeInOutCubic(raw);
  }

  // Cylindrical crane arc around behind the head so the camera sweeps cleanly around the tail
  const theta1 = Math.atan2(v1Right, v1Back);
  const r1 = Math.hypot(v1Back, v1Right);
  const theta = theta1 * (1 - progress);
  const r = r1 + (v2Back - r1) * progress;

  const backDist = r * Math.cos(theta);
  const rightDist = r * Math.sin(theta);
  const posY = v1Height + (v2Height - v1Height) * progress;

  const targetFwd = v1TargetFwd + (v2TargetFwd - v1TargetFwd) * progress;
  const targetY = v1TargetY + (v2TargetY - v1TargetY) * progress;
  const fov = v1Fov + (v2Fov - v1Fov) * progress;

  return {
    posX: headWorldX - fwd.x * backDist + right.x * rightDist,
    posY,
    posZ: headWorldZ - fwd.z * backDist + right.z * rightDist,
    targetX: headWorldX + fwd.x * targetFwd,
    targetY,
    targetZ: headWorldZ + fwd.z * targetFwd,
    fov,
  };
}

export function enqueueSnake3DDirection(
  state: Snake3DState,
  dir: Direction,
): Snake3DState {
  if (state.status !== 'playing' || state.introPhase !== 'active') return state;
  const player = state.snakes[0];
  if (!player || !player.alive) return state;
  const planned =
    player.directionQueue.length > 0
      ? player.directionQueue[player.directionQueue.length - 1]
      : player.direction;
  if (dir === planned || isOppositeDirection(dir, planned)) {
    return state;
  }
  if (player.directionQueue.length >= 2) {
    return state;
  }
  const nextSnakes = state.snakes.slice();
  nextSnakes[0] = {
    ...player,
    directionQueue: [...player.directionQueue, dir],
  };
  return { ...state, snakes: nextSnakes };
}

export function enqueueSnake3DRelativeCommand(
  state: Snake3DState,
  command: HeadRelativeCommand,
): Snake3DState {
  if (state.status !== 'playing' || state.introPhase !== 'active') return state;
  if (command === 'FORWARD' || command === 'BACKWARD') {
    return state;
  }
  const player = state.snakes[0];
  if (!player || !player.alive) return state;
  if (player.directionQueue.length >= 2) return state;

  const activeHeadYaw = getPlannedSnake3DHeadYaw(player);
  const targetDir = computeHeadRelativeDirection(activeHeadYaw, command);
  if (!targetDir) return state;

  return enqueueSnake3DDirection(state, targetDir);
}

export function getSnake3DBoundaryInfo(
  state: Snake3DState | null,
): OpenWorldBoundaryDistanceInfo | null {
  if (!state) return null;
  const head = state.snakes[0]?.segments[0];
  if (!head) return null;
  return getOpenWorldBoundaryDistance(head.x, head.y, state.gridSize, state.gridSize);
}

function chooseBot3DDirection(
  bot: Snake3DActor,
  botIndex: number,
  snakes: readonly Snake3DActor[],
  fruits: readonly Fruit3DItem[],
  gridSize: number,
  rng: () => number,
): Direction {
  const head = bot.segments[0];
  if (!head) return bot.direction;

  let nearestFruit: Fruit3DItem | null = null;
  let bestDist = Infinity;
  const stride = Math.max(1, Math.floor(fruits.length / 24));
  const offset = (botIndex * 3) % stride;
  for (let i = offset; i < fruits.length; i += stride) {
    const f = fruits[i];
    const d = Math.abs(head.x - f.x) + Math.abs(head.y - f.z);
    if (d < bestDist) {
      bestDist = d;
      nearestFruit = f;
    }
  }

  let bestDir = bot.direction;
  let bestScore = -Infinity;

  for (const dir of ALL_DIRS) {
    if (isOppositeDirection(dir, bot.direction)) continue;
    const v = directionVector(dir);
    const nx = head.x + v.x;
    const nz = head.y + v.y;
    if (!isInsideOpenWorld(nx, nz, gridSize, gridSize)) continue;
    if (isCellOccupied3D(snakes, nx, nz)) continue;

    let openLookahead = 0;
    for (const ld of ALL_DIRS) {
      const lv = directionVector(ld);
      const lx = nx + lv.x;
      const lz = nz + lv.y;
      if (
        isInsideOpenWorld(lx, lz, gridSize, gridSize) &&
        !isCellOccupied3D(snakes, lx, lz)
      ) {
        openLookahead += 1;
      }
    }

    const edgeMargin = Math.min(nx, gridSize - 1 - nx, nz, gridSize - 1 - nz);
    const edgeBonus = Math.min(5, edgeMargin) * 0.85;

    let score = openLookahead * 2.1 + edgeBonus;
    if (nearestFruit) {
      const distAfter =
        Math.abs(nx - nearestFruit.x) + Math.abs(nz - nearestFruit.z);
      score += (bestDist - distAfter) * 4;
    }
    if (dir === bot.direction) score += 0.4;
    if (openLookahead === 0) score -= 24;
    score += (rng() - 0.5) * 0.35;
    if (score > bestScore) {
      bestScore = score;
      bestDir = dir;
    }
  }
  return bestDir;
}

export function stepSnake3DState(
  state: Snake3DState,
  dtMs: number,
  rng: () => number = Math.random,
  abilities?: ActivePlayerAbilities,
): Snake3DStepResult {
  if (state.status !== 'playing' || dtMs <= 0) {
    return {
      state,
      playerAte: [],
      playerFoodCountDelta: 0,
      playerPickedPowerUp: null,
      playerKilledBot: false,
      playerDied: false,
      eternalShieldTriggered: false,
      hudChanged: false,
    };
  }

  // Gate all snake movement, bot logic, scoring, and timer during the cinematic intro camera sequence
  if (state.introPhase !== 'active') {
    const totalIntroMs = SNAKE_3D_INTRO_WIDE_HOLD_MS + SNAKE_3D_INTRO_ZOOM_MS;
    const nextIntroElapsed = state.introElapsedMs + dtMs;
    let nextPhase: Snake3DIntroPhase = 'wide_hold';
    if (nextIntroElapsed >= totalIntroMs) {
      nextPhase = 'active';
    } else if (nextIntroElapsed >= SNAKE_3D_INTRO_WIDE_HOLD_MS) {
      nextPhase = 'zooming';
    }
    return {
      state: {
        ...state,
        introPhase: nextPhase,
        introElapsedMs: Math.min(totalIntroMs, nextIntroElapsed),
      },
      playerAte: [],
      playerFoodCountDelta: 0,
      playerPickedPowerUp: null,
      playerKilledBot: false,
      playerDied: false,
      eternalShieldTriggered: false,
      hudChanged: nextPhase !== state.introPhase,
    };
  }

  const gridSize = state.gridSize;
  const dtSec = dtMs / 1000;
  let kills = state.kills;
  let hudChanged = false;
  let playerKilledBot = false;
  let playerDied = false;
  let eternalShieldTriggered = false;
  let playerFoodCountDelta = 0;
  let deathReason: Snake3DState['deathReason'] = state.deathReason ?? null;
  let killerName: Snake3DState['killerName'] = state.killerName ?? null;
  let playerPickedPowerUp: PowerUp3DKind | null = null;
  const playerAte: { x: number; z: number; kind: Fruit3DType }[] = [];

  const snakes: Snake3DActor[] = state.snakes.map((s) => ({
    ...s,
    segments: s.segments.map((pt) => ({ ...pt })),
    prevSegments: s.prevSegments.map((pt) => ({ ...pt })),
    directionQueue: s.directionQueue.slice(),
    magnetMs: Math.max(0, s.magnetMs - dtMs),
    shieldMs: Math.max(0, s.shieldMs - dtMs),
    speedMs: Math.max(0, s.speedMs - dtMs),
    doubleFoodMs: Math.max(0, s.doubleFoodMs - dtMs),
    eternalShieldCooldownMs: Math.max(0, (s.eternalShieldCooldownMs ?? 0) - dtMs),
    eternalShieldFlashMs: Math.max(0, (s.eternalShieldFlashMs ?? 0) - dtMs),
  }));

  // Respawn dead bots safely inside Open World bounds after respawn cooldown
  for (let i = 1; i < snakes.length; i++) {
    const bot = snakes[i];
    if (!bot.alive) {
      bot.respawnTimerMs = Math.max(0, bot.respawnTimerMs - dtMs);
      if (bot.respawnTimerMs <= 0) {
        const tmpl = createBotTemplate(i - 1, snakes[0]?.skinId ?? DEFAULT_SKIN_ID);
        const segs = spawnSafeSegments3D(
          gridSize,
          snakes,
          OPEN_WORLD_INITIAL_SNAKE_LENGTH,
          tmpl.startDir,
          rng,
        );
        bot.segments = segs;
        bot.prevSegments = segs.map((p) => ({ ...p }));
        bot.direction = tmpl.startDir;
        bot.headYaw = directionToYaw(tmpl.startDir);
        bot.directionQueue = [];
        bot.pendingGrowth = 0;
        bot.moveAccumulatorMs = 0;
        bot.alive = true;
        hudChanged = true;
      }
    }
  }

  let fruits = state.fruits.map((f) => ({ ...f }));
  let nextFruitId = state.nextFruitId;
  let powerUps = state.powerUps
    .map((p) => ({ ...p, ttlMs: p.ttlMs - dtMs }))
    .filter((p) => p.ttlMs > 0);
  let nextPowerUpId = state.nextPowerUpId;
  let powerUpSpawnTimerMs = state.powerUpSpawnTimerMs - dtMs;

  const hasSnakeMagnet = (s: Snake3DActor): boolean =>
    s.magnetMs > 0 || (!s.isBot && Boolean(abilities?.infiniteMagnet));

  const getSnakeWorldHeadXZ = (s: Snake3DActor): [number, number] => {
    const h = s.segments[0];
    const p = s.prevSegments[0] ?? h;
    const stepMs = getEffective3DStepMs(s, state.speedPreset ?? 'standard');
    const t = Math.max(0, Math.min(1, s.moveAccumulatorMs / Math.max(1, stepMs)));
    return [p.x + (h.x - p.x) * t, p.y + (h.y - p.y) * t];
  };

  // Non-wrapping Open World Magnet pull toward nearest active magnetized snake
  const remainingPullFruits: Fruit3DItem[] = [];
  for (const f of fruits) {
    let bestCollector: Snake3DActor | null = null;
    let bestDist = Infinity;
    let bestCaptureDist = Infinity;
    let bestPullDx = 0;
    let bestPullDz = 0;

    for (const s of snakes) {
      if (!s.alive || !s.segments[0] || !hasSnakeMagnet(s)) continue;
      const [ihx, ihz] = getSnakeWorldHeadXZ(s);
      const dxInterp = ihx - f.floatX;
      const dzInterp = ihz - f.floatZ;
      const distInterp = Math.hypot(dxInterp, dzInterp);
      const distGrid = Math.hypot(s.segments[0].x - f.floatX, s.segments[0].y - f.floatZ);
      const captureDist = Math.min(distInterp, distGrid);
      if (captureDist <= MAGNET_RADIUS_CELLS && captureDist < bestDist) {
        bestDist = captureDist;
        bestCaptureDist = captureDist;
        bestCollector = s;
        bestPullDx = dxInterp;
        bestPullDz = dzInterp;
      }
    }

    if (bestCollector) {
      const collectorStepMs = getEffective3DStepMs(
        bestCollector,
        state.speedPreset ?? 'standard',
      );
      const collectorSpeed = 1000 / Math.max(36, collectorStepMs);
      const pullSpeed = Math.max(MAGNET_PULL_SPEED_CELLS_PER_SEC, collectorSpeed + 8.0);
      const pull = pullSpeed * dtSec;
      const pullLen = Math.hypot(bestPullDx, bestPullDz);

      if (bestCaptureDist <= Math.max(0.84, pull + 0.25) || pullLen <= 0.001) {
        const mult = bestCollector.isBot
          ? bestCollector.doubleFoodMs > 0
            ? 2
            : 1
          : getFoodRewardMultiplier(abilities, bestCollector.doubleFoodMs > 0);
        bestCollector.score += mult;
        bestCollector.pendingGrowth += mult;
        hudChanged = true;
        if (!bestCollector.isBot) {
          playerFoodCountDelta += getFoodCountIncrement(abilities);
          playerAte.push({ x: f.x, z: f.z, kind: f.kind });
        }
        continue;
      }

      const step = Math.min(pullLen, pull);
      f.floatX = Math.max(
        0,
        Math.min(gridSize - 1, f.floatX + (bestPullDx / pullLen) * step),
      );
      f.floatZ = Math.max(
        0,
        Math.min(gridSize - 1, f.floatZ + (bestPullDz / pullLen) * step),
      );
      f.x = Math.max(0, Math.min(gridSize - 1, Math.round(f.floatX)));
      f.z = Math.max(0, Math.min(gridSize - 1, Math.round(f.floatZ)));
      f.pulledById = bestCollector.id;
    } else {
      f.pulledById = null;
    }

    remainingPullFruits.push(f);
  }
  fruits = remainingPullFruits;

  // Periodic power-up spawn safely inside Open World bounds
  if (powerUpSpawnTimerMs <= 0 && powerUps.length < SNAKE_3D_MAX_POWERUPS) {
    const pad = Math.min(8, Math.floor(gridSize / 4));
    const usable = Math.max(1, gridSize - pad * 2);
    for (let a = 0; a < 30; a++) {
      const px = pad + Math.floor(rng() * usable);
      const pz = pad + Math.floor(rng() * usable);
      if (!isCellOccupied3D(snakes, px, pz)) {
        powerUps.push({
          id: nextPowerUpId++,
          x: px,
          z: pz,
          kind: POWERUP_3D_KINDS[Math.floor(rng() * POWERUP_3D_KINDS.length)],
          ttlMs: 22_000,
        });
        break;
      }
    }
    powerUpSpawnTimerMs = 6_500 + Math.round(rng() * 4_500);
  } else if (powerUpSpawnTimerMs <= 0) {
    powerUpSpawnTimerMs = 4_000;
  }

  // Step grid ticks strictly 1 grid cell per fixed move interval (frame-rate independent)
  for (let pass = 0; pass < 2; pass++) {
    const moving: number[] = [];
    for (let i = 0; i < snakes.length; i++) {
      const s = snakes[i];
      if (!s.alive) continue;
      const stepMs = getEffective3DStepMs(s, state.speedPreset ?? 'standard');
      if (pass === 0) {
        s.moveAccumulatorMs = Math.min(s.moveAccumulatorMs + dtMs, stepMs * 2);
      }
      if (s.moveAccumulatorMs >= stepMs) {
        s.moveAccumulatorMs -= stepMs;
        moving.push(i);
      }
    }
    if (moving.length === 0) break;

    const intended = new Map<number, GridPoint>();
    for (const idx of moving) {
      const s = snakes[idx];
      let nextDir = s.direction;
      if (s.isBot) {
        nextDir = chooseBot3DDirection(s, idx, snakes, fruits, gridSize, rng);
      } else if (s.directionQueue.length > 0) {
        nextDir = s.directionQueue.shift()!;
      }
      s.direction = nextDir;
      s.headYaw = directionToYaw(nextDir);
      s.prevSegments = s.segments.map((pt) => ({ ...pt }));
      const v = directionVector(nextDir);
      intended.set(idx, {
        x: s.segments[0].x + v.x,
        y: s.segments[0].y + v.y,
      });
    }

    // 1. Check Red Boundary & Head-to-head / Body Collisions using exact Open World rules
    const headCounts = new Map<string, number[]>();
    for (const [idx, pt] of intended.entries()) {
      if (!isInsideOpenWorld(pt.x, pt.y, gridSize, gridSize)) continue;
      const k = `${pt.x},${pt.y}`;
      const list = headCounts.get(k) ?? [];
      list.push(idx);
      headCounts.set(k, list);
    }

    const died = new Set<number>();
    const killerByVictim = new Map<number, number>();
    const selfVictims = new Set<number>();
    const boundaryVictims = new Set<number>();

    for (const [idx, nextHead] of intended.entries()) {
      const s = snakes[idx];
      // Red Boundary is strictly lethal (cannot cross outside, even when shielded)
      if (!isInsideOpenWorld(nextHead.x, nextHead.y, gridSize, gridSize)) {
        died.add(idx);
        boundaryVictims.add(idx);
        continue;
      }

      const protectedNow =
        s.shieldMs > 0 || (!s.isBot && Boolean(abilities?.infiniteShield));
      const eternalReady =
        !s.isBot &&
        Boolean(abilities?.eternalShield) &&
        (s.eternalShieldCooldownMs ?? 0) <= 0;

      const key = `${nextHead.x},${nextHead.y}`;
      const sameCellHeads = headCounts.get(key);
      if (sameCellHeads && sameCellHeads.length > 1 && !protectedNow) {
        if (eternalReady) {
          s.eternalShieldCooldownMs = ETERNAL_SHIELD_COOLDOWN_MS;
          s.eternalShieldFlashMs = ETERNAL_SHIELD_FLASH_MS;
          eternalShieldTriggered = true;
          hudChanged = true;
        } else {
          died.add(idx);
          const other = sameCellHeads.find((o) => o !== idx);
          if (other !== undefined) killerByVictim.set(idx, other);
        }
        continue;
      }

      if (protectedNow) continue;

      for (let otherIdx = 0; otherIdx < snakes.length; otherIdx++) {
        const occ = snakes[otherIdx];
        if (!occ.alive) continue;
        const tailWillMove =
          intended.has(otherIdx) && occ.pendingGrowth === 0;
        const limit = tailWillMove ? occ.segments.length - 1 : occ.segments.length;
        let hit = false;
        for (let k = 0; k < limit; k++) {
          if (occ.segments[k].x === nextHead.x && occ.segments[k].y === nextHead.y) {
            hit = true;
            break;
          }
        }
        if (hit) {
          if (eternalReady) {
            s.eternalShieldCooldownMs = ETERNAL_SHIELD_COOLDOWN_MS;
            s.eternalShieldFlashMs = ETERNAL_SHIELD_FLASH_MS;
            eternalShieldTriggered = true;
            hudChanged = true;
            break;
          }
          died.add(idx);
          if (otherIdx === idx) {
            selfVictims.add(idx);
          } else {
            killerByVictim.set(idx, otherIdx);
          }
          break;
        }
      }
    }

    for (const deadIdx of died) {
      const deadSnake = snakes[deadIdx];
      deadSnake.alive = false;
      deadSnake.respawnTimerMs = SNAKE_3D_BOT_RESPAWN_MS;
      if (deadIdx === 0) {
        playerDied = true;
        if (boundaryVictims.has(deadIdx)) {
          deathReason = 'boundary';
          killerName = null;
        } else if (selfVictims.has(deadIdx)) {
          deathReason = 'self';
          killerName = null;
        } else {
          deathReason = 'collision';
          const killerIdx = killerByVictim.get(deadIdx);
          killerName =
            killerIdx !== undefined ? (snakes[killerIdx]?.name ?? null) : null;
        }
      } else {
        const killerIdx = killerByVictim.get(deadIdx);
        if (killerIdx === 0) {
          kills += 1;
          playerKilledBot = true;
        }
      }
      hudChanged = true;
    }

    for (const [idx, nextHead] of intended.entries()) {
      if (died.has(idx)) continue;
      const s = snakes[idx];
      if (s.pendingGrowth > 0) {
        s.pendingGrowth -= 1;
      } else if (s.segments.length > 0) {
        s.segments.pop();
      }
      s.segments.unshift(nextHead);

      // Eat fruits
      const fIdx = fruits.findIndex(
        (f) => f.x === nextHead.x && f.z === nextHead.y,
      );
      if (fIdx >= 0) {
        const eaten = fruits[fIdx];
        fruits.splice(fIdx, 1);
        const gain = s.isBot
          ? s.doubleFoodMs > 0
            ? 2
            : 1
          : getFoodRewardMultiplier(abilities, s.doubleFoodMs > 0);
        s.score += gain;
        s.pendingGrowth += gain;
        hudChanged = true;
        if (!s.isBot) {
          playerFoodCountDelta += getFoodCountIncrement(abilities);
          playerAte.push({ x: nextHead.x, z: nextHead.y, kind: eaten.kind });
        }
      }

      // Collect powerups
      const pIdx = powerUps.findIndex(
        (p) => p.x === nextHead.x && p.z === nextHead.y,
      );
      if (pIdx >= 0) {
        const picked = powerUps[pIdx];
        powerUps.splice(pIdx, 1);
        if (picked.kind === 'magnet') s.magnetMs = SNAKE_3D_POWERUP_DURATION_MS;
        else if (picked.kind === 'shield') s.shieldMs = SNAKE_3D_POWERUP_DURATION_MS;
        else if (picked.kind === 'speed') s.speedMs = SNAKE_3D_POWERUP_DURATION_MS;
        else s.doubleFoodMs = SNAKE_3D_POWERUP_DURATION_MS;
        if (!s.isBot) {
          playerPickedPowerUp = picked.kind;
        }
      }
    }
  }

  // Replenish Open World clustered foods when pool drops below minimum threshold
  const targetPool = getTargetFruitPoolCount(gridSize);
  const minPool = Math.floor(targetPool * 0.78);
  if (fruits.length < minPool) {
    nextFruitId = appendClusteredFruits3D(
      gridSize,
      snakes,
      fruits,
      targetPool,
      nextFruitId,
      rng,
    );
  }

  const nextStatus: Snake3DState['status'] = snakes[0]?.alive
    ? 'playing'
    : 'gameover';

  return {
    state: {
      ...state,
      snakes,
      fruits,
      nextFruitId,
      powerUps,
      nextPowerUpId,
      powerUpSpawnTimerMs,
      elapsedMs: state.elapsedMs + dtMs,
      kills,
      deathReason,
      killerName,
      status: nextStatus,
    },
    playerAte,
    playerFoodCountDelta,
    playerPickedPowerUp,
    playerKilledBot,
    playerDied,
    eternalShieldTriggered,
    hudChanged,
  };
}

export interface Snake3DSpineNode {
  x: number;
  z: number;
  tx: number;
  tz: number;
  u: number;
}

export interface Snake3DSpineOptions {
  nodesPerSegment?: number;
  cornerRadius?: number;
  slitherAmp?: number;
  slitherPhase?: number;
}

/**
 * Converts discrete interpolated grid segments into a smooth, natural curved
 * centerline (with beveled quadratic corners and uniform arc-length resampling)
 * so 3D snake bodies bend organically without rigid 90-degree elbows or gaps.
 */
export function buildSmoothSnake3DSpine(
  segments: readonly GridPoint[],
  prevSegments: readonly GridPoint[],
  half: number,
  interpT: number,
  options?: Snake3DSpineOptions,
): Snake3DSpineNode[] {
  if (segments.length === 0) return [];

  const t = Math.max(0, Math.min(1, interpT));
  const interp: { gx: number; gz: number }[] = new Array(segments.length);
  for (let i = 0; i < segments.length; i++) {
    const curr = segments[i];
    const prev = prevSegments[i] ?? curr;
    interp[i] = {
      gx: prev.x + (curr.x - prev.x) * t,
      gz: prev.y + (curr.y - prev.y) * t,
    };
  }

  // Preserve exact 90-degree elbows across interpolated segment links before rounding
  const rawPts: { x: number; z: number }[] = [
    { x: interp[0].gx - half + 0.5, z: interp[0].gz - half + 0.5 },
  ];
  for (let i = 1; i < segments.length; i++) {
    {
      const a = interp[i - 1];
      const b = interp[i];
      if (Math.abs(a.gx - b.gx) > 0.02 && Math.abs(a.gz - b.gz) > 0.02) {
        const corner = prevSegments[i - 1] ?? segments[i];
        const adx = Math.abs(a.gx - corner.x);
        const adz = Math.abs(a.gz - corner.y);
        const bdx = Math.abs(b.gx - corner.x);
        const bdz = Math.abs(b.gz - corner.y);
        const aAligned =
          (adx < 0.02 && adz <= 1.05 && adz > 0.02) ||
          (adz < 0.02 && adx <= 1.05 && adx > 0.02);
        const bAligned =
          (bdx < 0.02 && bdz <= 1.05 && bdz > 0.02) ||
          (bdz < 0.02 && bdx <= 1.05 && bdx > 0.02);
        if (aAligned && bAligned) {
          rawPts.push({
            x: corner.x - half + 0.5,
            z: corner.y - half + 0.5,
          });
        }
      }
    }
    rawPts.push({
      x: interp[i].gx - half + 0.5,
      z: interp[i].gz - half + 0.5,
    });
  }

  // Deduplicate tiny near-zero vertices
  const poly: { x: number; z: number }[] = [rawPts[0]];
  for (let i = 1; i < rawPts.length; i++) {
    const prev = poly[poly.length - 1];
    if (Math.hypot(rawPts[i].x - prev.x, rawPts[i].z - prev.z) > 0.02) {
      poly.push(rawPts[i]);
    }
  }

  if (poly.length === 1) {
    return [{ x: poly[0].x, z: poly[0].z, tx: 1, tz: 0, u: 0 }];
  }

  // Round sharp corners into smooth quadratic Bezier arcs
  const cornerRadius = options?.cornerRadius ?? 0.44;
  const curved: { x: number; z: number }[] = [poly[0]];
  for (let i = 1; i < poly.length - 1; i++) {
    const pPrev = poly[i - 1];
    const pCurr = poly[i];
    const pNext = poly[i + 1];

    const vInX = pCurr.x - pPrev.x;
    const vInZ = pCurr.z - pPrev.z;
    const lenIn = Math.hypot(vInX, vInZ);
    const vOutX = pNext.x - pCurr.x;
    const vOutZ = pNext.z - pCurr.z;
    const lenOut = Math.hypot(vOutX, vOutZ);

    if (lenIn < 0.02 || lenOut < 0.02) {
      curved.push(pCurr);
      continue;
    }

    const uInX = vInX / lenIn;
    const uInZ = vInZ / lenIn;
    const uOutX = vOutX / lenOut;
    const uOutZ = vOutZ / lenOut;
    const dot = uInX * uOutX + uInZ * uOutZ;

    // Straight segments pass straight through
    if (dot > 0.995) {
      curved.push(pCurr);
      continue;
    }

    const trim = Math.min(cornerRadius, lenIn * 0.44, lenOut * 0.44);
    const ax = pCurr.x - uInX * trim;
    const az = pCurr.z - uInZ * trim;
    const bx = pCurr.x + uOutX * trim;
    const bz = pCurr.z + uOutZ * trim;

    curved.push({ x: ax, z: az });
    for (const s of [0.25, 0.5, 0.75]) {
      const omt = 1 - s;
      curved.push({
        x: omt * omt * ax + 2 * omt * s * pCurr.x + s * s * bx,
        z: omt * omt * az + 2 * omt * s * pCurr.z + s * s * bz,
      });
    }
    curved.push({ x: bx, z: bz });
  }
  curved.push(poly[poly.length - 1]);

  // Compute cumulative arc length
  const cumLen = new Float64Array(curved.length);
  for (let i = 1; i < curved.length; i++) {
    cumLen[i] =
      cumLen[i - 1] +
      Math.hypot(curved[i].x - curved[i - 1].x, curved[i].z - curved[i - 1].z);
  }
  const totalLen = cumLen[curved.length - 1];
  if (totalLen <= 0.001) {
    return [{ x: curved[0].x, z: curved[0].z, tx: 1, tz: 0, u: 0 }];
  }

  const nodesPerSegment = Math.max(1, options?.nodesPerSegment ?? 2.4);
  const sampleCount = Math.max(
    4,
    Math.min(180, Math.round(Math.max(1, segments.length - 1) * nodesPerSegment) + 1),
  );
  const slitherAmp = options?.slitherAmp ?? 0;
  const slitherPhase = options?.slitherPhase ?? 0;

  const out: Snake3DSpineNode[] = new Array(sampleCount);
  let segCursor = 0;
  for (let k = 0; k < sampleCount; k++) {
    const u = k / (sampleCount - 1);
    const targetDist = u * totalLen;
    while (
      segCursor < curved.length - 2 &&
      cumLen[segCursor + 1] < targetDist
    ) {
      segCursor += 1;
    }
    const segStart = cumLen[segCursor];
    const segEnd = cumLen[segCursor + 1];
    const span = Math.max(1e-6, segEnd - segStart);
    const frac = Math.max(0, Math.min(1, (targetDist - segStart) / span));

    const p0 = curved[segCursor];
    const p1 = curved[segCursor + 1];
    let x = p0.x + (p1.x - p0.x) * frac;
    let z = p0.z + (p1.z - p0.z) * frac;

    let dx = p1.x - p0.x;
    let dz = p1.z - p0.z;
    const dLen = Math.hypot(dx, dz) || 1;
    const tx = dx / dLen;
    const tz = dz / dLen;

    if (slitherAmp > 0 && u > 0.05 && u < 0.96) {
      const envelope = Math.min(1, u * 4.5) * Math.min(1, (1 - u) * 5);
      const offset =
        Math.sin(u * Math.max(6, segments.length * 1.15) - slitherPhase) *
        slitherAmp *
        envelope;
      x += -tz * offset;
      z += tx * offset;
    }

    out[k] = { x, z, tx, tz, u };
  }

  // Smooth tangent directions gently across neighbors for seamless capsule alignment
  for (let k = 0; k < out.length; k++) {
    const prev = out[Math.max(0, k - 1)];
    const next = out[Math.min(out.length - 1, k + 1)];
    const vx = next.x - prev.x;
    const vz = next.z - prev.z;
    const len = Math.hypot(vx, vz);
    if (len > 1e-4) {
      out[k].tx = vx / len;
      out[k].tz = vz / len;
    }
  }

  return out;
}

