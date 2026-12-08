import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getNaturalFoodSpec,
  NATURAL_FOOD_CATALOG,
  pickBalancedFoodType,
} from './foods';
import {
  createParticlePool,
  PARTICLE_VARIATIONS,
  spawnEatBurst,
} from './particles';

test('Natural Food Catalog contains 20 distinct varieties with balanced non-repeating selection', () => {
  assert.equal(NATURAL_FOOD_CATALOG.length, 20);
  const ids = new Set(NATURAL_FOOD_CATALOG.map((f) => f.id));
  assert.equal(ids.size, 20);

  let lastId = NATURAL_FOOD_CATALOG[0].id;
  for (let i = 0; i < 60; i++) {
    const next = pickBalancedFoodType([lastId], () => ((i * 37) % 100) / 100);
    assert.notEqual(next.id, lastId, 'Balanced food rotation should avoid immediate repeat');
    assert.equal(getNaturalFoodSpec(next.id).id, next.id);
    lastId = next.id;
  }
});

test('Eat Particle System exposes 15 distinct variations and rotates without consecutive repeats', () => {
  assert.equal(PARTICLE_VARIATIONS.length, 15);
  assert.equal(new Set(PARTICLE_VARIATIONS).size, 15);

  const pool = createParticlePool(96);
  let prevStyle = '';
  const seenStyles = new Set<string>();
  for (let i = 0; i < 30; i++) {
    const style = spawnEatBurst(
      pool,
      10,
      10,
      8,
      () => ((i * 19 + 7) % 97) / 97,
      undefined,
      NATURAL_FOOD_CATALOG[i % NATURAL_FOOD_CATALOG.length].id,
    );
    assert.notEqual(style, prevStyle);
    seenStyles.add(style);
    prevStyle = style;
  }
  assert.ok(seenStyles.size >= 8, 'Burst rotation covers broad variety across pickups');
});
