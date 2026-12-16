import assert from 'node:assert/strict';
import test from 'node:test';
import {
  claimDailyReward,
  createDefaultSaveData,
  getWalletMoneyStats,
  purchaseShopItem,
} from './economy';
import { MAGNET_RADIUS_CELLS } from './powerups';
import type { WorldCollectibleItem } from './types';
import {
  applyGameplayCoinsProgress,
  collectAndOpenWorldReward,
  creditGameplayCoins,
  evaluateFoodMilestones,
  FOOD_REWARD_MILESTONES,
  getFoodMilestoneRule,
  getNextFoodMilestone,
  MAX_ACTIVE_WORLD_COLLECTIBLES,
  spawnWorldCollectible,
  stepWorldCollectibles,
  WORLD_CHEST_COIN_MILESTONE,
  WORLD_MILESTONE_COLLECTIBLE_TTL_MS,
} from './worldChests';

test('100-coin gameplay milestone tracks eligible coins separately from wallet balance, daily claims, and shop spending', () => {
  let save = createDefaultSaveData();
  const startingBalance = save.walletBalance;

  // Claiming Daily Reward increases walletBalance, NOT gameplay milestone progress
  const daily = claimDailyReward(save, '2026-12-12');
  assert.equal(daily.ok, true);
  save = daily.save;
  assert.ok(save.walletBalance > startingBalance);
  assert.equal(save.eligibleGameplayCoins, 0);
  assert.equal(save.worldRewardProgressCoins, 0);
  assert.equal((save.pendingWorldRewards ?? []).length, 0);

  // Earning 80 gameplay coins moves milestone progress to 80/100 without queuing a drop
  const earn80 = applyGameplayCoinsProgress(save, 80, () => 0.25, 2_000);
  save = earn80.save;
  assert.equal(earn80.newlyUnlockedRewards.length, 0);
  assert.equal(save.eligibleGameplayCoins, 80);
  assert.equal(save.worldRewardProgressCoins, 80);
  assert.equal((save.pendingWorldRewards ?? []).length, 0);

  // Spending coins in Shop reduces walletBalance, NEVER resets or alters 80/100 milestone progress
  const shopBuy = purchaseShopItem(
    { ...save, walletBalance: save.walletBalance + 300 },
    'sound-effects',
    'digital-blip',
  );
  assert.equal(shopBuy.ok, true);
  save = shopBuy.save;
  assert.equal(save.worldRewardProgressCoins, 80);
  assert.equal(save.eligibleGameplayCoins, 80);

  // Earning 145 more gameplay coins crosses 100 and 200 (2 drops queued, 25/100 rollover)
  const earn145 = applyGameplayCoinsProgress(save, 145, () => 0.65, 3_000);
  save = earn145.save;
  assert.equal(earn145.newlyUnlockedRewards.length, 2);
  assert.equal(save.eligibleGameplayCoins, 225);
  assert.equal(
    save.worldRewardProgressCoins,
    225 % WORLD_CHEST_COIN_MILESTONE,
  );
  assert.equal((save.pendingWorldRewards ?? []).length, 2);
  assert.equal(
    earn145.newlyUnlockedRewards[0].source,
    'coin_milestone',
  );
});

test('spawnWorldCollectible caps active on-map collectibles at 2 and prevents duplicate queueRewardId spawns', () => {
  const occupied = [{ x: 10, y: 10 }];
  const head = { x: 10, y: 10 };

  const first = spawnWorldCollectible({
    cols: 28,
    rows: 22,
    activeItems: [],
    occupiedPoints: occupied,
    playerHead: head,
    entityKind: 'chest',
    tier: 'normal',
    source: 'coin_milestone',
    queueRewardId: 'q-1',
    rng: () => 0.2,
  });
  assert.ok(first);

  // Duplicate queueRewardId must be rejected
  const dupQueue = spawnWorldCollectible({
    cols: 28,
    rows: 22,
    activeItems: [first],
    occupiedPoints: occupied,
    playerHead: head,
    entityKind: 'chest',
    tier: 'normal',
    source: 'coin_milestone',
    queueRewardId: 'q-1',
    rng: () => 0.5,
  });
  assert.equal(dupQueue, null);

  const second = spawnWorldCollectible({
    cols: 28,
    rows: 22,
    activeItems: [first],
    occupiedPoints: occupied,
    playerHead: head,
    entityKind: 'mystery-box',
    tier: 'epic',
    source: 'random_spawn',
    rng: () => 0.75,
  });
  assert.ok(second);
  assert.equal([first, second].length, MAX_ACTIVE_WORLD_COLLECTIBLES);

  // 3rd spawn rejected while 2 are active
  const third = spawnWorldCollectible({
    cols: 28,
    rows: 22,
    activeItems: [first, second],
    occupiedPoints: occupied,
    playerHead: head,
    entityKind: 'chest',
    tier: 'premium',
    source: 'random_spawn',
    rng: () => 0.4,
  });
  assert.equal(third, null);
});

test('stepWorldCollectibles handles automatic head-contact pickup and Magnet pull (with toroidal wrap) without manual key prompts', () => {
  const directItem: WorldCollectibleItem = {
    id: 'wchest-direct',
    entityKind: 'chest',
    tier: 'normal',
    x: 12,
    y: 8,
    floatX: 12,
    floatY: 8,
    pulledByMagnet: false,
    ttlMs: 20_000,
    source: 'random_spawn',
  };

  const directStep = stepWorldCollectibles({
    items: [directItem],
    dtMs: 16,
    playerHead: { x: 12, y: 8 },
    cols: 28,
    rows: 22,
    magnetActive: false,
    toroidal: true,
  });
  assert.equal(directStep.collected.length, 1);
  assert.equal(directStep.remaining.length, 0);

  // Magnet attraction across toroidal boundary
  const magnetItem: WorldCollectibleItem = {
    id: 'wbox-magnet',
    entityKind: 'mystery-box',
    tier: 'epic',
    x: 27,
    y: 10,
    floatX: 27,
    floatY: 10,
    pulledByMagnet: false,
    ttlMs: 12_000,
    source: 'coin_milestone',
  };
  assert.ok(MAGNET_RADIUS_CELLS >= 3);

  let current: WorldCollectibleItem[] = [magnetItem];
  let collectedCount = 0;
  for (let tick = 0; tick < 25; tick++) {
    const res = stepWorldCollectibles({
      items: current,
      dtMs: 60,
      playerHead: { x: 1, y: 10 },
      cols: 28,
      rows: 22,
      magnetActive: true,
      toroidal: true,
    });
    collectedCount += res.collected.length;
    current = res.remaining;
    if (tick === 0 && current.length === 1) {
      assert.equal(current[0].pulledByMagnet, true);
    }
    if (collectedCount > 0) break;
  }
  assert.equal(collectedCount, 1);
  assert.equal(current.length, 0);
});

test('collectAndOpenWorldReward updates chestStats vs boxStats separately, removes queue item, and blocks duplicate collection', () => {
  let save = createDefaultSaveData();
  const prog = applyGameplayCoinsProgress(save, 100, () => 0.1, 4_000);
  save = prog.save;
  const queued = (save.pendingWorldRewards ?? [])[0];
  assert.ok(queued);

  const worldChest: WorldCollectibleItem = {
    id: 'wchest-unique-99',
    entityKind: 'chest',
    tier: 'premium',
    x: 9,
    y: 9,
    floatX: 9,
    floatY: 9,
    pulledByMagnet: false,
    ttlMs: 15_000,
    source: 'coin_milestone',
    queueRewardId: queued.id,
  };

  const firstClaim = collectAndOpenWorldReward(save, worldChest, () => 0.9, 5_000);
  assert.equal(firstClaim.ok, true);
  assert.equal(firstClaim.alreadyClaimed, false);
  assert.ok(firstClaim.reward);
  assert.equal((firstClaim.save.pendingWorldRewards ?? []).length, 0);

  const stats = getWalletMoneyStats(firstClaim.save, '2026-12-12');
  assert.equal(stats.chests.totalOpened, 1);
  assert.equal(stats.chests.premiumOpened, 1);
  assert.equal(stats.mysteryBoxes.totalOpened, 0);

  // Duplicate transaction blocked atomically
  const dupClaim = collectAndOpenWorldReward(
    firstClaim.save,
    worldChest,
    () => 0.9,
    5_100,
  );
  assert.equal(dupClaim.ok, false);
  assert.equal(dupClaim.alreadyClaimed, true);
  assert.equal(dupClaim.save.walletBalance, firstClaim.save.walletBalance);
});

test('food-based rare reward milestones match exact table (100..5000) and configurable post-5000 intervals', () => {
  const expected = [
    { foodCount: 100, entityKind: 'chest', tier: 'normal', rewardName: 'Normal Chest' },
    { foodCount: 200, entityKind: 'mystery-box', tier: 'normal', rewardName: 'Mystery Box' },
    { foodCount: 500, entityKind: 'mystery-box', tier: 'epic', rewardName: 'Mystery Box' },
    { foodCount: 1000, entityKind: 'chest', tier: 'normal', rewardName: 'Normal Chest' },
    { foodCount: 2000, entityKind: 'mystery-box', tier: 'epic', rewardName: 'Mystery Box' },
    { foodCount: 3000, entityKind: 'chest', tier: 'normal', rewardName: 'Normal Chest' },
    { foodCount: 4000, entityKind: 'mystery-box', tier: 'premium', rewardName: 'Mystery Box' },
    { foodCount: 5000, entityKind: 'chest', tier: 'premium', rewardName: 'Premium Chest' },
  ] as const;

  assert.equal(FOOD_REWARD_MILESTONES.length, expected.length);
  for (const row of expected) {
    const rule = getFoodMilestoneRule(row.foodCount);
    assert.ok(rule, `Missing milestone rule for ${row.foodCount}`);
    assert.equal(rule.entityKind, row.entityKind);
    assert.equal(rule.tier, row.tier);
    assert.equal(rule.rewardName, row.rewardName);
  }

  // Intermediate food counts trigger nothing
  assert.equal(getFoodMilestoneRule(50), null);
  assert.equal(getFoodMilestoneRule(150), null);
  assert.equal(getFoodMilestoneRule(1500), null);

  // Continues cleanly past 5000 with default 1000-food interval and custom configurable interval
  assert.ok(getFoodMilestoneRule(6000));
  assert.ok(getFoodMilestoneRule(7000));
  assert.equal(getFoodMilestoneRule(6500), null);
  assert.ok(getFoodMilestoneRule(5500, { postBaseInterval: 500 }));
  assert.equal(getNextFoodMilestone(0).foodCount, 100);
  assert.equal(getNextFoodMilestone(100).foodCount, 200);
  assert.equal(getNextFoodMilestone(5000).foodCount, 6000);
});

test('evaluateFoodMilestones triggers strictly once per run without duplicate milestone rewards', () => {
  let triggered: number[] = [];

  // Eating food 1..99 triggers nothing
  const before100 = evaluateFoodMilestones({
    prevFoodCount: 0,
    nextFoodCount: 99,
    triggeredMilestones: triggered,
  });
  assert.equal(before100.unlocked.length, 0);

  // Crossing 100 and 200 in one batch yields both in exact ascending order
  const cross200 = evaluateFoodMilestones({
    prevFoodCount: 99,
    nextFoodCount: 205,
    triggeredMilestones: triggered,
  });
  assert.equal(cross200.unlocked.length, 2);
  assert.equal(cross200.unlocked[0].milestoneFoodCount, 100);
  assert.equal(cross200.unlocked[0].entityKind, 'chest');
  assert.equal(cross200.unlocked[1].milestoneFoodCount, 200);
  assert.equal(cross200.unlocked[1].entityKind, 'mystery-box');
  triggered = cross200.triggeredMilestones;

  // Re-evaluating overlapping range must NEVER emit duplicate rewards
  const dupAttempt = evaluateFoodMilestones({
    prevFoodCount: 95,
    nextFoodCount: 205,
    triggeredMilestones: triggered,
  });
  assert.equal(dupAttempt.unlocked.length, 0);

  // Bounded reachable spawn in large 160x160 arena keeps collectible inside boundary and near player
  const spawnedLarge = spawnWorldCollectible({
    cols: 160,
    rows: 160,
    activeItems: [],
    occupiedPoints: [{ x: 80, y: 80 }],
    playerHead: { x: 80, y: 80 },
    entityKind: 'chest',
    tier: 'normal',
    source: 'food_milestone',
    milestoneFoodCount: 100,
    rewardName: 'Normal Chest',
    ttlMs: WORLD_MILESTONE_COLLECTIBLE_TTL_MS,
    maxHeadDistance: 22,
    rng: () => 0.37,
  });
  assert.ok(spawnedLarge);
  assert.equal(spawnedLarge.source, 'food_milestone');
  assert.equal(spawnedLarge.ttlMs, WORLD_MILESTONE_COLLECTIBLE_TTL_MS);
  const dist = Math.hypot(spawnedLarge.x - 80, spawnedLarge.y - 80);
  assert.ok(dist >= 4 && dist <= 22);
});

test('creditGameplayCoins updates wallet and eligible coins without queueing obsolete coin-milestone drops', () => {
  const save = createDefaultSaveData();
  const startBalance = save.walletBalance;
  const startEarned = save.totalCoinsEarned;

  const res = creditGameplayCoins(save, 250, 9_000);
  assert.equal(res.coinsAddedToWallet, 250);
  assert.equal(res.newlyUnlockedRewards.length, 0);
  assert.equal(res.save.walletBalance, startBalance + 250);
  assert.equal(res.save.totalCoinsEarned, startEarned + 250);
  assert.equal(res.save.eligibleGameplayCoins, 250);
  assert.equal(res.save.worldRewardProgressCoins ?? 0, 0);
  assert.equal((res.save.pendingWorldRewards ?? []).length, 0);

  const zeroRes = creditGameplayCoins(res.save, 0, 9_500);
  assert.equal(zeroRes.coinsAddedToWallet, 0);
  assert.equal(zeroRes.save.walletBalance, res.save.walletBalance);
});

