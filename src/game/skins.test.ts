import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignDistinctBotSkins,
  DEFAULT_SKIN_ID,
  getSkinById,
  SNAKE_SKINS,
} from './skins';

test('SNAKE_SKINS provides 83 unique skins with distinct ids, names, and varied patterns', () => {
  assert.equal(SNAKE_SKINS.length, 83);

  const ids = new Set(SNAKE_SKINS.map((s) => s.id));
  const names = new Set(SNAKE_SKINS.map((s) => s.name));
  const patterns = new Set(SNAKE_SKINS.map((s) => s.patternType));
  const heads = new Set(SNAKE_SKINS.map((s) => s.headStyle));
  const tails = new Set(SNAKE_SKINS.map((s) => s.tailStyle));

  assert.equal(ids.size, 83);
  assert.equal(names.size, 83);
  assert.ok(patterns.size >= 12, `Expected rich pattern variety, got ${patterns.size}`);
  assert.ok(heads.size >= 6, `Expected varied head styles, got ${heads.size}`);
  assert.ok(tails.size >= 4, `Expected varied tail styles, got ${tails.size}`);

  const hexRe = /^#[0-9A-Fa-f]{6}$/;
  for (const skin of SNAKE_SKINS) {
    assert.match(skin.primaryColor, hexRe);
    assert.match(skin.secondaryColor, hexRe);
    assert.match(skin.accentColor, hexRe);
    assert.match(skin.outlineColor, hexRe);
    assert.ok(skin.styleTag.trim().length > 0);
  }
});

test('getSkinById resolves exact match and falls back to default skin', () => {
  const def = getSkinById();
  assert.equal(def.id, DEFAULT_SKIN_ID);

  const fallback = getSkinById('non-existent-skin-id');
  assert.equal(fallback.id, DEFAULT_SKIN_ID);

  const crimson = getSkinById('crimson-viper');
  assert.equal(crimson.id, 'crimson-viper');
  assert.equal(crimson.name, 'Crimson Viper');
});

test('assignDistinctBotSkins guarantees unique skins across player and all bots', () => {
  for (const playerSkin of [DEFAULT_SKIN_ID, 'crimson-viper', 'prism-spectrum']) {
    const botSkins = assignDistinctBotSkins(playerSkin, 3, () => 0.42);
    assert.equal(botSkins.length, 3);

    const allIds = new Set([playerSkin, ...botSkins.map((s) => s.id)]);
    assert.equal(allIds.size, 4, 'Player and 3 bots must all have distinct skin IDs');

    const botColors = new Set(botSkins.map((s) => s.primaryColor));
    assert.equal(botColors.size, 3, 'All 3 bots should have distinct primary colors');
    assert.equal(
      botColors.has(getSkinById(playerSkin).primaryColor),
      false,
      'Bots should avoid sharing primary color with player',
    );
  }
});
