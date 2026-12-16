import {
  type ActivePlayerAbilities,
  directionVector,
  getFoodCountIncrement,
  getFoodRewardMultiplier,
  isOppositeDirection,
  spawnFood,
  wrapCoord,
} from './engine';
import { pickBalancedFoodType } from './foods';
import {
  applyRatCatchRewards,
  computeFirstRatTargetFoods,
  computeInitialShieldDelayMs,
  computeShieldCooldownMs,
  decaySnakeEffectTimers,
  ETERNAL_SHIELD_COOLDOWN_MS,
  ETERNAL_SHIELD_FLASH_MS,
  getEffectiveIntervalMs,
  getEligibleRatMilestoneIndex,
  grantPowerUpEffect,
  isEternalShieldReady,
  isSnakeProtected,
  POWERUP_INITIAL_SPAWN_DELAY_MS,
  RAT_ELIGIBILITY_THRESHOLD_FOODS,
  RAT_REWARD_FOOD_COUNT,
  shouldSpawnMilestoneRat,
  spawnWildRatEntity,
  stepArenaPowerUpProps,
  stepMagneticPullForSharedFoods,
  stepWildRatMovement,
  toroidalEuclideanDistance,
} from './powerups';
import {
  assignDistinctBotSkins,
  DEFAULT_SKIN_ID,
  getSkinById,
} from './skins';
import type {
  BotDifficulty,
  BotMatchCount,
  BotMatchSnake,
  BotMatchState,
  BotSpeed,
  Direction,
  GridPoint,
  MatchEliminationEvent,
  NaturalFoodId,
  PowerUpKind,
  PowerUpProp,
  SharedFoodItem,
} from './types';

export const BOT_SPEED_MULTIPLIERS: Record<BotSpeed, number> = {
  slow: 0.7,
  medium: 1.0,
  fast: 1.45,
};

export function getBotTickIntervalMs(
  baseIntervalMs: number,
  botSpeed: BotSpeed,
): number {
  const multiplier = BOT_SPEED_MULTIPLIERS[botSpeed] ?? 1.0;
  return Math.max(40, Math.round(baseIntervalMs / multiplier));
}

export interface SnakePaletteConfig {
  id: string;
  name: string;
  isBot: boolean;
  color: string;
  bodyColor: string;
  outlineColor: string;
  highlightColor: string;
}

export const PLAYER_CONFIG: SnakePaletteConfig = {
  id: 'player',
  name: 'You',
  isBot: false,
  color: '#3B82F6',
  bodyColor: '#2563EB',
  outlineColor: '#1D4ED8',
  highlightColor: '#3B82F6',
};

export const BOT_CONFIGS: SnakePaletteConfig[] = [
  {
    id: 'bot-1',
    name: 'Bot 1',
    isBot: true,
    color: '#F97316',
    bodyColor: '#EA580C',
    outlineColor: '#C2410C',
    highlightColor: '#FB923C',
  },
  {
    id: 'bot-2',
    name: 'Bot 2',
    isBot: true,
    color: '#EC4899',
    bodyColor: '#DB2777',
    outlineColor: '#BE185D',
    highlightColor: '#F472B6',
  },
  {
    id: 'bot-3',
    name: 'Bot 3',
    isBot: true,
    color: '#06B6D4',
    bodyColor: '#0891B2',
    outlineColor: '#0E7490',
    highlightColor: '#22D3EE',
  },
  {
    id: 'bot-4',
    name: 'Bot 4',
    isBot: true,
    color: '#22C55E',
    bodyColor: '#16A34A',
    outlineColor: '#15803D',
    highlightColor: '#4ADE80',
  },
  {
    id: 'bot-5',
    name: 'Bot 5',
    isBot: true,
    color: '#A855F7',
    bodyColor: '#9333EA',
    outlineColor: '#7E22CE',
    highlightColor: '#C084FC',
  },
  {
    id: 'bot-6',
    name: 'Bot 6',
    isBot: true,
    color: '#EAB308',
    bodyColor: '#CA8A04',
    outlineColor: '#A16207',
    highlightColor: '#FDE047',
  },
  {
    id: 'bot-7',
    name: 'Bot 7',
    isBot: true,
    color: '#EF4444',
    bodyColor: '#DC2626',
    outlineColor: '#B91C1C',
    highlightColor: '#FCA5A5',
  },
  {
    id: 'bot-8',
    name: 'Bot 8',
    isBot: true,
    color: '#14B8A6',
    bodyColor: '#0D9488',
    outlineColor: '#0F766E',
    highlightColor: '#5EEAD4',
  },
  {
    id: 'bot-9',
    name: 'Bot 9',
    isBot: true,
    color: '#F43F5E',
    bodyColor: '#E11D48',
    outlineColor: '#BE123C',
    highlightColor: '#FDA4AF',
  },
  {
    id: 'bot-10',
    name: 'Bot 10',
    isBot: true,
    color: '#8B5CF6',
    bodyColor: '#7C3AED',
    outlineColor: '#6D28D9',
    highlightColor: '#C4B5FD',
  },
];

const FOOD_COLOR_SWATCHES: { color: string; highlightColor: string }[] = [
  { color: '#3B82F6', highlightColor: '#93C5FD' }, // Blue
  { color: '#F97316', highlightColor: '#FDBA74' }, // Orange
  { color: '#EC4899', highlightColor: '#F9A8D4' }, // Pink
  { color: '#06B6D4', highlightColor: '#67E8F9' }, // Cyan
  { color: '#22C55E', highlightColor: '#86EFAC' }, // Emerald
  { color: '#A855F7', highlightColor: '#D8B4FE' }, // Violet
  { color: '#EAB308', highlightColor: '#FEF08A' }, // Amber
  { color: '#EF4444', highlightColor: '#FCA5A5' }, // Crimson
];

const ALL_DIRECTIONS: Direction[] = ['UP', 'DOWN', 'LEFT', 'RIGHT'];

// Reusable typed scratch buffer for fast zero-GC obstacle checks
let scratchCapacity = 0;
let hardBlockedBuf = new Uint8Array(0);

function ensureScratchCapacity(total: number): void {
  if (scratchCapacity >= total) return;
  scratchCapacity = total;
  hardBlockedBuf = new Uint8Array(total);
}

function collectOccupiedForFoodSpawn(
  snakes: readonly BotMatchSnake[],
  foods: readonly SharedFoodItem[],
  powerUps: readonly PowerUpProp[] = [],
  rat?: GridPoint | null,
): GridPoint[] {
  const out: GridPoint[] = [];
  for (const snake of snakes) {
    if (!snake.alive) continue;
    for (const seg of snake.segments) {
      out.push(seg);
    }
  }
  for (const food of foods) {
    out.push({ x: food.x, y: food.y });
  }
  for (const prop of powerUps) {
    out.push({ x: prop.x, y: prop.y });
  }
  if (rat) {
    out.push({ x: rat.x, y: rat.y });
  }
  return out;
}

export function createInitialBotMatch(
  cols: number,
  rows: number,
  botCount: BotMatchCount = 2,
  rng: () => number = Math.random,
  botSpeed: BotSpeed = 'medium',
  playerSkinId: string = DEFAULT_SKIN_ID,
  botDifficulty: BotDifficulty = 'easy',
  playerName: string = PLAYER_CONFIG.name,
  customBotSkins?: string[],
): BotMatchState {
  const safeCols = Math.max(14, cols);
  const safeRows = Math.max(14, rows);

  const playerSkin = getSkinById(playerSkinId);
  const autoBotSkins = assignDistinctBotSkins(playerSkin.id, botCount, rng);
  const botSkins = Array.from({ length: botCount }, (_, idx) => {
    const requested = customBotSkins?.[idx];
    return requested ? getSkinById(requested) : (autoBotSkins[idx] ?? getSkinById('crimson-viper'));
  });

  const resolvedPlayerName =
    playerName.trim().length > 0 ? playerName.trim() : PLAYER_CONFIG.name;

  const anchorCoords: { x: number; y: number; dir: Direction }[] = [
    { x: Math.floor(safeCols * 0.25), y: Math.floor(safeRows * 0.5), dir: 'RIGHT' },
    { x: Math.floor(safeCols * 0.75), y: Math.floor(safeRows * 0.3), dir: 'LEFT' },
    { x: Math.floor(safeCols * 0.75), y: Math.floor(safeRows * 0.7), dir: 'LEFT' },
    { x: Math.floor(safeCols * 0.5), y: Math.floor(safeRows * 0.2), dir: 'DOWN' },
    { x: Math.floor(safeCols * 0.5), y: Math.floor(safeRows * 0.8), dir: 'UP' },
    { x: Math.floor(safeCols * 0.2), y: Math.floor(safeRows * 0.2), dir: 'RIGHT' },
    { x: Math.floor(safeCols * 0.2), y: Math.floor(safeRows * 0.8), dir: 'RIGHT' },
    { x: Math.floor(safeCols * 0.82), y: Math.floor(safeRows * 0.5), dir: 'LEFT' },
    { x: Math.floor(safeCols * 0.35), y: Math.floor(safeRows * 0.14), dir: 'DOWN' },
    { x: Math.floor(safeCols * 0.65), y: Math.floor(safeRows * 0.86), dir: 'UP' },
    { x: Math.floor(safeCols * 0.65), y: Math.floor(safeRows * 0.14), dir: 'DOWN' },
  ];

  const occupiedCells = new Set<string>();
  const buildSegments = (x: number, y: number, dir: Direction): GridPoint[] => {
    const vec = directionVector(dir);
    const segments: GridPoint[] = [];
    for (let i = 0; i < 4; i++) {
      segments.push({
        x: wrapCoord(x - vec.x * i, safeCols),
        y: wrapCoord(y - vec.y * i, safeRows),
      });
    }
    return segments;
  };

  const canPlaceSnake = (segments: GridPoint[], dir: Direction): boolean => {
    for (const seg of segments) {
      if (occupiedCells.has(`${seg.x},${seg.y}`)) return false;
    }
    // Also ensure 1-cell clearance directly ahead of head so spawns don't collide tick 1
    const v = directionVector(dir);
    const aheadX = wrapCoord(segments[0].x + v.x, safeCols);
    const aheadY = wrapCoord(segments[0].y + v.y, safeRows);
    return !occupiedCells.has(`${aheadX},${aheadY}`);
  };

  const placeNonOverlappingSegments = (
    preferredX: number,
    preferredY: number,
    preferredDir: Direction,
  ): { segments: GridPoint[]; direction: Direction } => {
    const prefSegs = buildSegments(preferredX, preferredY, preferredDir);
    if (canPlaceSnake(prefSegs, preferredDir)) {
      for (const s of prefSegs) occupiedCells.add(`${s.x},${s.y}`);
      return { segments: prefSegs, direction: preferredDir };
    }

    const dirs: Direction[] = [preferredDir, 'RIGHT', 'LEFT', 'DOWN', 'UP'];
    for (let dy = 0; dy < safeRows; dy++) {
      for (let dx = 0; dx < safeCols; dx++) {
        const cx = (preferredX + dx * 3) % safeCols;
        const cy = (preferredY + dy * 2) % safeRows;
        for (const d of dirs) {
          const cand = buildSegments(cx, cy, d);
          if (canPlaceSnake(cand, d)) {
            for (const s of cand) occupiedCells.add(`${s.x},${s.y}`);
            return { segments: cand, direction: d };
          }
        }
      }
    }

    for (const s of prefSegs) occupiedCells.add(`${s.x},${s.y}`);
    return { segments: prefSegs, direction: preferredDir };
  };

  const spawnSpecs: {
    config: SnakePaletteConfig;
    skin: ReturnType<typeof getSkinById>;
    anchor: { x: number; y: number; dir: Direction };
  }[] = [
    {
      config: { ...PLAYER_CONFIG, name: resolvedPlayerName },
      skin: playerSkin,
      anchor: anchorCoords[0],
    },
    ...Array.from({ length: botCount }, (_, idx) => ({
      config: BOT_CONFIGS[idx],
      skin: botSkins[idx] ?? getSkinById('crimson-viper'),
      anchor: anchorCoords[idx + 1] ?? anchorCoords[(idx + 1) % anchorCoords.length],
    })),
  ];

  const snakes: BotMatchSnake[] = spawnSpecs.map((spec) => {
    const placed = placeNonOverlappingSegments(
      spec.anchor.x,
      spec.anchor.y,
      spec.anchor.dir,
    );
    return {
      id: spec.config.id,
      name: spec.config.name,
      isBot: spec.config.isBot,
      skinId: spec.skin.id,
      color: spec.skin.primaryColor,
      bodyColor: spec.skin.secondaryColor,
      outlineColor: spec.skin.outlineColor,
      highlightColor: spec.skin.accentColor,
      segments: placed.segments,
      prevSegments: placed.segments.map((s) => ({ ...s })),
      direction: placed.direction,
      directionQueue: [],
      score: 0,
      scoreTransferred: false,
      pendingGrowth: 0,
      moveAccumulatorMs: 0,
      alive: true,
      justAte: false,
      lastEatPoint: null,
      lastEatColor: null,
      lastEatFoodKind: undefined,
      magnetRemainingMs: 0,
      shieldRemainingMs: 0,
      speedRemainingMs: 0,
      ratSpeedRemainingMs: 0,
      ratProtectionRemainingMs: 0,
      eternalShieldCooldownMs: 0,
      eternalShieldFlashMs: 0,
    };
  });

  // Spawn shared generalized natural foods equal to active snake count
  const foods: SharedFoodItem[] = [];
  let nextFoodId = 1;
  for (let i = 0; i < snakes.length; i++) {
    const occupied = collectOccupiedForFoodSpawn(snakes, foods);
    const pt = spawnFood(safeCols, safeRows, occupied, rng);
    if (pt) {
      const foodSpec = pickBalancedFoodType(
        foods.map((f) => f.foodKind),
        rng,
      );
      foods.push({
        id: nextFoodId++,
        x: pt.x,
        y: pt.y,
        floatX: pt.x,
        floatY: pt.y,
        pulledBySnakeId: null,
        foodKind: foodSpec.id,
        color: foodSpec.color,
        highlightColor: foodSpec.highlightColor,
      });
    }
  }

  return {
    cols: safeCols,
    rows: safeRows,
    botCount,
    botSpeed,
    botDifficulty,
    snakes,
    foods,
    nextFoodId,
    lastTickEliminations: [],
    status: 'playing',
    normalFoodsCollected: 0,
    ratBonusFoods: 0,
    ratsCaught: 0,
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

export function enqueuePlayerBotMatchDirection(
  state: BotMatchState,
  nextDir: Direction,
): BotMatchState {
  const player = state.snakes[0];
  if (!player || !player.alive || state.status !== 'playing') return state;

  const lastScheduled =
    player.directionQueue.length > 0
      ? player.directionQueue[player.directionQueue.length - 1]
      : player.direction;

  if (nextDir === lastScheduled || isOppositeDirection(nextDir, lastScheduled)) {
    return state;
  }

  if (player.directionQueue.length >= 3) {
    return state;
  }

  const nextSnakes = state.snakes.map((s, idx) =>
    idx === 0
      ? { ...s, directionQueue: [...s.directionQueue, nextDir] }
      : s,
  );
  return { ...state, snakes: nextSnakes };
}

function toroidalDist(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cols: number,
  rows: number,
): number {
  const dx = Math.abs(ax - bx);
  const dy = Math.abs(ay - by);
  return Math.min(dx, cols - dx) + Math.min(dy, rows - dy);
}

function countFreeExits(
  x: number,
  y: number,
  cols: number,
  rows: number,
  blocked: Uint8Array,
): number {
  let exits = 0;
  for (let d = 0; d < 4; d++) {
    const v = directionVector(ALL_DIRECTIONS[d]);
    const nx = wrapCoord(x + v.x, cols);
    const ny = wrapCoord(y + v.y, rows);
    if (!blocked[ny * cols + nx]) exits++;
  }
  return exits;
}

/**
 * Relaxed, Beginner-Level Bot AI:
 * - Simple local collision checks (avoids immediate body crashes most of the time).
 * - Limited 1-step lookahead without deep global BFS, flood-fill trapping, or cutoffs.
 * - Imperfect, simple Manhattan food targeting (occasionally picks non-nearest food).
 * - Slow decision-making: often hesitates (keeps moving straight) or makes occasional casual turns.
 * - Weak, low-probability reaction when the player gets close (no chasing or optimal prediction).
 */
export function chooseBotDirection(
  state: BotMatchState,
  botIndex: number,
  rng: () => number = Math.random,
): Direction {
  const bot = state.snakes[botIndex];
  if (!bot || !bot.alive) return bot?.direction ?? 'RIGHT';

  const { cols, rows, foods, snakes } = state;
  const total = cols * rows;
  ensureScratchCapacity(total);
  hardBlockedBuf.fill(0, 0, total);

  // 1. Mark immediate body obstacles (excluding vacating tails)
  for (let sIdx = 0; sIdx < snakes.length; sIdx++) {
    const s = snakes[sIdx];
    if (!s.alive) continue;

    const limit =
      s.pendingGrowth > 0
        ? s.segments.length
        : Math.max(0, s.segments.length - 1);

    for (let i = 0; i < limit; i++) {
      const seg = s.segments[i];
      hardBlockedBuf[seg.y * cols + seg.x] = 1;
    }
  }

  const head = bot.segments[0];
  const validDirs = ALL_DIRECTIONS.filter(
    (d) => !isOppositeDirection(d, bot.direction),
  );

  // Avoid immediate self/snake body collision when alternatives exist
  const safeDirs = validDirs.filter((d) => {
    const v = directionVector(d);
    const nx = wrapCoord(head.x + v.x, cols);
    const ny = wrapCoord(head.y + v.y, rows);
    return hardBlockedBuf[ny * cols + nx] === 0;
  });

  if (safeDirs.length === 0) {
    return bot.direction;
  }
  if (safeDirs.length === 1) {
    return safeDirs[0];
  }

  // Limited lookahead: avoid stepping into a 0-exit immediate dead-end so bots
  // survive and participate casually instead of suiciding immediately.
  const openDirs = safeDirs.filter((d) => {
    const v = directionVector(d);
    const nx = wrapCoord(head.x + v.x, cols);
    const ny = wrapCoord(head.y + v.y, rows);
    return countFreeExits(nx, ny, cols, rows, hardBlockedBuf) > 0;
  });

  const candidateDirs = openDirs.length > 0 ? openDirs : safeDirs;

  if (candidateDirs.length === 1) {
    return candidateDirs[0];
  }

  // Check if continuing straight is safe
  const straightSafe = candidateDirs.includes(bot.direction);

  const difficulty: BotDifficulty = state.botDifficulty ?? 'easy';

  // Difficulty tuning:
  // - easy: relaxed hesitation, ignores player often, casual secondary food wander
  // - normal: low hesitation, avoids player head reliably, goes for closest food
  // - hard: zero random hesitation, looks 2 steps ahead, actively cuts near rivals while staying safe
  const playerReactDist = difficulty === 'hard' ? 7 : difficulty === 'normal' ? 5 : 4;
  const playerReactChance = difficulty === 'hard' ? 0.92 : difficulty === 'normal' ? 0.65 : 0.32;

  const player = snakes[0];
  let reactToPlayer = false;
  let playerHead: GridPoint | null = null;
  let playerNext: GridPoint | null = null;
  if (player && player.alive && !player.isBot) {
    const pHead = player.segments[0];
    const distToPlayer = toroidalDist(head.x, head.y, pHead.x, pHead.y, cols, rows);
    if (distToPlayer <= playerReactDist && rng() < playerReactChance) {
      reactToPlayer = true;
      playerHead = pHead;
      const pv = directionVector(player.direction);
      playerNext = {
        x: wrapCoord(pHead.x + pv.x, cols),
        y: wrapCoord(pHead.y + pv.y, rows),
      };
    }
  }

  const hesitateChance = difficulty === 'hard' ? 0 : difficulty === 'normal' ? 0.14 : 0.35;
  const wanderEnd = difficulty === 'hard' ? 0 : difficulty === 'normal' ? 0.18 : 0.41;

  const roll = rng();
  if (!reactToPlayer && straightSafe && roll < hesitateChance) {
    return bot.direction;
  }

  if (roll >= hesitateChance && roll < wanderEnd) {
    const roomyDirs = candidateDirs.filter((d) => {
      const v = directionVector(d);
      const nx = wrapCoord(head.x + v.x, cols);
      const ny = wrapCoord(head.y + v.y, rows);
      return countFreeExits(nx, ny, cols, rows, hardBlockedBuf) >= 2;
    });
    const pool = roomyDirs.length > 0 ? roomyDirs : candidateDirs;
    const pickIdx = Math.floor(rng() * pool.length) % pool.length;
    return pool[pickIdx];
  }

  // Food targeting
  let targetFood: SharedFoodItem | null = null;
  if (foods.length > 0) {
    let closest: SharedFoodItem = foods[0];
    let closestDist = toroidalDist(head.x, head.y, closest.x, closest.y, cols, rows);
    let secondClosest: SharedFoodItem | null = null;
    let secondDist = Infinity;

    for (let f = 1; f < foods.length; f++) {
      const candidate = foods[f];
      const d = toroidalDist(head.x, head.y, candidate.x, candidate.y, cols, rows);
      if (d < closestDist) {
        secondClosest = closest;
        secondDist = closestDist;
        closest = candidate;
        closestDist = d;
      } else if (d < secondDist) {
        secondClosest = candidate;
        secondDist = d;
      }
    }

    const secondaryChance = difficulty === 'hard' ? 0 : difficulty === 'normal' ? 0.08 : 0.25;
    targetFood =
      secondClosest && rng() < secondaryChance ? secondClosest : closest;
  }

  let bestDir = candidateDirs[0];
  let bestScore = -Infinity;
  const noiseScale = difficulty === 'hard' ? 0.25 : difficulty === 'normal' ? 0.8 : 1.6;
  const foodWeight = difficulty === 'hard' ? 3.2 : difficulty === 'normal' ? 2.6 : 2.0;

  for (let i = 0; i < candidateDirs.length; i++) {
    const dir = candidateDirs[i];
    const v = directionVector(dir);
    const nx = wrapCoord(head.x + v.x, cols);
    const ny = wrapCoord(head.y + v.y, rows);

    let score = (rng() - 0.5) * noiseScale;

    const exits = countFreeExits(nx, ny, cols, rows, hardBlockedBuf);
    if (exits === 1) {
      score -= difficulty === 'hard' ? 8.5 : 4.5;
    } else if (difficulty === 'hard' && exits >= 3) {
      score += 1.4;
    }

    if (targetFood) {
      const fd = toroidalDist(nx, ny, targetFood.x, targetFood.y, cols, rows);
      score -= fd * foodWeight;
    }

    if (dir === bot.direction) {
      score += 0.9;
    }

    if (reactToPlayer && playerHead && playerNext) {
      if (nx === playerNext.x && ny === playerNext.y) {
        score -= difficulty === 'hard' ? 24 : 12;
      }
      const distAfter = toroidalDist(nx, ny, playerHead.x, playerHead.y, cols, rows);
      if (difficulty === 'hard') {
        // Hard bots avoid colliding head-on while pressure-intercepting nearby space when longer/safe
        if (distAfter <= 1) {
          score -= 10;
        } else if (distAfter === 2 && bot.segments.length > player.segments.length) {
          score += 2.2;
        }
      } else {
        score += distAfter * 1.4;
      }
    }

    const otherAvoidChance = difficulty === 'hard' ? 0.95 : difficulty === 'normal' ? 0.85 : 0.7;
    for (let sIdx = 1; sIdx < snakes.length; sIdx++) {
      if (sIdx === botIndex || !snakes[sIdx].alive) continue;
      const other = snakes[sIdx];
      const ov = directionVector(other.direction);
      const onx = wrapCoord(other.segments[0].x + ov.x, cols);
      const ony = wrapCoord(other.segments[0].y + ov.y, rows);
      if (nx === onx && ny === ony && rng() < otherAvoidChance) {
        score -= difficulty === 'hard' ? 16 : 8;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestDir = dir;
    }
  }

  return bestDir;
}

/**
 * Simultaneous 7-step Arena Tick:
 * 1. Calculate next direction for all alive snakes.
 * 2. Calculate next head positions (infinite wraparound).
 * 3. Evaluate head-to-head, head-to-body, and self-collisions simultaneously.
 * 4. Apply movement consistently for surviving snakes.
 * 5. Resolve shared food eating (ANY snake can eat ANY food).
 * 6. Resolve growth and death (dead snakes halt and cannot eat).
 * 7. Respawn eaten food outside all snakes/foods and update scores & match status.
 */
export interface PowerUpPickupEvent {
  snakeId: string;
  isPlayer: boolean;
  kind: PowerUpKind;
  x: number;
  y: number;
}

export interface RatMatchEvent {
  type: 'spawned' | 'caught';
  snakeId?: string;
  isPlayer?: boolean;
  x: number;
  y: number;
}

export interface StepBotMatchOptions {
  lastStepEvents?: {
    powerUpPickups: PowerUpPickupEvent[];
    ratCatches: RatMatchEvent[];
    eternalShieldTriggered?: boolean;
  };
}

export function stepBotMatch(
  state: BotMatchState,
  rng: () => number = Math.random,
  movingMask?: boolean[],
  eventsOut?: StepBotMatchOptions['lastStepEvents'],
  abilities?: ActivePlayerAbilities,
): BotMatchState {
  if (state.status !== 'playing') {
    return state;
  }

  const { cols, rows, snakes, foods } = state;
  const powerUps = state.powerUps ?? [];
  const activeRat = state.rat ?? null;

  const isMoving: boolean[] = snakes.map((snake, idx) =>
    snake.alive && (movingMask ? Boolean(movingMask[idx]) : true),
  );

  // 1. Calculate next movement direction for every moving snake
  const nextDirections: Direction[] = snakes.map((snake, idx) => {
    if (!isMoving[idx]) return snake.direction;
    if (!snake.isBot) {
      if (snake.directionQueue.length > 0) {
        const candidate = snake.directionQueue[0];
        if (!isOppositeDirection(candidate, snake.direction)) {
          return candidate;
        }
      }
      return snake.direction;
    }
    return chooseBotDirection(state, idx, rng);
  });

  // 2. Calculate next head positions for moving snakes
  const nextHeads: (GridPoint | null)[] = snakes.map((snake, idx) => {
    if (!isMoving[idx]) return null;
    const vec = directionVector(nextDirections[idx]);
    return {
      x: wrapCoord(snake.segments[0].x + vec.x, cols),
      y: wrapCoord(snake.segments[0].y + vec.y, rows),
    };
  });

  // Identify which food item (if any) each moving snake is stepping onto
  const targetFoodIndex: number[] = snakes.map((_snake, idx) => {
    const nh = nextHeads[idx];
    if (!isMoving[idx] || !nh) return -1;
    for (let f = 0; f < foods.length; f++) {
      if (foods[f].x === nh.x && foods[f].y === nh.y) {
        return f;
      }
    }
    return -1;
  });

  const targetPowerUpIndex: number[] = snakes.map((_snake, idx) => {
    const nh = nextHeads[idx];
    if (!isMoving[idx] || !nh) return -1;
    for (let p = 0; p < powerUps.length; p++) {
      if (powerUps[p].x === nh.x && powerUps[p].y === nh.y) {
        return p;
      }
    }
    return -1;
  });

  const targetCaughtRat: boolean[] = snakes.map((_snake, idx) => {
    const nh = nextHeads[idx];
    if (!isMoving[idx] || !nh || !activeRat) return false;
    return (
      (activeRat.x === nh.x && activeRat.y === nh.y) ||
      toroidalEuclideanDistance(activeRat.floatX, activeRat.floatY, nh.x, nh.y, cols, rows) <=
        0.72
    );
  });

  const willGrowIfSurvives: boolean[] = snakes.map((snake, idx) => {
    if (!isMoving[idx]) return false;
    const foodReward =
      targetFoodIndex[idx] >= 0
        ? !snake.isBot
          ? getFoodRewardMultiplier(abilities)
          : 1
        : 0;
    return (
      snake.pendingGrowth +
        foodReward +
        (targetCaughtRat[idx] ? RAT_REWARD_FOOD_COUNT : 0) >
      0
    );
  });

  // 3. Evaluate all collisions simultaneously, honoring Energy Shield, Wild Rat Protection, Infinite Shield & Eternal Shield
  const deadFlags: boolean[] = snakes.map((s) => !s.alive);
  const headToHeadDead: boolean[] = snakes.map(() => false);
  const killerIndexByVictim: number[] = snakes.map(() => -1);
  let eternalShieldUsedByPlayer = false;

  for (let i = 0; i < snakes.length; i++) {
    const s = snakes[i];
    const nh = nextHeads[i];
    if (!isMoving[i] || !nh) continue;

    const iProtected = isSnakeProtected(
      s,
      !s.isBot && Boolean(abilities?.infiniteShield),
    );

    // A. Head-to-head collisions: two moving snakes heading to same cell, OR swapping heads
    for (let j = i + 1; j < snakes.length; j++) {
      const other = snakes[j];
      const otherNh = nextHeads[j];
      if (!isMoving[j] || !otherNh) continue;

      const sameTarget = otherNh.x === nh.x && otherNh.y === nh.y;
      const headSwap =
        nh.x === other.segments[0].x &&
        nh.y === other.segments[0].y &&
        otherNh.x === s.segments[0].x &&
        otherNh.y === s.segments[0].y;

      if (sameTarget || headSwap) {
        const jProtected = isSnakeProtected(
          other,
          !other.isBot && Boolean(abilities?.infiniteShield),
        );
        if (!iProtected && !jProtected) {
          const iEternal =
            !s.isBot &&
            !eternalShieldUsedByPlayer &&
            isEternalShieldReady(s, abilities?.eternalShield);
          const jEternal =
            !other.isBot &&
            !eternalShieldUsedByPlayer &&
            isEternalShieldReady(other, abilities?.eternalShield);

          if (iEternal && !jEternal) {
            eternalShieldUsedByPlayer = true;
            deadFlags[j] = true;
            headToHeadDead[j] = true;
          } else if (jEternal && !iEternal) {
            eternalShieldUsedByPlayer = true;
            deadFlags[i] = true;
            headToHeadDead[i] = true;
          } else {
            deadFlags[i] = true;
            deadFlags[j] = true;
            headToHeadDead[i] = true;
            headToHeadDead[j] = true;
          }
        } else if (iProtected && !jProtected) {
          deadFlags[j] = true;
          killerIndexByVictim[j] = i;
        } else if (!iProtected && jProtected) {
          deadFlags[i] = true;
          killerIndexByVictim[i] = j;
        }
        // If both protected, both survive head-to-head safely
      }
    }

    if (deadFlags[i]) continue;

    // B. Self-collision and Head-to-Body collision against every alive snake
    // Protected snakes survive self-body collisions AND survive running into rival bodies.
    // Unprotected snakes colliding into a protected snake are eliminated and credit killer points.
    if (iProtected || (!s.isBot && eternalShieldUsedByPlayer)) continue;

    for (let j = 0; j < snakes.length; j++) {
      const target = snakes[j];
      if (!target.alive) continue;

      // Tail vacates on this tick ONLY if target is moving AND not growing this tick
      const tailStays = !isMoving[j] || willGrowIfSurvives[j];
      const limit = tailStays
        ? target.segments.length
        : Math.max(0, target.segments.length - 1);

      for (let segIdx = 0; segIdx < limit; segIdx++) {
        // When checking self-collision (j === i), segIdx === 0 is own old head
        if (j === i && segIdx === 0) continue;

        const seg = target.segments[segIdx];
        if (seg.x === nh.x && seg.y === nh.y) {
          if (
            !s.isBot &&
            !eternalShieldUsedByPlayer &&
            isEternalShieldReady(s, abilities?.eternalShield)
          ) {
            eternalShieldUsedByPlayer = true;
            deadFlags[i] = false;
            killerIndexByVictim[i] = -1;
            break;
          }
          deadFlags[i] = true;
          killerIndexByVictim[i] = j === i ? -1 : j;
          break;
        }
      }
      if (deadFlags[i] || (!s.isBot && eternalShieldUsedByPlayer)) break;
    }
  }

  // 3b. Atomic kill-based score transfer & elimination event emission
  const scoreBonuses = new Array<number>(snakes.length).fill(0);
  const transferredFlags = snakes.map((s) => Boolean(s.scoreTransferred));
  const lastTickEliminations: MatchEliminationEvent[] = [];

  for (let victimIdx = 0; victimIdx < snakes.length; victimIdx++) {
    const victim = snakes[victimIdx];
    if (!victim.alive || !deadFlags[victimIdx] || transferredFlags[victimIdx]) {
      continue;
    }
    transferredFlags[victimIdx] = true;

    const killerIdx = killerIndexByVictim[victimIdx];
    const hasValidKiller =
      killerIdx >= 0 &&
      killerIdx !== victimIdx &&
      snakes[killerIdx].alive &&
      !deadFlags[killerIdx];

    if (hasValidKiller && victim.score > 0) {
      scoreBonuses[killerIdx] += victim.score;
    }

    lastTickEliminations.push({
      killerId: hasValidKiller ? snakes[killerIdx].id : null,
      killerIsBot: hasValidKiller ? snakes[killerIdx].isBot : false,
      victimId: victim.id,
      victimIsBot: victim.isBot,
      isSelfCollision: !headToHeadDead[victimIdx] && killerIdx === -1,
      isHeadToHead: headToHeadDead[victimIdx],
    });
  }

  // 4 & 5 & 6. Apply movement, resolve shared food consumption, power-ups, Wild Rat, growth, death, and kill bonuses
  const eatenFoodIndices = new Set<number>();
  const collectedPowerUpIndices = new Set<number>();
  let ratWasCaughtThisStep = false;
  let playerNormalFoodPickups = 0;
  let ratBonusDelta = 0;
  let ratCaughtDelta = 0;

  const updatedSnakes: BotMatchSnake[] = snakes.map((snake, idx) => {
    if (!snake.alive) {
      return {
        ...snake,
        scoreTransferred: transferredFlags[idx],
        justAte: false,
        lastEatColor: null,
      };
    }

    if (!isMoving[idx]) {
      return {
        ...snake,
        score: snake.score + scoreBonuses[idx],
        justAte: false,
        lastEatColor: null,
      };
    }

    const remainingQueue =
      !snake.isBot && snake.directionQueue.length > 0
        ? snake.directionQueue.slice(1)
        : [];

    if (deadFlags[idx]) {
      return {
        ...snake,
        direction: nextDirections[idx],
        directionQueue: remainingQueue,
        alive: false,
        scoreTransferred: transferredFlags[idx],
        justAte: false,
        lastEatColor: null,
      };
    }

    const nh = nextHeads[idx]!;
    const fIdx = targetFoodIndex[idx];
    const ate = fIdx >= 0 && !eatenFoodIndices.has(fIdx);
    let eatenColor: string | null = null;
    let eatenFoodKind: NaturalFoodId | undefined = undefined;
    const foodRewardDelta = ate
      ? !snake.isBot
        ? getFoodRewardMultiplier(abilities)
        : 1
      : 0;
    const foodCountStep = ate
      ? !snake.isBot
        ? getFoodCountIncrement(abilities)
        : 1
      : 0;

    if (ate) {
      eatenFoodIndices.add(fIdx);
      eatenColor = foods[fIdx].color;
      eatenFoodKind = foods[fIdx].foodKind;
      if (!snake.isBot) {
        playerNormalFoodPickups += foodCountStep;
      }
    }

    const pIdx = targetPowerUpIndex[idx];
    const pickedProp =
      pIdx >= 0 && !collectedPowerUpIndices.has(pIdx) ? powerUps[pIdx] : null;
    if (pickedProp) {
      collectedPowerUpIndices.add(pIdx);
      eventsOut?.powerUpPickups.push({
        snakeId: snake.id,
        isPlayer: !snake.isBot,
        kind: pickedProp.kind,
        x: pickedProp.x,
        y: pickedProp.y,
      });
    }

    const caughtRat = targetCaughtRat[idx] && !ratWasCaughtThisStep;
    if (caughtRat) {
      ratWasCaughtThisStep = true;
      ratBonusDelta += RAT_REWARD_FOOD_COUNT;
      ratCaughtDelta++;
      eventsOut?.ratCatches.push({
        type: 'caught',
        snakeId: snake.id,
        isPlayer: !snake.isBot,
        x: nh.x,
        y: nh.y,
      });
    }

    const totalGrowth =
      snake.pendingGrowth +
      foodRewardDelta +
      (caughtRat ? RAT_REWARD_FOOD_COUNT : 0);
    const grew = totalGrowth > 0;

    const nextSegments: GridPoint[] = [nh];
    const copyCount = grew ? snake.segments.length : snake.segments.length - 1;
    for (let k = 0; k < copyCount; k++) {
      nextSegments.push(snake.segments[k]);
    }

    const prevSegments = snake.segments.slice();
    if (grew) {
      prevSegments.push(snake.segments[snake.segments.length - 1]);
    }

    const nextPendingGrowth = Math.max(0, totalGrowth - (grew ? 1 : 0));

    let nextSnake: BotMatchSnake = {
      ...snake,
      segments: nextSegments,
      prevSegments,
      direction: nextDirections[idx],
      directionQueue: remainingQueue,
      score: snake.score + foodRewardDelta + scoreBonuses[idx],
      pendingGrowth: nextPendingGrowth,
      alive: true,
      justAte: ate,
      lastEatPoint: ate ? { ...nh } : snake.lastEatPoint,
      lastEatColor: eatenColor,
      lastEatFoodKind: ate ? eatenFoodKind : snake.lastEatFoodKind,
      eternalShieldCooldownMs:
        !snake.isBot && eternalShieldUsedByPlayer
          ? ETERNAL_SHIELD_COOLDOWN_MS
          : snake.eternalShieldCooldownMs,
      eternalShieldFlashMs:
        !snake.isBot && eternalShieldUsedByPlayer
          ? ETERNAL_SHIELD_FLASH_MS
          : snake.eternalShieldFlashMs,
    };

    if (!snake.isBot && eternalShieldUsedByPlayer && eventsOut) {
      eventsOut.eternalShieldTriggered = true;
    }

    if (pickedProp) {
      nextSnake = grantPowerUpEffect(nextSnake, pickedProp.kind);
    }

    if (caughtRat) {
      const rewarded = applyRatCatchRewards(nextSnake);
      nextSnake = {
        ...nextSnake,
        score: rewarded.score,
        ratSpeedRemainingMs: rewarded.ratSpeedRemainingMs,
        ratProtectionRemainingMs: rewarded.ratProtectionRemainingMs,
      };
    }

    return nextSnake;
  });

  let shieldCollectedThisStep: PowerUpProp | null = null;
  for (const idx of collectedPowerUpIndices) {
    if (powerUps[idx]?.kind === 'shield') {
      shieldCollectedThisStep = powerUps[idx];
      break;
    }
  }

  const remainingPowerUps = powerUps.filter(
    (_, idx) => !collectedPowerUpIndices.has(idx),
  );
  const nextRat = ratWasCaughtThisStep ? null : activeRat;

  // 7. Respawn any eaten shared food items outside all alive snakes, remaining foods, powerUps, & rat
  let nextFoodId = state.nextFoodId;
  const updatedFoods: SharedFoodItem[] = [];

  for (let f = 0; f < foods.length; f++) {
    if (!eatenFoodIndices.has(f)) {
      updatedFoods.push(foods[f]);
    }
  }

  for (const eatenIdx of eatenFoodIndices) {
    const oldFood = foods[eatenIdx];
    const occupied = collectOccupiedForFoodSpawn(
      updatedSnakes,
      updatedFoods,
      remainingPowerUps,
      nextRat,
    );
    const pt = spawnFood(cols, rows, occupied, rng);
    if (pt) {
      const nextSpec = pickBalancedFoodType(
        [oldFood.foodKind, ...updatedFoods.slice(-3).map((f) => f.foodKind)],
        rng,
      );
      updatedFoods.push({
        id: nextFoodId++,
        x: pt.x,
        y: pt.y,
        floatX: pt.x,
        floatY: pt.y,
        pulledBySnakeId: null,
        foodKind: nextSpec.id,
        color: nextSpec.color,
        highlightColor: nextSpec.highlightColor,
      });
    }
  }

  const nextNormalFoodsCollected =
    (state.normalFoodsCollected ?? 0) + playerNormalFoodPickups;
  let ratEligibleReached = Boolean(state.ratEligibleReached);
  let ratSpawnDelayMs = state.ratSpawnDelayMs ?? 0;
  let ratCompletedMilestoneIndex = state.ratCompletedMilestoneIndex ?? -1;

  if (ratWasCaughtThisStep) {
    const caughtMilestone = getEligibleRatMilestoneIndex(
      nextNormalFoodsCollected,
      state.ratFirstTargetFoods ?? 25,
    );
    ratCompletedMilestoneIndex = Math.max(
      ratCompletedMilestoneIndex,
      caughtMilestone ?? -1,
    );
    ratSpawnDelayMs = 0;
  }
  if (!ratEligibleReached && nextNormalFoodsCollected >= RAT_ELIGIBILITY_THRESHOLD_FOODS) {
    ratEligibleReached = true;
    ratSpawnDelayMs = 0;
  }

  const playerAlive = updatedSnakes[0]?.alive ?? false;
  const anyBotAlive = updatedSnakes.slice(1).some((b) => b.alive);

  let nextStatus: BotMatchState['status'] = 'playing';
  if (!playerAlive) {
    nextStatus = 'player_lost';
  } else if (!anyBotAlive) {
    nextStatus = 'player_won';
  }

  return {
    ...state,
    snakes: updatedSnakes,
    foods: updatedFoods,
    nextFoodId,
    powerUps: remainingPowerUps,
    shieldSpawnTimerMs: shieldCollectedThisStep
      ? computeShieldCooldownMs(rng)
      : state.shieldSpawnTimerMs,
    lastShieldSpawnPoint: shieldCollectedThisStep
      ? { x: shieldCollectedThisStep.x, y: shieldCollectedThisStep.y }
      : state.lastShieldSpawnPoint,
    rat: nextRat,
    normalFoodsCollected: nextNormalFoodsCollected,
    ratBonusFoods: (state.ratBonusFoods ?? 0) + ratBonusDelta,
    ratsCaught: (state.ratsCaught ?? 0) + ratCaughtDelta,
    ratEligibleReached,
    ratSpawnDelayMs,
    ratCompletedMilestoneIndex,
    lastTickEliminations,
    status: nextStatus,
  };
}

export interface BotEatEvent {
  x: number;
  y: number;
  color: string;
  foodKind?: NaturalFoodId;
  isPlayer: boolean;
  playerScore: number;
  foodCountDelta?: number;
}

export interface AdvanceBotMatchResult {
  state: BotMatchState;
  hudChanged: boolean;
  eatEvents: BotEatEvent[];
  eliminations: MatchEliminationEvent[];
  powerUpEvents: PowerUpPickupEvent[];
  ratEvents: RatMatchEvent[];
  eternalShieldTriggered?: boolean;
}

/**
 * Advances a Bot Match by `dtMs` using SEPARATE per-snake movement timers + continuous
 * Magnet/Shield/Speed/Wild Rat effect timers, magnetic food pull (incl. Infinite Magnet), and roaming Rat updates.
 */
export function advanceBotMatch(
  state: BotMatchState,
  dtMs: number,
  playerIntervalMs: number,
  botBaseIntervalMs: number,
  rng: () => number = Math.random,
  abilities?: ActivePlayerAbilities,
): AdvanceBotMatchResult {
  if (state.status !== 'playing' || dtMs <= 0) {
    return {
      state,
      hudChanged: false,
      eatEvents: [],
      eliminations: [],
      powerUpEvents: [],
      ratEvents: [],
      eternalShieldTriggered: false,
    };
  }

  const botIntervalMs = getBotTickIntervalMs(botBaseIntervalMs, state.botSpeed);
  let hudChanged = false;
  let eternalShieldTriggered = false;
  const eatEvents: BotEatEvent[] = [];
  const eliminations: MatchEliminationEvent[] = [];
  const powerUpEvents: PowerUpPickupEvent[] = [];
  const ratEvents: RatMatchEvent[] = [];

  // 1. Advance per-snake effect timers & move accumulators
  const initialSnakes = state.snakes.map((s) => {
    if (!s.alive) return s;
    const decayed = decaySnakeEffectTimers(s, dtMs);
    return {
      ...decayed,
      moveAccumulatorMs: decayed.moveAccumulatorMs + dtMs,
    };
  });

  // 2. Decay & spawn Power-Up props (Shield uses independent random cooldowns)
  const occupiedForProps = collectOccupiedForFoodSpawn(
    initialSnakes,
    state.foods,
    [],
    state.rat,
  );
  const snakeHeads = initialSnakes
    .filter((s) => s.alive && s.segments.length > 0)
    .map((s) => s.segments[0]);
  const anySnakeHasActiveShield = initialSnakes.some(
    (s) => s.alive && (s.shieldRemainingMs ?? 0) > 0,
  );
  const powerUpStep = stepArenaPowerUpProps({
    cols: state.cols,
    rows: state.rows,
    dtMs,
    powerUps: state.powerUps ?? [],
    nextPowerUpId: state.nextPowerUpId ?? 1,
    powerUpSpawnTimerMs: state.powerUpSpawnTimerMs ?? POWERUP_INITIAL_SPAWN_DELAY_MS,
    shieldSpawnTimerMs:
      state.shieldSpawnTimerMs ?? computeInitialShieldDelayMs(rng),
    lastShieldSpawnPoint: state.lastShieldSpawnPoint ?? null,
    anySnakeHasActiveShield,
    normalFoodsCollected: state.normalFoodsCollected ?? 0,
    occupied: occupiedForProps,
    snakeHeads,
    rng,
  });

  let curr: BotMatchState = {
    ...state,
    lastTickEliminations: [],
    snakes: initialSnakes,
    powerUps: powerUpStep.powerUps,
    nextPowerUpId: powerUpStep.nextPowerUpId,
    powerUpSpawnTimerMs: powerUpStep.powerUpSpawnTimerMs,
    shieldSpawnTimerMs: powerUpStep.shieldSpawnTimerMs,
    lastShieldSpawnPoint: powerUpStep.lastShieldSpawnPoint,
  };

  // 3. Smooth Magnetic Food Pull within 5 grid blocks across shared foods
  const magnetCollectors = curr.snakes
    .filter(
      (s) =>
        s.alive &&
        s.segments.length > 0 &&
        ((s.magnetRemainingMs ?? 0) > 0 ||
          (!s.isBot && Boolean(abilities?.infiniteMagnet))),
    )
    .map((s) => ({
      id: s.id,
      head: s.segments[0],
      magnetRemainingMs: !s.isBot && abilities?.infiniteMagnet
        ? 10_000
        : (s.magnetRemainingMs ?? 0),
    }));

  if (magnetCollectors.length > 0 || curr.foods.some((f) => f.pulledBySnakeId)) {
    const pullRes = stepMagneticPullForSharedFoods(
      curr.foods,
      magnetCollectors,
      curr.cols,
      curr.rows,
      dtMs,
    );
    let workingFoods = pullRes.foods;
    let workingSnakes = curr.snakes;
    let workingFoodId = curr.nextFoodId;
    let playerNormalDelta = 0;

    if (pullRes.collectedBySnakeId.size > 0) {
      hudChanged = true;
      workingSnakes = curr.snakes.map((s) => {
        const picked = pullRes.collectedBySnakeId.get(s.id);
        if (!picked || picked.length === 0) return s;
        const perPickupCount = !s.isBot ? getFoodCountIncrement(abilities) : 1;
        if (!s.isBot) playerNormalDelta += picked.length * perPickupCount;
        const perPickupReward = !s.isBot ? getFoodRewardMultiplier(abilities) : 1;
        const totalDelta = picked.length * perPickupReward;
        const last = picked[picked.length - 1];
        return {
          ...s,
          score: s.score + totalDelta,
          pendingGrowth: s.pendingGrowth + totalDelta,
          justAte: true,
          lastEatPoint: { x: s.segments[0]?.x ?? last.x, y: s.segments[0]?.y ?? last.y },
          lastEatColor: last.color,
          lastEatFoodKind: last.foodKind,
        };
      });

      for (const s of workingSnakes) {
        const picked = pullRes.collectedBySnakeId.get(s.id);
        if (!picked || picked.length === 0) continue;
        const perPickupCount = !s.isBot ? getFoodCountIncrement(abilities) : 1;
        for (const oldFood of picked) {
          eatEvents.push({
            x: s.segments[0]?.x ?? oldFood.x,
            y: s.segments[0]?.y ?? oldFood.y,
            color: oldFood.color,
            foodKind: oldFood.foodKind,
            isPlayer: !s.isBot,
            playerScore: !s.isBot ? s.score : workingSnakes[0]?.score ?? 0,
            foodCountDelta: perPickupCount,
          });
          const occupied = collectOccupiedForFoodSpawn(
            workingSnakes,
            workingFoods,
            curr.powerUps ?? [],
            curr.rat,
          );
          const pt = spawnFood(curr.cols, curr.rows, occupied, rng);
          if (pt) {
            const nextSpec = pickBalancedFoodType(
              [oldFood.foodKind, ...workingFoods.slice(-3).map((f) => f.foodKind)],
              rng,
            );
            workingFoods.push({
              id: workingFoodId++,
              x: pt.x,
              y: pt.y,
              floatX: pt.x,
              floatY: pt.y,
              pulledBySnakeId: null,
              foodKind: nextSpec.id,
              color: nextSpec.color,
              highlightColor: nextSpec.highlightColor,
            });
          }
        }
      }
    }

    const nextNormalCount = (curr.normalFoodsCollected ?? 0) + playerNormalDelta;
    const crossedThreshold =
      !curr.ratEligibleReached &&
      nextNormalCount >= RAT_ELIGIBILITY_THRESHOLD_FOODS;

    curr = {
      ...curr,
      snakes: workingSnakes,
      foods: workingFoods,
      nextFoodId: workingFoodId,
      normalFoodsCollected: nextNormalCount,
      ratEligibleReached: curr.ratEligibleReached || crossedThreshold,
      ratSpawnDelayMs: crossedThreshold ? 0 : curr.ratSpawnDelayMs,
    };
  }

  // 4. Advance discrete movement ticks per snake using each snake's effective speed
  let subSteps = 0;
  while (curr.status === 'playing' && subSteps < 3) {
    const movingMask = curr.snakes.map((s) => {
      if (!s.alive) return false;
      const base = s.isBot ? botIntervalMs : playerIntervalMs;
      const interval = getEffectiveIntervalMs(base, s);
      return s.moveAccumulatorMs >= interval;
    });

    if (!movingMask.some(Boolean)) {
      break;
    }

    subSteps++;
    const deductedSnakes = curr.snakes.map((s, idx) => {
      if (!movingMask[idx]) return s;
      const base = s.isBot ? botIntervalMs : playerIntervalMs;
      const interval = getEffectiveIntervalMs(base, s);
      return {
        ...s,
        moveAccumulatorMs: s.moveAccumulatorMs - interval,
      };
    });

    const beforeAlive = deductedSnakes.map((s) => s.alive);
    const beforeScores = deductedSnakes.map((s) => s.score);
    const stepEvents: StepBotMatchOptions['lastStepEvents'] = {
      powerUpPickups: [],
      ratCatches: [],
    };
    curr = stepBotMatch(
      { ...curr, snakes: deductedSnakes },
      rng,
      movingMask,
      stepEvents,
      abilities,
    );

    if (stepEvents.powerUpPickups.length > 0) {
      powerUpEvents.push(...stepEvents.powerUpPickups);
    }
    if (stepEvents.ratCatches.length > 0) {
      ratEvents.push(...stepEvents.ratCatches);
      hudChanged = true;
    }
    if (stepEvents.eternalShieldTriggered) {
      eternalShieldTriggered = true;
      hudChanged = true;
    }
    if (curr.lastTickEliminations.length > 0) {
      eliminations.push(...curr.lastTickEliminations);
    }

    for (let i = 0; i < curr.snakes.length; i++) {
      const s = curr.snakes[i];
      if (s.justAte) {
        hudChanged = true;
        if (s.lastEatPoint) {
          eatEvents.push({
            x: s.lastEatPoint.x,
            y: s.lastEatPoint.y,
            color: s.lastEatColor ?? s.color,
            foodKind: s.lastEatFoodKind,
            isPlayer: !s.isBot,
            playerScore: !s.isBot ? s.score : curr.snakes[0]?.score ?? 0,
            foodCountDelta: !s.isBot ? getFoodCountIncrement(abilities) : 1,
          });
        }
      }
      if (beforeAlive[i] !== s.alive || beforeScores[i] !== s.score) {
        hudChanged = true;
      }
    }
  }

  // 5. Step Wild Rat roaming / food-milestone spawning (20-30, 40, 50, none 60-99, 100) while match is playing
  if (curr.status === 'playing') {
    if (curr.rat) {
      const movedRat = stepWildRatMovement(
        curr.rat,
        dtMs,
        curr.cols,
        curr.rows,
        curr.snakes.filter((s) => s.alive).map((s) => s.segments),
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
      } else {
        // Check if moving Rat wandered directly onto an alive snake's head
        let catcherIdx = -1;
        for (let i = 0; i < curr.snakes.length; i++) {
          const s = curr.snakes[i];
          if (!s.alive || s.segments.length === 0) continue;
          const h = s.segments[0];
          if (
            (movedRat.x === h.x && movedRat.y === h.y) ||
            toroidalEuclideanDistance(movedRat.floatX, movedRat.floatY, h.x, h.y, curr.cols, curr.rows) <=
              0.65
          ) {
            catcherIdx = i;
            break;
          }
        }

        if (catcherIdx >= 0) {
          const catcher = curr.snakes[catcherIdx];
          const rewarded = applyRatCatchRewards(catcher);
          hudChanged = true;
          ratEvents.push({
            type: 'caught',
            snakeId: catcher.id,
            isPlayer: !catcher.isBot,
            x: catcher.segments[0].x,
            y: catcher.segments[0].y,
          });
          const currentMilestoneIdx = getEligibleRatMilestoneIndex(
            curr.normalFoodsCollected ?? 0,
            curr.ratFirstTargetFoods ?? 25,
          );
          curr = {
            ...curr,
            snakes: curr.snakes.map((s, idx) => (idx === catcherIdx ? rewarded : s)),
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
          curr.snakes.filter((s) => s.alive).map((s) => s.segments),
          curr.foods,
          curr.powerUps ?? [],
          nextRatId,
          rng,
        );
        if (spawnedRat) {
          ratEvents.push({
            type: 'spawned',
            x: spawnedRat.x,
            y: spawnedRat.y,
          });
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
  }

  return {
    state: curr,
    hudChanged,
    eatEvents,
    eliminations,
    powerUpEvents,
    ratEvents,
    eternalShieldTriggered,
  };
}
