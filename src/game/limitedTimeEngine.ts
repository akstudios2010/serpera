import {
  createInitialSnakeState,
  enqueueDirection,
  getTickIntervalMs,
  stepSinglePlayerEffects,
  stepSnakeWithEvents,
  type ActivePlayerAbilities,
} from './engine';
import { getEffectiveIntervalMs } from './powerups';
import type {
  Direction,
  LimitedTimeConfig,
  NaturalFoodId,
  PlayableSnakeState,
  SpeedPreset,
} from './types';

export type LimitedTimeStatus = 'playing' | 'won' | 'timeout' | 'died';

export interface LimitedTimeState {
  snake: PlayableSnakeState;
  config: LimitedTimeConfig;
  timeLimitMs: number;
  remainingMs: number;
  elapsedMs: number;
  foodGoal: number;
  foodCollected: number;
  tickAccumulatorMs: number;
  status: LimitedTimeStatus;
}

export interface LimitedTimeStepResult {
  state: LimitedTimeState;
  ateFoodPoints: { x: number; y: number; foodKind?: NaturalFoodId }[];
  collectedPowerUp: 'magnet' | 'shield' | 'speed' | null;
  caughtRatPoint: { x: number; y: number } | null;
  ratSpawned: boolean;
  eternalShieldTriggered: boolean;
  hudChanged: boolean;
}

export function createLimitedTimeMatch(
  cols: number,
  rows: number,
  config: LimitedTimeConfig,
): LimitedTimeState {
  const safeSeconds = Math.max(5, Math.min(600, Math.round(config.timeLimitSeconds)));
  const safeGoal = Math.max(1, Math.min(200, Math.round(config.foodGoal)));
  const timeLimitMs = safeSeconds * 1000;
  return {
    snake: createInitialSnakeState(cols, rows),
    config: {
      ...config,
      timeLimitSeconds: safeSeconds,
      foodGoal: safeGoal,
    },
    timeLimitMs,
    remainingMs: timeLimitMs,
    elapsedMs: 0,
    foodGoal: safeGoal,
    foodCollected: 0,
    tickAccumulatorMs: 0,
    status: 'playing',
  };
}

export function enqueueLimitedTimeDirection(
  state: LimitedTimeState,
  dir: Direction,
): LimitedTimeState {
  if (state.status !== 'playing') return state;
  const nextSnake = enqueueDirection(state.snake, dir);
  if (nextSnake === state.snake) return state;
  return {
    ...state,
    snake: nextSnake,
  };
}

export function stepLimitedTimeMatch(
  state: LimitedTimeState,
  dtMs: number,
  speedPreset: SpeedPreset = 'standard',
  rng: () => number = Math.random,
  abilities?: ActivePlayerAbilities,
): LimitedTimeStepResult {
  if (state.status !== 'playing' || dtMs <= 0) {
    return {
      state,
      ateFoodPoints: [],
      collectedPowerUp: null,
      caughtRatPoint: null,
      ratSpawned: false,
      eternalShieldTriggered: false,
      hudChanged: false,
    };
  }

  let workingSnake = state.snake;
  let foodCollected = state.foodCollected;
  let hudChanged = false;
  const ateFoodPoints: { x: number; y: number; foodKind?: NaturalFoodId }[] = [];
  let collectedPowerUp: 'magnet' | 'shield' | 'speed' | null = null;
  let caughtRatPoint: { x: number; y: number } | null = null;
  let ratSpawned = false;
  let eternalShieldTriggered = false;

  const fxRes = stepSinglePlayerEffects(workingSnake, dtMs, rng, abilities);
  workingSnake = fxRes.state;
  if (fxRes.ratSpawned) ratSpawned = true;
  if (fxRes.magnetAteFoodPoint) {
    ateFoodPoints.push({
      x: fxRes.magnetAteFoodPoint.x,
      y: fxRes.magnetAteFoodPoint.y,
      foodKind: fxRes.magnetAteFoodKind ?? undefined,
    });
    foodCollected += 1;
    hudChanged = true;
  }
  if (fxRes.caughtRatPoint) {
    caughtRatPoint = fxRes.caughtRatPoint;
    hudChanged = true;
  }

  const nextElapsed = state.elapsedMs + dtMs;
  const nextRemaining = Math.max(0, state.remainingMs - dtMs);
  let nextAccumulator = state.tickAccumulatorMs + dtMs;
  const intervalMs = getEffectiveIntervalMs(
    getTickIntervalMs(workingSnake.score, speedPreset),
    workingSnake,
  );

  let steps = 0;
  let status: LimitedTimeStatus = state.status;

  while (nextAccumulator >= intervalMs && steps < 2 && status === 'playing') {
    nextAccumulator -= intervalMs;
    steps += 1;

    const tickRes = stepSnakeWithEvents(workingSnake, rng, abilities);
    workingSnake = tickRes.state;

    if (tickRes.eternalShieldTriggered) eternalShieldTriggered = true;
    if (tickRes.collectedPowerUp) collectedPowerUp = tickRes.collectedPowerUp;
    if (tickRes.caughtRat && tickRes.caughtRatPoint) {
      caughtRatPoint = tickRes.caughtRatPoint;
      hudChanged = true;
    }
    if (workingSnake.justAte) {
      foodCollected += 1;
      hudChanged = true;
      if (workingSnake.lastEatPoint) {
        ateFoodPoints.push({
          x: workingSnake.lastEatPoint.x,
          y: workingSnake.lastEatPoint.y,
          foodKind: workingSnake.lastEatFoodKind,
        });
      }
    }

    if (foodCollected >= state.foodGoal) {
      status = 'won';
      break;
    }

    if (!workingSnake.alive) {
      status = 'died';
      break;
    }
  }

  // Check goal reached via magnet even between grid ticks
  if (status === 'playing' && foodCollected >= state.foodGoal) {
    status = 'won';
  }

  // Check timeout strictly after checking goal completion
  if (status === 'playing' && nextRemaining <= 0) {
    status = 'timeout';
    hudChanged = true;
  }

  return {
    state: {
      ...state,
      snake: workingSnake,
      elapsedMs: nextElapsed,
      remainingMs: nextRemaining,
      foodCollected,
      tickAccumulatorMs: nextAccumulator,
      status,
    },
    ateFoodPoints,
    collectedPowerUp,
    caughtRatPoint,
    ratSpawned,
    eternalShieldTriggered,
    hudChanged,
  };
}
