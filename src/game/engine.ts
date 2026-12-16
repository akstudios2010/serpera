import { pickBalancedFoodType } from './foods';
import {
  applyRatCatchRewards,
  computeFirstRatTargetFoods,
  computeInitialShieldDelayMs,
  computeShieldCooldownMs,
  decaySnakeEffectTimers,
  ETERNAL_SHIELD_COOLDOWN_MS,
  ETERNAL_SHIELD_FLASH_MS,
  getEligibleRatMilestoneIndex,
  grantPowerUpEffect,
  isEternalShieldReady,
  isSnakeProtected,
  MAGNET_COLLECT_DISTANCE_CELLS,
  MAGNET_PULL_SPEED_CELLS_PER_SEC,
  MAGNET_RADIUS_CELLS,
  POWERUP_INITIAL_SPAWN_DELAY_MS,
  RAT_ELIGIBILITY_THRESHOLD_FOODS,
  RAT_REWARD_FOOD_COUNT,
  shouldSpawnMilestoneRat,
  stepArenaPowerUpProps,
  spawnWildRatEntity,
  stepWildRatMovement,
  toroidalEuclideanDistance,
  wrapFloatCoord,
} from './powerups';
import type {
  Direction,
  GridDimensions,
  GridPoint,
  NaturalFoodId,
  NormalFoodItem,
  PlayableSnakeState,
  PowerUpKind,
  PowerUpProp,
  SpeedPreset,
} from './types';

export const NORMAL_WORLD_MAX_FOODS = 5;

export interface ActivePlayerAbilities {
  infiniteMagnet?: boolean;
  eternalShield?: boolean;
  infiniteShield?: boolean;
  doubleBites?: boolean;
  tripleFruit?: boolean;
}

export function getFoodRewardMultiplier(abilities?: ActivePlayerAbilities): number {
  if (abilities?.tripleFruit) return 3;
  if (abilities?.doubleBites) return 2;
  return 1;
}

export function getFoodCountIncrement(abilities?: ActivePlayerAbilities): number {
  return abilities?.tripleFruit ? 3 : 1;
}

export const BASE_INTERVAL_MS: Record<SpeedPreset, number> = {
  relaxed: 165,
  standard: 132,
  fast: 102,
};

export const MIN_INTERVAL_MS: Record<SpeedPreset, number> = {
  relaxed: 88,
  standard: 68,
  fast: 54,
};

export function wrapCoord(value: number, max: number): number {
  if (max <= 0) return 0;
  return ((value % max) + max) % max;
}

export function shortestToroidalDelta(
  from: number,
  to: number,
  max: number,
): number {
  let delta = to - from;
  if (delta > max / 2) delta -= max;
  if (delta < -max / 2) delta += max;
  return delta;
}

export function isOppositeDirection(a: Direction, b: Direction): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

export function directionVector(dir: Direction): GridPoint {
  switch (dir) {
    case 'UP':
      return { x: 0, y: -1 };
    case 'DOWN':
      return { x: 0, y: 1 };
    case 'LEFT':
      return { x: -1, y: 0 };
    case 'RIGHT':
      return { x: 1, y: 0 };
  }
}

export function computeGridDimensions(
  viewportWidth: number,
  viewportHeight: number,
): GridDimensions {
  const safeW = Math.max(320, viewportWidth);
  const safeH = Math.max(320, viewportHeight);
  const minDim = Math.min(safeW, safeH);
  const targetCellSize = Math.max(22, Math.min(32, Math.round(minDim / 24)));

  const cols = Math.max(14, Math.floor(safeW / targetCellSize));
  const rows = Math.max(14, Math.floor(safeH / targetCellSize));

  return fitGridToViewport(cols, rows, safeW, safeH);
}

export function fitGridToViewport(
  cols: number,
  rows: number,
  viewportWidth: number,
  viewportHeight: number,
): GridDimensions {
  const safeW = Math.max(200, viewportWidth);
  const safeH = Math.max(200, viewportHeight);
  const cellSize = Math.max(
    10,
    Math.floor(Math.min(safeW / cols, safeH / rows)),
  );
  const totalW = cols * cellSize;
  const totalH = rows * cellSize;
  const offsetX = Math.floor((safeW - totalW) / 2);
  const offsetY = Math.floor((safeH - totalH) / 2);

  return { cols, rows, cellSize, offsetX, offsetY };
}

let foodScratchCapacity = 0;
let foodOccupiedBuf = new Uint8Array(0);

function ensureFoodScratch(total: number): Uint8Array {
  if (foodScratchCapacity < total) {
    foodScratchCapacity = total;
    foodOccupiedBuf = new Uint8Array(total);
  }
  foodOccupiedBuf.fill(0, 0, total);
  return foodOccupiedBuf;
}

export function spawnFood(
  cols: number,
  rows: number,
  occupied: readonly GridPoint[],
  rng: () => number = Math.random,
): GridPoint | null {
  if (cols <= 0 || rows <= 0) return null;
  const total = cols * rows;
  const occupiedBuf = ensureFoodScratch(total);

  for (let i = 0; i < occupied.length; i++) {
    const pt = occupied[i];
    if (pt.x >= 0 && pt.x < cols && pt.y >= 0 && pt.y < rows) {
      occupiedBuf[pt.y * cols + pt.x] = 1;
    }
  }

  const freeCells: GridPoint[] = [];
  for (let y = 0; y < rows; y++) {
    const rowOffset = y * cols;
    for (let x = 0; x < cols; x++) {
      if (occupiedBuf[rowOffset + x] === 0) {
        freeCells.push({ x, y });
      }
    }
  }

  if (freeCells.length === 0) {
    return null;
  }

  const index = Math.min(
    freeCells.length - 1,
    Math.floor(Math.max(0, Math.min(0.9999999, rng())) * freeCells.length),
  );
  return freeCells[index];
}

export function createInitialSnakeState(
  cols: number,
  rows: number,
  rng: () => number = Math.random,
): PlayableSnakeState {
  const centerX = Math.floor(cols / 2);
  const centerY = Math.floor(rows / 2);

  const segments: GridPoint[] = [
    { x: wrapCoord(centerX, cols), y: centerY },
    { x: wrapCoord(centerX - 1, cols), y: centerY },
    { x: wrapCoord(centerX - 2, cols), y: centerY },
    { x: wrapCoord(centerX - 3, cols), y: centerY },
  ];

  const prevSegments = segments.map((s) => ({ ...s }));
  const food = spawnFood(cols, rows, segments, rng) ?? {
    x: wrapCoord(centerX + 4, cols),
    y: centerY,
  };

  const foodKind = pickBalancedFoodType([], rng).id;
  const initialFood: NormalFoodItem = {
    id: 1,
    x: food.x,
    y: food.y,
    floatX: food.x,
    floatY: food.y,
    foodKind,
    pulledByMagnet: false,
  };

  return {
    cols,
    rows,
    segments,
    prevSegments,
    direction: 'RIGHT',
    directionQueue: [],
    food,
    foodKind,
    foodFloatX: food.x,
    foodFloatY: food.y,
    foodPulledByMagnet: false,
    foods: [initialFood],
    nextFoodId: 2,
    syncedFoodAnchor: { x: food.x, y: food.y },
    score: 0,
    pendingGrowth: 0,
    alive: true,
    justAte: false,
    eatPulseTimer: 0,
    lastEatPoint: null,
    lastEatFoodKind: undefined,
    normalFoodsCollected: 0,
    ratBonusFoods: 0,
    ratsCaught: 0,
    magnetRemainingMs: 0,
    shieldRemainingMs: 0,
    speedRemainingMs: 0,
    ratSpeedRemainingMs: 0,
    ratProtectionRemainingMs: 0,
    eternalShieldCooldownMs: 0,
    eternalShieldFlashMs: 0,
    powerUps: [],
    nextPowerUpId: 1,
    powerUpSpawnTimerMs: POWERUP_INITIAL_SPAWN_DELAY_MS,
    shieldSpawnTimerMs: computeInitialShieldDelayMs(rng),
    lastShieldSpawnPoint: null,
    rat: null,
    nextRatId: 1,
    ratEligibleReached: false,
    ratSpawnDelayMs: 0,
    ratFirstTargetFoods: computeFirstRatTargetFoods(rng),
    ratCompletedMilestoneIndex: -1,
  };
}

function resolveSinglePlayerFoods(state: PlayableSnakeState): {
  foods: NormalFoodItem[];
  nextFoodId: number;
} {
  const nextFoodId = Math.max(2, state.nextFoodId ?? 2);
  if (!state.foods || state.foods.length === 0) {
    return {
      foods: [
        {
          id: 1,
          x: state.food.x,
          y: state.food.y,
          floatX: state.foodFloatX ?? state.food.x,
          floatY: state.foodFloatY ?? state.food.y,
          foodKind: state.foodKind ?? 'apple',
          pulledByMagnet: Boolean(state.foodPulledByMagnet),
        },
      ],
      nextFoodId,
    };
  }

  const anchor = state.syncedFoodAnchor;
  const first = state.foods[0];
  const foodMutated = Boolean(
    anchor && (state.food.x !== anchor.x || state.food.y !== anchor.y),
  );

  if (foodMutated) {
    const floatMatchesOld =
      state.foodFloatX === first.floatX && state.foodFloatY === first.floatY;
    const updatedFirst: NormalFoodItem = {
      ...first,
      x: state.food.x,
      y: state.food.y,
      floatX:
        state.foodFloatX !== undefined && !floatMatchesOld
          ? state.foodFloatX
          : state.food.x,
      floatY:
        state.foodFloatY !== undefined && !floatMatchesOld
          ? state.foodFloatY
          : state.food.y,
      foodKind: state.foodKind ?? first.foodKind,
      pulledByMagnet:
        state.foodPulledByMagnet !== undefined
          ? state.foodPulledByMagnet
          : first.pulledByMagnet,
    };
    return {
      foods: [updatedFirst, ...state.foods.slice(1)],
      nextFoodId,
    };
  }

  return { foods: state.foods, nextFoodId };
}

function mirrorSinglePlayerFoodsFields(
  foods: NormalFoodItem[],
  nextFoodId: number,
): Pick<
  PlayableSnakeState,
  | 'food'
  | 'foodKind'
  | 'foodFloatX'
  | 'foodFloatY'
  | 'foodPulledByMagnet'
  | 'foods'
  | 'nextFoodId'
  | 'syncedFoodAnchor'
> {
  const primary = foods[0];
  return {
    food: primary ? { x: primary.x, y: primary.y } : { x: 0, y: 0 },
    foodKind: primary?.foodKind,
    foodFloatX: primary ? primary.floatX : 0,
    foodFloatY: primary ? primary.floatY : 0,
    foodPulledByMagnet: foods.some((f) => f.pulledByMagnet),
    foods,
    nextFoodId,
    syncedFoodAnchor: primary ? { x: primary.x, y: primary.y } : undefined,
  };
}

function spawnDoubleNormalFoods(
  cols: number,
  rows: number,
  remainingFoods: readonly NormalFoodItem[],
  nextFoodId: number,
  segments: readonly GridPoint[],
  powerUps: readonly PowerUpProp[],
  rat: PlayableSnakeState['rat'],
  recentKinds: (NaturalFoodId | undefined)[],
  rng: () => number,
): { foods: NormalFoodItem[]; nextFoodId: number } {
  const spawnTarget = Math.max(
    0,
    Math.min(2, NORMAL_WORLD_MAX_FOODS - remainingFoods.length),
  );
  const nextFoods: NormalFoodItem[] = [...remainingFoods];
  let idCursor = nextFoodId;
  const excludeKinds = [...recentKinds];

  for (let i = 0; i < spawnTarget; i++) {
    const occupied: GridPoint[] = [
      ...segments,
      ...nextFoods.map((f) => ({ x: f.x, y: f.y })),
      ...powerUps.map((p) => ({ x: p.x, y: p.y })),
      ...(rat ? [{ x: rat.x, y: rat.y }] : []),
    ];
    const spawned = spawnFood(cols, rows, occupied, rng);
    if (!spawned) break;
    const kind = pickBalancedFoodType(excludeKinds, rng).id;
    excludeKinds.push(kind);
    nextFoods.push({
      id: idCursor++,
      x: spawned.x,
      y: spawned.y,
      floatX: spawned.x,
      floatY: spawned.y,
      foodKind: kind,
      pulledByMagnet: false,
    });
  }

  return { foods: nextFoods, nextFoodId: idCursor };
}

export function enqueueDirection(
  state: PlayableSnakeState,
  nextDir: Direction,
): PlayableSnakeState {
  if (!state.alive) return state;

  const lastScheduled =
    state.directionQueue.length > 0
      ? state.directionQueue[state.directionQueue.length - 1]
      : state.direction;

  if (nextDir === lastScheduled || isOppositeDirection(nextDir, lastScheduled)) {
    return state;
  }

  if (state.directionQueue.length >= 3) {
    return state;
  }

  return {
    ...state,
    directionQueue: [...state.directionQueue, nextDir],
  };
}

export function getTickIntervalMs(score: number, preset: SpeedPreset): number {
  const base = BASE_INTERVAL_MS[preset];
  const min = MIN_INTERVAL_MS[preset];
  const safeScore = Math.max(0, score);
  // Smooth asymptotic ramp: drops ~2.1ms per point early, gradually easing toward floor
  const reduction = (base - min) * (1 - Math.exp(-safeScore / 26));
  return Math.round(Math.max(min, base - reduction));
}

export interface SinglePlayerTickEvents {
  state: PlayableSnakeState;
  collectedPowerUp: PowerUpKind | null;
  caughtRat: boolean;
  caughtRatPoint: GridPoint | null;
  eternalShieldTriggered: boolean;
}

export function stepSnakeWithEvents(
  state: PlayableSnakeState,
  rng: () => number = Math.random,
  abilities?: ActivePlayerAbilities,
): SinglePlayerTickEvents {
  if (!state.alive) {
    return {
      state: { ...state, justAte: false },
      collectedPowerUp: null,
      caughtRat: false,
      caughtRatPoint: null,
      eternalShieldTriggered: false,
    };
  }

  let activeDirection = state.direction;
  let remainingQueue = state.directionQueue;

  if (remainingQueue.length > 0) {
    const [candidate, ...rest] = remainingQueue;
    remainingQueue = rest;
    if (!isOppositeDirection(candidate, activeDirection)) {
      activeDirection = candidate;
    }
  }

  const vec = directionVector(activeDirection);
  const currentHead = state.segments[0];
  const nextHead: GridPoint = {
    x: wrapCoord(currentHead.x + vec.x, state.cols),
    y: wrapCoord(currentHead.y + vec.y, state.rows),
  };

  const resolvedFoods = resolveSinglePlayerFoods(state);
  const eatenFoodIdx = resolvedFoods.foods.findIndex(
    (f) => f.x === nextHead.x && f.y === nextHead.y,
  );
  const eatenFood = eatenFoodIdx >= 0 ? resolvedFoods.foods[eatenFoodIdx] : null;
  const ateFood = eatenFood !== null;
  const foodRewardValue = ateFood ? getFoodRewardMultiplier(abilities) : 0;
  const foodCountDelta = ateFood ? getFoodCountIncrement(abilities) : 0;
  const rat = state.rat ?? null;
  const caughtRat =
    rat !== null &&
    ((rat.x === nextHead.x && rat.y === nextHead.y) ||
      toroidalEuclideanDistance(
        rat.floatX,
        rat.floatY,
        nextHead.x,
        nextHead.y,
        state.cols,
        state.rows,
      ) <= 0.72);

  const powerUps = state.powerUps ?? [];
  const pickedPropIdx = powerUps.findIndex(
    (p) => p.x === nextHead.x && p.y === nextHead.y,
  );
  const pickedProp = pickedPropIdx >= 0 ? powerUps[pickedPropIdx] : null;
  const remainingPowerUps =
    pickedPropIdx >= 0
      ? powerUps.filter((_, idx) => idx !== pickedPropIdx)
      : powerUps;

  const totalGrowth =
    state.pendingGrowth +
    foodRewardValue +
    (caughtRat ? RAT_REWARD_FOOD_COUNT : 0);
  const willGrowThisStep = totalGrowth > 0;

  // Protected snake (Energy Shield, Wild Rat Protection, Infinite Shield, or ready Eternal Shield) survives self-body collisions cleanly
  let eternalShieldTriggered = false;
  if (!isSnakeProtected(state, Boolean(abilities?.infiniteShield))) {
    const collisionLimit = willGrowThisStep
      ? state.segments.length
      : state.segments.length - 1;

    for (let i = 0; i < collisionLimit; i++) {
      const seg = state.segments[i];
      if (seg.x === nextHead.x && seg.y === nextHead.y) {
        if (isEternalShieldReady(state, abilities?.eternalShield)) {
          eternalShieldTriggered = true;
          break;
        }
        return {
          state: {
            ...state,
            direction: activeDirection,
            directionQueue: remainingQueue,
            alive: false,
            justAte: false,
          },
          collectedPowerUp: null,
          caughtRat: false,
          caughtRatPoint: null,
          eternalShieldTriggered: false,
        };
      }
    }
  }

  const nextSegments: GridPoint[] = [nextHead];
  const copyCount = willGrowThisStep
    ? state.segments.length
    : state.segments.length - 1;
  for (let i = 0; i < copyCount; i++) {
    nextSegments.push(state.segments[i]);
  }

  // Snapshot prevSegments aligned 1-to-1 with nextSegments for smooth interpolation
  const prevSegments = state.segments.slice();
  if (willGrowThisStep) {
    prevSegments.push(state.segments[state.segments.length - 1]);
  }

  const nextPendingGrowth = Math.max(0, totalGrowth - (willGrowThisStep ? 1 : 0));

  let workingState: PlayableSnakeState = {
    ...state,
    segments: nextSegments,
    prevSegments,
    direction: activeDirection,
    directionQueue: remainingQueue,
    score: state.score + foodRewardValue,
    pendingGrowth: nextPendingGrowth,
    normalFoodsCollected:
      (state.normalFoodsCollected ?? 0) + foodCountDelta,
    eternalShieldCooldownMs: eternalShieldTriggered
      ? ETERNAL_SHIELD_COOLDOWN_MS
      : state.eternalShieldCooldownMs,
    eternalShieldFlashMs: eternalShieldTriggered
      ? ETERNAL_SHIELD_FLASH_MS
      : state.eternalShieldFlashMs,
    powerUps: remainingPowerUps,
  };

  if (pickedProp) {
    workingState = grantPowerUpEffect(workingState, pickedProp.kind);
    if (pickedProp.kind === 'shield') {
      workingState = {
        ...workingState,
        shieldSpawnTimerMs: computeShieldCooldownMs(rng),
        lastShieldSpawnPoint: { x: pickedProp.x, y: pickedProp.y },
      };
    }
  }

  if (caughtRat) {
    // Apply +10 score/growth + 10s speed + 10s white-glow protection atomically without inflating normalFoodsCollected
    const ratRewarded = applyRatCatchRewards({
      ...workingState,
      pendingGrowth: nextPendingGrowth,
    });
    const currentMilestoneIdx = getEligibleRatMilestoneIndex(
      workingState.normalFoodsCollected ?? 0,
      workingState.ratFirstTargetFoods ?? 25,
    );
    workingState = {
      ...workingState,
      score: ratRewarded.score,
      pendingGrowth: nextPendingGrowth,
      ratSpeedRemainingMs: ratRewarded.ratSpeedRemainingMs,
      ratProtectionRemainingMs: ratRewarded.ratProtectionRemainingMs,
      ratBonusFoods: (state.ratBonusFoods ?? 0) + RAT_REWARD_FOOD_COUNT,
      ratsCaught: (state.ratsCaught ?? 0) + 1,
      rat: null,
      ratSpawnDelayMs: 0,
      ratCompletedMilestoneIndex: Math.max(
        workingState.ratCompletedMilestoneIndex ?? -1,
        currentMilestoneIdx ?? -1,
      ),
    };
  }

  // Track eligibility once >= 20 normal foods are collected
  if (
    !workingState.ratEligibleReached &&
    (workingState.normalFoodsCollected ?? 0) >= RAT_ELIGIBILITY_THRESHOLD_FOODS
  ) {
    workingState.ratEligibleReached = true;
    workingState.ratSpawnDelayMs = 0;
  }

  let nextFoodsList = resolvedFoods.foods;
  let nextFoodId = resolvedFoods.nextFoodId;

  if (ateFood) {
    const remainingFoods = resolvedFoods.foods.filter(
      (_, idx) => idx !== eatenFoodIdx,
    );
    const recentKinds: (NaturalFoodId | undefined)[] = [
      eatenFood?.foodKind,
      ...remainingFoods.map((f) => f.foodKind),
    ];
    const spawnRes = spawnDoubleNormalFoods(
      state.cols,
      state.rows,
      remainingFoods,
      nextFoodId,
      nextSegments,
      remainingPowerUps,
      workingState.rat,
      recentKinds,
      rng,
    );
    if (spawnRes.foods.length === 0) {
      return {
        state: {
          ...workingState,
          alive: false,
          justAte: true,
          eatPulseTimer: 1,
          lastEatPoint: { ...nextHead },
          lastEatFoodKind: eatenFood?.foodKind ?? state.foodKind,
        },
        collectedPowerUp: pickedProp?.kind ?? null,
        caughtRat,
        caughtRatPoint: caughtRat ? { ...nextHead } : null,
        eternalShieldTriggered,
      };
    }
    nextFoodsList = spawnRes.foods;
    nextFoodId = spawnRes.nextFoodId;
  }

  return {
    state: {
      ...workingState,
      ...mirrorSinglePlayerFoodsFields(nextFoodsList, nextFoodId),
      alive: true,
      justAte: ateFood,
      eatPulseTimer: ateFood ? 1 : Math.max(0, state.eatPulseTimer - 0.12),
      lastEatPoint: ateFood ? { ...nextHead } : state.lastEatPoint,
      lastEatFoodKind: ateFood
        ? (eatenFood?.foodKind ?? state.foodKind)
        : state.lastEatFoodKind,
    },
    collectedPowerUp: pickedProp?.kind ?? null,
    caughtRat,
    caughtRatPoint: caughtRat ? { ...nextHead } : null,
    eternalShieldTriggered,
  };
}

export function stepSnake(
  state: PlayableSnakeState,
  rng: () => number = Math.random,
  abilities?: ActivePlayerAbilities,
): PlayableSnakeState {
  return stepSnakeWithEvents(state, rng, abilities).state;
}

export interface SinglePlayerEffectsResult {
  state: PlayableSnakeState;
  magnetAteFoodPoint: GridPoint | null;
  magnetAteFoodKind: NaturalFoodId | null;
  magnetAteFoodCount: number;
  caughtRatPoint: GridPoint | null;
  ratSpawned: boolean;
  hudScoreChanged: boolean;
}

/**
 * Advances continuous time-based Single Player systems per frame:
 * - Power-Up & Rat effect countdown timers (10s each)
 * - Power-Up prop TTL + randomized periodic spawning gated by 10/20 thresholds
 * - Smooth Magnetic Food Pull (temporary Magnet OR Infinite Magnet) within 5 blocks
 * - Unpredictable post-30-food Wild Rat spawning & smooth sub-cell roaming
 */
export function stepSinglePlayerEffects(
  state: PlayableSnakeState,
  dtMs: number,
  rng: () => number = Math.random,
  abilities?: ActivePlayerAbilities,
): SinglePlayerEffectsResult {
  if (!state.alive || dtMs <= 0) {
    return {
      state,
      magnetAteFoodPoint: null,
      magnetAteFoodKind: null,
      magnetAteFoodCount: 0,
      caughtRatPoint: null,
      ratSpawned: false,
      hudScoreChanged: false,
    };
  }

  let curr: PlayableSnakeState = decaySnakeEffectTimers(state, dtMs);
  let magnetAteFoodPoint: GridPoint | null = null;
  let magnetAteFoodKind: NaturalFoodId | null = null;
  let magnetAteFoodCount = 0;
  let caughtRatPoint: GridPoint | null = null;
  let ratSpawned = false;
  let hudScoreChanged = false;

  const resolvedInitialFoods = resolveSinglePlayerFoods(curr);
  let activeFoods = resolvedInitialFoods.foods;
  let nextFoodId = resolvedInitialFoods.nextFoodId;

  // 1. Decay & spawn collectible power-up props (Shield uses independent random cooldowns)
  const occupiedForProps: GridPoint[] = [
    ...curr.segments,
    ...activeFoods.map((f) => ({ x: f.x, y: f.y })),
    ...(curr.rat ? [{ x: curr.rat.x, y: curr.rat.y }] : []),
  ];
  const powerUpStep = stepArenaPowerUpProps({
    cols: curr.cols,
    rows: curr.rows,
    dtMs,
    powerUps: curr.powerUps ?? [],
    nextPowerUpId: curr.nextPowerUpId ?? 1,
    powerUpSpawnTimerMs: curr.powerUpSpawnTimerMs ?? POWERUP_INITIAL_SPAWN_DELAY_MS,
    shieldSpawnTimerMs:
      curr.shieldSpawnTimerMs ?? computeInitialShieldDelayMs(rng),
    lastShieldSpawnPoint: curr.lastShieldSpawnPoint ?? null,
    anySnakeHasActiveShield: (curr.shieldRemainingMs ?? 0) > 0,
    normalFoodsCollected: curr.normalFoodsCollected ?? 0,
    occupied: occupiedForProps,
    snakeHeads: curr.segments.length > 0 ? [curr.segments[0]] : [],
    rng,
  });
  curr = {
    ...curr,
    powerUps: powerUpStep.powerUps,
    nextPowerUpId: powerUpStep.nextPowerUpId,
    powerUpSpawnTimerMs: powerUpStep.powerUpSpawnTimerMs,
    shieldSpawnTimerMs: powerUpStep.shieldSpawnTimerMs,
    lastShieldSpawnPoint: powerUpStep.lastShieldSpawnPoint,
  };

  // 2. Smooth Magnetic Food Attraction (Temporary Magnet OR Infinite Magnet) within 5 grid blocks
  const head = curr.segments[0];
  const hasMagnetActive =
    (curr.magnetRemainingMs ?? 0) > 0 || Boolean(abilities?.infiniteMagnet);

  if (head) {
    const updatedFoods: NormalFoodItem[] = [];
    const eatenItems: NormalFoodItem[] = [];

    for (const item of activeFoods) {
      const curFx = item.floatX;
      const curFy = item.floatY;

      if (hasMagnetActive) {
        const dist = toroidalEuclideanDistance(
          curFx,
          curFy,
          head.x,
          head.y,
          curr.cols,
          curr.rows,
        );

        if (dist <= MAGNET_RADIUS_CELLS + 0.05) {
          const step = Math.min(dist, MAGNET_PULL_SPEED_CELLS_PER_SEC * (dtMs / 1000));
          const dx = shortestToroidalDelta(curFx, head.x, curr.cols);
          const dy = shortestToroidalDelta(curFy, head.y, curr.rows);
          const ux = dist > 1e-6 ? dx / dist : 0;
          const uy = dist > 1e-6 ? dy / dist : 0;
          const nextFx = wrapFloatCoord(curFx + ux * step, curr.cols);
          const nextFy = wrapFloatCoord(curFy + uy * step, curr.rows);
          const remainingDist = toroidalEuclideanDistance(
            nextFx,
            nextFy,
            head.x,
            head.y,
            curr.cols,
            curr.rows,
          );

          if (remainingDist <= MAGNET_COLLECT_DISTANCE_CELLS) {
            eatenItems.push(item);
          } else {
            updatedFoods.push({
              ...item,
              x: wrapCoord(Math.round(nextFx), curr.cols),
              y: wrapCoord(Math.round(nextFy), curr.rows),
              floatX: nextFx,
              floatY: nextFy,
              pulledByMagnet: true,
            });
          }
        } else if (item.pulledByMagnet) {
          updatedFoods.push({
            ...item,
            floatX: item.x,
            floatY: item.y,
            pulledByMagnet: false,
          });
        } else {
          updatedFoods.push(item);
        }
      } else if (item.pulledByMagnet) {
        updatedFoods.push({
          ...item,
          floatX: item.x,
          floatY: item.y,
          pulledByMagnet: false,
        });
      } else {
        updatedFoods.push(item);
      }
    }

    if (eatenItems.length > 0) {
      let nextNormalCount = curr.normalFoodsCollected ?? 0;
      let nextScore = curr.score;
      let nextPendingGrowth = curr.pendingGrowth;
      let workingFoods = updatedFoods;
      let ratEligible = Boolean(curr.ratEligibleReached);
      let ratDelay = curr.ratSpawnDelayMs;
      const countDelta = getFoodCountIncrement(abilities);
      const rewardDelta = getFoodRewardMultiplier(abilities);

      for (const eaten of eatenItems) {
        magnetAteFoodPoint = { ...head };
        magnetAteFoodKind = eaten.foodKind;
        magnetAteFoodCount += 1;
        hudScoreChanged = true;
        nextNormalCount += countDelta;
        nextScore += rewardDelta;
        nextPendingGrowth += rewardDelta;

        if (!ratEligible && nextNormalCount >= RAT_ELIGIBILITY_THRESHOLD_FOODS) {
          ratEligible = true;
          ratDelay = 0;
        }

        const spawnRes = spawnDoubleNormalFoods(
          curr.cols,
          curr.rows,
          workingFoods,
          nextFoodId,
          curr.segments,
          powerUpStep.powerUps,
          curr.rat,
          [eaten.foodKind, ...workingFoods.map((f) => f.foodKind)],
          rng,
        );
        workingFoods = spawnRes.foods;
        nextFoodId = spawnRes.nextFoodId;
      }

      activeFoods = workingFoods;
      curr = {
        ...curr,
        ...mirrorSinglePlayerFoodsFields(activeFoods, nextFoodId),
        score: nextScore,
        pendingGrowth: nextPendingGrowth,
        normalFoodsCollected: nextNormalCount,
        ratEligibleReached: ratEligible,
        ratSpawnDelayMs: ratDelay,
        justAte: true,
        eatPulseTimer: 1,
        lastEatPoint: { ...head },
        lastEatFoodKind: magnetAteFoodKind ?? undefined,
      };
    } else {
      activeFoods = updatedFoods;
      curr = {
        ...curr,
        ...mirrorSinglePlayerFoodsFields(activeFoods, nextFoodId),
      };
    }
  }

  // 3. Food-milestone Wild Rat spawning (20-30, 40, 50, none in 60-99, 100) & smooth roaming
  if (curr.rat) {
    const movedRat = stepWildRatMovement(
      curr.rat,
      dtMs,
      curr.cols,
      curr.rows,
      [curr.segments],
      rng,
    );

    if (!movedRat) {
      const currentMilestoneIdx = getEligibleRatMilestoneIndex(
        curr.normalFoodsCollected ?? 0,
        curr.ratFirstTargetFoods ?? 25,
      );
      curr = {
        ...curr,
        rat: null,
        ratSpawnDelayMs: 0,
        ratCompletedMilestoneIndex: Math.max(
          curr.ratCompletedMilestoneIndex ?? -1,
          currentMilestoneIdx ?? -1,
        ),
      };
    } else if (
      head &&
      ((movedRat.x === head.x && movedRat.y === head.y) ||
        toroidalEuclideanDistance(
          movedRat.floatX,
          movedRat.floatY,
          head.x,
          head.y,
          curr.cols,
          curr.rows,
        ) <= 0.65)
    ) {
      caughtRatPoint = { ...head };
      hudScoreChanged = true;
      const rewarded = applyRatCatchRewards(curr);
      const currentMilestoneIdx = getEligibleRatMilestoneIndex(
        curr.normalFoodsCollected ?? 0,
        curr.ratFirstTargetFoods ?? 25,
      );
      curr = {
        ...rewarded,
        rat: null,
        ratBonusFoods: (curr.ratBonusFoods ?? 0) + RAT_REWARD_FOOD_COUNT,
        ratsCaught: (curr.ratsCaught ?? 0) + 1,
        ratSpawnDelayMs: 0,
        ratCompletedMilestoneIndex: Math.max(
          curr.ratCompletedMilestoneIndex ?? -1,
          currentMilestoneIdx ?? -1,
        ),
      };
    } else {
      curr = { ...curr, rat: movedRat };
    }
  } else {
    const milestone = shouldSpawnMilestoneRat(
      curr.normalFoodsCollected ?? 0,
      curr.ratFirstTargetFoods ?? 25,
      curr.ratCompletedMilestoneIndex ?? -1,
    );
    if (milestone.spawn && milestone.milestoneIndex !== null) {
      const nextRatId = curr.nextRatId ?? 1;
      const spawnedRat = spawnWildRatEntity(
        curr.cols,
        curr.rows,
        [curr.segments],
        activeFoods.map((f) => ({ x: f.x, y: f.y })),
        curr.powerUps ?? [],
        nextRatId,
        rng,
      );
      if (spawnedRat) {
        ratSpawned = true;
        curr = {
          ...curr,
          rat: spawnedRat,
          nextRatId: nextRatId + 1,
          ratEligibleReached: true,
          ratSpawnDelayMs: 0,
          ratCompletedMilestoneIndex: milestone.milestoneIndex,
        };
      }
    }
  }

  return {
    state: curr,
    magnetAteFoodPoint,
    magnetAteFoodKind,
    magnetAteFoodCount,
    caughtRatPoint,
    ratSpawned,
    hudScoreChanged,
  };
}

