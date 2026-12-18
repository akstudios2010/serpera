import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGridDimensions,
  createInitialSnakeState,
  enqueueDirection,
  FIXED_GRID_COLS,
  FIXED_GRID_ROWS,
  fitGridToViewport,
  getTickIntervalMs,
  NORMAL_WORLD_MAX_FOODS,
  shortestToroidalDelta,
  spawnFood,
  stepSnake,
  wrapCoord,
} from './engine';
import { buildInterpolatedSnakePoints } from './renderer';
import {
  createBackgroundSnakes,
  stepBackgroundSnakes,
} from './backgroundSnakes';

test('wrapCoord wraps positive and negative coordinates cleanly', () => {
  assert.equal(wrapCoord(20, 20), 0);
  assert.equal(wrapCoord(-1, 20), 19);
  assert.equal(wrapCoord(25, 20), 5);
  assert.equal(wrapCoord(-21, 20), 19);
});

test('shortestToroidalDelta computes wrap-aware deltas', () => {
  assert.equal(shortestToroidalDelta(19, 0, 20), 1);
  assert.equal(shortestToroidalDelta(0, 19, 20), -1);
  assert.equal(shortestToroidalDelta(4, 5, 20), 1);
});

test('createInitialSnakeState spawns snake centered facing RIGHT with valid food', () => {
  const state = createInitialSnakeState(20, 16, () => 0.25);
  assert.equal(state.alive, true);
  assert.equal(state.direction, 'RIGHT');
  assert.equal(state.segments.length, 4);
  assert.equal(state.score, 0);

  const insideSnake = state.segments.some(
    (s) => s.x === state.food.x && s.y === state.food.y,
  );
  assert.equal(insideSnake, false);
});

test('enqueueDirection blocks instant 180-degree reverse and supports rapid 2-turn buffer', () => {
  let state = createInitialSnakeState(20, 20);
  // Currently facing RIGHT -> LEFT must be rejected
  state = enqueueDirection(state, 'LEFT');
  assert.deepEqual(state.directionQueue, []);

  // Rapid UP then LEFT within one tick should both queue safely
  state = enqueueDirection(state, 'UP');
  state = enqueueDirection(state, 'LEFT');
  assert.deepEqual(state.directionQueue, ['UP', 'LEFT']);
});

test('infinite wraparound works across all four edges without triggering Game Over', () => {
  // Right -> Left
  let state = createInitialSnakeState(10, 10);
  state = {
    ...state,
    segments: [
      { x: 9, y: 5 },
      { x: 8, y: 5 },
      { x: 7, y: 5 },
    ],
    prevSegments: [
      { x: 8, y: 5 },
      { x: 7, y: 5 },
      { x: 6, y: 5 },
    ],
    direction: 'RIGHT',
    food: { x: 0, y: 0 },
  };
  state = stepSnake(state);
  assert.equal(state.alive, true);
  assert.deepEqual(state.segments[0], { x: 0, y: 5 });

  // Left -> Right
  state = {
    ...state,
    segments: [
      { x: 0, y: 5 },
      { x: 1, y: 5 },
      { x: 2, y: 5 },
    ],
    direction: 'LEFT',
    directionQueue: [],
  };
  state = stepSnake(state);
  assert.equal(state.alive, true);
  assert.deepEqual(state.segments[0], { x: 9, y: 5 });

  // Top -> Bottom
  state = {
    ...state,
    segments: [
      { x: 5, y: 0 },
      { x: 5, y: 1 },
      { x: 5, y: 2 },
    ],
    direction: 'UP',
    directionQueue: [],
  };
  state = stepSnake(state);
  assert.equal(state.alive, true);
  assert.deepEqual(state.segments[0], { x: 5, y: 9 });

  // Bottom -> Top
  state = {
    ...state,
    segments: [
      { x: 5, y: 9 },
      { x: 5, y: 8 },
      { x: 5, y: 7 },
    ],
    direction: 'DOWN',
    directionQueue: [],
  };
  state = stepSnake(state);
  assert.equal(state.alive, true);
  assert.deepEqual(state.segments[0], { x: 5, y: 0 });
});

test('eating food increments score, grows snake, and spawns new food outside snake', () => {
  let state = createInitialSnakeState(12, 12);
  const head = state.segments[0];
  state = {
    ...state,
    food: { x: wrapCoord(head.x + 1, 12), y: head.y },
  };

  const prevLen = state.segments.length;
  state = stepSnake(state, () => 0.5);

  assert.equal(state.alive, true);
  assert.equal(state.score, 1);
  assert.equal(state.justAte, true);
  assert.equal(state.segments.length, prevLen + 1);
  assert.equal(
    state.segments.some(
      (s) => s.x === state.food.x && s.y === state.food.y,
    ),
    false,
  );
});

test('spawnFood never spawns inside snake even on nearly full board', () => {
  const occupied = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
  ];
  const food = spawnFood(2, 2, occupied, () => 0);
  assert.deepEqual(food, { x: 1, y: 1 });
});

test('self-collision causes Game Over', () => {
  let state = createInitialSnakeState(10, 10);
  state = {
    ...state,
    segments: [
      { x: 4, y: 4 },
      { x: 5, y: 4 },
      { x: 5, y: 5 },
      { x: 4, y: 5 },
      { x: 3, y: 5 },
      { x: 3, y: 4 },
    ],
    direction: 'DOWN',
    directionQueue: [],
    food: { x: 0, y: 0 },
  };
  state = stepSnake(state);
  assert.equal(state.alive, false);
});

test('speed progression gets faster with score but stays playable', () => {
  const start = getTickIntervalMs(0, 'standard');
  const mid = getTickIntervalMs(20, 'standard');
  const extreme = getTickIntervalMs(500, 'standard');
  assert.ok(mid < start);
  assert.ok(extreme >= 68);
});

test('background snakes have 6 colors, distinct directions, and animate cleanly', () => {
  const snakes = createBackgroundSnakes(1440, 900);
  assert.equal(snakes.length, 6);

  const uniqueColors = new Set(snakes.map((s) => s.color));
  assert.equal(uniqueColors.size, 6);

  const uniqueAngles = new Set(snakes.map((s) => s.angle.toFixed(2)));
  assert.equal(uniqueAngles.size, 6);

  const beforeHead = { ...snakes[0].points[0] };
  stepBackgroundSnakes(snakes, 0.25, 1440, 900);
  const afterHead = snakes[0].points[0];

  assert.notEqual(
    `${beforeHead.x.toFixed(2)},${beforeHead.y.toFixed(2)}`,
    `${afterHead.x.toFixed(2)},${afterHead.y.toFixed(2)}`,
  );
  for (const snake of snakes) {
    for (const pt of snake.points) {
      assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y));
    }
  }
});

import {
  clearParticlePool,
  createParticlePool,
  spawnEatBurst,
  stepParticlePool,
} from './particles';

test('particle pool spawns blue sparks on food eat, advances physics, and expires cleanly', () => {
  const pool = createParticlePool(32);
  assert.equal(pool.items.filter((p) => p.active).length, 0);

  spawnEatBurst(pool, 5, 7, 16, () => 0.5);
  const activeCount = pool.items.filter((p) => p.active).length;
  assert.equal(activeCount, 16);

  // Advance by 0.05s: sparks should move outward and remain active
  stepParticlePool(pool, 0.05);
  assert.equal(pool.items.filter((p) => p.active).length, 16);
  const movedOut = pool.items
    .filter((p) => p.active)
    .some((p) => Math.hypot(p.x - 5.5, p.y - 7.5) > 0.1);
  assert.equal(movedOut, true);

  // Advance past max lifetime: all sparks should deactivate
  stepParticlePool(pool, 0.5);
  assert.equal(pool.items.filter((p) => p.active).length, 0);

  // Clear resets active particles immediately
  spawnEatBurst(pool, 2, 2, 10, () => 0.5);
  clearParticlePool(pool);
  assert.equal(pool.items.filter((p) => p.active).length, 0);
});

import { stepSinglePlayerEffects, stepSnakeWithEvents } from './engine';
import { ETERNAL_SHIELD_COOLDOWN_MS } from './powerups';

test('Double Bites grants +2 score and +2 growth while counting 1 physical food pickup', () => {
  let state = createInitialSnakeState(14, 14, () => 0.5);
  const head = state.segments[0];
  state = {
    ...state,
    food: { x: wrapCoord(head.x + 1, 14), y: head.y },
  };
  const beforeSegs = state.segments.length;
  const res = stepSnakeWithEvents(state, () => 0.5, { doubleBites: true });
  assert.equal(res.state.score, 2);
  assert.equal(res.state.normalFoodsCollected, 1);
  assert.equal(res.state.segments.length + res.state.pendingGrowth, beforeSegs + 2);
});

test('Eternal Shield absorbs self-collision when ready, enters 18s cooldown, and protects until recharged', () => {
  let state = createInitialSnakeState(10, 10, () => 0.5);
  state = {
    ...state,
    segments: [
      { x: 4, y: 4 },
      { x: 5, y: 4 },
      { x: 5, y: 5 },
      { x: 4, y: 5 },
      { x: 3, y: 5 },
      { x: 3, y: 4 },
    ],
    direction: 'DOWN',
    directionQueue: [],
    food: { x: 0, y: 0 },
  };

  // First fatal collision absorbed by Eternal Shield!
  const hit1 = stepSnakeWithEvents(state, () => 0.5, { eternalShield: true });
  assert.equal(hit1.eternalShieldTriggered, true);
  assert.equal(hit1.state.alive, true);
  assert.equal(hit1.state.eternalShieldCooldownMs, ETERNAL_SHIELD_COOLDOWN_MS);

  // Immediate collision while on cooldown kills snake normally
  const hitOnCooldown = stepSnakeWithEvents(
    { ...hit1.state, segments: [...state.segments], direction: 'DOWN', directionQueue: [] },
    () => 0.5,
    { eternalShield: true },
  );
  assert.equal(hitOnCooldown.eternalShieldTriggered, false);
  assert.equal(hitOnCooldown.state.alive, false);

  // Advancing 18,000ms resets cooldown so shield is ready again
  const recharged = stepSinglePlayerEffects(hit1.state, ETERNAL_SHIELD_COOLDOWN_MS, () => 0.5, {
    eternalShield: true,
  });
  assert.equal(recharged.state.eternalShieldCooldownMs, 0);
});

test('Normal World food double-spawn starts with 1 food and grows 1->2->3->4->5 capped at 5', () => {
  const rng = () => 0.37;
  let state = createInitialSnakeState(16, 16, rng);
  assert.equal(NORMAL_WORLD_MAX_FOODS, 5);
  assert.equal(state.foods?.length, 1);

  const counts: number[] = [state.foods!.length];

  // Collect 5 foods one by one by steering food directly in front of the snake head
  for (let eat = 0; eat < 5; eat++) {
    const head = state.segments[0];
    const targetFood = { x: wrapCoord(head.x + 1, state.cols), y: head.y };
    const restFoods = (state.foods ?? []).slice(1);
    state = {
      ...state,
      direction: 'RIGHT',
      directionQueue: [],
      foods: [
        {
          id: 900 + eat,
          x: targetFood.x,
          y: targetFood.y,
          floatX: targetFood.x,
          floatY: targetFood.y,
          foodKind: 'apple',
          pulledByMagnet: false,
        },
        ...restFoods,
      ],
      food: targetFood,
      syncedFoodAnchor: targetFood,
    };

    const stepRes = stepSnakeWithEvents(state, rng);
    assert.equal(stepRes.state.justAte, true);
    assert.equal(stepRes.state.score, eat + 1);
    state = stepRes.state;
    const activeFoods = state.foods ?? [];
    counts.push(activeFoods.length);

    // Ensure no spawned food overlaps snake segments or duplicate food cells
    const seen = new Set<string>();
    for (const f of activeFoods) {
      const key = `${f.x},${f.y}`;
      assert.equal(seen.has(key), false, 'Duplicate food cell spawned');
      seen.add(key);
      assert.equal(
        state.segments.some((s) => s.x === f.x && s.y === f.y),
        false,
        'Food spawned inside snake body',
      );
    }
  }

  assert.deepEqual(counts, [1, 2, 3, 4, 5, 5]);
});

test('enqueueDirection supports rapid 3-turn cornering (UP -> LEFT -> DOWN) while blocking 4th key and 180-reverse', () => {
  let state = createInitialSnakeState(20, 20);
  // Facing RIGHT: UP -> LEFT -> DOWN queues cleanly; RIGHT (4th) is dropped and LEFT immediately is blocked
  state = enqueueDirection(state, 'UP');
  state = enqueueDirection(state, 'LEFT');
  state = enqueueDirection(state, 'DOWN');
  state = enqueueDirection(state, 'RIGHT');
  assert.deepEqual(state.directionQueue, ['UP', 'LEFT', 'DOWN']);

  // Popping executes exact sequence cleanly
  state = stepSnake(state);
  assert.equal(state.direction, 'UP');
  state = stepSnake(state);
  assert.equal(state.direction, 'LEFT');
  state = stepSnake(state);
  assert.equal(state.direction, 'DOWN');
});

test('high-score 10,000+ long-snake simulation stays fast, bounded, and food-safe', () => {
  const cols = 42;
  const rows = 26;
  const segments = Array.from({ length: 320 }, (_, i) => ({
    x: wrapCoord(20 - i, cols),
    y: 4 + Math.floor(i / cols) * 2,
  }));
  let state = createInitialSnakeState(cols, rows, () => 0.42);
  state = {
    ...state,
    score: 10000,
    segments,
    prevSegments: segments.slice(),
    direction: 'RIGHT',
  };

  const t0 = performance.now();
  for (let i = 0; i < 250; i++) {
    const fx = stepSinglePlayerEffects(state, 16, () => ((i * 37) % 100) / 100, {
      infiniteMagnet: true,
      tripleFruit: true,
      infiniteShield: true,
    });
    state = fx.state;
    const step = stepSnakeWithEvents(
      state,
      () => ((i * 53) % 100) / 100,
      { infiniteMagnet: true, tripleFruit: true, infiniteShield: true },
    );
    state = step.state;
    assert.equal(state.alive, true);
    assert.ok(getTickIntervalMs(state.score, 'standard') >= 68);
    assert.ok(Number.isFinite(state.score));
  }
  const elapsedMs = performance.now() - t0;
  assert.ok(elapsedMs < 2000, `250 high-score ticks took too long: ${elapsedMs}ms`);
});

test('fixed 40x24 logical grid scales proportionally across desktop, ultrawide, portrait mobile, and fullscreen viewports', () => {
  assert.equal(FIXED_GRID_COLS, 40);
  assert.equal(FIXED_GRID_ROWS, 24);

  const viewports = [
    { w: 1440, h: 900 }, // desktop
    { w: 1920, h: 1080 }, // fullscreen 1080p
    { w: 2560, h: 720 }, // ultrawide
    { w: 390, h: 844 }, // mobile portrait
    { w: 844, h: 390 }, // mobile landscape
  ];

  for (const vp of viewports) {
    const grid = computeGridDimensions(vp.w, vp.h);
    assert.equal(grid.cols, 40);
    assert.equal(grid.rows, 24);
    assert.ok(grid.cellSize >= 6);
    assert.ok(grid.offsetX >= 0);
    assert.ok(grid.offsetY >= 0);
    assert.ok(grid.offsetX + grid.cols * grid.cellSize <= vp.w);
    assert.ok(grid.offsetY + grid.rows * grid.cellSize <= vp.h);

    const directFit = fitGridToViewport(40, 24, vp.w, vp.h);
    assert.deepEqual(grid, directFit);
  }
});

test('buildInterpolatedSnakePoints smoothly interpolates 1-cell edge wraps and snaps cleanly on respawn jumps', () => {
  const cellSize = 24;
  // 1-cell right edge wrap: 39 -> 0 on 40x24 board should interpolate forward cleanly
  const wrapPts = buildInterpolatedSnakePoints(
    [{ x: 0, y: 12 }, { x: 39, y: 12 }],
    [{ x: 39, y: 12 }, { x: 38, y: 12 }],
    FIXED_GRID_COLS,
    FIXED_GRID_ROWS,
    cellSize,
    0.5,
  );
  assert.equal(wrapPts.length, 2);
  // Head halfway from 39 to 0 passes 39.5 * 24 = 948 + 12 = 960 -> wrapped to 0
  assert.ok(wrapPts[0].x >= 39 * cellSize || wrapPts[0].x < cellSize);

  // Respawn jump (20 cells across board) must snap directly to target instead of streaking mid-board
  const snapPts = buildInterpolatedSnakePoints(
    [{ x: 5, y: 5 }, { x: 4, y: 5 }],
    [{ x: 25, y: 18 }, { x: 24, y: 18 }],
    FIXED_GRID_COLS,
    FIXED_GRID_ROWS,
    cellSize,
    0.5,
  );
  assert.equal(snapPts[0].x, (5 + 0.5) * cellSize);
  assert.equal(snapPts[0].y, (5 + 0.5) * cellSize);
});

