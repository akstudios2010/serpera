import test from 'node:test';
import assert from 'node:assert/strict';
import { MULTIPLAYER_OPTIONS, MAIN_MENU_OPTIONS } from '../components/MenuScreens';
import { PLAYZONE_CARDS } from '../components/PlayzoneScreen';
import {
  buildOwnedEffectOptions,
  commitCustomNumberDraft,
  getModeEffectLabel,
  getModeSetupRowLayout,
  LIMITED_FOOD_GOAL_PRESETS,
  LIMITED_TIME_PRESETS,
  OPEN_WORLD_BOT_PRESETS,
  parseCustomNumberInput,
  SNAKE_3D_BOT_PRESETS,
  SNAKE_3D_SPEED_PRESETS,
  stepPresetValue,
  stepWrappedRow,
} from './modeSetupNav';
import { STARTER_VISUAL_EFFECT_IDS } from './shopCatalog';

test('Levels button is removed from Main Menu, Playzone, and Multiplayer menus', () => {
  assert.equal(
    MAIN_MENU_OPTIONS.some((opt) => (opt.id as string) === 'levels'),
    false,
  );
  assert.equal(PLAYZONE_CARDS.length, 5);
  assert.equal(
    PLAYZONE_CARDS.some((card) => (card.id as string) === 'levels'),
    false,
  );
  assert.deepEqual(
    PLAYZONE_CARDS.map((card) => card.id),
    ['multiplayer', 'botsetup', 'openworld', 'limited', '3d'],
  );
  assert.deepEqual(
    MULTIPLAYER_OPTIONS.map((opt) => opt.id),
    ['create', 'join', 'back'],
  );
});

test('Mode setup row layouts expose expected rows for limited, openworld, and 3d modes', () => {
  const limited = getModeSetupRowLayout('limited');
  assert.equal(limited.skinRow, 0);
  assert.equal(limited.backgroundRow, 1);
  assert.equal(limited.effectRow, 2);
  assert.equal(limited.musicTrackRow, 3);
  assert.equal(limited.musicToggleRow, 4);
  assert.equal(limited.sfxToggleRow, 5);
  assert.equal(limited.timeLimitRow, 6);
  assert.equal(limited.foodGoalRow, 7);
  assert.equal(limited.actionsRow, 8);
  assert.equal(limited.totalRows, 9);

  const openWorld = getModeSetupRowLayout('openworld');
  assert.equal(openWorld.effectRow, 2);
  assert.equal(openWorld.openWorldBotsRow, 6);
  assert.equal(openWorld.actionsRow, 7);
  assert.equal(openWorld.totalRows, 8);

  const d3 = getModeSetupRowLayout('3d');
  assert.equal(d3.effectRow, 2);
  assert.equal(d3.snake3dBotsRow, 6);
  assert.equal(d3.snake3dSpeedRow, 7);
  assert.equal(d3.actionsRow, 8);
  assert.equal(d3.totalRows, 9);
});

test('buildOwnedEffectOptions returns Auto Mix plus owned visual effects only', () => {
  const starterOnly = buildOwnedEffectOptions(undefined);
  assert.equal(starterOnly[0].id, 'auto');
  assert.deepEqual(
    starterOnly.slice(1).map((o) => o.id),
    [...STARTER_VISUAL_EFFECT_IDS],
  );

  const customOwned = buildOwnedEffectOptions(['sparkle', 'burst', 'confetti']);
  assert.deepEqual(
    customOwned.map((o) => o.id),
    ['auto', 'sparkle', 'burst', 'confetti'],
  );
  assert.equal(getModeEffectLabel('auto'), 'Auto Mix');
  assert.equal(getModeEffectLabel('confetti'), 'Arcade Confetti');
});

test('stepWrappedRow and stepPresetValue cycle presets cleanly across boundaries', () => {
  assert.equal(stepWrappedRow(0, -1, 9), 8);
  assert.equal(stepWrappedRow(8, 1, 9), 0);
  assert.equal(stepWrappedRow(3, 1, 9), 4);

  assert.equal(stepPresetValue(LIMITED_TIME_PRESETS, 10, -1), 120);
  assert.equal(stepPresetValue(LIMITED_TIME_PRESETS, 120, 1), 10);
  assert.equal(stepPresetValue(LIMITED_TIME_PRESETS, 45, 1), 60);
  assert.equal(stepPresetValue(LIMITED_FOOD_GOAL_PRESETS, 15, 1), 20);
  assert.equal(stepPresetValue(OPEN_WORLD_BOT_PRESETS, 100, 1), 10);
  assert.equal(stepPresetValue(SNAKE_3D_BOT_PRESETS, 0, -1), 4);
  assert.equal(stepPresetValue(SNAKE_3D_SPEED_PRESETS, 'standard', 1), 'fast');
  assert.equal(stepPresetValue(SNAKE_3D_SPEED_PRESETS, 'relaxed', -1), 'fast');
});

test('parseCustomNumberInput and commitCustomNumberDraft allow typing multi-digit custom bounds cleanly', () => {
  // Out-of-range intermediate digit '1' while typing '15' (min=5, max=600) must not force immediate clamping
  assert.equal(parseCustomNumberInput('', 5, 600), null);
  assert.equal(parseCustomNumberInput('1', 5, 600), null);
  assert.equal(parseCustomNumberInput('15', 5, 600), 15);
  assert.equal(parseCustomNumberInput('601', 5, 600), null);
  assert.equal(parseCustomNumberInput('abc', 5, 600), null);

  // On blur/commit, empty/NaN falls back safely and out-of-range values clamp
  assert.equal(commitCustomNumberDraft('', 60, 5, 600), 60);
  assert.equal(commitCustomNumberDraft('1', 60, 5, 600), 5);
  assert.equal(commitCustomNumberDraft('999', 60, 5, 600), 600);
  assert.equal(commitCustomNumberDraft('25', 15, 1, 200), 25);
});
