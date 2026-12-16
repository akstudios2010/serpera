import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createLimitedTimeMatch,
  enqueueLimitedTimeDirection,
  stepLimitedTimeMatch,
} from './limitedTimeEngine';

const TEST_CONFIG = {
  skinId: 'cobalt-classic',
  backgroundId: 'dotted-dark' as const,
  effectId: 'auto' as const,
  musicTrackId: 'arcade-retro' as const,
  musicEnabled: true,
  sfxEnabled: true,
  timeLimitSeconds: 10,
  foodGoal: 3,
};

test('Limited Time wins immediately upon reaching food goal before timeout', () => {
  let state = createLimitedTimeMatch(24, 24, TEST_CONFIG);
  assert.equal(state.remainingMs, 10_000);
  assert.equal(state.foodCollected, 0);

  // Place food right ahead of snake head on each tick
  for (let i = 0; i < 3; i++) {
    const head = state.snake.segments[0];
    state = {
      ...state,
      snake: {
        ...state.snake,
        food: { x: (head.x + 1) % 24, y: head.y },
        foods: [
          {
            id: i + 1,
            x: (head.x + 1) % 24,
            y: head.y,
            floatX: (head.x + 1) % 24,
            floatY: head.y,
            foodKind: 'apple',
            pulledByMagnet: false,
          },
        ],
      },
    };
    const res = stepLimitedTimeMatch(state, 140, 'standard', () => 0.5);
    state = res.state;
  }

  assert.equal(state.foodCollected, 3);
  assert.equal(state.status, 'won');
});

test('Limited Time times out when remainingMs hits zero before reaching food goal', () => {
  let state = createLimitedTimeMatch(24, 24, {
    ...TEST_CONFIG,
    timeLimitSeconds: 5,
    foodGoal: 10,
  });

  // Step 5 seconds without collecting 10 foods (keep food out of path)
  for (let i = 0; i < 50; i++) {
    state = {
      ...state,
      snake: {
        ...state.snake,
        food: { x: 0, y: 0 },
        foods: [
          {
            id: 99,
            x: 0,
            y: 0,
            floatX: 0,
            floatY: 0,
            foodKind: 'banana',
            pulledByMagnet: false,
          },
        ],
      },
    };
    state = stepLimitedTimeMatch(state, 100, 'standard', () => 0.5).state;
    if (state.status !== 'playing') break;
  }

  assert.equal(state.remainingMs, 0);
  assert.equal(state.status, 'timeout');
});

test('Limited Time triggers collision death when running into own body', () => {
  let state = createLimitedTimeMatch(24, 24, TEST_CONFIG);
  state = {
    ...state,
    snake: {
      ...state.snake,
      direction: 'RIGHT',
      segments: [
        { x: 10, y: 10 },
        { x: 11, y: 10 },
        { x: 11, y: 11 },
        { x: 10, y: 11 },
        { x: 9, y: 11 },
      ],
      prevSegments: [
        { x: 10, y: 10 },
        { x: 11, y: 10 },
        { x: 11, y: 11 },
        { x: 10, y: 11 },
        { x: 9, y: 11 },
      ],
    },
  };
  state = enqueueLimitedTimeDirection(state, 'DOWN');
  // Next head moves to (10, 11) which is occupied by segment index 3
  const res = stepLimitedTimeMatch(state, 140, 'standard', () => 0.5);
  assert.equal(res.state.status, 'died');
  assert.equal(res.state.snake.alive, false);
});
