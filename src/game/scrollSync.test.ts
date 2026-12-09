import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTargetScrollTop } from './scrollSync';

test('computeTargetScrollTop scrolls down cleanly when target is below viewport bottom', () => {
  const nextTop = computeTargetScrollTop(
    {
      scrollTop: 5,
      scrollHeight: 1400,
      clientHeight: 500,
      containerTop: 100,
      containerBottom: 600,
      targetTop: 950,
      targetBottom: 992,
    },
    { margin: 12 },
  );
  // Needs bottom (992) <= 600 - 12 (588) => delta = 404 => 5 + 404 = 409
  assert.equal(nextTop, 409);
});

test('computeTargetScrollTop scrolls back up cleanly when target is above viewport top', () => {
  const nextTop = computeTargetScrollTop(
    {
      scrollTop: 450,
      scrollHeight: 1400,
      clientHeight: 500,
      containerTop: 100,
      containerBottom: 600,
      targetTop: 60,
      targetBottom: 100,
    },
    { margin: 12 },
  );
  // Needs top (60) >= 100 + 12 (112) => delta = -52 => 450 - 52 = 398
  assert.equal(nextTop, 398);
});

test('computeTargetScrollTop preserves scrollTop when target is already comfortably inside viewport', () => {
  const nextTop = computeTargetScrollTop(
    {
      scrollTop: 220,
      scrollHeight: 1400,
      clientHeight: 500,
      containerTop: 100,
      containerBottom: 600,
      targetTop: 240,
      targetBottom: 290,
    },
    { margin: 12 },
  );
  assert.equal(nextTop, 220);
});

test('computeTargetScrollTop clamps to 0 and maxScrollTop bounds', () => {
  assert.equal(
    computeTargetScrollTop({
      scrollTop: 20,
      scrollHeight: 1400,
      clientHeight: 500,
      containerTop: 100,
      containerBottom: 600,
      targetTop: 10,
      targetBottom: 50,
    }),
    0,
  );

  assert.equal(
    computeTargetScrollTop({
      scrollTop: 800,
      scrollHeight: 1400,
      clientHeight: 500,
      containerTop: 100,
      containerBottom: 600,
      targetTop: 820,
      targetBottom: 870,
    }),
    900,
  );
});
