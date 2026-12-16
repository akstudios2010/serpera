import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceBotMatch,
  createInitialBotMatch,
  stepBotMatch,
} from './botEngine';
import {
  createInitialSnakeState,
  enqueueDirection,
  stepSinglePlayerEffects,
  stepSnake,
  stepSnakeWithEvents,
} from './engine';
import {
  computeFirstRatTargetFoods,
  computeInitialShieldDelayMs,
  computeShieldCooldownMs,
  decaySnakeEffectTimers,
  getEffectiveIntervalMs,
  getEligibleRatMilestoneIndex,
  getPowerUpHudRatios,
  grantPowerUpEffect,
  isSnakeProtected,
  MAGNET_RADIUS_CELLS,
  POWERUP_DURATION_MS,
  POWERUP_TTL_MS,
  RAT_ELIGIBILITY_THRESHOLD_FOODS,
  RAT_REWARD_FOOD_COUNT,
  SHIELD_INITIAL_MAX_DELAY_MS,
  SHIELD_INITIAL_MIN_DELAY_MS,
  SHIELD_MAX_ACTIVE,
  SHIELD_MAX_COOLDOWN_MS,
  SHIELD_MIN_COOLDOWN_MS,
  SHIELD_MIN_SEPARATION_CELLS,
  SHIELD_THRESHOLD_FOODS,
  shouldSpawnMilestoneRat,
  spawnPowerUpProp,
  spawnShieldPowerUpProp,
  spawnWildRatEntity,
  stepArenaPowerUpProps,
  stepMagneticPullForSharedFoods,
  stepWildRatMovement,
  toroidalEuclideanDistance,
} from './powerups';
import type { BotMatchState, PlayableSnakeState } from './types';

test('Magnet lasts 10s, smoothly pulls normal food within 5 grid blocks without teleporting, and prevents duplicate collection', () => {
  const base = createInitialSnakeState(20, 20, () => 0.1);
  const head = base.segments[0];

  const withMagnet: PlayableSnakeState = {
    ...grantPowerUpEffect(base, 'magnet'),
    // Place food 4 grid blocks ahead (inside 5-block magnet radius)
    food: { x: head.x + 4, y: head.y },
    foodFloatX: head.x + 4,
    foodFloatY: head.y,
    powerUps: [
      { id: 99, kind: 'shield', x: head.x + 2, y: head.y + 2, ttlMs: 15_000 },
    ],
  };

  // 1. Over a single 16ms frame, food moves smoothly closer (does NOT teleport directly to head)
  const step1 = stepSinglePlayerEffects(withMagnet, 16, () => 0.5);
  assert.ok(step1.state.foodFloatX !== undefined);
  assert.ok(step1.state.foodFloatX! < head.x + 4);
  assert.ok(step1.state.foodFloatX! > head.x + 1);
  assert.equal(step1.state.score, 0);
  // Magnet does NOT attract other props like Shield
  assert.equal(step1.state.powerUps?.[0].x, head.x + 2);
  assert.equal(step1.state.powerUps?.[0].y, head.y + 2);

  // 2. Continue advancing until magnet pulls food cleanly into the head
  let curr = step1.state;
  let scoreHits = 0;
  for (let i = 0; i < 40; i++) {
    const r = stepSinglePlayerEffects(curr, 32, () => 0.5);
    if (r.magnetAteFoodPoint) scoreHits++;
    curr = r.state;
    if (scoreHits > 0) break;
  }
  assert.equal(scoreHits, 1);
  assert.equal(curr.score, 1);
  assert.equal(curr.pendingGrowth, 1);
  assert.equal(curr.normalFoodsCollected, 1);

  // 3. Food strictly outside 5 grid blocks is NOT pulled
  const farHead = curr.segments[0];
  const withFarFood: PlayableSnakeState = {
    ...curr,
    food: { x: (farHead.x + MAGNET_RADIUS_CELLS + 3) % 20, y: farHead.y },
    foodFloatX: (farHead.x + MAGNET_RADIUS_CELLS + 3) % 20,
    foodFloatY: farHead.y,
    foodPulledByMagnet: false,
  };
  const farRes = stepSinglePlayerEffects(withFarFood, 50, () => 0.5);
  assert.equal(farRes.state.foodPulledByMagnet, false);

  // 4. Exact 10s (10_000ms) expiration restores magnetRemainingMs = 0 cleanly
  const almostExpired = decaySnakeEffectTimers(
    grantPowerUpEffect(base, 'magnet'),
    9_900,
  );
  assert.equal(almostExpired.magnetRemainingMs, 100);
  const expired = decaySnakeEffectTimers(almostExpired, 150);
  assert.equal(expired.magnetRemainingMs, 0);
});

test('Shared food Magnet pull in Bot Match attracts within 5 blocks and never double-collects', () => {
  const pullRes1 = stepMagneticPullForSharedFoods(
    [
      {
        id: 1,
        x: 10,
        y: 10,
        floatX: 10,
        floatY: 10,
        color: '#F59E0B',
        highlightColor: '#FEF3C7',
      },
      {
        id: 2,
        x: 18,
        y: 18,
        floatX: 18,
        floatY: 18,
        color: '#F59E0B',
        highlightColor: '#FEF3C7',
      },
    ],
    [{ id: 'player', head: { x: 7, y: 10 }, magnetRemainingMs: 5_000 }],
    24,
    24,
    100,
  );

  // Food #1 (3 cells away) moved left toward x=7 without teleporting all the way yet
  assert.equal(pullRes1.foods.length, 2);
  const f1 = pullRes1.foods.find((f) => f.id === 1)!;
  assert.ok((f1.floatX ?? f1.x) < 10 && (f1.floatX ?? f1.x) > 8);
  assert.equal(f1.pulledBySnakeId, 'player');

  // Food #2 (> 5 blocks away) stayed stationary
  const f2 = pullRes1.foods.find((f) => f.id === 2)!;
  assert.equal(f2.floatX, 18);
  assert.equal(f2.pulledBySnakeId, undefined);
});

test('Energy Shield prevents self-collision death for 10s, then restores normal collision death on expiry', () => {
  // Build a longer snake that curls into its own neck on DOWN
  const base = createInitialSnakeState(20, 20, () => 0.1);
  const curled: PlayableSnakeState = {
    ...grantPowerUpEffect(base, 'shield'),
    segments: [
      { x: 10, y: 10 },
      { x: 11, y: 10 },
      { x: 11, y: 11 },
      { x: 10, y: 11 },
      { x: 9, y: 11 },
      { x: 9, y: 10 },
    ],
    prevSegments: [
      { x: 10, y: 10 },
      { x: 11, y: 10 },
      { x: 11, y: 11 },
      { x: 10, y: 11 },
      { x: 9, y: 11 },
      { x: 9, y: 10 },
    ],
    direction: 'LEFT',
    directionQueue: [],
    food: { x: 2, y: 2 },
  };

  // Steer DOWN directly into segment {x: 10, y: 11}
  const queued = enqueueDirection(curled, 'DOWN');
  const shieldedStep = stepSnake(queued);
  assert.equal(shieldedStep.alive, true, 'Shielded snake must survive self-body hit');

  // Expire shield completely
  const unshielded = enqueueDirection(
    { ...queued, shieldRemainingMs: 0, ratProtectionRemainingMs: 0 },
    'DOWN',
  );
  const lethalStep = stepSnake(unshielded);
  assert.equal(lethalStep.alive, false, 'Unshielded snake must die on self-body hit');
});

test('Bot Match Energy Shield lets protected snake survive colliding into enemy AND eliminates unprotected attackers with score transfer', () => {
  const match = createInitialBotMatch(24, 24, 1, () => 0.5, 'medium', 'classic-blue');

  const shieldedPlayerVsBot: BotMatchState = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        score: 8,
        shieldRemainingMs: POWERUP_DURATION_MS,
        direction: 'RIGHT',
        directionQueue: [],
        segments: [
          { x: 9, y: 10 },
          { x: 8, y: 10 },
          { x: 7, y: 10 },
          { x: 6, y: 10 },
        ],
        prevSegments: [
          { x: 9, y: 10 },
          { x: 8, y: 10 },
          { x: 7, y: 10 },
          { x: 6, y: 10 },
        ],
      },
      {
        ...match.snakes[1],
        score: 12,
        shieldRemainingMs: 0,
        ratProtectionRemainingMs: 0,
        direction: 'UP',
        directionQueue: [],
        segments: [
          { x: 10, y: 9 },
          { x: 10, y: 10 },
          { x: 10, y: 11 },
          { x: 10, y: 12 },
        ],
        prevSegments: [
          { x: 10, y: 9 },
          { x: 10, y: 10 },
          { x: 10, y: 11 },
          { x: 10, y: 12 },
        ],
      },
    ],
  };

  // Player moves RIGHT onto bot's body at (10,10); player is protected so survives!
  const afterPlayerIntoBot = stepBotMatch(shieldedPlayerVsBot, () => 0.5, [true, false]);
  assert.equal(afterPlayerIntoBot.snakes[0].alive, true);

  // Now test unprotected bot crashing into shielded player body: bot dies and player receives bot's 12 points!
  const botIntoShieldedPlayer: BotMatchState = {
    ...shieldedPlayerVsBot,
    snakes: [
      {
        ...shieldedPlayerVsBot.snakes[0],
        score: 8,
        shieldRemainingMs: POWERUP_DURATION_MS,
        direction: 'RIGHT',
        segments: [
          { x: 9, y: 10 },
          { x: 8, y: 10 },
          { x: 7, y: 10 },
          { x: 6, y: 10 },
        ],
      },
      {
        ...shieldedPlayerVsBot.snakes[1],
        score: 12,
        direction: 'DOWN',
        segments: [
          { x: 8, y: 9 },
          { x: 8, y: 8 },
          { x: 8, y: 7 },
          { x: 8, y: 6 },
        ],
      },
    ],
  };
  // Force bot direction DOWN cleanly by advancing only bot or inspecting next cell:
  // Wait: chooseBotDirection might steer bot away from hard-blocked (8,10), so place all other exits blocked except DOWN, OR test head-to-head collision!
  const headToHeadMatch: BotMatchState = {
    ...botIntoShieldedPlayer,
    snakes: [
      {
        ...botIntoShieldedPlayer.snakes[0],
        score: 8,
        shieldRemainingMs: POWERUP_DURATION_MS,
        direction: 'RIGHT',
        segments: [
          { x: 9, y: 10 },
          { x: 8, y: 10 },
          { x: 7, y: 10 },
          { x: 6, y: 10 },
        ],
      },
      {
        ...botIntoShieldedPlayer.snakes[1],
        score: 12,
        direction: 'LEFT',
        segments: [
          { x: 11, y: 10 },
          { x: 12, y: 10 },
          { x: 13, y: 10 },
          { x: 14, y: 10 },
        ],
        // Block UP and DOWN around bot head so chooseBotDirection goes LEFT into player head-to-head
      },
    ],
  };
  // Surround (11,9) and (11,11) temporarily via longer player tail or check directly with stepBotMatch when bot moves only if forced:
  // Even simpler: extend player body to cover (11,9) & (11,11), leaving only LEFT (10,10) open!
  const forcedH2H: BotMatchState = {
    ...headToHeadMatch,
    snakes: [
      {
        ...headToHeadMatch.snakes[0],
        segments: [
          { x: 9, y: 10 },
          { x: 8, y: 10 },
          { x: 7, y: 10 },
          { x: 6, y: 10 },
        ],
      },
      {
        ...headToHeadMatch.snakes[1],
        direction: 'LEFT',
        segments: [
          { x: 11, y: 10 },
          { x: 11, y: 9 },
          { x: 12, y: 9 },
          { x: 12, y: 10 },
          { x: 12, y: 11 },
          { x: 11, y: 11 },
        ],
      },
    ],
  };

  const h2hRes = stepBotMatch(forcedH2H, () => 0.5, [true, true]);
  assert.equal(h2hRes.snakes[0].alive, true);
  assert.equal(h2hRes.snakes[1].alive, false);
  assert.equal(
    h2hRes.snakes[0].score,
    20,
    'Protected snake must receive eliminated attacker full 12-point score (8 + 12 = 20)',
  );
  assert.equal(h2hRes.status, 'player_won');
});

test('Wild Rat follows exact food milestones: 20-30, 40, 50, none after completing 60, and again at 100 (Single Player & Bot Match)', () => {
  // Verify first target randomizer spans [20, 30]
  assert.equal(computeFirstRatTargetFoods(() => 0), 20);
  assert.equal(computeFirstRatTargetFoods(() => 0.5), 25);
  assert.equal(computeFirstRatTargetFoods(() => 0.999), 30);

  // Pure milestone progression across 0..105 foods (with firstTargetFoods = 25)
  assert.equal(getEligibleRatMilestoneIndex(0, 25), null);
  assert.equal(getEligibleRatMilestoneIndex(19, 25), null);
  assert.equal(getEligibleRatMilestoneIndex(24, 25), null);
  assert.equal(getEligibleRatMilestoneIndex(25, 25), 0);
  assert.equal(getEligibleRatMilestoneIndex(39, 25), 0);
  assert.equal(getEligibleRatMilestoneIndex(40, 25), 1);
  assert.equal(getEligibleRatMilestoneIndex(49, 25), 1);
  assert.equal(getEligibleRatMilestoneIndex(50, 25), 2);
  assert.equal(getEligibleRatMilestoneIndex(59, 25), 2);
  for (let f = 60; f <= 99; f++) {
    assert.equal(
      getEligibleRatMilestoneIndex(f, 25),
      null,
      `Rat must NEVER spawn at food #${f} (60..99 quiet zone)`,
    );
  }
  assert.equal(getEligibleRatMilestoneIndex(100, 25), 3);

  // Test Single Player engine step-by-step across milestones
  let state = createInitialSnakeState(20, 20, () => 0.5);
  assert.equal(state.ratFirstTargetFoods, 25);
  state = { ...state, normalFoodsCollected: 19 };

  // 1. At < 20 foods, even 60s of simulation spawns NO rat
  for (let i = 0; i < 60; i++) {
    const res = stepSinglePlayerEffects(state, 1_000, () => 0.5);
    state = res.state;
    assert.equal(state.rat, null, 'Rat must NEVER spawn before 20 normal foods');
  }

  // 2. Reach first milestone inside 20..30 (target = 25) -> exactly 1 Rat spawns
  state = { ...state, normalFoodsCollected: 25 };
  const fx25 = stepSinglePlayerEffects(state, 16, () => 0.5);
  assert.equal(fx25.ratSpawned, true);
  assert.ok(fx25.state.rat !== null);
  const rat1Id = fx25.state.rat!.id;

  // Still only 1 concurrent Rat even on further ticks
  const fx25Next = stepSinglePlayerEffects(fx25.state, 16, () => 0.5);
  assert.equal(fx25Next.ratSpawned, false);
  assert.equal(fx25Next.state.rat!.id, rat1Id);

  // Clear Rat #1; eating up to 39 spawns NO second Rat yet
  state = { ...fx25Next.state, rat: null, normalFoodsCollected: 39 };
  const fx39 = stepSinglePlayerEffects(state, 1_000, () => 0.5);
  assert.equal(fx39.ratSpawned, false);
  assert.equal(fx39.state.rat, null);

  // 3. At 40 foods -> 2nd Rat spawns
  const fx40 = stepSinglePlayerEffects(
    { ...fx39.state, normalFoodsCollected: 40 },
    16,
    () => 0.5,
  );
  assert.equal(fx40.ratSpawned, true);
  assert.ok(fx40.state.rat !== null);

  // 4. At 50 foods (after Rat #2 clears) -> 3rd Rat spawns
  const fx50 = stepSinglePlayerEffects(
    { ...fx40.state, rat: null, normalFoodsCollected: 50 },
    16,
    () => 0.5,
  );
  assert.equal(fx50.ratSpawned, true);
  assert.ok(fx50.state.rat !== null);

  // 5. After completing 60 (60..99 foods) -> ZERO rats spawn regardless of elapsed time
  let quietState: PlayableSnakeState = {
    ...fx50.state,
    rat: null,
    normalFoodsCollected: 60,
  };
  for (let f = 60; f <= 99; f += 5) {
    quietState = { ...quietState, normalFoodsCollected: f };
    const quietFx = stepSinglePlayerEffects(quietState, 5_000, () => 0.5);
    quietState = quietFx.state;
    assert.equal(quietFx.ratSpawned, false, `No rat may spawn at food #${f}`);
    assert.equal(quietState.rat, null);
  }

  // 6. At 100 foods -> Rat spawns again!
  const fx100 = stepSinglePlayerEffects(
    { ...quietState, normalFoodsCollected: 100 },
    16,
    () => 0.5,
  );
  assert.equal(fx100.ratSpawned, true);
  assert.ok(fx100.state.rat !== null);

  // Also verify shouldSpawnMilestoneRat helper blocks skipped pre-60 milestones once 60 is completed
  assert.equal(shouldSpawnMilestoneRat(62, 25, 0).spawn, false);
  assert.equal(shouldSpawnMilestoneRat(100, 25, 0).spawn, true);
});

test('Wild Rat roams smoothly step-by-step, catch grants +10 growth/score without inflating normalFoodsCollected, +1.5x speed boost, & 10s independent protection', () => {
  const rat = spawnWildRatEntity(
    20,
    20,
    [[{ x: 2, y: 2 }, { x: 1, y: 2 }]],
    [{ x: 15, y: 15 }],
    [],
    1,
    () => 0.5,
  );
  assert.ok(rat !== null);

  // Step Rat movement for 235ms -> steps exactly 1 adjacent grid cell cleanly
  const moved = stepWildRatMovement(
    rat!,
    235,
    20,
    20,
    [[{ x: 2, y: 2 }, { x: 1, y: 2 }]],
    () => 0.5,
  )!;
  const distMoved = Math.abs(moved.x - rat!.x) + Math.abs(moved.y - rat!.y);
  assert.ok(distMoved === 1 || distMoved === 19, 'Rat moves strictly 1 cell per step without teleporting');

  // Catching the Wild Rat while Energy Shield already has 4000ms remaining
  const base = createInitialSnakeState(20, 20, () => 0.2);
  const head = base.segments[0];
  const preCatch: PlayableSnakeState = {
    ...base,
    score: 25,
    normalFoodsCollected: 25,
    ratEligibleReached: true,
    shieldRemainingMs: 4_000,
    rat: {
      id: 7,
      x: (head.x + 1) % 20,
      y: head.y,
      prevX: (head.x + 1) % 20,
      prevY: head.y,
      floatX: (head.x + 1) % 20,
      floatY: head.y,
      direction: 'RIGHT',
      moveAccumulatorMs: 0,
      lifetimeMs: 15_000,
      stepsSinceTurn: 0,
    },
    food: { x: 0, y: 0 },
  };

  const catchTick = stepSnakeWithEvents(preCatch, () => 0.5);
  assert.equal(catchTick.caughtRat, true);
  assert.equal(
    catchTick.state.score,
    25 + RAT_REWARD_FOOD_COUNT,
    'Rat catch grants +10 score',
  );
  assert.equal(
    catchTick.state.segments.length + catchTick.state.pendingGrowth,
    base.segments.length + RAT_REWARD_FOOD_COUNT,
    'Rat catch grows snake by full +10 food equivalents',
  );
  assert.equal(
    catchTick.state.normalFoodsCollected,
    25,
    'Rat catch MUST NOT increment normalFoodsCollected (no +10 normal food loop)',
  );
  assert.equal(catchTick.state.ratSpeedRemainingMs, POWERUP_DURATION_MS);
  assert.equal(catchTick.state.ratProtectionRemainingMs, POWERUP_DURATION_MS);
  assert.equal(
    catchTick.state.shieldRemainingMs,
    4_000,
    'Rat protection NEVER overwrites active Energy Shield duration',
  );
  assert.equal(catchTick.state.rat, null);

  // Verify 1.5x speed boost & exact restoration (no compounding)
  assert.equal(getEffectiveIntervalMs(120, catchTick.state), 80);
  const decayedHalf = decaySnakeEffectTimers(catchTick.state, 4_000);
  // At 4000ms: Shield hit exact 0ms, while Rat Protection & Rat Speed still have 6000ms left!
  assert.equal(decayedHalf.shieldRemainingMs, 0);
  assert.equal(decayedHalf.ratProtectionRemainingMs, 6_000);
  assert.equal(decayedHalf.ratSpeedRemainingMs, 6_000);
  assert.equal(
    isSnakeProtected(decayedHalf),
    true,
    'When Shield expires first, Rat Protection remains independently active',
  );
  assert.deepEqual(getPowerUpHudRatios(decayedHalf), {
    magnet: 0,
    shield: 0,
    speed: 0,
    rat: 0.6,
  });

  // After remaining 6000ms expires cleanly -> speed & protection restore cleanly to baseline
  const allExpired = decaySnakeEffectTimers(decayedHalf, 6_000);
  assert.equal(allExpired.ratSpeedRemainingMs, 0);
  assert.equal(allExpired.ratProtectionRemainingMs, 0);
  assert.equal(isSnakeProtected(allExpired), false);
  assert.equal(getEffectiveIntervalMs(120, allExpired), 120);
});

test('Power-up threshold gating strictly follows 10 / 20 / 30 physical food rules for Magnet & Speed independently of Shields', () => {
  // Before 10 foods: neither Magnet nor Speed is eligible in spawnPowerUpProp
  const pBefore10 = spawnPowerUpProp(
    14,
    14,
    [{ x: 0, y: 0 }],
    [],
    1,
    () => 0.99,
    { normalFoodsCollected: 9 },
  );
  assert.equal(pBefore10, null);

  // At 10..19 foods: Magnet eligible, Speed NEVER eligible
  const pAt10 = spawnPowerUpProp(
    14,
    14,
    [{ x: 0, y: 0 }],
    [],
    2,
    () => 0.99,
    { normalFoodsCollected: 19 },
  );
  assert.ok(pAt10 !== null);
  assert.equal(pAt10!.kind, 'magnet');

  // At >= 20 foods: Speed Boost also becomes eligible alongside Magnet
  const pAt20 = spawnPowerUpProp(
    14,
    14,
    [{ x: 0, y: 0 }],
    [pAt10!],
    3,
    () => 0.99,
    { normalFoodsCollected: 20 },
  );
  assert.ok(pAt20 !== null);
  assert.equal(pAt20!.kind, 'speed');
  assert.notEqual(`${pAt20!.x},${pAt20!.y}`, `${pAt10!.x},${pAt10!.y}`);
});

test('Speed Boost grants non-stacking 1.5x speed for 10s, exposes independent HUD bar, and restores cleanly on expiry', () => {
  const base = createInitialSnakeState(20, 20, () => 0.25);
  const boosted = grantPowerUpEffect(base, 'speed');
  assert.equal(boosted.speedRemainingMs, POWERUP_DURATION_MS);
  assert.equal(getEffectiveIntervalMs(120, boosted), 80);

  // Re-collecting while active resets remaining timer to 10s (does NOT compound speed or stack duration beyond 10s)
  const partial = decaySnakeEffectTimers(boosted, 6_000);
  assert.equal(partial.speedRemainingMs, 4_000);
  const refreshed = grantPowerUpEffect(partial, 'speed');
  assert.equal(refreshed.speedRemainingMs, POWERUP_DURATION_MS);
  assert.equal(getEffectiveIntervalMs(120, refreshed), 80);

  // Also test stacking with Wild Rat active -> still caps strictly at 1.5x (never 2.25x)
  const bothActive = { ...refreshed, ratSpeedRemainingMs: POWERUP_DURATION_MS };
  assert.equal(getEffectiveIntervalMs(120, bothActive), 80);

  const hudHalf = getPowerUpHudRatios(partial);
  assert.deepEqual(hudHalf, {
    magnet: 0,
    shield: 0,
    speed: 0.4,
    rat: 0,
  });

  const expired = decaySnakeEffectTimers(partial, 4_000);
  assert.equal(expired.speedRemainingMs, 0);
  assert.equal(getEffectiveIntervalMs(120, expired), 120);
});

test('Premium abilities: Infinite Magnet works without HUD bar & Double Bites gives +2 score/+2 growth per 1 physical pickup', () => {
  const base = createInitialSnakeState(20, 20, () => 0.2);
  const head = base.segments[0];

  // Infinite Magnet pulls food within 5 blocks even with magnetRemainingMs === 0 (and keeps HUD bar hidden!)
  const withNearFood: PlayableSnakeState = {
    ...base,
    magnetRemainingMs: 0,
    food: { x: (head.x + 2) % 20, y: head.y },
    foodFloatX: (head.x + 2) % 20,
    foodFloatY: head.y,
  };
  const pulled = stepSinglePlayerEffects(withNearFood, 32, () => 0.5, {
    infiniteMagnet: true,
    doubleBites: true,
  });
  assert.equal(pulled.state.foodPulledByMagnet, true);
  assert.equal(getPowerUpHudRatios(pulled.state).magnet, 0);

  // Finish pulling to eat via magnet with Double Bites active -> +2 score, +2 growth, ONLY +1 normalFoodsCollected
  let curr = pulled.state;
  for (let i = 0; i < 30; i++) {
    const step = stepSinglePlayerEffects(curr, 32, () => 0.5, {
      infiniteMagnet: true,
      doubleBites: true,
    });
    curr = step.state;
    if (step.magnetAteFoodPoint) break;
  }
  assert.equal(curr.score, 2);
  assert.equal(curr.pendingGrowth, 2);
  assert.equal(curr.normalFoodsCollected, 1);

  // Direct bite with Double Bites active -> also +2 score, +2 growth, ONLY +1 physical count toward 10/20/30 thresholds
  const head2 = curr.segments[0];
  const beforeDirect: PlayableSnakeState = {
    ...curr,
    food: { x: (head2.x + 1) % 20, y: head2.y },
  };
  const directRes = stepSnakeWithEvents(beforeDirect, () => 0.5, {
    doubleBites: true,
  });
  assert.equal(directRes.state.score, 4);
  assert.equal(directRes.state.normalFoodsCollected, 2);
});

test('Bot Match Rat eligibility & normalFoodsCollected isolation works cleanly', () => {
  const match = createInitialBotMatch(24, 24, 2, () => 0.5, 'medium', 'classic-blue');
  const pHead = match.snakes[0].segments[0];

  const matchNearRat: BotMatchState = {
    ...match,
    normalFoodsCollected: RAT_ELIGIBILITY_THRESHOLD_FOODS,
    ratEligibleReached: true,
    rat: {
      id: 3,
      x: (pHead.x + 1) % 24,
      y: pHead.y,
      prevX: (pHead.x + 1) % 24,
      prevY: pHead.y,
      floatX: (pHead.x + 1) % 24,
      floatY: pHead.y,
      direction: 'UP',
      moveAccumulatorMs: 0,
      lifetimeMs: 12_000,
      stepsSinceTurn: 0,
    },
  };

  const res = advanceBotMatch(matchNearRat, 200, 132, 132, () => 0.5);
  assert.equal(res.state.ratsCaught, 1);
  assert.equal(res.state.ratBonusFoods, 10);
  assert.equal(res.state.normalFoodsCollected, RAT_ELIGIBILITY_THRESHOLD_FOODS);
  assert.equal(res.state.snakes[0].score, 10);
  assert.equal(res.eatEvents.filter((e) => e.isPlayer).length, 0);
  assert.equal(res.ratEvents.some((e) => e.type === 'caught' && e.isPlayer), true);
  assert.equal(res.state.snakes[0].ratSpeedRemainingMs! > 9_000, true);
  assert.equal(res.state.snakes[0].ratProtectionRemainingMs! > 9_000, true);
});

test('Exclusive Legendary Infinite Shield grants continuous collision protection with zero cooldown and supersedes Eternal Shield', () => {
  const base = createInitialSnakeState(20, 20, () => 0.1);
  const curled: PlayableSnakeState = {
    ...base,
    segments: [
      { x: 10, y: 10 },
      { x: 11, y: 10 },
      { x: 11, y: 11 },
      { x: 10, y: 11 },
      { x: 9, y: 11 },
      { x: 9, y: 10 },
    ],
    direction: 'LEFT',
    directionQueue: [],
    food: { x: 2, y: 2 },
  };
  const queued = enqueueDirection(curled, 'DOWN');

  // Survives first self-collision with zero cooldown triggered
  const step1 = stepSnakeWithEvents(queued, () => 0.2, {
    infiniteShield: true,
    eternalShield: true,
  });
  assert.equal(step1.state.alive, true);
  assert.equal(step1.eternalShieldTriggered, false);
  assert.equal(step1.state.eternalShieldCooldownMs ?? 0, 0);

  // Immediately survives another collision on subsequent ticks (permanent, no duration/cooldown limit)
  const step2 = stepSnakeWithEvents(
    enqueueDirection(
      {
        ...step1.state,
        segments: [
          { x: 10, y: 10 },
          { x: 11, y: 10 },
          { x: 11, y: 11 },
          { x: 10, y: 11 },
          { x: 9, y: 11 },
          { x: 9, y: 10 },
        ],
        direction: 'LEFT',
        directionQueue: [],
      },
      'DOWN',
    ),
    () => 0.2,
    { infiniteShield: true },
  );
  assert.equal(step2.state.alive, true);

  // Also protects player in Bot Match against bot body collisions permanently
  const match = createInitialBotMatch(24, 24, 1, () => 0.5, 'medium', 'infinite-shield-snake');
  const collisionMatch: BotMatchState = {
    ...match,
    snakes: [
      {
        ...match.snakes[0],
        shieldRemainingMs: 0,
        ratProtectionRemainingMs: 0,
        direction: 'RIGHT',
        directionQueue: [],
        segments: [
          { x: 9, y: 10 },
          { x: 8, y: 10 },
          { x: 7, y: 10 },
          { x: 6, y: 10 },
        ],
      },
      {
        ...match.snakes[1],
        shieldRemainingMs: 0,
        ratProtectionRemainingMs: 0,
        direction: 'UP',
        directionQueue: [],
        segments: [
          { x: 10, y: 9 },
          { x: 10, y: 10 },
          { x: 10, y: 11 },
          { x: 10, y: 12 },
        ],
      },
    ],
  };
  const botRes = stepBotMatch(
    collisionMatch,
    () => 0.5,
    [true, false],
    undefined,
    { infiniteShield: true },
  );
  assert.equal(botRes.snakes[0].alive, true);
  assert.equal(botRes.snakes[0].eternalShieldCooldownMs ?? 0, 0);
});

test('Exclusive Legendary Triple Fruit counts 1 fruit as 3 (+3 score, +3 growth, +3 count) and never stacks with Double Bites', () => {
  const base = createInitialSnakeState(20, 20, () => 0.25);
  const head = base.segments[0];
  const beforeEat: PlayableSnakeState = {
    ...base,
    food: { x: (head.x + 1) % 20, y: head.y },
  };

  // Even when both tripleFruit and doubleBites are passed, Triple Fruit applies strictly 3x (never 5x/6x)
  const res = stepSnakeWithEvents(beforeEat, () => 0.5, {
    tripleFruit: true,
    doubleBites: true,
  });
  assert.equal(res.state.score, 3);
  assert.equal(res.state.pendingGrowth, 2);
  assert.equal(
    res.state.segments.length + res.state.pendingGrowth,
    base.segments.length + 3,
  );
  assert.equal(res.state.normalFoodsCollected, 3);

  // Also works in Bot Match (eatEvents reports foodCountDelta: 3, score +3, normalFoodsCollected +3)
  const match = createInitialBotMatch(24, 24, 1, () => 0.5, 'medium', 'triple-fruit-snake');
  const pHead = match.snakes[0].segments[0];
  const matchNearFood: BotMatchState = {
    ...match,
    foods: [
      {
        ...match.foods[0],
        x: (pHead.x + 1) % 24,
        y: pHead.y,
        floatX: (pHead.x + 1) % 24,
        floatY: pHead.y,
      },
    ],
  };
  const adv = advanceBotMatch(matchNearFood, 150, 132, 132, () => 0.5, {
    tripleFruit: true,
    doubleBites: true,
  });
  const playerEat = adv.eatEvents.find((e) => e.isPlayer);
  assert.ok(playerEat);
  assert.equal(playerEat!.foodCountDelta, 3);
  assert.equal(adv.state.snakes[0].score, 3);
  assert.equal(
    adv.state.snakes[0].segments.length + adv.state.snakes[0].pendingGrowth,
    match.snakes[0].segments.length + 3,
  );
  assert.equal(adv.state.normalFoodsCollected, 3);
});

test('Exclusive Legendary Infinite Magnet continuously attracts nearby food in Bot Match with no HUD timer bar', () => {
  const match = createInitialBotMatch(24, 24, 1, () => 0.5, 'medium', 'infinite-magnet-snake');
  const pHead = match.snakes[0].segments[0];
  const startFoodX = (pHead.x + 3) % 24;
  const nearMatch: BotMatchState = {
    ...match,
    foods: [
      {
        ...match.foods[0],
        x: startFoodX,
        y: pHead.y,
        floatX: startFoodX,
        floatY: pHead.y,
      },
    ],
  };

  const adv = advanceBotMatch(nearMatch, 50, 132, 132, () => 0.5, {
    infiniteMagnet: true,
  });
  assert.equal(adv.state.foods[0].pulledBySnakeId, 'player');
  assert.equal(getPowerUpHudRatios(adv.state.snakes[0]).magnet, 0);
});

test('Rare Shield Spawn System requires minimum food threshold and long unpredictable min/max delays', () => {
  const initMin = computeInitialShieldDelayMs(() => 0);
  const initMax = computeInitialShieldDelayMs(() => 1);
  assert.equal(initMin, SHIELD_INITIAL_MIN_DELAY_MS);
  assert.equal(initMax, SHIELD_INITIAL_MAX_DELAY_MS);
  assert.ok(initMin >= 30_000 && initMax > initMin);

  const cdMin = computeShieldCooldownMs(() => 0);
  const cdMax = computeShieldCooldownMs(() => 1);
  assert.equal(cdMin, SHIELD_MIN_COOLDOWN_MS);
  assert.equal(cdMax, SHIELD_MAX_COOLDOWN_MS);
  assert.ok(cdMin >= 40_000 && cdMax > cdMin);

  // Below SHIELD_THRESHOLD_FOODS (15), Shields strictly NEVER spawn even after 90s elapsed
  let earlyState = createInitialSnakeState(22, 22, () => 0.5);
  earlyState = { ...earlyState, normalFoodsCollected: SHIELD_THRESHOLD_FOODS - 1 };
  assert.ok(
    (earlyState.shieldSpawnTimerMs ?? 0) >= SHIELD_INITIAL_MIN_DELAY_MS &&
      (earlyState.shieldSpawnTimerMs ?? 0) <= SHIELD_INITIAL_MAX_DELAY_MS,
  );
  for (let i = 0; i < 90; i++) {
    const res = stepSinglePlayerEffects(earlyState, 1_000, () => 0.5);
    earlyState = res.state;
    assert.equal(
      (earlyState.powerUps ?? []).filter((p) => p.kind === 'shield').length,
      0,
      'Shield must NOT spawn before SHIELD_THRESHOLD_FOODS',
    );
  }

  // Once >= SHIELD_THRESHOLD_FOODS, Shield only spawns after waiting through its long randomized delay
  let eligibleState = createInitialSnakeState(22, 22, () => 0.5);
  eligibleState = { ...eligibleState, normalFoodsCollected: SHIELD_THRESHOLD_FOODS };
  const beforeDelay = stepSinglePlayerEffects(eligibleState, 10_000, () => 0.5);
  assert.equal(
    (beforeDelay.state.powerUps ?? []).filter((p) => p.kind === 'shield').length,
    0,
  );
  let afterLongWait = beforeDelay.state;
  for (let i = 0; i < 5; i++) {
    afterLongWait = stepSinglePlayerEffects(afterLongWait, 10_000, () => 0.5).state;
  }
  assert.equal(
    (afterLongWait.powerUps ?? []).filter((p) => p.kind === 'shield').length,
    1,
  );
});

test('Shield never spawns multiple shields simultaneously and respects spatial separation', () => {
  const existingShield = spawnShieldPowerUpProp(
    24,
    24,
    [{ x: 10, y: 10 }],
    [],
    1,
    () => 0.25,
  );
  assert.ok(existingShield !== null);
  assert.equal(existingShield!.kind, 'shield');

  // Calling spawnShieldPowerUpProp while a Shield is already active MUST return null
  const duplicate = spawnShieldPowerUpProp(
    24,
    24,
    [{ x: 10, y: 10 }],
    [existingShield!],
    2,
    () => 0.5,
  );
  assert.equal(duplicate, null);
  assert.equal(SHIELD_MAX_ACTIVE, 1);

  // Next shield spawned after clearing must keep >= SHIELD_MIN_SEPARATION_CELLS distance from previous shield
  for (const r of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) {
    const nextShield = spawnShieldPowerUpProp(
      24,
      24,
      [{ x: 10, y: 10 }],
      [],
      3,
      () => r,
      { lastShieldPoint: { x: existingShield!.x, y: existingShield!.y } },
    );
    assert.ok(nextShield !== null);
    const dist = toroidalEuclideanDistance(
      nextShield!.x,
      nextShield!.y,
      existingShield!.x,
      existingShield!.y,
      24,
      24,
    );
    assert.ok(
      dist >= SHIELD_MIN_SEPARATION_CELLS,
      `Expected separation >= ${SHIELD_MIN_SEPARATION_CELLS}, got ${dist}`,
    );
  }
});

test('Collecting or expiring a Shield resets min/max cooldown and never triggers immediate respawn (Normal World & Bot Match)', () => {
  // 1. Normal World: collect Shield right ahead of snake -> immediately resets shieldSpawnTimerMs to [min, max]
  const base = createInitialSnakeState(20, 20, () => 0.5);
  const head = base.segments[0];
  const propX = (head.x + 1) % 20;
  const readyState: PlayableSnakeState = {
    ...base,
    shieldSpawnTimerMs: 0,
    powerUps: [{ id: 10, kind: 'shield', x: propX, y: head.y, ttlMs: 12_000 }],
  };
  const afterPickup = stepSnakeWithEvents(readyState, () => 0.35);
  assert.equal(afterPickup.collectedPowerUp, 'shield');
  assert.equal(afterPickup.state.shieldRemainingMs, POWERUP_DURATION_MS);
  assert.equal(
    (afterPickup.state.powerUps ?? []).filter((p) => p.kind === 'shield').length,
    0,
  );
  assert.ok(
    (afterPickup.state.shieldSpawnTimerMs ?? 0) >= SHIELD_MIN_COOLDOWN_MS &&
      (afterPickup.state.shieldSpawnTimerMs ?? 0) <= SHIELD_MAX_COOLDOWN_MS,
  );

  // Ticking 15s (less than SHIELD_MIN_COOLDOWN_MS) must NOT spawn another shield
  const after15s = stepSinglePlayerEffects(afterPickup.state, 15_000, () => 0.5);
  assert.equal(
    (after15s.state.powerUps ?? []).filter((p) => p.kind === 'shield').length,
    0,
  );

  // 2. Uncollected Shield TTL expiry also sets full [min, max] cooldown
  const expireStep = stepArenaPowerUpProps({
    cols: 20,
    rows: 20,
    dtMs: POWERUP_TTL_MS + 10,
    powerUps: [{ id: 11, kind: 'shield', x: 3, y: 3, ttlMs: 1_000 }],
    nextPowerUpId: 12,
    powerUpSpawnTimerMs: 5_000,
    shieldSpawnTimerMs: 0,
    lastShieldSpawnPoint: null,
    anySnakeHasActiveShield: false,
    normalFoodsCollected: 12,
    occupied: [{ x: 10, y: 10 }],
    snakeHeads: [{ x: 10, y: 10 }],
    rng: () => 0.5,
  });
  assert.equal(
    expireStep.powerUps.filter((p) => p.kind === 'shield').length,
    0,
  );
  assert.ok(
    expireStep.shieldSpawnTimerMs >= SHIELD_MIN_COOLDOWN_MS &&
      expireStep.shieldSpawnTimerMs <= SHIELD_MAX_COOLDOWN_MS,
  );

  // 3. Bot Match: collecting Shield also resets cooldown & Magnet still spawns independently
  const match = createInitialBotMatch(24, 24, 1, () => 0.5);
  const pHead = match.snakes[0].segments[0];
  const botMatchWithShield: BotMatchState = {
    ...match,
    normalFoodsCollected: 15,
    shieldSpawnTimerMs: 0,
    powerUpSpawnTimerMs: 0,
    powerUps: [
      { id: 20, kind: 'shield', x: (pHead.x + 1) % 24, y: pHead.y, ttlMs: 15_000 },
    ],
  };
  const botPickup = stepBotMatch(botMatchWithShield, () => 0.4);
  assert.equal(botPickup.snakes[0].shieldRemainingMs, POWERUP_DURATION_MS);
  assert.ok(
    (botPickup.shieldSpawnTimerMs ?? 0) >= SHIELD_MIN_COOLDOWN_MS &&
      (botPickup.shieldSpawnTimerMs ?? 0) <= SHIELD_MAX_COOLDOWN_MS,
  );

  // Verify Magnet still spawns independently when >= 10 foods collected while Shield stays gated (< 15 foods)
  const magnetStep = stepArenaPowerUpProps({
    cols: 24,
    rows: 24,
    dtMs: 1_000,
    powerUps: [],
    nextPowerUpId: 30,
    powerUpSpawnTimerMs: 500,
    shieldSpawnTimerMs: 0,
    lastShieldSpawnPoint: null,
    anySnakeHasActiveShield: false,
    normalFoodsCollected: 12,
    occupied: [{ x: 10, y: 10 }],
    snakeHeads: [{ x: 10, y: 10 }],
    rng: () => 0.5,
  });
  assert.equal(magnetStep.powerUps.filter((p) => p.kind === 'magnet').length, 1);
  assert.equal(magnetStep.powerUps.filter((p) => p.kind === 'shield').length, 0);
});

test('Bot Match Wild Rat enforces 20-30, 40, 50, quiet 60-99, and 100 milestones', () => {
  let match = createInitialBotMatch(24, 24, 1, () => 0.5, 'medium', 'classic-blue');
  assert.equal(match.ratFirstTargetFoods, 25);

  // Below 20: no rat
  match = { ...match, normalFoodsCollected: 19 };
  const adv19 = advanceBotMatch(match, 200, 132, 132, () => 0.5);
  assert.equal(adv19.state.rat, null);

  // At 25 (20..30 window): Rat #1 spawns
  const adv25 = advanceBotMatch(
    { ...adv19.state, normalFoodsCollected: 25 },
    50,
    132,
    132,
    () => 0.5,
  );
  assert.ok(adv25.state.rat !== null);
  assert.equal(adv25.ratEvents.some((e) => e.type === 'spawned'), true);

  // At 40 & 50: Rat #2 and #3 spawn when arena rat slot is clear
  const adv40 = advanceBotMatch(
    { ...adv25.state, rat: null, normalFoodsCollected: 40 },
    50,
    132,
    132,
    () => 0.5,
  );
  assert.ok(adv40.state.rat !== null);

  const adv50 = advanceBotMatch(
    { ...adv40.state, rat: null, normalFoodsCollected: 50 },
    50,
    132,
    132,
    () => 0.5,
  );
  assert.ok(adv50.state.rat !== null);

  // At 60..99: no rat spawns
  const adv75 = advanceBotMatch(
    { ...adv50.state, rat: null, normalFoodsCollected: 75 },
    5_000,
    132,
    132,
    () => 0.5,
  );
  assert.equal(adv75.state.rat, null);

  // At 100: Rat #4 spawns
  const adv100 = advanceBotMatch(
    { ...adv75.state, normalFoodsCollected: 100 },
    50,
    132,
    132,
    () => 0.5,
  );
  assert.ok(adv100.state.rat !== null);
});


