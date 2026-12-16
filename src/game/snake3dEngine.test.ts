import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OPEN_WORLD_BOUNDARY_CRITICAL_DISTANCE,
  OPEN_WORLD_BOUNDARY_WARNING_DISTANCE,
  OPEN_WORLD_COLS,
  getOpenWorldBaseIntervalMs,
} from './openWorldEngine';
import {
  buildSmoothSnake3DSpine,
  computeHeadRelativeDirection,
  computeSnake3DCameraPose,
  computeSnake3DCameraSmoothingAlphas,
  computeSnake3DDeathCameraPose,
  createInitialSnake3DState,
  directionToYaw,
  easeInOutCubic,
  enqueueSnake3DDirection,
  enqueueSnake3DRelativeCommand,
  getHeadForwardVector,
  getHeadLeftVector,
  getHeadRightVector,
  getSnake3DBoundaryInfo,
  getSnake3DSpeedBaseMs,
  SNAKE_3D_CAMERA_SPEED_SCALE,
  SNAKE_3D_GRID_SIZE,
  SNAKE_3D_INTRO_WIDE_HOLD_MS,
  SNAKE_3D_INTRO_ZOOM_MS,
  stepSnake3DState,
} from './snake3dEngine';

function makePrng(seed = 1337): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test('3D Snake inherits Open World 160x160 dimensions, speed presets, skinId, and clustered foods', () => {
  assert.equal(SNAKE_3D_GRID_SIZE, OPEN_WORLD_COLS);
  assert.equal(getSnake3DSpeedBaseMs('relaxed'), getOpenWorldBaseIntervalMs('relaxed'));
  assert.equal(getSnake3DSpeedBaseMs('standard'), getOpenWorldBaseIntervalMs('standard'));
  assert.equal(getSnake3DSpeedBaseMs('fast'), getOpenWorldBaseIntervalMs('fast'));

  const rng = makePrng(42);
  const state = createInitialSnake3DState('Akhil', undefined, rng, SNAKE_3D_GRID_SIZE, {
    skinId: 'crimson-viper',
    botCount: 4,
  });
  assert.equal(state.gridSize, 160);
  assert.equal(state.snakes[0].skinId, 'crimson-viper');
  assert.ok(state.fruits.length >= 240);
  for (const f of state.fruits) {
    assert.ok(f.x >= 0 && f.x < state.gridSize);
    assert.ok(f.z >= 0 && f.z < state.gridSize);
  }
});

test('3D Snake shares Open World boundary warnings and kills snakes crossing the Red Boundary even when shielded', () => {
  let state = createInitialSnake3DState('Akhil', '#22C55E', () => 0.42);
  const grid = state.gridSize;
  const noBots = state.snakes.map((s) =>
    s.isBot ? { ...s, alive: false, respawnTimerMs: 99_000 } : s,
  );

  // Far from edge (> 16 cells) -> no boundary warning
  noBots[0] = {
    ...noBots[0],
    segments: [
      { x: 80, y: 80 },
      { x: 79, y: 80 },
      { x: 78, y: 80 },
      { x: 77, y: 80 },
    ],
  };
  const safeInfo = getSnake3DBoundaryInfo({ ...state, snakes: noBots });
  assert.ok(safeInfo);
  assert.equal(safeInfo.isNearBoundary, false);
  assert.equal(safeInfo.isCriticalBoundary, false);

  // Within warning zone (<= 16 cells)
  noBots[0] = {
    ...noBots[0],
    segments: [
      { x: grid - 1 - OPEN_WORLD_BOUNDARY_WARNING_DISTANCE, y: 40 },
      { x: grid - 2 - OPEN_WORLD_BOUNDARY_WARNING_DISTANCE, y: 40 },
    ],
  };
  const warnInfo = getSnake3DBoundaryInfo({ ...state, snakes: noBots });
  assert.ok(warnInfo);
  assert.equal(warnInfo.isNearBoundary, true);
  assert.equal(warnInfo.isCriticalBoundary, false);
  assert.equal(warnInfo.nearestEdge, 'EAST');

  // Inside critical zone & touching east edge -> dies immediately even with shieldMs > 0
  noBots[0] = {
    ...noBots[0],
    direction: 'RIGHT',
    headYaw: directionToYaw('RIGHT'),
    shieldMs: 10_000,
    segments: [
      { x: grid - 1, y: 40 },
      { x: grid - 2, y: 40 },
      { x: grid - 3, y: 40 },
      { x: grid - 4, y: 40 },
    ],
    prevSegments: [
      { x: grid - 1, y: 40 },
      { x: grid - 2, y: 40 },
      { x: grid - 3, y: 40 },
      { x: grid - 4, y: 40 },
    ],
  };
  const critInfo = getSnake3DBoundaryInfo({ ...state, snakes: noBots });
  assert.ok(critInfo && critInfo.minEdgeDistance <= OPEN_WORLD_BOUNDARY_CRITICAL_DISTANCE);
  assert.equal(critInfo.isCriticalBoundary, true);

  state = { ...state, snakes: noBots };
  const hitEast = stepSnake3DState(state, 130, () => 0.4);
  assert.equal(hitEast.playerDied, true);
  assert.equal(hitEast.state.status, 'gameover');
  assert.equal(hitEast.state.deathReason, 'boundary');
  assert.equal(hitEast.state.snakes[0].alive, false);

  // Check reverse prevention & north boundary crash
  const safeStart = createInitialSnake3DState('Akhil', '#22C55E', () => 0.42, 40, { botCount: 0 });
  const ignoredReverse = enqueueSnake3DDirection(safeStart, 'LEFT');
  assert.equal(ignoredReverse.snakes[0].directionQueue.length, 0);

  const northCrashState = {
    ...safeStart,
    snakes: [
      {
        ...safeStart.snakes[0],
        direction: 'UP' as const,
        headYaw: directionToYaw('UP'),
        segments: [
          { x: 10, y: 0 },
          { x: 10, y: 1 },
          { x: 10, y: 2 },
          { x: 10, y: 3 },
        ],
      },
    ],
  };
  const hitNorth = stepSnake3DState(northCrashState, 130, () => 0.4);
  assert.equal(hitNorth.state.status, 'gameover');
  assert.equal(hitNorth.state.deathReason, 'boundary');
});

test('3D Snake moves strictly 1 grid block per step and executes 90-degree turn on very next step', () => {
  const stepMs = getSnake3DSpeedBaseMs('standard');
  let state = createInitialSnake3DState('GridTester', '#22C55E', () => 0.4, 80, {
    botCount: 0,
    speedPreset: 'standard',
  });
  const startHead = { ...state.snakes[0].segments[0] };

  // Enqueue 1 left turn relative to RIGHT ('UP')
  state = enqueueSnake3DRelativeCommand(state, 'TURN_LEFT');
  assert.deepEqual(state.snakes[0].directionQueue, ['UP']);

  const res = stepSnake3DState(state, stepMs, () => 0.4);
  const nextHead = res.state.snakes[0].segments[0];
  assert.equal(res.state.snakes[0].direction, 'UP');
  assert.equal(nextHead.x, startHead.x);
  assert.equal(nextHead.y, startHead.y - 1);
  assert.equal(Math.abs(nextHead.x - startHead.x) + Math.abs(nextHead.y - startHead.y), 1);
});

test('3D Snake Double Food powerup doubles fruit score and growth', () => {
  let state = createInitialSnake3DState('Akhil', '#22C55E', () => 0.42);
  const snakes = state.snakes.map((s) =>
    s.isBot ? { ...s, alive: false, respawnTimerMs: 99_000 } : s,
  );
  snakes[0] = {
    ...snakes[0],
    direction: 'RIGHT',
    headYaw: directionToYaw('RIGHT'),
    doubleFoodMs: 8_000,
    segments: [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
      { x: 7, y: 10 },
    ],
  };
  state = {
    ...state,
    snakes,
    fruits: [
      {
        id: 101,
        x: 11,
        z: 10,
        floatX: 11,
        floatZ: 10,
        kind: 'apple',
        pulledById: null,
      },
    ],
  };

  const res = stepSnake3DState(state, 160, () => 0.5);
  assert.equal(res.state.snakes[0].score, 2);
  assert.equal(res.state.snakes[0].pendingGrowth, 2);
});

test('3D Snake respects configured botCount (0..4), speedPreset timing, accentColor, and directional turns', () => {
  const solo = createInitialSnake3DState(
    'Solo',
    '#F97316',
    () => 0.35,
    SNAKE_3D_GRID_SIZE,
    {
      botCount: 0,
      speedPreset: 'fast',
      accentColor: '#FEF08A',
    },
  );
  assert.equal(solo.snakes.length, 1);
  assert.equal(solo.speedPreset, 'fast');
  assert.equal(solo.snakes[0].accentColor, '#FEF08A');

  const fastBaseMs = getSnake3DSpeedBaseMs('fast');
  const relaxedBaseMs = getSnake3DSpeedBaseMs('relaxed');
  assert.ok(fastBaseMs < getSnake3DSpeedBaseMs('standard'));
  assert.ok(relaxedBaseMs > getSnake3DSpeedBaseMs('standard'));

  const turned = enqueueSnake3DDirection(solo, 'UP');
  assert.equal(turned.snakes[0].directionQueue[0], 'UP');
  const afterFastStep = stepSnake3DState(turned, fastBaseMs + 2, () => 0.35);
  assert.equal(afterFastStep.state.snakes[0].direction, 'UP');
});

test('Head-relative forward/right/left vectors and steering commands match all 4 headings and wrapped yaws', () => {
  // Facing world NORTH (-Z, 'UP', yaw = PI)
  const northYaw = directionToYaw('UP');
  assert.ok(Math.abs(getHeadForwardVector(northYaw).z - -1) < 1e-6);
  assert.ok(Math.abs(getHeadRightVector(northYaw).x - 1) < 1e-6);
  assert.ok(Math.abs(getHeadLeftVector(northYaw).x - -1) < 1e-6);
  assert.equal(computeHeadRelativeDirection(northYaw, 'FORWARD'), 'UP');
  assert.equal(computeHeadRelativeDirection(northYaw, 'TURN_LEFT'), 'LEFT');
  assert.equal(computeHeadRelativeDirection(northYaw, 'TURN_RIGHT'), 'RIGHT');
  assert.equal(computeHeadRelativeDirection(northYaw, 'BACKWARD'), null);

  // Facing world EAST (+X, 'RIGHT', yaw = +PI/2)
  const eastYaw = directionToYaw('RIGHT');
  assert.equal(computeHeadRelativeDirection(eastYaw, 'FORWARD'), 'RIGHT');
  assert.equal(computeHeadRelativeDirection(eastYaw, 'TURN_LEFT'), 'UP');
  assert.equal(computeHeadRelativeDirection(eastYaw, 'TURN_RIGHT'), 'DOWN');
  assert.equal(computeHeadRelativeDirection(eastYaw, 'BACKWARD'), null);

  // Facing world SOUTH (+Z, 'DOWN', yaw = 0)
  const southYaw = directionToYaw('DOWN');
  assert.equal(computeHeadRelativeDirection(southYaw, 'FORWARD'), 'DOWN');
  assert.equal(computeHeadRelativeDirection(southYaw, 'TURN_LEFT'), 'RIGHT');
  assert.equal(computeHeadRelativeDirection(southYaw, 'TURN_RIGHT'), 'LEFT');
  assert.equal(computeHeadRelativeDirection(southYaw, 'BACKWARD'), null);

  // Facing world WEST (-X, 'LEFT', yaw = -PI/2)
  const westYaw = directionToYaw('LEFT');
  assert.equal(computeHeadRelativeDirection(westYaw, 'FORWARD'), 'LEFT');
  assert.equal(computeHeadRelativeDirection(westYaw, 'TURN_LEFT'), 'DOWN');
  assert.equal(computeHeadRelativeDirection(westYaw, 'TURN_RIGHT'), 'UP');
  assert.equal(computeHeadRelativeDirection(westYaw, 'BACKWARD'), null);

  // Wrapped full-circle yaws (e.g. +2*PI, -2*PI, +5*PI/2)
  assert.equal(
    computeHeadRelativeDirection(eastYaw + Math.PI * 4, 'TURN_LEFT'),
    'UP',
  );
  assert.equal(
    computeHeadRelativeDirection(westYaw - Math.PI * 2, 'TURN_RIGHT'),
    'UP',
  );
});

test('3D Snake head-relative keyboard steering: forward, left, right, disabled backward, U-shape path, and full 360 rotation', () => {
  const stepMs = getSnake3DSpeedBaseMs('standard') + 5;
  const makeSolo = () =>
    createInitialSnake3DState('Tester', '#22C55E', () => 0.4, SNAKE_3D_GRID_SIZE, {
      botCount: 0,
      speedPreset: 'standard',
    });

  // 1. Facing initial forward ('RIGHT') -> press LEFT turns toward head's left ('UP')
  let s1 = makeSolo();
  assert.equal(s1.snakes[0].direction, 'RIGHT');
  s1 = enqueueSnake3DRelativeCommand(s1, 'TURN_LEFT');
  s1 = stepSnake3DState(s1, stepMs, () => 0.4).state;
  assert.equal(s1.snakes[0].direction, 'UP');

  // Pressing FORWARD keeps moving along current head direction ('UP') without turning
  const forwardStays = enqueueSnake3DRelativeCommand(s1, 'FORWARD');
  assert.equal(forwardStays, s1);
  // Pressing BACKWARD is disabled and never turns left/right or reverses
  const backwardIgnored = enqueueSnake3DRelativeCommand(s1, 'BACKWARD');
  assert.equal(backwardIgnored, s1);

  // 2. Facing forward ('RIGHT') -> press RIGHT turns toward head's right ('DOWN')
  let s2 = makeSolo();
  s2 = enqueueSnake3DRelativeCommand(s2, 'TURN_RIGHT');
  s2 = stepSnake3DState(s2, stepMs, () => 0.4).state;
  assert.equal(s2.snakes[0].direction, 'DOWN');

  // 3. Snake facing its left ('UP') -> test LEFT ('LEFT') and RIGHT ('RIGHT')
  let s3Left = enqueueSnake3DRelativeCommand(s1, 'TURN_LEFT');
  s3Left = stepSnake3DState(s3Left, stepMs, () => 0.4).state;
  assert.equal(s3Left.snakes[0].direction, 'LEFT');

  let s3Right = enqueueSnake3DRelativeCommand(s1, 'TURN_RIGHT');
  s3Right = stepSnake3DState(s3Right, stepMs, () => 0.4).state;
  assert.equal(s3Right.snakes[0].direction, 'RIGHT');

  // 4. Snake facing its right ('DOWN') -> test LEFT ('RIGHT') and RIGHT ('LEFT')
  let s4Left = enqueueSnake3DRelativeCommand(s2, 'TURN_LEFT');
  s4Left = stepSnake3DState(s4Left, stepMs, () => 0.4).state;
  assert.equal(s4Left.snakes[0].direction, 'RIGHT');

  let s4Right = enqueueSnake3DRelativeCommand(s2, 'TURN_RIGHT');
  s4Right = stepSnake3DState(s4Right, stepMs, () => 0.4).state;
  assert.equal(s4Right.snakes[0].direction, 'LEFT');

  // 5. U-shaped body path: rapid 2-turn U-turn (RIGHT -> UP -> LEFT) while tail still points RIGHT,
  // proving steering ignores body/tail orientation and uses only current head yaw
  let uState = makeSolo();
  uState = enqueueSnake3DRelativeCommand(uState, 'TURN_LEFT');
  uState = enqueueSnake3DRelativeCommand(uState, 'TURN_LEFT');
  assert.deepEqual(uState.snakes[0].directionQueue, ['UP', 'LEFT']);
  uState = stepSnake3DState(uState, stepMs, () => 0.4).state;
  assert.equal(uState.snakes[0].direction, 'UP');
  uState = stepSnake3DState(uState, stepMs, () => 0.4).state;
  assert.equal(uState.snakes[0].direction, 'LEFT');
  // Now tail still runs horizontally opposite the head (U-shape); test all 4 relative commands:
  assert.equal(enqueueSnake3DRelativeCommand(uState, 'FORWARD'), uState);
  assert.equal(enqueueSnake3DRelativeCommand(uState, 'BACKWARD'), uState);
  const uLeft = stepSnake3DState(
    enqueueSnake3DRelativeCommand(uState, 'TURN_LEFT'),
    stepMs,
    () => 0.4,
  ).state;
  assert.equal(uLeft.snakes[0].direction, 'DOWN');
  const uRight = stepSnake3DState(
    enqueueSnake3DRelativeCommand(uState, 'TURN_RIGHT'),
    stepMs,
    () => 0.4,
  ).state;
  assert.equal(uRight.snakes[0].direction, 'UP');

  // 6. Full 360-degree rotation (4x TURN_LEFT, then 4x TURN_RIGHT with 2-cell sides to avoid self-collision)
  let fullSpin = makeSolo();
  const initialDir = fullSpin.snakes[0].direction; // 'RIGHT'
  for (let i = 0; i < 4; i++) {
    fullSpin = stepSnake3DState(fullSpin, stepMs, () => 0.4).state;
    fullSpin = enqueueSnake3DRelativeCommand(fullSpin, 'TURN_LEFT');
    fullSpin = stepSnake3DState(fullSpin, stepMs, () => 0.4).state;
  }
  assert.equal(fullSpin.status, 'playing');
  assert.equal(fullSpin.snakes[0].direction, initialDir);

  for (let i = 0; i < 4; i++) {
    fullSpin = stepSnake3DState(fullSpin, stepMs, () => 0.4).state;
    fullSpin = enqueueSnake3DRelativeCommand(fullSpin, 'TURN_RIGHT');
    fullSpin = stepSnake3DState(fullSpin, stepMs, () => 0.4).state;
  }
  assert.equal(fullSpin.status, 'playing');
  assert.equal(fullSpin.snakes[0].direction, initialDir);

  // Confirm controls still turn properly after 360s
  const postSpinLeft = stepSnake3DState(
    enqueueSnake3DRelativeCommand(fullSpin, 'TURN_LEFT'),
    stepMs,
    () => 0.4,
  ).state;
  assert.equal(postSpinLeft.snakes[0].direction, 'UP');
});

test('createInitialSnake3DState assigns unique matchIds per match and preserves matchId across steps', () => {
  const m1 = createInitialSnake3DState('Player1', '#22C55E', () => 0.2);
  const m2 = createInitialSnake3DState('Player1', '#22C55E', () => 0.2);
  assert.ok(m1.matchId.length > 0);
  assert.notEqual(m1.matchId, m2.matchId);
  const stepped = stepSnake3DState(m1, 80, () => 0.2).state;
  assert.equal(stepped.matchId, m1.matchId);
});

test('3D Snake cinematic intro freezes gameplay through wide_hold -> zooming -> active and smoothly transitions View 1 to View 2 camera', () => {
  let state = createInitialSnake3DState('CinTester', '#22C55E', () => 0.4, SNAKE_3D_GRID_SIZE, {
    botCount: 2,
    cinematicIntro: true,
  });
  assert.equal(state.introPhase, 'wide_hold');
  assert.equal(state.introElapsedMs, 0);
  assert.equal(state.elapsedMs, 0);
  const initialHead = { ...state.snakes[0].segments[0] };
  const initialBotHead = { ...state.snakes[1].segments[0] };

  // Input steering is safely gated during wide_hold and zooming
  const blockedInput = enqueueSnake3DRelativeCommand(state, 'TURN_LEFT');
  assert.equal(blockedInput.snakes[0].directionQueue.length, 0);

  // Stepping inside wide_hold keeps elapsedMs === 0 and all snakes stationary
  const midHold = stepSnake3DState(state, 500, () => 0.4);
  state = midHold.state;
  assert.equal(state.introPhase, 'wide_hold');
  assert.equal(state.elapsedMs, 0);
  assert.deepEqual(state.snakes[0].segments[0], initialHead);
  assert.deepEqual(state.snakes[1].segments[0], initialBotHead);

  // Crossing wide_hold enters zooming
  const enterZoom = stepSnake3DState(state, SNAKE_3D_INTRO_WIDE_HOLD_MS - 400, () => 0.4);
  state = enterZoom.state;
  assert.equal(state.introPhase, 'zooming');
  assert.equal(enterZoom.hudChanged, true);
  assert.equal(state.elapsedMs, 0);

  // Still frozen while zooming
  assert.equal(enqueueSnake3DRelativeCommand(state, 'TURN_RIGHT').snakes[0].directionQueue.length, 0);

  // Completing zoom activates live gameplay cleanly
  const enterActive = stepSnake3DState(state, SNAKE_3D_INTRO_ZOOM_MS, () => 0.4);
  state = enterActive.state;
  assert.equal(state.introPhase, 'active');
  assert.equal(enterActive.hudChanged, true);
  assert.equal(state.elapsedMs, 0);

  // Verify now steering & gameplay unlock
  state = enqueueSnake3DRelativeCommand(state, 'TURN_LEFT');
  assert.equal(state.snakes[0].directionQueue.length, 1);
  const firstActiveTick = stepSnake3DState(state, 200, () => 0.4);
  assert.equal(firstActiveTick.state.elapsedMs, 200);
  assert.equal(firstActiveTick.state.snakes[0].direction, 'UP');

  // Verify camera pose transitions smoothly from View 1 (elevated oblique 3/4) to View 2 (behind snake)
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);

  const yawRight = directionToYaw('RIGHT'); // fwd = (+1, 0), right = (0, +1)
  const view1 = computeSnake3DCameraPose({
    headWorldX: 0,
    headWorldZ: 0,
    camYaw: yawRight,
    introPhase: 'wide_hold',
    introElapsedMs: 0,
  });
  const midZoom = computeSnake3DCameraPose({
    headWorldX: 0,
    headWorldZ: 0,
    camYaw: yawRight,
    introPhase: 'zooming',
    introElapsedMs: SNAKE_3D_INTRO_WIDE_HOLD_MS + SNAKE_3D_INTRO_ZOOM_MS * 0.5,
  });
  const view2 = computeSnake3DCameraPose({
    headWorldX: 0,
    headWorldZ: 0,
    camYaw: yawRight,
    introPhase: 'active',
    introElapsedMs: SNAKE_3D_INTRO_WIDE_HOLD_MS + SNAKE_3D_INTRO_ZOOM_MS,
  });

  // View 1 sits high & obliquely offset to the side; View 2 settles directly behind (-fwd * 5.4, height 2.65)
  assert.ok(view1.posY > midZoom.posY && midZoom.posY > view2.posY);
  assert.ok(view1.posZ > midZoom.posZ && midZoom.posZ > view2.posZ);
  assert.equal(view1.fov, 44);
  assert.equal(view2.fov, 50);
  assert.ok(Math.abs(view2.posX - -5.4) < 1e-5);
  assert.ok(Math.abs(view2.posZ - 0) < 1e-5);
  assert.ok(Math.abs(view2.posY - 2.65) < 1e-5);
  assert.ok(Math.abs(view2.targetX - 6.5) < 1e-5);
});

test('3D Snake fixed-timestep movement stays frame-rate independent across 8ms/16.6ms/33.3ms/250ms spikes without multi-block jumps on turn', () => {
  const stepMs = getSnake3DSpeedBaseMs('standard');

  for (const frameDt of [8, 16.6, 33.3]) {
    let state = createInitialSnake3DState('FrameTester', '#22C55E', () => 0.4, 80, {
      botCount: 0,
      speedPreset: 'standard',
    });
    let prevHead = { ...state.snakes[0].segments[0] };
    state = enqueueSnake3DRelativeCommand(state, 'TURN_LEFT');

    let ticksObserved = 0;
    let totalMs = 0;
    while (totalMs < stepMs * 4.5) {
      state = stepSnake3DState(state, frameDt, () => 0.4).state;
      totalMs += frameDt;
      const curHead = state.snakes[0].segments[0];
      const manhattan = Math.abs(curHead.x - prevHead.x) + Math.abs(curHead.y - prevHead.y);
      assert.ok(
        manhattan === 0 || manhattan === 1,
        `Unexpected multi-block jump (${manhattan} cells) at frameDt=${frameDt}ms`,
      );
      if (manhattan === 1) {
        ticksObserved += 1;
        prevHead = { ...curHead };
      }
    }
    assert.equal(state.snakes[0].direction, 'UP');
    assert.equal(ticksObserved, 4);
  }

  // Frame spike (250ms): accumulator caps at stepMs * 2 so snake never teleports >2 ticks
  let spikeState = createInitialSnake3DState('SpikeTester', '#22C55E', () => 0.4, 80, {
    botCount: 0,
    speedPreset: 'standard',
  });
  const startHead = { ...spikeState.snakes[0].segments[0] };
  spikeState = enqueueSnake3DRelativeCommand(spikeState, 'TURN_RIGHT');
  spikeState = stepSnake3DState(spikeState, 400, () => 0.4).state;
  const afterSpikeHead = spikeState.snakes[0].segments[0];
  const distAfterSpike =
    Math.abs(afterSpikeHead.x - startHead.x) + Math.abs(afterSpikeHead.y - startHead.y);
  assert.ok(distAfterSpike <= 2, `Frame spike caused jump of ${distAfterSpike} cells`);
  assert.equal(spikeState.snakes[0].direction, 'DOWN');
});

test('buildSmoothSnake3DSpine produces curved corners, continuous spacing, and preserved endpoints across lengths 5..30', () => {
  for (const len of [5, 12, 30]) {
    // Build an L-shaped body turning right -> down
    const halfLen = Math.floor(len / 2);
    const segments = [];
    for (let i = 0; i < len; i++) {
      if (i <= halfLen) {
        segments.push({ x: 40, y: 40 - i });
      } else {
        segments.push({ x: 40 - (i - halfLen), y: 40 - halfLen });
      }
    }
    const prevSegments = segments.map((s) => ({ ...s }));
    const half = 40;
    const spine = buildSmoothSnake3DSpine(segments, prevSegments, half, 0.5, {
      nodesPerSegment: 2.4,
      cornerRadius: 0.46,
    });

    assert.ok(spine.length >= 4);
    // Endpoints match head and tail coordinates accurately
    assert.ok(Math.abs(spine[0].x - (segments[0].x - half + 0.5)) < 1e-4);
    assert.ok(Math.abs(spine[0].z - (segments[0].y - half + 0.5)) < 1e-4);
    const last = spine[spine.length - 1];
    const tail = segments[segments.length - 1];
    assert.ok(Math.abs(last.x - (tail.x - half + 0.5)) < 1e-4);
    assert.ok(Math.abs(last.z - (tail.y - half + 0.5)) < 1e-4);

    // Zero gaps between consecutive spine nodes and tangent unit vectors
    for (let i = 1; i < spine.length; i++) {
      const gap = Math.hypot(spine[i].x - spine[i - 1].x, spine[i].z - spine[i - 1].z);
      assert.ok(gap > 0 && gap < 1.15, `Spine gap out of range at len=${len}: ${gap}`);
      const tMag = Math.hypot(spine[i].tx, spine[i].tz);
      assert.ok(Math.abs(tMag - 1) < 1e-3);
    }

    // Corner rounding: verify nodes near the elbow curve inward (not pinned at sharp 90-deg corner vertex)
    const elbow = segments[halfLen];
    const elbowX = elbow.x - half + 0.5;
    const elbowZ = elbow.y - half + 0.5;
    const minElbowDist = Math.min(
      ...spine.map((n) => Math.hypot(n.x - elbowX, n.z - elbowZ)),
    );
    assert.ok(
      minElbowDist > 0.05 && minElbowDist < 0.45,
      `Expected beveled curve inside elbow (minDist=${minElbowDist})`,
    );
  }
});

test('3D Snake collision populates deathReason, killerName, and preserves segments for death animation', () => {
  const stepMs = getSnake3DSpeedBaseMs('standard');

  // Case 1: Bot body collision -> deathReason='collision', killerName='Bot ...', alive=false, segments kept
  const base = createInitialSnake3DState('Victim', '#22C55E', () => 0.4, 60, {
    botCount: 1,
    speedPreset: 'standard',
  });
  const player = {
    ...base.snakes[0],
    direction: 'RIGHT' as const,
    headYaw: directionToYaw('RIGHT'),
    shieldMs: 0,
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
  };
  const bot = {
    ...base.snakes[1],
    direction: 'DOWN' as const,
    headYaw: directionToYaw('DOWN'),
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
  const botCrash = stepSnake3DState({ ...base, snakes: [player, bot] }, stepMs, () => 0.4);
  assert.equal(botCrash.playerDied, true);
  assert.equal(botCrash.state.status, 'gameover');
  assert.equal(botCrash.state.deathReason, 'collision');
  assert.equal(botCrash.state.killerName, bot.name);
  assert.equal(botCrash.state.snakes[0].alive, false);
  assert.equal(botCrash.state.snakes[0].segments.length, 4);

  // Case 2: Self collision -> deathReason='self', killerName=null
  const solo = createInitialSnake3DState('SelfTester', '#22C55E', () => 0.4, 60, {
    botCount: 0,
    speedPreset: 'standard',
  });
  const coiled = {
    ...solo.snakes[0],
    direction: 'DOWN' as const,
    headYaw: directionToYaw('DOWN'),
    pendingGrowth: 1,
    shieldMs: 0,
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
  };
  const selfCrash = stepSnake3DState({ ...solo, snakes: [coiled] }, stepMs, () => 0.4);
  assert.equal(selfCrash.playerDied, true);
  assert.equal(selfCrash.state.deathReason, 'self');
  assert.equal(selfCrash.state.killerName, null);
  assert.equal(selfCrash.state.snakes[0].segments.length, 5);
});

test('3D camera smoothing scales smoothly to 75-80% speed and 3D death camera frames hero pose', () => {
  assert.ok(SNAKE_3D_CAMERA_SPEED_SCALE >= 0.75 && SNAKE_3D_CAMERA_SPEED_SCALE <= 0.8);
  const dt = 1 / 60;
  const full = computeSnake3DCameraSmoothingAlphas(dt, 1.0);
  const tuned = computeSnake3DCameraSmoothingAlphas(dt);

  assert.ok(tuned.posAlpha > 0 && tuned.posAlpha < full.posAlpha);
  assert.ok(tuned.yawAlpha > 0 && tuned.yawAlpha < full.yawAlpha);

  // Verify ratio of decay rate matches 77.5%
  const posRatio = -Math.log(1 - tuned.posAlpha) / -Math.log(1 - full.posAlpha);
  const yawRatio = -Math.log(1 - tuned.yawAlpha) / -Math.log(1 - full.yawAlpha);
  assert.ok(Math.abs(posRatio - SNAKE_3D_CAMERA_SPEED_SCALE) < 1e-6);
  assert.ok(Math.abs(yawRatio - SNAKE_3D_CAMERA_SPEED_SCALE) < 1e-6);

  const deathPoseA = computeSnake3DDeathCameraPose({
    headWorldX: 4,
    headWorldZ: -2,
    bodyCenterX: 2.5,
    bodyCenterZ: -2,
    bodyExtent: 3.5,
    headYaw: directionToYaw('RIGHT'),
    orbitAngleRad: 0,
  });
  const deathPoseB = computeSnake3DDeathCameraPose({
    headWorldX: 4,
    headWorldZ: -2,
    bodyCenterX: 2.5,
    bodyCenterZ: -2,
    bodyExtent: 3.5,
    headYaw: directionToYaw('RIGHT'),
    orbitAngleRad: 0.2,
  });
  assert.equal(deathPoseA.fov, 38);
  assert.ok(Number.isFinite(deathPoseA.posX) && Number.isFinite(deathPoseA.posY));
  assert.ok(deathPoseA.posY > 1.8 && deathPoseA.posY < 4.5);
  assert.notEqual(deathPoseA.posX, deathPoseB.posX);
});




