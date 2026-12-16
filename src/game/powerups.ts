import {
  directionVector,
  isOppositeDirection,
  shortestToroidalDelta,
  spawnFood,
  wrapCoord,
} from './engine';
import type {
  Direction,
  GridPoint,
  PowerUpKind,
  PowerUpProp,
  SharedFoodItem,
  WildRatState,
} from './types';

export const POWERUP_DURATION_MS = 10_000;
export const POWERUP_TTL_MS = 22_000;
export const POWERUP_INITIAL_SPAWN_DELAY_MS = 6_500;
export const POWERUP_RESPAWN_MIN_MS = 9_000;
export const POWERUP_RESPAWN_MAX_MS = 15_000;
export const MAX_ACTIVE_POWERUPS = 2;

export function getFoodRewardMultiplier(
  abilities?: { tripleFruit?: boolean; doubleBites?: boolean } | null,
  doubleFoodActive = false,
): number {
  if (abilities?.tripleFruit) return 3;
  if (abilities?.doubleBites || doubleFoodActive) return 2;
  return 1;
}

export function getFoodCountIncrement(
  abilities?: { tripleFruit?: boolean; doubleBites?: boolean } | null,
): number {
  if (abilities?.tripleFruit) return 3;
  if (abilities?.doubleBites) return 2;
  return 1;
}

export const SHIELD_THRESHOLD_FOODS = 15;
export const SHIELD_INITIAL_MIN_DELAY_MS = 32_000;
export const SHIELD_INITIAL_MAX_DELAY_MS = 56_000;
export const SHIELD_MIN_COOLDOWN_MS = 45_000;
export const SHIELD_MAX_COOLDOWN_MS = 78_000;
export const SHIELD_MAX_ACTIVE = 1;
export const SHIELD_MIN_SEPARATION_CELLS = 6;

export const ETERNAL_SHIELD_COOLDOWN_MS = 18_000;
export const ETERNAL_SHIELD_FLASH_MS = 1_400;

export const MAGNET_RADIUS_CELLS = 5;
export const MAGNET_PULL_SPEED_CELLS_PER_SEC = 8.5;
export const MAGNET_COLLECT_DISTANCE_CELLS = 0.62;

export const MAGNET_THRESHOLD_FOODS = 10;
export const SPEED_THRESHOLD_FOODS = 20;
export const RAT_FIRST_MIN_FOODS = 20;
export const RAT_FIRST_MAX_FOODS = 30;
export const RAT_SECOND_MILESTONE_FOODS = 40;
export const RAT_THIRD_MILESTONE_FOODS = 50;
export const RAT_QUIET_START_FOODS = 60;
export const RAT_CENTURY_FOODS = 100;
export const RAT_ELIGIBILITY_THRESHOLD_FOODS = RAT_FIRST_MIN_FOODS;
export const RAT_STEP_INTERVAL_MS = 235;
export const RAT_LIFETIME_MS = 18_000;
export const RAT_REWARD_FOOD_COUNT = 10;
export const RAT_SPEED_MULTIPLIER = 1.5;
export const SPEED_BOOST_MULTIPLIER = 1.5;

// Unified Generalized Natural Food palette (wild meadow dew-berries / golden seeds — independent of skins)
export const NATURAL_FOOD_COLOR = '#F59E0B';
export const NATURAL_FOOD_HIGHLIGHT = '#FEF3C7';
export const NATURAL_FOOD_LEAF_COLOR = '#84CC16';

const ALL_DIRECTIONS: Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];

export interface SnakeEffectTimers {
  magnetRemainingMs?: number;
  shieldRemainingMs?: number;
  speedRemainingMs?: number;
  ratSpeedRemainingMs?: number;
  ratProtectionRemainingMs?: number;
  eternalShieldCooldownMs?: number;
  eternalShieldFlashMs?: number;
}

export function wrapFloatCoord(value: number, max: number): number {
  if (max <= 0) return 0;
  return ((value % max) + max) % max;
}

export function toroidalEuclideanDistance(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cols: number,
  rows: number,
): number {
  const dx = shortestToroidalDelta(ax, bx, cols);
  const dy = shortestToroidalDelta(ay, by, rows);
  return Math.hypot(dx, dy);
}

export function isSnakeProtected(
  snake?: SnakeEffectTimers | null,
  infiniteShield = false,
): boolean {
  if (infiniteShield) return true;
  if (!snake) return false;
  return (snake.shieldRemainingMs ?? 0) > 0 || (snake.ratProtectionRemainingMs ?? 0) > 0;
}

export function isEternalShieldReady(
  snake?: SnakeEffectTimers | null,
  enabled = false,
): boolean {
  if (!enabled || !snake) return false;
  return (snake.eternalShieldCooldownMs ?? 0) <= 0;
}

export function hasActiveSpeedBoost(snake?: SnakeEffectTimers | null): boolean {
  return Boolean(snake && (snake.speedRemainingMs ?? 0) > 0);
}

export function hasActiveRatSpeedBoost(snake?: SnakeEffectTimers | null): boolean {
  return Boolean(snake && (snake.ratSpeedRemainingMs ?? 0) > 0);
}

export function getEffectiveIntervalMs(
  baseIntervalMs: number,
  snake?: SnakeEffectTimers | null,
): number {
  if (hasActiveSpeedBoost(snake) || hasActiveRatSpeedBoost(snake)) {
    return Math.max(28, Math.round(baseIntervalMs / SPEED_BOOST_MULTIPLIER));
  }
  return baseIntervalMs;
}

export function decaySnakeEffectTimers<T extends SnakeEffectTimers>(
  snake: T,
  dtMs: number,
): T {
  if (dtMs <= 0) return snake;
  const nextMag = Math.max(0, (snake.magnetRemainingMs ?? 0) - dtMs);
  const nextShield = Math.max(0, (snake.shieldRemainingMs ?? 0) - dtMs);
  const nextSpeed = Math.max(0, (snake.speedRemainingMs ?? 0) - dtMs);
  const nextRatSpeed = Math.max(0, (snake.ratSpeedRemainingMs ?? 0) - dtMs);
  const nextRatProt = Math.max(0, (snake.ratProtectionRemainingMs ?? 0) - dtMs);
  const nextEternalCooldown = Math.max(0, (snake.eternalShieldCooldownMs ?? 0) - dtMs);
  const nextEternalFlash = Math.max(0, (snake.eternalShieldFlashMs ?? 0) - dtMs);

  if (
    nextMag === (snake.magnetRemainingMs ?? 0) &&
    nextShield === (snake.shieldRemainingMs ?? 0) &&
    nextSpeed === (snake.speedRemainingMs ?? 0) &&
    nextRatSpeed === (snake.ratSpeedRemainingMs ?? 0) &&
    nextRatProt === (snake.ratProtectionRemainingMs ?? 0) &&
    nextEternalCooldown === (snake.eternalShieldCooldownMs ?? 0) &&
    nextEternalFlash === (snake.eternalShieldFlashMs ?? 0)
  ) {
    return snake;
  }

  return {
    ...snake,
    magnetRemainingMs: nextMag,
    shieldRemainingMs: nextShield,
    speedRemainingMs: nextSpeed,
    ratSpeedRemainingMs: nextRatSpeed,
    ratProtectionRemainingMs: nextRatProt,
    eternalShieldCooldownMs: nextEternalCooldown,
    eternalShieldFlashMs: nextEternalFlash,
  };
}

export function grantPowerUpEffect<T extends SnakeEffectTimers>(
  snake: T,
  kind: PowerUpKind,
): T {
  if (kind === 'magnet') {
    return {
      ...snake,
      magnetRemainingMs: POWERUP_DURATION_MS,
    };
  }
  if (kind === 'speed') {
    return {
      ...snake,
      speedRemainingMs: POWERUP_DURATION_MS,
    };
  }
  return {
    ...snake,
    shieldRemainingMs: POWERUP_DURATION_MS,
  };
}

export function applyRatCatchRewards<
  T extends SnakeEffectTimers & { score: number; pendingGrowth: number },
>(snake: T): T {
  return {
    ...snake,
    score: snake.score + RAT_REWARD_FOOD_COUNT,
    pendingGrowth: snake.pendingGrowth + RAT_REWARD_FOOD_COUNT,
    ratSpeedRemainingMs: POWERUP_DURATION_MS,
    ratProtectionRemainingMs: POWERUP_DURATION_MS,
  };
}

export function getPowerUpHudRatios(snake?: SnakeEffectTimers | null): {
  magnet: number;
  shield: number;
  speed: number;
  rat: number;
} {
  if (!snake) {
    return { magnet: 0, shield: 0, speed: 0, rat: 0 };
  }
  return {
    magnet: Math.max(0, Math.min(1, (snake.magnetRemainingMs ?? 0) / POWERUP_DURATION_MS)),
    shield: Math.max(0, Math.min(1, (snake.shieldRemainingMs ?? 0) / POWERUP_DURATION_MS)),
    speed: Math.max(0, Math.min(1, (snake.speedRemainingMs ?? 0) / POWERUP_DURATION_MS)),
    rat: Math.max(0, Math.min(1, (snake.ratSpeedRemainingMs ?? 0) / POWERUP_DURATION_MS)),
  };
}

export function computePowerUpSpawnDelayMs(rng: () => number = Math.random): number {
  const t = Math.max(0, Math.min(1, rng()));
  return Math.round(
    POWERUP_RESPAWN_MIN_MS + t * (POWERUP_RESPAWN_MAX_MS - POWERUP_RESPAWN_MIN_MS),
  );
}

/**
 * Computes an unpredictable initial delay before the first random Shield appears.
 * Completely independent of food/coin counts.
 */
export function computeInitialShieldDelayMs(rng: () => number = Math.random): number {
  const t = Math.max(0, Math.min(1, rng()));
  return Math.round(
    SHIELD_INITIAL_MIN_DELAY_MS +
      t * (SHIELD_INITIAL_MAX_DELAY_MS - SHIELD_INITIAL_MIN_DELAY_MS),
  );
}

/**
 * Computes a randomized cooldown between SHIELD_MIN_COOLDOWN_MS and SHIELD_MAX_COOLDOWN_MS
 * after a Shield spawns, expires, or is collected so shields never appear back-to-back.
 */
export function computeShieldCooldownMs(rng: () => number = Math.random): number {
  const t = Math.max(0, Math.min(1, rng()));
  return Math.round(
    SHIELD_MIN_COOLDOWN_MS + t * (SHIELD_MAX_COOLDOWN_MS - SHIELD_MIN_COOLDOWN_MS),
  );
}

/**
 * Picks an unpredictable first Wild Rat milestone food count within [20, 30].
 */
export function computeFirstRatTargetFoods(rng: () => number = Math.random): number {
  const t = Math.max(0, Math.min(0.9999999, rng()));
  return Math.min(
    RAT_FIRST_MAX_FOODS,
    RAT_FIRST_MIN_FOODS +
      Math.floor(t * (RAT_FIRST_MAX_FOODS - RAT_FIRST_MIN_FOODS + 1)),
  );
}

/**
 * Resolves the highest eligible Wild Rat food milestone for `normalFoodsCollected`:
 * - 0..19 foods: null (never spawns)
 * - 20..30 foods: Rat #1 (at `firstTargetFoods` in [20, 30])
 * - 40 foods: Rat #2
 * - 50 foods: Rat #3
 * - 60..99 foods: null (no rat spawns after completing 60)
 * - 100 foods: Rat #4 (then repeats in subsequent 100-food cycles: 120..130, 140, 150, quiet 160..199, 200...)
 */
export function getEligibleRatMilestoneIndex(
  normalFoodsCollected: number,
  firstTargetFoods = 25,
): number | null {
  const foods = Math.max(0, Math.floor(normalFoodsCollected));
  const clampedFirst = Math.max(
    RAT_FIRST_MIN_FOODS,
    Math.min(RAT_FIRST_MAX_FOODS, Math.floor(firstTargetFoods)),
  );
  const century = Math.floor(foods / RAT_CENTURY_FOODS);
  const inCentury = foods % RAT_CENTURY_FOODS;

  if (inCentury >= RAT_QUIET_START_FOODS) {
    return null;
  }

  const baseIdx = century * 4;
  let milestoneIdx: number | null = century >= 1 ? baseIdx - 1 : null;

  if (inCentury >= RAT_THIRD_MILESTONE_FOODS) {
    milestoneIdx = baseIdx + 2;
  } else if (inCentury >= RAT_SECOND_MILESTONE_FOODS) {
    milestoneIdx = baseIdx + 1;
  } else if (inCentury >= clampedFirst) {
    milestoneIdx = baseIdx;
  }

  return milestoneIdx;
}

export function shouldSpawnMilestoneRat(
  normalFoodsCollected: number,
  firstTargetFoods: number,
  completedMilestoneIndex: number,
): { spawn: boolean; milestoneIndex: number | null } {
  const eligible = getEligibleRatMilestoneIndex(
    normalFoodsCollected,
    firstTargetFoods,
  );
  if (eligible === null || eligible <= completedMilestoneIndex) {
    return { spawn: false, milestoneIndex: null };
  }
  return { spawn: true, milestoneIndex: eligible };
}

/**
 * Legacy helper retained for compatibility; milestone-based Wild Rats spawn via
 * `shouldSpawnMilestoneRat` as soon as each food threshold is reached.
 */
export function computeInitialRatDelayMs(rng: () => number = Math.random): number {
  const t = Math.max(0, Math.min(1, rng()));
  return Math.round(3_500 + t * 14_500);
}

export function computeSubsequentRatDelayMs(rng: () => number = Math.random): number {
  const t = Math.max(0, Math.min(1, rng()));
  return Math.round(13_000 + t * 17_000);
}

export interface SpawnPowerUpOptions {
  normalFoodsCollected?: number;
}

export function getEligiblePowerUpKinds(
  normalFoodsCollected?: number,
): PowerUpKind[] {
  if (typeof normalFoodsCollected !== 'number') {
    return ['magnet'];
  }
  const eligible: PowerUpKind[] = [];
  if (normalFoodsCollected >= MAGNET_THRESHOLD_FOODS) {
    eligible.push('magnet');
  }
  if (normalFoodsCollected >= SPEED_THRESHOLD_FOODS) {
    eligible.push('speed');
  }
  return eligible;
}

export function spawnPowerUpProp(
  cols: number,
  rows: number,
  occupied: readonly GridPoint[],
  existingPowerUps: readonly PowerUpProp[],
  nextId: number,
  rng: () => number = Math.random,
  options?: SpawnPowerUpOptions,
): PowerUpProp | null {
  const eligible = getEligiblePowerUpKinds(options?.normalFoodsCollected);
  if (eligible.length === 0) return null;

  const allOccupied = [
    ...occupied,
    ...existingPowerUps.map((p) => ({ x: p.x, y: p.y })),
  ];
  const pt = spawnFood(cols, rows, allOccupied, rng);
  if (!pt) return null;

  const missingEligible = eligible.filter(
    (k) => !existingPowerUps.some((p) => p.kind === k),
  );
  const pool = missingEligible.length > 0 ? missingEligible : eligible;
  const kind =
    pool[Math.min(pool.length - 1, Math.floor(Math.max(0, rng()) * pool.length))] ??
    pool[0];

  return {
    id: nextId,
    kind,
    x: pt.x,
    y: pt.y,
    ttlMs: POWERUP_TTL_MS,
  };
}

export interface SpawnShieldOptions {
  lastShieldPoint?: GridPoint | null;
  snakeHeads?: readonly GridPoint[];
  minSeparationCells?: number;
}

/**
 * Spawns an independent Shield prop on a valid free cell while:
 * - Guaranteeing at most 1 Shield exists on the map at any moment
 * - Keeping new shields separated from the previous shield location & other power-ups
 */
let puScratchCap = 0;
let puBlockedBodiesBuf = new Uint8Array(0);
let puAllOccupiedBuf = new Uint8Array(0);

function ensurePuScratch(total: number): void {
  if (puScratchCap < total) {
    puScratchCap = total;
    puBlockedBodiesBuf = new Uint8Array(total);
    puAllOccupiedBuf = new Uint8Array(total);
  }
}

export function spawnShieldPowerUpProp(
  cols: number,
  rows: number,
  occupied: readonly GridPoint[],
  existingPowerUps: readonly PowerUpProp[],
  nextId: number,
  rng: () => number = Math.random,
  options?: SpawnShieldOptions,
): PowerUpProp | null {
  if (cols <= 0 || rows <= 0) return null;
  if (existingPowerUps.filter((p) => p.kind === 'shield').length >= SHIELD_MAX_ACTIVE) {
    return null;
  }

  const total = cols * rows;
  ensurePuScratch(total);
  puAllOccupiedBuf.fill(0, 0, total);
  for (let i = 0; i < occupied.length; i++) {
    const pt = occupied[i];
    if (pt.x >= 0 && pt.x < cols && pt.y >= 0 && pt.y < rows) {
      puAllOccupiedBuf[pt.y * cols + pt.x] = 1;
    }
  }
  for (let i = 0; i < existingPowerUps.length; i++) {
    const prop = existingPowerUps[i];
    if (prop.x >= 0 && prop.x < cols && prop.y >= 0 && prop.y < rows) {
      puAllOccupiedBuf[prop.y * cols + prop.x] = 1;
    }
  }

  const lastPoint = options?.lastShieldPoint ?? null;
  const snakeHeads = options?.snakeHeads ?? [];
  const minSep = Math.max(1, options?.minSeparationCells ?? SHIELD_MIN_SEPARATION_CELLS);

  const strictlyPreferred: GridPoint[] = [];
  const separationPreferred: GridPoint[] = [];
  const fallback: GridPoint[] = [];

  for (let y = 0; y < rows; y++) {
    const rowOff = y * cols;
    for (let x = 0; x < cols; x++) {
      if (puAllOccupiedBuf[rowOff + x] !== 0) continue;
      const candidate = { x, y };
      fallback.push(candidate);

      const farFromLastShield =
        !lastPoint ||
        toroidalEuclideanDistance(x, y, lastPoint.x, lastPoint.y, cols, rows) >= minSep;

      if (farFromLastShield) {
        separationPreferred.push(candidate);
        const farFromOtherProps = existingPowerUps.every(
          (p) => toroidalEuclideanDistance(x, y, p.x, p.y, cols, rows) >= 3,
        );
        const farFromHeads = snakeHeads.every(
          (h) => toroidalEuclideanDistance(x, y, h.x, h.y, cols, rows) >= 2.5,
        );
        if (farFromOtherProps && farFromHeads) {
          strictlyPreferred.push(candidate);
        }
      }
    }
  }

  const pool =
    strictlyPreferred.length > 0
      ? strictlyPreferred
      : separationPreferred.length > 0
        ? separationPreferred
        : fallback;

  if (pool.length === 0) return null;

  const idx = Math.min(
    pool.length - 1,
    Math.floor(Math.max(0, Math.min(0.9999999, rng())) * pool.length),
  );
  const chosen = pool[idx];

  return {
    id: nextId,
    kind: 'shield',
    x: chosen.x,
    y: chosen.y,
    ttlMs: POWERUP_TTL_MS,
  };
}

export interface StepArenaPowerUpsParams {
  cols: number;
  rows: number;
  dtMs: number;
  powerUps: readonly PowerUpProp[];
  nextPowerUpId: number;
  powerUpSpawnTimerMs: number;
  shieldSpawnTimerMs: number;
  lastShieldSpawnPoint?: GridPoint | null;
  anySnakeHasActiveShield: boolean;
  normalFoodsCollected: number;
  occupied: readonly GridPoint[];
  snakeHeads: readonly GridPoint[];
  rng: () => number;
}

export interface StepArenaPowerUpsResult {
  powerUps: PowerUpProp[];
  nextPowerUpId: number;
  powerUpSpawnTimerMs: number;
  shieldSpawnTimerMs: number;
  lastShieldSpawnPoint: GridPoint | null;
}

/**
 * Advances TTL and spawning for both:
 * 1) Independent randomized Shield spawning (single active max, min/max cooldowns, spatial separation)
 * 2) Existing Magnet & Speed power-up spawning (food-threshold gated, unchanged behavior)
 */
export function stepArenaPowerUpProps(
  params: StepArenaPowerUpsParams,
): StepArenaPowerUpsResult {
  const {
    cols,
    rows,
    dtMs,
    powerUps,
    occupied,
    snakeHeads,
    anySnakeHasActiveShield,
    normalFoodsCollected,
    rng,
  } = params;

  const remainingProps: PowerUpProp[] = [];
  let shieldExpiredThisStep = false;
  let nextLastShieldPoint: GridPoint | null = params.lastShieldSpawnPoint ?? null;

  for (const prop of powerUps) {
    const ttl = prop.ttlMs - dtMs;
    if (ttl > 0) {
      remainingProps.push({ ...prop, ttlMs: ttl });
    } else if (prop.kind === 'shield') {
      shieldExpiredThisStep = true;
      nextLastShieldPoint = { x: prop.x, y: prop.y };
    }
  }

  let nextId = params.nextPowerUpId;

  // 1. Independent Shield Spawning (never simultaneous, min/max cooldown enforced)
  const hasShieldOnMap = remainingProps.some((p) => p.kind === 'shield');
  let nextShieldTimerMs = params.shieldSpawnTimerMs;

  if (shieldExpiredThisStep) {
    nextShieldTimerMs = computeShieldCooldownMs(rng);
  } else if (hasShieldOnMap) {
    // Hold cooldown above minimum while a Shield is already present on the arena
    nextShieldTimerMs = Math.max(SHIELD_MIN_COOLDOWN_MS, nextShieldTimerMs);
  } else if (
    normalFoodsCollected >= SHIELD_THRESHOLD_FOODS &&
    !anySnakeHasActiveShield
  ) {
    nextShieldTimerMs = nextShieldTimerMs - dtMs;
    if (nextShieldTimerMs <= 0) {
      const spawnedShield = spawnShieldPowerUpProp(
        cols,
        rows,
        occupied,
        remainingProps,
        nextId,
        rng,
        {
          lastShieldPoint: nextLastShieldPoint,
          snakeHeads,
        },
      );
      if (spawnedShield) {
        remainingProps.push(spawnedShield);
        nextId++;
        nextLastShieldPoint = { x: spawnedShield.x, y: spawnedShield.y };
      }
      nextShieldTimerMs = computeShieldCooldownMs(rng);
    }
  }

  // 2. Magnet & Speed Spawning (existing system preserved independently of Shields)
  const nonShieldCount = remainingProps.filter((p) => p.kind !== 'shield').length;
  let nextPowerUpTimerMs = params.powerUpSpawnTimerMs - dtMs;

  if (nonShieldCount < MAX_ACTIVE_POWERUPS && nextPowerUpTimerMs <= 0) {
    const spawned = spawnPowerUpProp(
      cols,
      rows,
      occupied,
      remainingProps,
      nextId,
      rng,
      { normalFoodsCollected },
    );
    if (spawned) {
      remainingProps.push(spawned);
      nextId++;
    }
    nextPowerUpTimerMs = computePowerUpSpawnDelayMs(rng);
  }

  return {
    powerUps: remainingProps,
    nextPowerUpId: nextId,
    powerUpSpawnTimerMs: Math.max(0, nextPowerUpTimerMs),
    shieldSpawnTimerMs: Math.max(0, nextShieldTimerMs),
    lastShieldSpawnPoint: nextLastShieldPoint,
  };
}

function fillBlockedUint8(
  cols: number,
  rows: number,
  snakeSegmentsList: readonly (readonly GridPoint[])[],
  foods: readonly GridPoint[],
  powerUps: readonly GridPoint[],
): void {
  const total = cols * rows;
  ensurePuScratch(total);
  puBlockedBodiesBuf.fill(0, 0, total);
  puAllOccupiedBuf.fill(0, 0, total);

  for (let sIdx = 0; sIdx < snakeSegmentsList.length; sIdx++) {
    const segs = snakeSegmentsList[sIdx];
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      if (seg.x >= 0 && seg.x < cols && seg.y >= 0 && seg.y < rows) {
        const idx = seg.y * cols + seg.x;
        puBlockedBodiesBuf[idx] = 1;
        puAllOccupiedBuf[idx] = 1;
      }
    }
  }
  for (let i = 0; i < foods.length; i++) {
    const f = foods[i];
    if (f.x >= 0 && f.x < cols && f.y >= 0 && f.y < rows) {
      puAllOccupiedBuf[f.y * cols + f.x] = 1;
    }
  }
  for (let i = 0; i < powerUps.length; i++) {
    const p = powerUps[i];
    if (p.x >= 0 && p.x < cols && p.y >= 0 && p.y < rows) {
      puAllOccupiedBuf[p.y * cols + p.x] = 1;
    }
  }
}

export function spawnWildRatEntity(
  cols: number,
  rows: number,
  snakeSegmentsList: readonly (readonly GridPoint[])[],
  foods: readonly GridPoint[],
  powerUps: readonly PowerUpProp[],
  nextRatId: number,
  rng: () => number = Math.random,
): WildRatState | null {
  if (cols <= 0 || rows <= 0) return null;
  fillBlockedUint8(cols, rows, snakeSegmentsList, foods, powerUps);
  const playerHead = snakeSegmentsList[0]?.[0] ?? null;

  const preferredCells: GridPoint[] = [];
  const fallbackCells: GridPoint[] = [];

  for (let y = 0; y < rows; y++) {
    const rowOff = y * cols;
    for (let x = 0; x < cols; x++) {
      if (puAllOccupiedBuf[rowOff + x] !== 0) continue;

      let openExits = 0;
      for (const dir of ALL_DIRECTIONS) {
        const v = directionVector(dir);
        const nx = wrapCoord(x + v.x, cols);
        const ny = wrapCoord(y + v.y, rows);
        if (puBlockedBodiesBuf[ny * cols + nx] === 0) {
          openExits++;
        }
      }

      if (openExits < 2) {
        fallbackCells.push({ x, y });
        continue;
      }

      const farEnough =
        !playerHead ||
        toroidalEuclideanDistance(x, y, playerHead.x, playerHead.y, cols, rows) >= 3.2;

      if (farEnough) {
        preferredCells.push({ x, y });
      } else {
        fallbackCells.push({ x, y });
      }
    }
  }

  const pool = preferredCells.length > 0 ? preferredCells : fallbackCells;
  if (pool.length === 0) return null;

  const idx = Math.min(
    pool.length - 1,
    Math.floor(Math.max(0, Math.min(0.9999999, rng())) * pool.length),
  );
  const chosen = pool[idx];

  // Pick an initial facing direction that steps onto an unblocked neighbor
  const openDirs = ALL_DIRECTIONS.filter((dir) => {
    const v = directionVector(dir);
    const nx = wrapCoord(chosen.x + v.x, cols);
    const ny = wrapCoord(chosen.y + v.y, rows);
    return puBlockedBodiesBuf[ny * cols + nx] === 0;
  });
  const dirPool = openDirs.length > 0 ? openDirs : ALL_DIRECTIONS;
  const startDir =
    dirPool[
      Math.min(
        dirPool.length - 1,
        Math.floor(Math.max(0, Math.min(0.9999999, rng())) * dirPool.length),
      )
    ];

  return {
    id: nextRatId,
    x: chosen.x,
    y: chosen.y,
    prevX: chosen.x,
    prevY: chosen.y,
    floatX: chosen.x,
    floatY: chosen.y,
    direction: startDir,
    moveAccumulatorMs: 0,
    lifetimeMs: RAT_LIFETIME_MS,
    stepsSinceTurn: 0,
  };
}

function chooseRatDirection(
  rat: WildRatState,
  cols: number,
  rows: number,
  blockedBodies: Uint8Array,
  snakeHeads: readonly GridPoint[],
  rng: () => number,
): Direction {
  const countOpen = (gx: number, gy: number) => {
    let count = 0;
    for (const d of ALL_DIRECTIONS) {
      const v = directionVector(d);
      const nx = wrapCoord(gx + v.x, cols);
      const ny = wrapCoord(gy + v.y, rows);
      if (blockedBodies[ny * cols + nx] === 0) count++;
    }
    return count;
  };

  const candidates = ALL_DIRECTIONS.filter((d) => {
    const v = directionVector(d);
    const nx = wrapCoord(rat.x + v.x, cols);
    const ny = wrapCoord(rat.y + v.y, rows);
    return blockedBodies[ny * cols + nx] === 0;
  });

  if (candidates.length === 0) {
    return rat.direction;
  }
  if (candidates.length === 1) {
    return candidates[0];
  }

  const nonReverse = candidates.filter((d) => !isOppositeDirection(d, rat.direction));
  const pool = nonReverse.length > 0 ? nonReverse : candidates;

  // Score each direction gently: prefer open routes, light forward momentum, mild turn variety,
  // and soft avoidance of directly adjacent snake heads while still remaining catchable.
  let bestDir = pool[0];
  let bestScore = -Infinity;

  for (const dir of pool) {
    const v = directionVector(dir);
    const nx = wrapCoord(rat.x + v.x, cols);
    const ny = wrapCoord(rat.y + v.y, rows);

    let score = (rng() - 0.5) * 1.4;
    const exits = countOpen(nx, ny);
    if (exits === 0) score -= 12;
    else if (exits === 1) score -= 2.5;
    else if (exits >= 3) score += 0.8;

    // Slight forward bias unless rat has wandered straight for a few steps
    if (dir === rat.direction) {
      score += rat.stepsSinceTurn >= 4 ? -0.4 : 1.1;
    }

    for (const head of snakeHeads) {
      const dist = toroidalEuclideanDistance(nx, ny, head.x, head.y, cols, rows);
      if (dist < 1.2) score -= 3.5;
      else if (dist < 2.6) score -= 1.0;
    }

    if (score > bestScore) {
      bestScore = score;
      bestDir = dir;
    }
  }

  return bestDir;
}

export function stepWildRatMovement(
  rat: WildRatState,
  dtMs: number,
  cols: number,
  rows: number,
  snakeSegmentsList: readonly (readonly GridPoint[])[],
  rng: () => number = Math.random,
): WildRatState | null {
  const nextLifetime = rat.lifetimeMs - dtMs;
  if (nextLifetime <= 0) {
    return null;
  }

  const total = Math.max(1, cols * rows);
  ensurePuScratch(total);
  puBlockedBodiesBuf.fill(0, 0, total);
  const snakeHeads: GridPoint[] = [];
  for (let sIdx = 0; sIdx < snakeSegmentsList.length; sIdx++) {
    const segs = snakeSegmentsList[sIdx];
    if (segs.length > 0) {
      snakeHeads.push(segs[0]);
    }
    for (let i = 0; i < segs.length; i++) {
      const seg = segs[i];
      if (seg.x >= 0 && seg.x < cols && seg.y >= 0 && seg.y < rows) {
        puBlockedBodiesBuf[seg.y * cols + seg.x] = 1;
      }
    }
  }

  let currX = rat.x;
  let currY = rat.y;
  let prevX = rat.prevX;
  let prevY = rat.prevY;
  let direction = rat.direction;
  let stepsSinceTurn = rat.stepsSinceTurn;
  let acc = rat.moveAccumulatorMs + dtMs;
  let steps = 0;

  while (acc >= RAT_STEP_INTERVAL_MS && steps < 2) {
    acc -= RAT_STEP_INTERVAL_MS;
    steps++;

    const nextDir = chooseRatDirection(
      {
        ...rat,
        x: currX,
        y: currY,
        direction,
        stepsSinceTurn,
      },
      cols,
      rows,
      puBlockedBodiesBuf,
      snakeHeads,
      rng,
    );

    const v = directionVector(nextDir);
    const nx = wrapCoord(currX + v.x, cols);
    const ny = wrapCoord(currY + v.y, rows);

    prevX = currX;
    prevY = currY;
    if (puBlockedBodiesBuf[ny * cols + nx] === 0) {
      currX = nx;
      currY = ny;
    }
    stepsSinceTurn = nextDir === direction ? stepsSinceTurn + 1 : 0;
    direction = nextDir;
  }

  const interp = Math.max(0, Math.min(1, acc / RAT_STEP_INTERVAL_MS));
  const dx = shortestToroidalDelta(prevX, currX, cols);
  const dy = shortestToroidalDelta(prevY, currY, rows);
  const floatX = wrapFloatCoord(prevX + dx * interp, cols);
  const floatY = wrapFloatCoord(prevY + dy * interp, rows);

  return {
    ...rat,
    x: currX,
    y: currY,
    prevX,
    prevY,
    floatX,
    floatY,
    direction,
    moveAccumulatorMs: acc,
    lifetimeMs: nextLifetime,
    stepsSinceTurn,
  };
}

export interface PullCollectorCandidate {
  id: string;
  head: GridPoint;
  magnetRemainingMs: number;
}

export interface PullFoodStepResult {
  foods: SharedFoodItem[];
  collectedBySnakeId: Map<string, SharedFoodItem[]>;
}

/**
 * Smoothly attracts normal food items within MAGNET_RADIUS_CELLS (5 grid blocks)
 * toward active Magnet snakes without teleporting, and marks foods that reach
 * the collecting head atomically to prevent duplicate collection.
 */
export function stepMagneticPullForSharedFoods(
  foods: readonly SharedFoodItem[],
  collectors: readonly PullCollectorCandidate[],
  cols: number,
  rows: number,
  dtMs: number,
): PullFoodStepResult {
  const collectedBySnakeId = new Map<string, SharedFoodItem[]>();
  const activeCollectors = collectors.filter((c) => c.magnetRemainingMs > 0);
  if (dtMs <= 0 || foods.length === 0) {
    return { foods: [...foods], collectedBySnakeId };
  }

  const dtSec = dtMs / 1000;
  const maxStep = MAGNET_PULL_SPEED_CELLS_PER_SEC * dtSec;
  const nextFoods: SharedFoodItem[] = [];

  for (const food of foods) {
    const curFx = food.floatX ?? food.x;
    const curFy = food.floatY ?? food.y;

    let nearestCollector: PullCollectorCandidate | null = null;
    let nearestDist = Infinity;

    for (const c of activeCollectors) {
      const d = toroidalEuclideanDistance(curFx, curFy, c.head.x, c.head.y, cols, rows);
      if (d <= MAGNET_RADIUS_CELLS + 0.05 && d < nearestDist) {
        nearestDist = d;
        nearestCollector = c;
      }
    }

    if (!nearestCollector) {
      // Snap back cleanly to logical cell if not pulled
      if (food.pulledBySnakeId) {
        nextFoods.push({
          ...food,
          floatX: food.x,
          floatY: food.y,
          pulledBySnakeId: null,
        });
      } else {
        nextFoods.push(food);
      }
      continue;
    }

    if (nearestDist <= MAGNET_COLLECT_DISTANCE_CELLS) {
      const list = collectedBySnakeId.get(nearestCollector.id) ?? [];
      list.push(food);
      collectedBySnakeId.set(nearestCollector.id, list);
      continue;
    }

    const dx = shortestToroidalDelta(curFx, nearestCollector.head.x, cols);
    const dy = shortestToroidalDelta(curFy, nearestCollector.head.y, rows);
    const step = Math.min(nearestDist, maxStep);
    const ux = nearestDist > 1e-6 ? dx / nearestDist : 0;
    const uy = nearestDist > 1e-6 ? dy / nearestDist : 0;

    const nextFx = wrapFloatCoord(curFx + ux * step, cols);
    const nextFy = wrapFloatCoord(curFy + uy * step, rows);
    const remainingDist = toroidalEuclideanDistance(
      nextFx,
      nextFy,
      nearestCollector.head.x,
      nearestCollector.head.y,
      cols,
      rows,
    );

    if (remainingDist <= MAGNET_COLLECT_DISTANCE_CELLS) {
      const list = collectedBySnakeId.get(nearestCollector.id) ?? [];
      list.push(food);
      collectedBySnakeId.set(nearestCollector.id, list);
      continue;
    }

    nextFoods.push({
      ...food,
      x: wrapCoord(Math.round(nextFx), cols),
      y: wrapCoord(Math.round(nextFy), rows),
      floatX: nextFx,
      floatY: nextFy,
      pulledBySnakeId: nearestCollector.id,
    });
  }

  return { foods: nextFoods, collectedBySnakeId };
}
