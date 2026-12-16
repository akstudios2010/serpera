import {
  directionVector,
  isOppositeDirection,
  type ActivePlayerAbilities,
} from './engine';
import { pickBalancedFoodType } from './foods';
import {
  decaySnakeEffectTimers,
  ETERNAL_SHIELD_COOLDOWN_MS,
  ETERNAL_SHIELD_FLASH_MS,
  getEffectiveIntervalMs,
  grantPowerUpEffect,
  isEternalShieldReady,
  isSnakeProtected,
  MAGNET_COLLECT_DISTANCE_CELLS,
  MAGNET_PULL_SPEED_CELLS_PER_SEC,
  MAGNET_RADIUS_CELLS,
  POWERUP_DURATION_MS,
  POWERUP_TTL_MS,
  RAT_LIFETIME_MS,
  RAT_STEP_INTERVAL_MS,
} from './powerups';
import { DEFAULT_SKIN_ID, getSkinById, SNAKE_SKINS } from './skins';
import type {
  Direction,
  GridPoint,
  NaturalFoodId,
  PowerUpKind,
  PowerUpProp,
  SpeedPreset,
  WorldCollectibleItem,
} from './types';

export const OPEN_WORLD_COLS = 160;
export const OPEN_WORLD_ROWS = 160;
export const OPEN_WORLD_INITIAL_SNAKE_LENGTH = 5;
export const OPEN_WORLD_TARGET_MIN_FOODS = 240;
export const OPEN_WORLD_TARGET_MAX_FOODS = 340;
export const OPEN_WORLD_MAX_POWERUPS = 8;

const ALL_DIRECTIONS: Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];
const POWERUP_KINDS: PowerUpKind[] = ['magnet', 'speed', 'shield'];

export type OpenWorldBotPolicy = 'cluster' | 'explorer' | 'cautious';

export interface OpenWorldSnake {
  id: string;
  name: string;
  isBot: boolean;
  policy: OpenWorldBotPolicy;
  skinId: string;
  color: string;
  bodyColor: string;
  outlineColor: string;
  highlightColor: string;
  segments: GridPoint[];
  prevSegments: GridPoint[];
  direction: Direction;
  directionQueue: Direction[];
  score: number;
  foodCollected: number;
  pendingGrowth: number;
  moveAccumulatorMs: number;
  alive: boolean;
  eliminations: number;
  magnetRemainingMs: number;
  shieldRemainingMs: number;
  speedRemainingMs: number;
  ratSpeedRemainingMs: number;
  ratProtectionRemainingMs: number;
  eternalShieldCooldownMs: number;
  eternalShieldFlashMs: number;
}

export interface OpenWorldFood {
  id: number;
  x: number;
  y: number;
  floatX: number;
  floatY: number;
  foodKind: NaturalFoodId;
  pulledBySnakeId: string | null;
}

export interface OpenWorldWildRat {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  floatX: number;
  floatY: number;
  direction: Direction;
  moveAccumulatorMs: number;
  lifetimeMs: number;
  stepsSinceTurn: number;
}

export interface OpenWorldState {
  matchId: string;
  cols: number;
  rows: number;
  botCount: number;
  snakes: OpenWorldSnake[];
  foods: OpenWorldFood[];
  nextFoodId: number;
  powerUps: PowerUpProp[];
  worldCollectibles?: WorldCollectibleItem[];
  nextPowerUpId: number;
  powerUpSpawnTimerMs: number;
  rat: OpenWorldWildRat | null;
  nextRatId: number;
  totalFoodEatenAllSnakes: number;
  lastRatMilestoneTriggered: number;
  elapsedMs: number;
  botsEliminated: number;
  status: 'playing' | 'player_won' | 'player_lost';
}

export interface OpenWorldEatEvent {
  snakeId: string;
  isPlayer: boolean;
  x: number;
  y: number;
  foodKind: NaturalFoodId;
}

export interface OpenWorldRatCatchEvent {
  catcherId: string;
  isPlayer: boolean;
  x: number;
  y: number;
  milestone: number;
}

export interface OpenWorldPowerUpEvent {
  snakeId: string;
  isPlayer: boolean;
  kind: PowerUpKind;
  x: number;
  y: number;
}

export interface OpenWorldEliminationEvent {
  victimId: string;
  victimIsBot: boolean;
  killerId: string | null;
  killerName: string | null;
  isSelfCollision: boolean;
  hitBoundary: boolean;
  x: number;
  y: number;
}

export interface OpenWorldStepResult {
  state: OpenWorldState;
  eatEvents: OpenWorldEatEvent[];
  powerUpEvents: OpenWorldPowerUpEvent[];
  ratSpawnedMilestone: number | null;
  ratCaughtEvent: OpenWorldRatCatchEvent | null;
  eliminations: OpenWorldEliminationEvent[];
  hudChanged: boolean;
}

export function getNextOpenWorldRatMilestone(lastTriggered: number): number {
  if (lastTriggered < 200) return 200;
  if (lastTriggered < 500) return 500;
  return lastTriggered + 500;
}

export function getOpenWorldBaseIntervalMs(preset: SpeedPreset = 'standard'): number {
  switch (preset) {
    case 'relaxed':
      return 155;
    case 'fast':
      return 102;
    default:
      return 125;
  }
}

export function isInsideOpenWorld(
  x: number,
  y: number,
  cols: number,
  rows: number,
): boolean {
  return x >= 0 && x < cols && y >= 0 && y < rows;
}

export const OPEN_WORLD_BOUNDARY_WARNING_DISTANCE = 16;
export const OPEN_WORLD_BOUNDARY_CRITICAL_DISTANCE = 6;

export type OpenWorldEdge = 'WEST' | 'EAST' | 'NORTH' | 'SOUTH';

export interface OpenWorldBoundaryDistanceInfo {
  distToWest: number;
  distToEast: number;
  distToNorth: number;
  distToSouth: number;
  minEdgeDistance: number;
  nearestEdge: OpenWorldEdge;
  radialDistanceFromCenter: number;
  worldLimitHalfSpan: number;
  isInside: boolean;
  isNearBoundary: boolean;
  isCriticalBoundary: boolean;
}

export function getOpenWorldBoundaryDistance(
  x: number,
  y: number,
  cols: number = OPEN_WORLD_COLS,
  rows: number = OPEN_WORLD_ROWS,
): OpenWorldBoundaryDistanceInfo {
  const distToWest = x;
  const distToEast = cols - 1 - x;
  const distToNorth = y;
  const distToSouth = rows - 1 - y;

  let nearestEdge: OpenWorldEdge = 'WEST';
  let minEdgeDistance = distToWest;
  if (distToEast < minEdgeDistance) {
    minEdgeDistance = distToEast;
    nearestEdge = 'EAST';
  }
  if (distToNorth < minEdgeDistance) {
    minEdgeDistance = distToNorth;
    nearestEdge = 'NORTH';
  }
  if (distToSouth < minEdgeDistance) {
    minEdgeDistance = distToSouth;
    nearestEdge = 'SOUTH';
  }

  const centerX = (cols - 1) / 2;
  const centerY = (rows - 1) / 2;
  const radialDistanceFromCenter = Math.hypot(x - centerX, y - centerY);
  const worldLimitHalfSpan = Math.min(cols, rows) / 2;
  const isInside = isInsideOpenWorld(x, y, cols, rows);

  return {
    distToWest,
    distToEast,
    distToNorth,
    distToSouth,
    minEdgeDistance,
    nearestEdge,
    radialDistanceFromCenter,
    worldLimitHalfSpan,
    isInside,
    isNearBoundary: minEdgeDistance <= OPEN_WORLD_BOUNDARY_WARNING_DISTANCE,
    isCriticalBoundary: minEdgeDistance <= OPEN_WORLD_BOUNDARY_CRITICAL_DISTANCE,
  };
}

function makeSeededSuffix(rng: () => number): string {
  return Math.floor(rng() * 0x1000000).toString(36);
}

function buildOccupancyGrid(
  snakes: readonly OpenWorldSnake[],
  cols: number,
  rows: number,
): Int32Array {
  const grid = new Int32Array(cols * rows);
  grid.fill(-1);
  for (let i = 0; i < snakes.length; i++) {
    const s = snakes[i];
    if (!s.alive) continue;
    for (let k = 0; k < s.segments.length; k++) {
      const seg = s.segments[k];
      if (isInsideOpenWorld(seg.x, seg.y, cols, rows)) {
        grid[seg.y * cols + seg.x] = i;
      }
    }
  }
  return grid;
}

function buildFoodGrid(
  foods: readonly OpenWorldFood[],
  cols: number,
  rows: number,
): Int32Array {
  const grid = new Int32Array(cols * rows);
  grid.fill(-1);
  for (let i = 0; i < foods.length; i++) {
    const f = foods[i];
    if (isInsideOpenWorld(f.x, f.y, cols, rows)) {
      grid[f.y * cols + f.x] = i;
    }
  }
  return grid;
}

export type FoodClusterTier = 'small' | 'medium' | 'large';

export function pickClusterTargetCount(
  tier: FoodClusterTier,
  rng: () => number = Math.random,
): number {
  if (tier === 'small') {
    return 2 + Math.floor(rng() * 4); // 2..5
  }
  if (tier === 'medium') {
    return 5 + Math.floor(rng() * 6); // 5..10
  }
  return 10 + Math.floor(rng() * 11); // 10..20
}

export function spawnFoodCluster(
  cols: number,
  rows: number,
  occupancy: Int32Array,
  foodGrid: Int32Array,
  nextFoodIdStart: number,
  tier: FoodClusterTier,
  rng: () => number = Math.random,
): { foods: OpenWorldFood[]; nextFoodId: number } {
  const count = pickClusterTargetCount(tier, rng);
  const radius = tier === 'small' ? 2 : tier === 'medium' ? 3 : 5;
  const margin = radius + 3;
  const minX = Math.min(margin, Math.floor(cols / 4));
  const maxX = Math.max(minX + 1, cols - minX);
  const minY = Math.min(margin, Math.floor(rows / 4));
  const maxY = Math.max(minY + 1, rows - minY);

  let cx = Math.floor(cols / 2);
  let cy = Math.floor(rows / 2);
  for (let attempt = 0; attempt < 25; attempt++) {
    const candX = minX + Math.floor(rng() * (maxX - minX));
    const candY = minY + Math.floor(rng() * (maxY - minY));
    if (occupancy[candY * cols + candX] === -1) {
      cx = candX;
      cy = candY;
      break;
    }
  }

  const created: OpenWorldFood[] = [];
  let nextFoodId = nextFoodIdStart;
  const maxAttempts = count * 8;
  let recentKinds: NaturalFoodId[] = [];

  for (let attempt = 0; attempt < maxAttempts && created.length < count; attempt++) {
    const dx = Math.round((rng() * 2 - 1) * radius);
    const dy = Math.round((rng() * 2 - 1) * radius);
    const fx = cx + dx;
    const fy = cy + dy;
    if (!isInsideOpenWorld(fx, fy, cols, rows)) continue;
    const idx = fy * cols + fx;
    if (occupancy[idx] !== -1 || foodGrid[idx] !== -1) continue;

    const kind = pickBalancedFoodType(recentKinds, rng).id;
    recentKinds = [...recentKinds.slice(-3), kind];
    foodGrid[idx] = 1; // reserve slot inside foodGrid during batch generation
    created.push({
      id: nextFoodId++,
      x: fx,
      y: fy,
      floatX: fx,
      floatY: fy,
      foodKind: kind,
      pulledBySnakeId: null,
    });
  }

  return { foods: created, nextFoodId };
}

function createInitialClusteredFoods(
  cols: number,
  rows: number,
  occupancy: Int32Array,
  targetCount: number,
  rng: () => number,
): { foods: OpenWorldFood[]; nextFoodId: number } {
  const foods: OpenWorldFood[] = [];
  const foodGrid = new Int32Array(cols * rows);
  foodGrid.fill(-1);
  let nextFoodId = 1;
  let guard = 0;

  while (foods.length < targetCount && guard < 120) {
    guard += 1;
    const roll = rng();
    const tier: FoodClusterTier =
      roll < 0.45 ? 'small' : roll < 0.8 ? 'medium' : 'large';
    const batch = spawnFoodCluster(
      cols,
      rows,
      occupancy,
      foodGrid,
      nextFoodId,
      tier,
      rng,
    );
    nextFoodId = batch.nextFoodId;
    foods.push(...batch.foods);
  }

  return { foods, nextFoodId };
}

export function createOpenWorldMatch(
  rawBotCount: number,
  playerSkinId: string = DEFAULT_SKIN_ID,
  playerName = 'You',
  rng: () => number = Math.random,
  cols: number = OPEN_WORLD_COLS,
  rows: number = OPEN_WORLD_ROWS,
): OpenWorldState {
  const botCount = Math.max(1, Math.min(100, Math.round(rawBotCount)));
  const playerSkin = getSkinById(playerSkinId);

  const occupancy = new Int32Array(cols * rows);
  occupancy.fill(-1);

  const placeSnake = (
    snakeIdx: number,
    id: string,
    name: string,
    isBot: boolean,
    policy: OpenWorldBotPolicy,
    skinId: string,
    preferredCenter?: { x: number; y: number; dir: Direction },
  ): OpenWorldSnake => {
    const skin = getSkinById(skinId);
    const len = OPEN_WORLD_INITIAL_SNAKE_LENGTH;
    const margin = 10;

    let headX = Math.floor(cols / 2);
    let headY = Math.floor(rows / 2);
    let dir: Direction = 'RIGHT';

    const canPlace = (hx: number, hy: number, d: Direction): boolean => {
      const v = directionVector(d);
      // Require open runway of 6 cells ahead and body cells behind
      for (let step = 1; step <= 6; step++) {
        const ax = hx + v.x * step;
        const ay = hy + v.y * step;
        if (!isInsideOpenWorld(ax, ay, cols, rows)) return false;
        if (occupancy[ay * cols + ax] !== -1) return false;
      }
      for (let i = 0; i < len; i++) {
        const bx = hx - v.x * i;
        const by = hy - v.y * i;
        if (!isInsideOpenWorld(bx, by, cols, rows)) return false;
        if (occupancy[by * cols + bx] !== -1) return false;
      }
      return true;
    };

    if (preferredCenter && canPlace(preferredCenter.x, preferredCenter.y, preferredCenter.dir)) {
      headX = preferredCenter.x;
      headY = preferredCenter.y;
      dir = preferredCenter.dir;
    } else {
      for (let attempt = 0; attempt < 200; attempt++) {
        const candX = margin + Math.floor(rng() * Math.max(1, cols - margin * 2));
        const candY = margin + Math.floor(rng() * Math.max(1, rows - margin * 2));
        const candDir = ALL_DIRECTIONS[Math.floor(rng() * ALL_DIRECTIONS.length)];
        if (canPlace(candX, candY, candDir)) {
          headX = candX;
          headY = candY;
          dir = candDir;
          break;
        }
      }
    }

    const v = directionVector(dir);
    const segments: GridPoint[] = [];
    for (let i = 0; i < len; i++) {
      const sx = headX - v.x * i;
      const sy = headY - v.y * i;
      segments.push({ x: sx, y: sy });
      if (isInsideOpenWorld(sx, sy, cols, rows)) {
        occupancy[sy * cols + sx] = snakeIdx;
      }
    }

    return {
      id,
      name,
      isBot,
      policy,
      skinId: skin.id,
      color: skin.primaryColor,
      bodyColor: skin.secondaryColor,
      outlineColor: skin.outlineColor,
      highlightColor: skin.accentColor,
      segments,
      prevSegments: segments.map((s) => ({ ...s })),
      direction: dir,
      directionQueue: [],
      score: 0,
      foodCollected: 0,
      pendingGrowth: 0,
      moveAccumulatorMs: 0,
      alive: true,
      eliminations: 0,
      magnetRemainingMs: 0,
      shieldRemainingMs: 0,
      speedRemainingMs: 0,
      ratSpeedRemainingMs: 0,
      ratProtectionRemainingMs: 0,
      eternalShieldCooldownMs: 0,
      eternalShieldFlashMs: 0,
    };
  };

  const snakes: OpenWorldSnake[] = [];
  snakes.push(
    placeSnake(
      0,
      'player',
      playerName.trim() || 'You',
      false,
      'explorer',
      playerSkin.id,
      {
        x: Math.floor(cols / 2),
        y: Math.floor(rows / 2),
        dir: 'RIGHT',
      },
    ),
  );

  const botSkinsPool = SNAKE_SKINS.filter((s) => s.id !== playerSkin.id);
  const policies: OpenWorldBotPolicy[] = ['cluster', 'explorer', 'cautious'];

  for (let b = 0; b < botCount; b++) {
    const skin =
      botSkinsPool.length > 0
        ? botSkinsPool[(b * 7 + Math.floor(rng() * 3)) % botSkinsPool.length]
        : playerSkin;
    const policy = policies[b % policies.length];
    snakes.push(
      placeSnake(
        b + 1,
        `ow-bot-${b + 1}`,
        `Bot ${b + 1}`,
        true,
        policy,
        skin.id,
      ),
    );
  }

  const targetFoods = Math.min(
    OPEN_WORLD_TARGET_MAX_FOODS,
    Math.max(OPEN_WORLD_TARGET_MIN_FOODS, Math.round(cols * 1.9)),
  );
  const initialFoodBatch = createInitialClusteredFoods(
    cols,
    rows,
    occupancy,
    targetFoods,
    rng,
  );

  // Seed initial arena power-ups spread cleanly
  const powerUps: PowerUpProp[] = [];
  let nextPowerUpId = 1;
  for (let p = 0; p < 5; p++) {
    const px = 12 + Math.floor(rng() * Math.max(1, cols - 24));
    const py = 12 + Math.floor(rng() * Math.max(1, rows - 24));
    if (occupancy[py * cols + px] === -1) {
      powerUps.push({
        id: nextPowerUpId++,
        kind: POWERUP_KINDS[p % POWERUP_KINDS.length],
        x: px,
        y: py,
        ttlMs: POWERUP_TTL_MS,
      });
    }
  }

  return {
    matchId: `ow-${Date.now().toString(36)}-${makeSeededSuffix(rng)}`,
    cols,
    rows,
    botCount,
    snakes,
    foods: initialFoodBatch.foods,
    nextFoodId: initialFoodBatch.nextFoodId,
    powerUps,
    nextPowerUpId,
    powerUpSpawnTimerMs: 6500,
    rat: null,
    nextRatId: 1,
    totalFoodEatenAllSnakes: 0,
    lastRatMilestoneTriggered: 0,
    elapsedMs: 0,
    botsEliminated: 0,
    status: 'playing',
  };
}

export function enqueueOpenWorldPlayerDirection(
  state: OpenWorldState,
  dir: Direction,
): OpenWorldState {
  if (state.status !== 'playing') return state;
  const player = state.snakes[0];
  if (!player || !player.alive) return state;
  const lastPlanned =
    player.directionQueue.length > 0
      ? player.directionQueue[player.directionQueue.length - 1]
      : player.direction;
  if (dir === lastPlanned || isOppositeDirection(dir, lastPlanned)) {
    return state;
  }
  if (player.directionQueue.length >= 2) {
    return state;
  }
  const nextPlayer: OpenWorldSnake = {
    ...player,
    directionQueue: [...player.directionQueue, dir],
  };
  const nextSnakes = state.snakes.slice();
  nextSnakes[0] = nextPlayer;
  return {
    ...state,
    snakes: nextSnakes,
  };
}

function chooseOpenWorldBotDirection(
  bot: OpenWorldSnake,
  botIndex: number,
  occupancy: Int32Array,
  foods: readonly OpenWorldFood[],
  rat: OpenWorldWildRat | null,
  cols: number,
  rows: number,
  rng: () => number,
): Direction {
  const head = bot.segments[0];
  if (!head) return bot.direction;

  let targetX = head.x;
  let targetY = head.y;
  let bestFoodScore = Infinity;

  if (rat) {
    const ratDist = Math.abs(rat.x - head.x) + Math.abs(rat.y - head.y);
    if (ratDist <= 18) {
      bestFoodScore = ratDist * 0.4;
      targetX = rat.x;
      targetY = rat.y;
    }
  }

  const stride = Math.max(1, Math.floor(foods.length / 18));
  const offset = (botIndex * 3) % Math.max(1, stride);

  for (let i = offset; i < foods.length; i += stride) {
    const f = foods[i];
    const dist = Math.abs(f.x - head.x) + Math.abs(f.y - head.y);
    const weight =
      bot.policy === 'cluster'
        ? dist * 0.85
        : bot.policy === 'cautious'
          ? dist + (f.x < 8 || f.x > cols - 9 || f.y < 8 || f.y > rows - 9 ? 25 : 0)
          : dist;
    if (weight < bestFoodScore) {
      bestFoodScore = weight;
      targetX = f.x;
      targetY = f.y;
    }
  }

  let bestDir = bot.direction;
  let bestScore = -Infinity;

  for (const dir of ALL_DIRECTIONS) {
    if (isOppositeDirection(dir, bot.direction)) continue;
    const v = directionVector(dir);
    const nx = head.x + v.x;
    const ny = head.y + v.y;

    if (!isInsideOpenWorld(nx, ny, cols, rows)) {
      continue; // Never steer deliberately into red boundary
    }
    const cellVal = occupancy[ny * cols + nx];
    if (cellVal !== -1) {
      // Allow moving into own tail if not growing, otherwise treat as blocked
      const tail = bot.segments[bot.segments.length - 1];
      if (!(cellVal === botIndex && bot.pendingGrowth === 0 && tail && tail.x === nx && tail.y === ny)) {
        continue;
      }
    }

    // Look 1 step further for safety clearance
    let openNeighbors = 0;
    for (const checkDir of ALL_DIRECTIONS) {
      const cv = directionVector(checkDir);
      const cx = nx + cv.x;
      const cy = ny + cv.y;
      if (isInsideOpenWorld(cx, cy, cols, rows) && occupancy[cy * cols + cx] === -1) {
        openNeighbors += 1;
      }
    }

    const distBefore = Math.abs(targetX - head.x) + Math.abs(targetY - head.y);
    const distAfter = Math.abs(targetX - nx) + Math.abs(targetY - ny);
    const progress = distBefore - distAfter;

    const edgeMargin = Math.min(nx, cols - 1 - nx, ny, rows - 1 - ny);
    const edgeBonus =
      bot.policy === 'cautious'
        ? Math.min(8, edgeMargin) * 1.4
        : Math.min(4, edgeMargin) * 0.7;

    let score = progress * 4.5 + openNeighbors * 2.2 + edgeBonus;
    if (dir === bot.direction) score += 0.35;
    if (openNeighbors === 0) score -= 24;
    score += (rng() - 0.5) * 0.4;

    if (score > bestScore) {
      bestScore = score;
      bestDir = dir;
    }
  }

  return bestDir;
}

function spawnOpenWorldRat(
  cols: number,
  rows: number,
  occupancy: Int32Array,
  nextRatId: number,
  rng: () => number,
): OpenWorldWildRat {
  let rx = Math.floor(cols / 2);
  let ry = Math.floor(rows / 2);
  for (let i = 0; i < 120; i++) {
    const cx = 6 + Math.floor(rng() * Math.max(1, cols - 12));
    const cy = 6 + Math.floor(rng() * Math.max(1, rows - 12));
    if (occupancy[cy * cols + cx] === -1) {
      rx = cx;
      ry = cy;
      break;
    }
  }
  const dir = ALL_DIRECTIONS[Math.floor(rng() * ALL_DIRECTIONS.length)];
  return {
    id: nextRatId,
    x: rx,
    y: ry,
    prevX: rx,
    prevY: ry,
    floatX: rx,
    floatY: ry,
    direction: dir,
    moveAccumulatorMs: 0,
    lifetimeMs: RAT_LIFETIME_MS,
    stepsSinceTurn: 0,
  };
}

export function stepOpenWorldMatch(
  state: OpenWorldState,
  dtMs: number,
  speedPreset: SpeedPreset = 'standard',
  rng: () => number = Math.random,
  playerAbilities?: ActivePlayerAbilities,
): OpenWorldStepResult {
  if (state.status !== 'playing' || dtMs <= 0) {
    return {
      state,
      eatEvents: [],
      powerUpEvents: [],
      ratSpawnedMilestone: null,
      ratCaughtEvent: null,
      eliminations: [],
      hudChanged: false,
    };
  }

  const cols = state.cols;
  const rows = state.rows;
  const baseIntervalMs = getOpenWorldBaseIntervalMs(speedPreset);
  const dtSec = dtMs / 1000;

  // Deep-clone snake array slots only as needed
  const snakes = state.snakes.map((s) =>
    s.alive ? decaySnakeEffectTimers({ ...s }, dtMs) : s,
  );
  let foods = state.foods.slice();
  let nextFoodId = state.nextFoodId;
  let powerUps = state.powerUps
    .map((p) => ({ ...p, ttlMs: p.ttlMs - dtMs }))
    .filter((p) => p.ttlMs > 0);
  let nextPowerUpId = state.nextPowerUpId;
  let powerUpSpawnTimerMs = state.powerUpSpawnTimerMs - dtMs;

  let totalFoodEatenAllSnakes = state.totalFoodEatenAllSnakes;
  let lastRatMilestoneTriggered = state.lastRatMilestoneTriggered;
  let rat = state.rat ? { ...state.rat } : null;
  let nextRatId = state.nextRatId;
  let botsEliminated = state.botsEliminated;

  const eatEvents: OpenWorldEatEvent[] = [];
  const powerUpEvents: OpenWorldPowerUpEvent[] = [];
  const eliminations: OpenWorldEliminationEvent[] = [];
  let ratSpawnedMilestone: number | null = null;
  let ratCaughtEvent: OpenWorldRatCatchEvent | null = null;
  let hudChanged = false;

  const occupancy = buildOccupancyGrid(snakes, cols, rows);

  // Magnetic pull for player + magnetized bots toward nearby foods (non-wrapping Euclidean)
  for (let i = 0; i < snakes.length; i++) {
    const s = snakes[i];
    if (!s.alive) continue;
    const hasMag =
      s.magnetRemainingMs > 0 || (!s.isBot && Boolean(playerAbilities?.infiniteMagnet));
    if (!hasMag || !s.segments[0]) continue;
    const hx = s.segments[0].x;
    const hy = s.segments[0].y;

    for (let fIdx = 0; fIdx < foods.length; fIdx++) {
      const f = foods[fIdx];
      const dx = hx - f.floatX;
      const dy = hy - f.floatY;
      const dist = Math.hypot(dx, dy);
      if (dist <= MAGNET_RADIUS_CELLS && dist > 0.001) {
        const pullSpeed = Math.max(
          MAGNET_PULL_SPEED_CELLS_PER_SEC,
          (1000 / Math.max(36, getOpenWorldBaseIntervalMs(speedPreset))) + 9.0,
        );
        const pullStep = Math.min(dist, pullSpeed * dtSec);
        const nx = f.floatX + (dx / dist) * pullStep;
        const ny = f.floatY + (dy / dist) * pullStep;
        foods[fIdx] = {
          ...f,
          floatX: nx,
          floatY: ny,
          x: Math.max(0, Math.min(cols - 1, Math.round(nx))),
          y: Math.max(0, Math.min(rows - 1, Math.round(ny))),
          pulledBySnakeId: s.id,
        };
      }
    }
  }

  // Collect magnetically pulled foods close to any active magnetized head
  if (foods.length > 0) {
    const remainingFoods: OpenWorldFood[] = [];
    for (let fIdx = 0; fIdx < foods.length; fIdx++) {
      const f = foods[fIdx];
      let eater: OpenWorldSnake | null = null;
      for (let i = 0; i < snakes.length; i++) {
        const s = snakes[i];
        if (!s.alive || !s.segments[0]) continue;
        const hasMag =
          s.magnetRemainingMs > 0 ||
          (!s.isBot && Boolean(playerAbilities?.infiniteMagnet));
        if (!hasMag) continue;
        const dist = Math.hypot(
          s.segments[0].x - f.floatX,
          s.segments[0].y - f.floatY,
        );
        const distInterp = Math.hypot(
          s.segments[0].x + 0.5 - (f.floatX + 0.5),
          s.segments[0].y + 0.5 - (f.floatY + 0.5),
        );
        if (Math.min(dist, distInterp) <= Math.max(0.85, MAGNET_COLLECT_DISTANCE_CELLS + 0.25)) {
          eater = s;
          break;
        }
      }
      if (eater) {
        eater.score += 1;
        eater.foodCollected += 1;
        eater.pendingGrowth += 1;
        totalFoodEatenAllSnakes += 1;
        hudChanged = true;
        eatEvents.push({
          snakeId: eater.id,
          isPlayer: !eater.isBot,
          x: Math.round(f.floatX),
          y: Math.round(f.floatY),
          foodKind: f.foodKind,
        });
      } else {
        remainingFoods.push(f);
      }
    }
    foods = remainingFoods;
  }

  // Advance Wild Rat movement inside red boundary
  if (rat) {
    rat.lifetimeMs -= dtMs;
    if (rat.lifetimeMs <= 0) {
      rat = null;
    } else {
      rat.moveAccumulatorMs += dtMs;
      while (rat.moveAccumulatorMs >= RAT_STEP_INTERVAL_MS) {
        rat.moveAccumulatorMs -= RAT_STEP_INTERVAL_MS;
        rat.prevX = rat.x;
        rat.prevY = rat.y;
        const v = directionVector(rat.direction);
        let nx = rat.x + v.x;
        let ny = rat.y + v.y;
        rat.stepsSinceTurn += 1;
        if (
          !isInsideOpenWorld(nx, ny, cols, rows) ||
          occupancy[ny * cols + nx] !== -1 ||
          rat.stepsSinceTurn >= 5 ||
          rng() < 0.25
        ) {
          const validDirs = ALL_DIRECTIONS.filter((d) => {
            if (isOppositeDirection(d, rat!.direction)) return false;
            const dv = directionVector(d);
            const tx = rat!.x + dv.x;
            const ty = rat!.y + dv.y;
            return (
              isInsideOpenWorld(tx, ty, cols, rows) &&
              occupancy[ty * cols + tx] === -1
            );
          });
          if (validDirs.length > 0) {
            rat.direction = validDirs[Math.floor(rng() * validDirs.length)];
            rat.stepsSinceTurn = 0;
          }
          const nv = directionVector(rat.direction);
          nx = rat.x + nv.x;
          ny = rat.y + nv.y;
        }
        if (isInsideOpenWorld(nx, ny, cols, rows) && occupancy[ny * cols + nx] === -1) {
          rat.x = nx;
          rat.y = ny;
        }
      }
      if (rat) {
        const rt = Math.max(0, Math.min(1, rat.moveAccumulatorMs / RAT_STEP_INTERVAL_MS));
        rat.floatX = rat.prevX + (rat.x - rat.prevX) * rt;
        rat.floatY = rat.prevY + (rat.y - rat.prevY) * rt;
      }
    }
  }

  // Spawn periodic arena power-ups
  if (powerUpSpawnTimerMs <= 0 && powerUps.length < OPEN_WORLD_MAX_POWERUPS) {
    for (let attempt = 0; attempt < 25; attempt++) {
      const px = 8 + Math.floor(rng() * Math.max(1, cols - 16));
      const py = 8 + Math.floor(rng() * Math.max(1, rows - 16));
      if (occupancy[py * cols + px] === -1) {
        powerUps.push({
          id: nextPowerUpId++,
          kind: POWERUP_KINDS[Math.floor(rng() * POWERUP_KINDS.length)],
          x: px,
          y: py,
          ttlMs: POWERUP_TTL_MS,
        });
        break;
      }
    }
    powerUpSpawnTimerMs = 6000 + Math.round(rng() * 5000);
  } else if (powerUpSpawnTimerMs <= 0) {
    powerUpSpawnTimerMs = 4500;
  }

  // Build spatial lookup for foods & powerups before stepping snakes
  const foodGrid = buildFoodGrid(foods, cols, rows);

  // Advance every living snake's accumulator and move if ready (max 2 sub-steps per frame)
  for (let pass = 0; pass < 2; pass++) {
    const movingIndices: number[] = [];
    for (let i = 0; i < snakes.length; i++) {
      const s = snakes[i];
      if (!s.alive) continue;
      if (pass === 0) {
        s.moveAccumulatorMs += dtMs;
      }
      const interval = getEffectiveIntervalMs(baseIntervalMs, s);
      if (s.moveAccumulatorMs >= interval) {
        s.moveAccumulatorMs -= interval;
        movingIndices.push(i);
      }
    }

    if (movingIndices.length === 0) break;

    const intendedHeads = new Map<number, GridPoint>();
    for (const idx of movingIndices) {
      const s = snakes[idx];
      let nextDir = s.direction;
      if (s.isBot) {
        nextDir = chooseOpenWorldBotDirection(s, idx, occupancy, foods, rat, cols, rows, rng);
      } else if (s.directionQueue.length > 0) {
        nextDir = s.directionQueue[0];
        s.directionQueue = s.directionQueue.slice(1);
      }
      s.direction = nextDir;
      s.prevSegments = s.segments.map((pt) => ({ ...pt }));
      const v = directionVector(nextDir);
      intendedHeads.set(idx, {
        x: s.segments[0].x + v.x,
        y: s.segments[0].y + v.y,
      });
    }

    // Detect boundary hits, body collisions, and head-to-head ties simultaneously
    const headCountByCell = new Map<number, number[]>();
    for (const [idx, pt] of intendedHeads.entries()) {
      if (!isInsideOpenWorld(pt.x, pt.y, cols, rows)) continue;
      const key = pt.y * cols + pt.x;
      const list = headCountByCell.get(key) ?? [];
      list.push(idx);
      headCountByCell.set(key, list);
    }

    const diedIndices = new Set<number>();

    for (const [idx, nextHead] of intendedHeads.entries()) {
      const s = snakes[idx];
      // 1. Red Boundary is strictly lethal
      if (!isInsideOpenWorld(nextHead.x, nextHead.y, cols, rows)) {
        diedIndices.add(idx);
        eliminations.push({
          victimId: s.id,
          victimIsBot: s.isBot,
          killerId: null,
          killerName: null,
          isSelfCollision: false,
          hitBoundary: true,
          x: s.segments[0].x,
          y: s.segments[0].y,
        });
        continue;
      }

      const cellKey = nextHead.y * cols + nextHead.x;
      const occupantIdx = occupancy[cellKey];
      const hasShield =
        isSnakeProtected(s) ||
        (!s.isBot && Boolean(playerAbilities?.infiniteShield));

      // 2. Head-to-head tie on same cell
      const contenders = headCountByCell.get(cellKey);
      if (contenders && contenders.length > 1) {
        if (!hasShield) {
          if (!s.isBot && isEternalShieldReady(s, Boolean(playerAbilities?.eternalShield))) {
            s.eternalShieldCooldownMs = ETERNAL_SHIELD_COOLDOWN_MS;
            s.eternalShieldFlashMs = ETERNAL_SHIELD_FLASH_MS;
          } else {
            diedIndices.add(idx);
            const otherIdx = contenders.find((c) => c !== idx);
            const otherSnake = otherIdx !== undefined ? snakes[otherIdx] : null;
            eliminations.push({
              victimId: s.id,
              victimIsBot: s.isBot,
              killerId: otherSnake ? otherSnake.id : null,
              killerName: otherSnake ? otherSnake.name : null,
              isSelfCollision: false,
              hitBoundary: false,
              x: nextHead.x,
              y: nextHead.y,
            });
            continue;
          }
        }
      }

      // 3. Body or self collision (ignore moving snake's vacating tail unless growing)
      if (occupantIdx !== -1) {
        const occSnake = snakes[occupantIdx];
        const occTail = occSnake.segments[occSnake.segments.length - 1];
        const occIsMovingAndNotGrowing =
          intendedHeads.has(occupantIdx) && occSnake.pendingGrowth === 0;
        const vacatingTail =
          occIsMovingAndNotGrowing &&
          occTail &&
          occTail.x === nextHead.x &&
          occTail.y === nextHead.y;

        if (!vacatingTail) {
          if (hasShield) {
            // Protected snakes phase safely past opponent/self collision
          } else if (
            !s.isBot &&
            isEternalShieldReady(s, Boolean(playerAbilities?.eternalShield))
          ) {
            s.eternalShieldCooldownMs = ETERNAL_SHIELD_COOLDOWN_MS;
            s.eternalShieldFlashMs = ETERNAL_SHIELD_FLASH_MS;
          } else {
            diedIndices.add(idx);
            const isSelfCollision = occupantIdx === idx;
            const killer = !isSelfCollision ? snakes[occupantIdx] : null;
            if (killer && killer.alive) {
              killer.eliminations += 1;
            }
            eliminations.push({
              victimId: s.id,
              victimIsBot: s.isBot,
              killerId: killer ? killer.id : null,
              killerName: killer ? killer.name : null,
              isSelfCollision,
              hitBoundary: false,
              x: nextHead.x,
              y: nextHead.y,
            });
          }
        }
      }
    }

    // Apply deaths and remove dead snakes cleanly from occupancy grid
    for (const deadIdx of diedIndices) {
      const deadSnake = snakes[deadIdx];
      deadSnake.alive = false;
      for (const seg of deadSnake.segments) {
        if (isInsideOpenWorld(seg.x, seg.y, cols, rows)) {
          if (occupancy[seg.y * cols + seg.x] === deadIdx) {
            occupancy[seg.y * cols + seg.x] = -1;
          }
        }
      }
      if (deadSnake.isBot) {
        botsEliminated += 1;
      }
      hudChanged = true;
    }

    // Apply moves for surviving snakes
    for (const [idx, nextHead] of intendedHeads.entries()) {
      if (diedIndices.has(idx)) continue;
      const s = snakes[idx];

      // Clear tail from occupancy if not growing
      if (s.pendingGrowth > 0) {
        s.pendingGrowth -= 1;
      } else if (s.segments.length > 0) {
        const oldTail = s.segments.pop()!;
        if (
          isInsideOpenWorld(oldTail.x, oldTail.y, cols, rows) &&
          occupancy[oldTail.y * cols + oldTail.x] === idx
        ) {
          occupancy[oldTail.y * cols + oldTail.x] = -1;
        }
      }

      s.segments.unshift(nextHead);
      occupancy[nextHead.y * cols + nextHead.x] = idx;

      // Food pickup
      const fIdx = foodGrid[nextHead.y * cols + nextHead.x];
      if (fIdx !== -1 && foods[fIdx]) {
        const eatenFood = foods[fIdx];
        foodGrid[nextHead.y * cols + nextHead.x] = -1;
        foods[fIdx] = null as unknown as OpenWorldFood;
        s.score += 1;
        s.foodCollected += 1;
        s.pendingGrowth += 1;
        totalFoodEatenAllSnakes += 1;
        hudChanged = true;
        eatEvents.push({
          snakeId: s.id,
          isPlayer: !s.isBot,
          x: nextHead.x,
          y: nextHead.y,
          foodKind: eatenFood.foodKind,
        });
      }

      // Power-up pickup
      if (powerUps.length > 0) {
        const pIdx = powerUps.findIndex(
          (p) => p.x === nextHead.x && p.y === nextHead.y,
        );
        if (pIdx >= 0) {
          const picked = powerUps[pIdx];
          powerUps.splice(pIdx, 1);
          const boosted = grantPowerUpEffect(s, picked.kind);
          s.magnetRemainingMs = boosted.magnetRemainingMs ?? s.magnetRemainingMs;
          s.shieldRemainingMs = boosted.shieldRemainingMs ?? s.shieldRemainingMs;
          s.speedRemainingMs = boosted.speedRemainingMs ?? s.speedRemainingMs;
          powerUpEvents.push({
            snakeId: s.id,
            isPlayer: !s.isBot,
            kind: picked.kind,
            x: nextHead.x,
            y: nextHead.y,
          });
        }
      }

      // Wild Rat catch — ONLY catcher gets 10s Magnet, 10s Speed, 10s Shield
      if (rat && rat.x === nextHead.x && rat.y === nextHead.y) {
        s.magnetRemainingMs = POWERUP_DURATION_MS;
        s.speedRemainingMs = POWERUP_DURATION_MS;
        s.shieldRemainingMs = POWERUP_DURATION_MS;
        ratCaughtEvent = {
          catcherId: s.id,
          isPlayer: !s.isBot,
          x: rat.x,
          y: rat.y,
          milestone: lastRatMilestoneTriggered,
        };
        rat = null;
        hudChanged = true;
      }
    }

    // Compact eaten foods if any were removed during this pass
    if (foods.some((f) => f === null)) {
      foods = foods.filter((f) => Boolean(f));
      // Rebuild foodGrid only if pass 0 had more passes
      if (pass === 0) {
        foodGrid.fill(-1);
        for (let fIdx = 0; fIdx < foods.length; fIdx++) {
          const f = foods[fIdx];
          foodGrid[f.y * cols + f.x] = fIdx;
        }
      }
    }
  }

  // Replenish clustered foods dynamically when active food pool drops low
  const minPool = Math.min(OPEN_WORLD_TARGET_MIN_FOODS, Math.round(cols * 1.4));
  if (foods.length < minPool) {
    const fGrid = buildFoodGrid(foods, cols, rows);
    let attempts = 0;
    while (foods.length < OPEN_WORLD_TARGET_MIN_FOODS && attempts < 12) {
      attempts += 1;
      const roll = rng();
      const tier: FoodClusterTier =
        roll < 0.45 ? 'small' : roll < 0.8 ? 'medium' : 'large';
      const batch = spawnFoodCluster(
        cols,
        rows,
        occupancy,
        fGrid,
        nextFoodId,
        tier,
        rng,
      );
      nextFoodId = batch.nextFoodId;
      foods.push(...batch.foods);
    }
  }

  // Global Wild Rat milestone check across ALL living snakes' collected fruits
  const nextMilestone = getNextOpenWorldRatMilestone(lastRatMilestoneTriggered);
  if (totalFoodEatenAllSnakes >= nextMilestone && !rat) {
    lastRatMilestoneTriggered = nextMilestone;
    rat = spawnOpenWorldRat(cols, rows, occupancy, nextRatId++, rng);
    ratSpawnedMilestone = nextMilestone;
  }

  // Match Win/Loss resolution
  const playerAlive = Boolean(snakes[0]?.alive);
  const aliveBots = snakes.slice(1).reduce((acc, b) => acc + (b.alive ? 1 : 0), 0);
  let status: OpenWorldState['status'] = 'playing';
  if (!playerAlive) {
    status = 'player_lost';
    hudChanged = true;
  } else if (aliveBots === 0) {
    status = 'player_won';
    hudChanged = true;
  }

  return {
    state: {
      ...state,
      snakes,
      foods,
      nextFoodId,
      powerUps,
      nextPowerUpId,
      powerUpSpawnTimerMs,
      rat,
      nextRatId,
      totalFoodEatenAllSnakes,
      lastRatMilestoneTriggered,
      elapsedMs: state.elapsedMs + dtMs,
      botsEliminated,
      status,
    },
    eatEvents,
    powerUpEvents,
    ratSpawnedMilestone,
    ratCaughtEvent,
    eliminations,
    hudChanged,
  };
}
