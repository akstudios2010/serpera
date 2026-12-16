import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createOpenWorldMatch,
  getNextOpenWorldRatMilestone,
  getOpenWorldBoundaryDistance,
  stepOpenWorldMatch,
} from './openWorldEngine';
import { computeOpenWorldRatRenderState } from './openWorldRenderer';
import { RAT_STEP_INTERVAL_MS } from './powerups';
import {
  awardOpenWorldVictory,
  createDefaultSaveData,
  OPEN_WORLD_VICTORY_COINS,
} from './economy';

function makePrng(seed = 1337): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test('Open World spawns requested bots up to 100 and generates clustered foods', () => {
  const rng = makePrng(42);
  const match = createOpenWorldMatch(100, 'cobalt-classic', 'Tester', rng);
  assert.equal(match.snakes.length, 101);
  assert.equal(match.botCount, 100);
  assert.ok(match.foods.length >= 200);
  assert.equal(match.snakes[0].isBot, false);
  assert.equal(match.snakes[0].name, 'Tester');
  for (const s of match.snakes) {
    assert.equal(s.alive, true);
  }
});

test('Open World player dies immediately when crossing red boundary wall', () => {
  const rng = makePrng(77);
  let match = createOpenWorldMatch(10, 'cobalt-classic', 'Tester', rng, 40, 40);
  const player = {
    ...match.snakes[0],
    direction: 'LEFT' as const,
    segments: [
      { x: 0, y: 10 },
      { x: 1, y: 10 },
      { x: 2, y: 10 },
      { x: 3, y: 10 },
    ],
    prevSegments: [
      { x: 0, y: 10 },
      { x: 1, y: 10 },
      { x: 2, y: 10 },
      { x: 3, y: 10 },
    ],
    shieldRemainingMs: 10_000, // Even shielded snakes die on red boundary
  };
  match = {
    ...match,
    snakes: [player, ...match.snakes.slice(1)],
  };

  const res = stepOpenWorldMatch(match, 140, 'standard', rng);
  assert.equal(res.state.snakes[0].alive, false);
  assert.equal(res.state.status, 'player_lost');
});

test('Open World Wild Rat milestones trigger at 200, 500, 1000, 1500 and reward only catcher with 10s Magnet/Speed/Shield', () => {
  assert.equal(getNextOpenWorldRatMilestone(0), 200);
  assert.equal(getNextOpenWorldRatMilestone(200), 500);
  assert.equal(getNextOpenWorldRatMilestone(500), 1000);
  assert.equal(getNextOpenWorldRatMilestone(1000), 1500);

  const rng = makePrng(101);
  let match = createOpenWorldMatch(4, 'cobalt-classic', 'Tester', rng, 60, 60);
  match = {
    ...match,
    totalFoodEatenAllSnakes: 200,
    lastRatMilestoneTriggered: 0,
  };
  const spawnRes = stepOpenWorldMatch(match, 16, 'standard', rng);
  assert.equal(spawnRes.ratSpawnedMilestone, 200);
  assert.ok(spawnRes.state.rat);

  // Place Bot 1 cleanly in open space moving RIGHT straight onto the rat
  const riggedSnakes = spawnRes.state.snakes.map((s, idx) =>
    idx === 1
      ? {
          ...s,
          direction: 'RIGHT' as const,
          segments: [
            { x: 15, y: 15 },
            { x: 14, y: 15 },
            { x: 13, y: 15 },
            { x: 12, y: 15 },
          ],
          prevSegments: [
            { x: 15, y: 15 },
            { x: 14, y: 15 },
            { x: 13, y: 15 },
            { x: 12, y: 15 },
          ],
        }
      : s,
  );
  const ratTarget = {
    ...spawnRes.state.rat!,
    x: 16,
    y: 15,
    prevX: 16,
    prevY: 15,
    floatX: 16,
    floatY: 15,
    moveAccumulatorMs: 0,
  };
  const rigged = {
    ...spawnRes.state,
    snakes: riggedSnakes,
    rat: ratTarget,
  };
  const catchRes = stepOpenWorldMatch(rigged, 140, 'standard', rng);
  assert.ok(catchRes.ratCaughtEvent);
  assert.equal(catchRes.ratCaughtEvent!.catcherId, riggedSnakes[1].id);
  const updatedBot1 = catchRes.state.snakes[1];
  const updatedPlayer = catchRes.state.snakes[0];
  assert.ok(updatedBot1.magnetRemainingMs >= 9_000);
  assert.ok(updatedBot1.speedRemainingMs >= 9_000);
  assert.ok(updatedBot1.shieldRemainingMs >= 9_000);
  // Other snakes do NOT receive the rat buffs
  assert.equal(updatedPlayer.magnetRemainingMs, 0);
  assert.equal(updatedPlayer.speedRemainingMs, 0);
  assert.equal(updatedPlayer.shieldRemainingMs, 0);
});

test('Open World declares victory when all bots are dead and awards 300 coins strictly once per matchId', () => {
  const rng = makePrng(99);
  let match = createOpenWorldMatch(3, 'cobalt-classic', 'Tester', rng, 60, 60);
  match = {
    ...match,
    snakes: match.snakes.map((s) => (s.isBot ? { ...s, alive: false } : s)),
    botsEliminated: 3,
  };
  const res = stepOpenWorldMatch(match, 20, 'standard', rng);
  assert.equal(res.state.status, 'player_won');

  const save = createDefaultSaveData();
  const firstReward = awardOpenWorldVictory(save, res.state.matchId, 1000);
  assert.equal(firstReward.ok, true);
  assert.equal(firstReward.amountAwarded, OPEN_WORLD_VICTORY_COINS);
  assert.equal(firstReward.save.walletBalance, 300);

  const duplicateReward = awardOpenWorldVictory(firstReward.save, res.state.matchId, 2000);
  assert.equal(duplicateReward.ok, false);
  assert.equal(duplicateReward.save.walletBalance, 300);
});

test('Open World Wild Rat render state interpolates smoothly across full RAT_STEP_INTERVAL_MS without early clamping', () => {
  const halfStep = computeOpenWorldRatRenderState(
    {
      id: 1,
      x: 21,
      y: 15,
      prevX: 20,
      prevY: 15,
      floatX: 20.5,
      floatY: 15,
      direction: 'RIGHT',
      moveAccumulatorMs: RAT_STEP_INTERVAL_MS * 0.5,
      lifetimeMs: 8000,
      stepsSinceTurn: 0,
    },
    true,
  );
  assert.ok(Math.abs(halfStep.x - 20.5) < 1e-6);
  assert.equal(halfStep.y, 15);
  assert.equal(halfStep.angle, 0);

  // At 120ms (< RAT_STEP_INTERVAL_MS=235ms), rat should not already be clamped at 1.0
  const midStep = computeOpenWorldRatRenderState(
    {
      id: 2,
      x: 21,
      y: 15,
      prevX: 20,
      prevY: 15,
      floatX: 20,
      floatY: 15,
      direction: 'RIGHT',
      moveAccumulatorMs: 120,
      lifetimeMs: 8000,
      stepsSinceTurn: 1,
    },
    true,
  );
  assert.ok(midStep.x > 20.45 && midStep.x < 20.6);

  // Smooth movement disabled snaps cleanly to current cell
  const snapped = computeOpenWorldRatRenderState(
    {
      id: 3,
      x: 21,
      y: 15,
      prevX: 20,
      prevY: 15,
      floatX: 20,
      floatY: 15,
      direction: 'RIGHT',
      moveAccumulatorMs: 40,
      lifetimeMs: 8000,
      stepsSinceTurn: 2,
    },
    false,
  );
  assert.equal(snapped.x, 21);
});

test('Open World boundary distance helper reports accurate edge distances and warning thresholds', () => {
  const safe = getOpenWorldBoundaryDistance(80, 80, 160, 160);
  assert.equal(safe.isNearBoundary, false);
  assert.equal(safe.isCriticalBoundary, false);

  const nearWest = getOpenWorldBoundaryDistance(12, 80, 160, 160);
  assert.equal(nearWest.nearestEdge, 'WEST');
  assert.equal(nearWest.minEdgeDistance, 12);
  assert.equal(nearWest.isNearBoundary, true);
  assert.equal(nearWest.isCriticalBoundary, false);

  const criticalSouth = getOpenWorldBoundaryDistance(80, 156, 160, 160);
  assert.equal(criticalSouth.nearestEdge, 'SOUTH');
  assert.equal(criticalSouth.minEdgeDistance, 3);
  assert.equal(criticalSouth.isNearBoundary, true);
  assert.equal(criticalSouth.isCriticalBoundary, true);
});

test('Open World elimination events report accurate killerName on bot collision and isSelfCollision on self collision', () => {
  const rng = makePrng(515);
  let match = createOpenWorldMatch(2, 'cobalt-classic', 'Tester', rng, 50, 50);

  // Case 1: Player hits Bot 1 body
  const playerVsBot = {
    ...match.snakes[0],
    direction: 'RIGHT' as const,
    segments: [
      { x: 20, y: 20 },
      { x: 19, y: 20 },
      { x: 18, y: 20 },
      { x: 17, y: 20 },
    ],
    prevSegments: [
      { x: 20, y: 20 },
      { x: 19, y: 20 },
      { x: 18, y: 20 },
      { x: 17, y: 20 },
    ],
    shieldRemainingMs: 0,
  };
  const killerBot = {
    ...match.snakes[1],
    direction: 'DOWN' as const,
    segments: [
      { x: 21, y: 19 },
      { x: 21, y: 20 },
      { x: 21, y: 21 },
      { x: 21, y: 22 },
    ],
    prevSegments: [
      { x: 21, y: 19 },
      { x: 21, y: 20 },
      { x: 21, y: 21 },
      { x: 21, y: 22 },
    ],
  };
  match = { ...match, snakes: [playerVsBot, killerBot] };
  const botHit = stepOpenWorldMatch(match, 140, 'standard', rng);
  const playerElim = botHit.eliminations.find((e) => !e.victimIsBot);
  assert.ok(playerElim);
  assert.equal(playerElim.killerName, killerBot.name);
  assert.equal(playerElim.isSelfCollision, false);
  assert.equal(playerElim.hitBoundary, false);

  // Case 2: Player hits own body -> isSelfCollision true, killerName null
  const selfMatchBase = createOpenWorldMatch(0, 'cobalt-classic', 'Tester', rng, 50, 50);
  const coiledPlayer = {
    ...selfMatchBase.snakes[0],
    direction: 'DOWN' as const,
    pendingGrowth: 1,
    segments: [
      { x: 20, y: 20 },
      { x: 21, y: 20 },
      { x: 21, y: 21 },
      { x: 20, y: 21 },
      { x: 19, y: 21 },
    ],
    prevSegments: [
      { x: 20, y: 20 },
      { x: 21, y: 20 },
      { x: 21, y: 21 },
      { x: 20, y: 21 },
      { x: 19, y: 21 },
    ],
    shieldRemainingMs: 0,
  };
  const selfHit = stepOpenWorldMatch(
    { ...selfMatchBase, snakes: [coiledPlayer] },
    140,
    'standard',
    rng,
  );
  const selfElim = selfHit.eliminations.find((e) => !e.victimIsBot);
  assert.ok(selfElim);
  assert.equal(selfElim.isSelfCollision, true);
  assert.equal(selfElim.killerName, null);
  assert.equal(selfElim.hitBoundary, false);
});
