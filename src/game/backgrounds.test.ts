import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BACKGROUND_THEMES,
  DEFAULT_BACKGROUND_ID,
  getBackgroundById,
  isValidBackgroundId,
} from './backgrounds';

test('BACKGROUND_THEMES provides 10 unique readable themes with dotted-dark default', () => {
  assert.equal(BACKGROUND_THEMES.length, 10);
  assert.equal(DEFAULT_BACKGROUND_ID, 'dotted-dark');
  const ids = new Set(BACKGROUND_THEMES.map((t) => t.id));
  const names = new Set(BACKGROUND_THEMES.map((t) => t.name));
  assert.equal(ids.size, 10);
  assert.equal(names.size, 10);
});

test('getBackgroundById resolves valid theme and falls back safely', () => {
  assert.equal(getBackgroundById('cyber-grid').name, 'Cyber Grid');
  assert.equal(getBackgroundById('ocean-depth').name, 'Ocean Depth');
  assert.equal(getBackgroundById('non-existent').id, DEFAULT_BACKGROUND_ID);
  assert.equal(isValidBackgroundId('aurora'), true);
  assert.equal(isValidBackgroundId('unknown'), false);
});
