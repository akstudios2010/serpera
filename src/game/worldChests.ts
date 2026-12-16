import { evaluateAchievements, getLocalDateKey } from './economy';
import { shortestToroidalDelta } from './engine';
import {
  MAGNET_COLLECT_DISTANCE_CELLS,
  MAGNET_PULL_SPEED_CELLS_PER_SEC,
  MAGNET_RADIUS_CELLS,
  toroidalEuclideanDistance,
  wrapFloatCoord,
} from './powerups';
import { SHOP_CATALOG } from './shopCatalog';
import type {
  BackgroundThemeId,
  BoxOpeningStats,
  GridPoint,
  MusicTrackId,
  MysteryBoxRewardResult,
  PendingWorldReward,
  PlayerSaveDataV2,
  RewardTransactionRecord,
  WorldCollectibleItem,
  WorldCollectibleKind,
  WorldCollectibleTier,
} from './types';

export const WORLD_CHEST_COIN_MILESTONE = 100;
export const MAX_ACTIVE_WORLD_COLLECTIBLES = 2;
export const WORLD_COLLECTIBLE_TTL_MS = 28_000;
export const WORLD_MILESTONE_COLLECTIBLE_TTL_MS = 180_000;
export const WORLD_RANDOM_SPAWN_MIN_MS = 12_000;
export const WORLD_RANDOM_SPAWN_MAX_MS = 19_000;

export interface FoodRewardMilestoneRule {
  foodCount: number;
  entityKind: WorldCollectibleKind;
  tier: WorldCollectibleTier;
  rewardName: string;
}

export const FOOD_REWARD_MILESTONES: readonly FoodRewardMilestoneRule[] = [
  { foodCount: 100, entityKind: 'chest', tier: 'normal', rewardName: 'Normal Chest' },
  { foodCount: 200, entityKind: 'mystery-box', tier: 'normal', rewardName: 'Mystery Box' },
  { foodCount: 500, entityKind: 'mystery-box', tier: 'epic', rewardName: 'Mystery Box' },
  { foodCount: 1000, entityKind: 'chest', tier: 'normal', rewardName: 'Normal Chest' },
  { foodCount: 2000, entityKind: 'mystery-box', tier: 'epic', rewardName: 'Mystery Box' },
  { foodCount: 3000, entityKind: 'chest', tier: 'normal', rewardName: 'Normal Chest' },
  { foodCount: 4000, entityKind: 'mystery-box', tier: 'premium', rewardName: 'Mystery Box' },
  { foodCount: 5000, entityKind: 'chest', tier: 'premium', rewardName: 'Premium Chest' },
];

export const DEFAULT_POST_MILESTONE_PATTERN: readonly Omit<
  FoodRewardMilestoneRule,
  'foodCount'
>[] = [
  { entityKind: 'mystery-box', tier: 'epic', rewardName: 'Mystery Box' },
  { entityKind: 'chest', tier: 'normal', rewardName: 'Normal Chest' },
  { entityKind: 'mystery-box', tier: 'premium', rewardName: 'Mystery Box' },
  { entityKind: 'chest', tier: 'premium', rewardName: 'Premium Chest' },
];

export interface FoodMilestoneConfig {
  milestones?: readonly FoodRewardMilestoneRule[];
  /** Configurable interval for milestones beyond the highest fixed entry (default: 1000). */
  postBaseInterval?: number;
  postPattern?: readonly Omit<FoodRewardMilestoneRule, 'foodCount'>[];
}

export function getFoodMilestoneRule(
  foodCount: number,
  config?: FoodMilestoneConfig,
): FoodRewardMilestoneRule | null {
  if (!Number.isFinite(foodCount) || foodCount <= 0) return null;
  const milestones = config?.milestones ?? FOOD_REWARD_MILESTONES;
  const exact = milestones.find((m) => m.foodCount === foodCount);
  if (exact) return exact;

  const maxDefined =
    milestones.length > 0 ? milestones[milestones.length - 1].foodCount : 0;
  const interval = Math.max(100, Math.floor(config?.postBaseInterval ?? 1000));
  if (foodCount <= maxDefined) return null;

  const delta = foodCount - maxDefined;
  if (delta % interval !== 0) return null;

  const stepIdx = Math.floor(delta / interval) - 1;
  const pattern =
    config?.postPattern && config.postPattern.length > 0
      ? config.postPattern
      : DEFAULT_POST_MILESTONE_PATTERN;
  const chosen = pattern[stepIdx % pattern.length];
  return {
    foodCount,
    entityKind: chosen.entityKind,
    tier: chosen.tier,
    rewardName: chosen.rewardName,
  };
}

export function getNextFoodMilestone(
  currentFoodCount: number,
  config?: FoodMilestoneConfig,
): FoodRewardMilestoneRule {
  const safeCount = Math.max(0, Math.floor(currentFoodCount));
  const milestones = config?.milestones ?? FOOD_REWARD_MILESTONES;
  for (const m of milestones) {
    if (m.foodCount > safeCount) return m;
  }
  const maxDefined =
    milestones.length > 0 ? milestones[milestones.length - 1].foodCount : 0;
  const interval = Math.max(100, Math.floor(config?.postBaseInterval ?? 1000));
  const stepIndex = Math.floor((safeCount - maxDefined) / interval) + 1;
  const targetCount = maxDefined + stepIndex * interval;
  return (
    getFoodMilestoneRule(targetCount, config) ?? {
      foodCount: targetCount,
      entityKind: 'chest',
      tier: 'premium',
      rewardName: 'Premium Chest',
    }
  );
}

export interface EvaluateFoodMilestonesParams {
  prevFoodCount: number;
  nextFoodCount: number;
  triggeredMilestones: ReadonlySet<number> | readonly number[];
  config?: FoodMilestoneConfig;
  nowMs?: number;
}

export interface EvaluateFoodMilestonesResult {
  unlocked: PendingWorldReward[];
  triggeredMilestones: number[];
}

/**
 * Evaluates food milestones crossed between prevFoodCount and nextFoodCount,
 * guaranteeing each milestone triggers strictly once per run with zero duplicates.
 */
export function evaluateFoodMilestones(
  params: EvaluateFoodMilestonesParams,
): EvaluateFoodMilestonesResult {
  const {
    prevFoodCount,
    nextFoodCount,
    triggeredMilestones,
    config,
    nowMs = Date.now(),
  } = params;

  const seen = new Set<number>(triggeredMilestones);
  const safePrev = Math.max(0, Math.floor(prevFoodCount));
  const safeNext = Math.max(safePrev, Math.floor(nextFoodCount));
  if (safeNext <= safePrev) {
    return {
      unlocked: [],
      triggeredMilestones: Array.from(seen).sort((a, b) => a - b),
    };
  }

  const milestones = config?.milestones ?? FOOD_REWARD_MILESTONES;
  const maxDefined =
    milestones.length > 0 ? milestones[milestones.length - 1].foodCount : 0;
  const interval = Math.max(100, Math.floor(config?.postBaseInterval ?? 1000));

  const candidateCounts: number[] = [];
  for (const m of milestones) {
    if (m.foodCount > safePrev && m.foodCount <= safeNext) {
      candidateCounts.push(m.foodCount);
    }
  }

  if (safeNext > maxDefined) {
    const startStep = Math.max(
      1,
      Math.floor((Math.max(safePrev, maxDefined) - maxDefined) / interval) + 1,
    );
    const endStep = Math.floor((safeNext - maxDefined) / interval);
    for (let step = startStep; step <= endStep; step++) {
      const target = maxDefined + step * interval;
      if (target > safePrev && target <= safeNext) {
        candidateCounts.push(target);
      }
    }
  }

  candidateCounts.sort((a, b) => a - b);

  const unlocked: PendingWorldReward[] = [];
  for (const count of candidateCounts) {
    if (seen.has(count)) continue;
    const rule = getFoodMilestoneRule(count, config);
    if (!rule) continue;
    seen.add(count);
    unlocked.push({
      id: nextWorldRewardId(`food-${count}`),
      entityKind: rule.entityKind,
      tier: rule.tier,
      source: 'food_milestone',
      unlockedAt: nowMs,
      milestoneFoodCount: rule.foodCount,
      rewardName: rule.rewardName,
    });
  }

  return {
    unlocked,
    triggeredMilestones: Array.from(seen).sort((a, b) => a - b),
  };
}

let worldItemSeq = 1;

function nextWorldRewardId(prefix: string): string {
  const seq = worldItemSeq++;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}

export function pickRandomCollectibleTier(
  rng: () => number = Math.random,
): WorldCollectibleTier {
  const r = Math.max(0, Math.min(0.999999, rng()));
  if (r < 0.56) return 'normal';
  if (r < 0.86) return 'epic';
  return 'premium';
}

export function pickRandomCollectibleKind(
  rng: () => number = Math.random,
): WorldCollectibleKind {
  return rng() < 0.55 ? 'chest' : 'mystery-box';
}

export interface GameplayCoinsProgressResult {
  save: PlayerSaveDataV2;
  newlyUnlockedRewards: PendingWorldReward[];
  coinsAddedToWallet: number;
}

/**
 * Credits eligible gameplay coins collected during matches directly to the player's
 * wallet and lifetime earnings without queueing obsolete coin-milestone world drops.
 */
export function creditGameplayCoins(
  save: PlayerSaveDataV2,
  coinsEarned: number,
  nowMs: number = Date.now(),
): GameplayCoinsProgressResult {
  const safeDelta = Math.max(0, Math.floor(coinsEarned));
  if (safeDelta <= 0) {
    return {
      save,
      newlyUnlockedRewards: [],
      coinsAddedToWallet: 0,
    };
  }

  const prevEligible = Math.max(0, Math.floor(save.eligibleGameplayCoins ?? 0));
  let nextSave: PlayerSaveDataV2 = {
    ...save,
    eligibleGameplayCoins: prevEligible + safeDelta,
    walletBalance: Math.max(0, Math.floor(save.walletBalance)) + safeDelta,
    totalCoinsEarned: Math.max(0, Math.floor(save.totalCoinsEarned)) + safeDelta,
  };
  nextSave = evaluateAchievements(nextSave, nowMs);

  return {
    save: nextSave,
    newlyUnlockedRewards: [],
    coinsAddedToWallet: safeDelta,
  };
}

/**
 * Credits eligible gameplay coins collected during matches and tracks a SEPARATE
 * 100-coin milestone progress counter (strictly isolated from total wallet balance).
 * Every 100 eligible gameplay coins collected queues a Chest / Mystery Box reward.
 */
export function applyGameplayCoinsProgress(
  save: PlayerSaveDataV2,
  coinsEarned: number,
  rng: () => number = Math.random,
  nowMs: number = Date.now(),
  creditWallet = true,
): GameplayCoinsProgressResult {
  const safeDelta = Math.max(0, Math.floor(coinsEarned));
  if (safeDelta <= 0) {
    return {
      save,
      newlyUnlockedRewards: [],
      coinsAddedToWallet: 0,
    };
  }

  const prevEligible = Math.max(0, Math.floor(save.eligibleGameplayCoins ?? 0));
  const prevProgress = Math.max(0, Math.floor(save.worldRewardProgressCoins ?? 0)) % WORLD_CHEST_COIN_MILESTONE;
  const combined = prevProgress + safeDelta;
  const unlockedCount = Math.floor(combined / WORLD_CHEST_COIN_MILESTONE);
  const nextProgress = combined % WORLD_CHEST_COIN_MILESTONE;

  const newlyUnlockedRewards: PendingWorldReward[] = [];
  for (let i = 0; i < unlockedCount; i++) {
    const entityKind: WorldCollectibleKind =
      (prevEligible + i) % 2 === 0 ? 'chest' : 'mystery-box';
    const tier = pickRandomCollectibleTier(rng);
    newlyUnlockedRewards.push({
      id: nextWorldRewardId('milestone'),
      entityKind,
      tier,
      source: 'coin_milestone',
      unlockedAt: nowMs,
    });
  }

  const nextQueue = [
    ...(save.pendingWorldRewards ?? []),
    ...newlyUnlockedRewards,
  ].slice(0, 32);

  let nextSave: PlayerSaveDataV2 = {
    ...save,
    eligibleGameplayCoins: prevEligible + safeDelta,
    worldRewardProgressCoins: nextProgress,
    pendingWorldRewards: nextQueue,
    ...(creditWallet
      ? {
          walletBalance: Math.max(0, Math.floor(save.walletBalance)) + safeDelta,
          totalCoinsEarned: Math.max(0, Math.floor(save.totalCoinsEarned)) + safeDelta,
        }
      : {}),
  };

  if (creditWallet) {
    nextSave = evaluateAchievements(nextSave, nowMs);
  }

  return {
    save: nextSave,
    newlyUnlockedRewards,
    coinsAddedToWallet: creditWallet ? safeDelta : 0,
  };
}

export interface WorldSpawnParams {
  cols: number;
  rows: number;
  activeItems: WorldCollectibleItem[];
  occupiedPoints: GridPoint[];
  playerHead: GridPoint | null;
  entityKind: WorldCollectibleKind;
  tier: WorldCollectibleTier;
  source: 'coin_milestone' | 'random_spawn' | 'food_milestone';
  queueRewardId?: string;
  milestoneFoodCount?: number;
  rewardName?: string;
  ttlMs?: number;
  minHeadDistance?: number;
  maxHeadDistance?: number;
  borderMargin?: number;
  rng?: () => number;
}

/**
 * Spawns a Chest or Mystery Box on a safe arena cell respecting MAX_ACTIVE_WORLD_COLLECTIBLES (2).
 */
export function spawnWorldCollectible(
  params: WorldSpawnParams,
): WorldCollectibleItem | null {
  const {
    cols,
    rows,
    activeItems,
    occupiedPoints,
    playerHead,
    entityKind,
    tier,
    source,
    queueRewardId,
    milestoneFoodCount,
    rewardName,
    ttlMs = WORLD_COLLECTIBLE_TTL_MS,
    minHeadDistance = 4,
    maxHeadDistance,
    borderMargin = 2,
    rng = Math.random,
  } = params;

  if (activeItems.length >= MAX_ACTIVE_WORLD_COLLECTIBLES) {
    return null;
  }
  if (queueRewardId && activeItems.some((item) => item.queueRewardId === queueRewardId)) {
    return null;
  }
  if (
    milestoneFoodCount !== undefined &&
    activeItems.some((item) => item.milestoneFoodCount === milestoneFoodCount)
  ) {
    return null;
  }

  const minX = Math.min(borderMargin, Math.floor(cols / 4));
  const maxX = Math.max(minX, cols - 1 - minX);
  const minY = Math.min(borderMargin, Math.floor(rows / 4));
  const maxY = Math.max(minY, rows - 1 - minY);

  const blocked = new Set<string>();
  for (const pt of occupiedPoints) {
    blocked.add(`${pt.x},${pt.y}`);
  }
  for (const item of activeItems) {
    blocked.add(`${item.x},${item.y}`);
  }

  // When maxHeadDistance is specified (large Open World / 3D maps), try local reachable bounds first
  const localMinX =
    playerHead && maxHeadDistance
      ? Math.max(minX, playerHead.x - maxHeadDistance)
      : minX;
  const localMaxX =
    playerHead && maxHeadDistance
      ? Math.min(maxX, playerHead.x + maxHeadDistance)
      : maxX;
  const localMinY =
    playerHead && maxHeadDistance
      ? Math.max(minY, playerHead.y - maxHeadDistance)
      : minY;
  const localMaxY =
    playerHead && maxHeadDistance
      ? Math.min(maxY, playerHead.y + maxHeadDistance)
      : maxY;

  const trySample = (
    rxMin: number,
    rxMax: number,
    ryMin: number,
    ryMax: number,
    enforceMaxDist: boolean,
  ): WorldCollectibleItem | null => {
    const spanX = Math.max(1, rxMax - rxMin + 1);
    const spanY = Math.max(1, ryMax - ryMin + 1);
    for (let attempt = 0; attempt < 90; attempt++) {
      const x = rxMin + Math.floor(rng() * spanX);
      const y = ryMin + Math.floor(rng() * spanY);
      if (blocked.has(`${x},${y}`)) continue;
      if (playerHead) {
        const dist = Math.hypot(x - playerHead.x, y - playerHead.y);
        if (dist < minHeadDistance) continue;
        if (enforceMaxDist && maxHeadDistance && dist > maxHeadDistance) continue;
      }
      return {
        id: nextWorldRewardId(entityKind === 'chest' ? 'wchest' : 'wbox'),
        entityKind,
        tier,
        x,
        y,
        floatX: x,
        floatY: y,
        pulledByMagnet: false,
        ttlMs,
        source,
        queueRewardId,
        milestoneFoodCount,
        rewardName,
      };
    }
    return null;
  };

  if (playerHead && maxHeadDistance) {
    const localHit = trySample(localMinX, localMaxX, localMinY, localMaxY, true);
    if (localHit) return localHit;
  }

  return trySample(minX, maxX, minY, maxY, false);
}

export interface StepWorldCollectiblesParams {
  items: WorldCollectibleItem[];
  dtMs: number;
  playerHead: GridPoint | null;
  cols: number;
  rows: number;
  magnetActive: boolean;
  toroidal: boolean;
}

export interface StepWorldCollectiblesResult {
  remaining: WorldCollectibleItem[];
  collected: WorldCollectibleItem[];
}

/**
 * Advances active world Chests/Mystery Boxes:
 * - Applies Magnet attraction using the exact food Magnet radius & pull speed
 * - Auto-collects immediately upon head contact or magnet arrival (zero manual key prompt)
 */
export function stepWorldCollectibles(
  params: StepWorldCollectiblesParams,
): StepWorldCollectiblesResult {
  const { items, dtMs, playerHead, cols, rows, magnetActive, toroidal } = params;
  if (items.length === 0) {
    return { remaining: [], collected: [] };
  }

  const dtSec = Math.max(0, dtMs) / 1000;
  const remaining: WorldCollectibleItem[] = [];
  const collected: WorldCollectibleItem[] = [];

  for (const item of items) {
    const nextTtl = item.ttlMs - Math.max(0, dtMs);

    // Check immediate head-cell collision first (exact cell overlap)
    if (
      playerHead &&
      Math.round(item.floatX) === playerHead.x &&
      Math.round(item.floatY) === playerHead.y
    ) {
      collected.push(item);
      continue;
    }

    if (nextTtl <= 0 && !item.pulledByMagnet) {
      continue;
    }

    if (magnetActive && playerHead) {
      const fx = item.floatX;
      const fy = item.floatY;
      const dist = toroidal
        ? toroidalEuclideanDistance(fx, fy, playerHead.x, playerHead.y, cols, rows)
        : Math.hypot(playerHead.x - fx, playerHead.y - fy);

      if (dist <= MAGNET_COLLECT_DISTANCE_CELLS) {
        collected.push(item);
        continue;
      }

      if (dist <= MAGNET_RADIUS_CELLS) {
        const dx = toroidal
          ? shortestToroidalDelta(fx, playerHead.x, cols)
          : playerHead.x - fx;
        const dy = toroidal
          ? shortestToroidalDelta(fy, playerHead.y, rows)
          : playerHead.y - fy;
        const stepDist = MAGNET_PULL_SPEED_CELLS_PER_SEC * dtSec;

        if (dist <= stepDist || dist < 1e-4) {
          collected.push({
            ...item,
            x: playerHead.x,
            y: playerHead.y,
            floatX: playerHead.x,
            floatY: playerHead.y,
            pulledByMagnet: true,
          });
          continue;
        }

        const nx = fx + (dx / dist) * stepDist;
        const ny = fy + (dy / dist) * stepDist;
        const wrappedX = toroidal
          ? wrapFloatCoord(nx, cols)
          : Math.max(0, Math.min(cols - 1, nx));
        const wrappedY = toroidal
          ? wrapFloatCoord(ny, rows)
          : Math.max(0, Math.min(rows - 1, ny));

        remaining.push({
          ...item,
          x: Math.round(wrappedX) % cols,
          y: Math.round(wrappedY) % rows,
          floatX: wrappedX,
          floatY: wrappedY,
          pulledByMagnet: true,
          ttlMs: Math.max(2_000, nextTtl),
        });
        continue;
      }
    }

    remaining.push({
      ...item,
      pulledByMagnet: false,
      ttlMs: nextTtl,
    });
  }

  return { remaining, collected };
}

export interface CollectWorldRewardResult {
  ok: boolean;
  alreadyClaimed: boolean;
  save: PlayerSaveDataV2;
  reward: MysteryBoxRewardResult | null;
}

/**
 * Grants a world Chest or Mystery Box reward atomically upon auto-pickup,
 * increments chestStats vs boxStats separately, removes queued item if any,
 * and blocks duplicate reward collection via claimedTransactionKeys.
 */
export function collectAndOpenWorldReward(
  save: PlayerSaveDataV2,
  item: WorldCollectibleItem,
  rng: () => number = Math.random,
  nowMs: number = Date.now(),
): CollectWorldRewardResult {
  const txKey = `world:${item.id}`;
  if (save.claimedTransactionKeys.includes(txKey)) {
    return {
      ok: false,
      alreadyClaimed: true,
      save,
      reward: null,
    };
  }

  const pick = <T,>(arr: T[]): T | null => {
    if (arr.length === 0) return null;
    const idx = Math.min(arr.length - 1, Math.floor(Math.max(0, rng()) * arr.length));
    return arr[idx] ?? null;
  };

  let nextSave: PlayerSaveDataV2 = { ...save };
  let reward: MysteryBoxRewardResult | null = null;
  const roll = Math.max(0, Math.min(0.999999, rng()));

  if (item.tier === 'normal') {
    const unownedSkins = SHOP_CATALOG.filter(
      (i) =>
        i.category === 'skins' &&
        i.skinCategory === 'normal' &&
        !nextSave.ownedSkins.includes(i.id),
    );
    const unownedCustom = SHOP_CATALOG.filter(
      (i) =>
        (i.category === 'backgrounds' &&
          !nextSave.ownedBackgrounds.includes(i.id as BackgroundThemeId)) ||
        (i.category === 'music' &&
          !nextSave.ownedMusic.includes(i.id as MusicTrackId)),
    );
    if (roll < 0.25 && unownedSkins.length > 0) {
      const picked = pick(unownedSkins);
      if (picked) {
        nextSave = { ...nextSave, ownedSkins: [...nextSave.ownedSkins, picked.id] };
        reward = {
          rewardType: 'skin',
          coinsAwarded: 0,
          itemId: picked.id,
          itemName: picked.name,
          label: `${picked.name} Skin`,
        };
      }
    } else if (roll < 0.4 && unownedCustom.length > 0) {
      const picked = pick(unownedCustom);
      if (picked) {
        if (picked.category === 'backgrounds') {
          nextSave = {
            ...nextSave,
            ownedBackgrounds: [...nextSave.ownedBackgrounds, picked.id as BackgroundThemeId],
          };
          reward = {
            rewardType: 'background',
            coinsAwarded: 0,
            itemId: picked.id,
            itemName: picked.name,
            label: `${picked.name} Theme`,
          };
        } else {
          nextSave = {
            ...nextSave,
            ownedMusic: [...nextSave.ownedMusic, picked.id as MusicTrackId],
          };
          reward = {
            rewardType: 'music',
            coinsAwarded: 0,
            itemId: picked.id,
            itemName: picked.name,
            label: `${picked.name} Track`,
          };
        }
      }
    }
    if (!reward) {
      const coins = pick([100, 125, 150, 180]) ?? 125;
      reward = {
        rewardType: 'coins',
        coinsAwarded: coins,
        label: `+${coins} Coins`,
      };
    }
  } else if (item.tier === 'epic') {
    const unownedSkins = SHOP_CATALOG.filter(
      (i) =>
        i.category === 'skins' &&
        i.skinCategory === 'epic' &&
        !nextSave.ownedSkins.includes(i.id),
    );
    if (roll < 0.42 && unownedSkins.length > 0) {
      const picked = pick(unownedSkins);
      if (picked) {
        nextSave = { ...nextSave, ownedSkins: [...nextSave.ownedSkins, picked.id] };
        reward = {
          rewardType: 'skin',
          coinsAwarded: 0,
          itemId: picked.id,
          itemName: picked.name,
          label: `${picked.name} Skin`,
        };
      }
    }
    if (!reward) {
      const coins = pick([240, 300, 360, 420]) ?? 300;
      reward = {
        rewardType: 'coins',
        coinsAwarded: coins,
        label: `+${coins} Coins`,
      };
    }
  } else {
    const unownedSkins = SHOP_CATALOG.filter(
      (i) =>
        i.category === 'skins' &&
        (i.skinCategory === 'premium' || i.skinCategory === 'epic') &&
        !nextSave.ownedSkins.includes(i.id),
    );
    if (roll < 0.48 && unownedSkins.length > 0) {
      const picked = pick(unownedSkins);
      if (picked) {
        nextSave = { ...nextSave, ownedSkins: [...nextSave.ownedSkins, picked.id] };
        reward = {
          rewardType: 'skin',
          coinsAwarded: 0,
          itemId: picked.id,
          itemName: picked.name,
          label: `${picked.name} Skin`,
        };
      }
    }
    if (!reward) {
      const coins = pick([480, 600, 720, 850]) ?? 600;
      reward = {
        rewardType: 'coins',
        coinsAwarded: coins,
        label: `+${coins} Coins`,
      };
    }
  }

  const labelPrefix = `${item.tier.toUpperCase()} ${
    item.entityKind === 'chest' ? 'World Chest' : 'World Mystery Box'
  }`;

  const dateKey = getLocalDateKey(new Date(nowMs));
  const txRecord: RewardTransactionRecord | null =
    reward.coinsAwarded > 0
      ? {
          id: `${txKey}:${nowMs}`,
          txKey,
          source: item.entityKind === 'chest' ? 'world_chest' : 'mystery_box',
          rewardId: item.id,
          label: `${labelPrefix} · ${reward.label}`,
          amount: reward.coinsAwarded,
          timestamp: nowMs,
          dateKey,
        }
      : null;

  if (item.entityKind === 'chest') {
    const prev = nextSave.chestStats ?? {
      totalOpened: 0,
      normalOpened: 0,
      epicOpened: 0,
      premiumOpened: 0,
    };
    const nextChestStats: BoxOpeningStats = {
      totalOpened: prev.totalOpened + 1,
      normalOpened: prev.normalOpened + (item.tier === 'normal' ? 1 : 0),
      epicOpened: prev.epicOpened + (item.tier === 'epic' ? 1 : 0),
      premiumOpened: prev.premiumOpened + (item.tier === 'premium' ? 1 : 0),
    };
    nextSave = {
      ...nextSave,
      chestStats: nextChestStats,
    };
  } else {
    const prev = nextSave.boxStats ?? {
      totalOpened: 0,
      normalOpened: 0,
      epicOpened: 0,
      premiumOpened: 0,
    };
    const nextBoxStats: BoxOpeningStats = {
      totalOpened: prev.totalOpened + 1,
      normalOpened: prev.normalOpened + (item.tier === 'normal' ? 1 : 0),
      epicOpened: prev.epicOpened + (item.tier === 'epic' ? 1 : 0),
      premiumOpened: prev.premiumOpened + (item.tier === 'premium' ? 1 : 0),
    };
    nextSave = {
      ...nextSave,
      boxStats: nextBoxStats,
    };
  }

  nextSave = {
    ...nextSave,
    walletBalance: nextSave.walletBalance + reward.coinsAwarded,
    totalCoinsEarned: nextSave.totalCoinsEarned + reward.coinsAwarded,
    claimedTransactionKeys: [...nextSave.claimedTransactionKeys, txKey],
    rewardTransactions: txRecord
      ? [txRecord, ...nextSave.rewardTransactions].slice(0, 120)
      : nextSave.rewardTransactions,
    pendingWorldRewards: item.queueRewardId
      ? (nextSave.pendingWorldRewards ?? []).filter((q) => q.id !== item.queueRewardId)
      : nextSave.pendingWorldRewards,
  };

  nextSave = evaluateAchievements(nextSave, nowMs);

  return {
    ok: true,
    alreadyClaimed: false,
    save: nextSave,
    reward,
  };
}
