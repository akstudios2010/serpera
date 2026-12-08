import test from 'node:test';
import assert from 'node:assert/strict';
import { SNAKE_SKINS } from './skins';
import {
  DEFAULT_SETTINGS,
  DEFAULT_SFX_TOGGLES,
  DEFAULT_VFX_SETTINGS,
  sanitizeSettings,
} from './storage';

test('sanitizeSettings migrates legacy partial settings cleanly', () => {
  const realSkinId = SNAKE_SKINS[1].id;
  const migrated = sanitizeSettings({
    soundEnabled: false,
    sfxVolume: 0.4,
    selectedSkinId: realSkinId,
    speedPreset: 'fast',
  });

  assert.equal(migrated.soundEnabled, false);
  assert.equal(migrated.sfxVolume, 0.4);
  assert.equal(migrated.selectedSkinId, realSkinId);
  assert.equal(migrated.speedPreset, 'fast');
  assert.equal(migrated.selectedBackgroundId, DEFAULT_SETTINGS.selectedBackgroundId);
  assert.equal(migrated.selectedMusicTrackId, DEFAULT_SETTINGS.selectedMusicTrackId);
  assert.deepEqual(migrated.sfxToggles, DEFAULT_SFX_TOGGLES);
  assert.deepEqual(migrated.vfx, DEFAULT_VFX_SETTINGS);
});

test('sanitizeSettings clamps volumes/intensity and rejects invalid IDs', () => {
  const cleaned = sanitizeSettings({
    sfxVolume: 5,
    musicVolume: -1,
    selectedSkinId: 'bogus-skin',
    selectedBackgroundId: 'bogus-bg' as never,
    selectedMusicTrackId: 'bogus-track' as never,
    sfxToggles: {
      eat: false,
      collision: true,
      gameover: false,
      click: true,
      start: false,
      score: true,
    },
    vfx: {
      ...DEFAULT_VFX_SETTINGS,
      intensity: 99,
      screenShake: false,
      snakeTrail: false,
    },
  });

  assert.equal(cleaned.sfxVolume, 1);
  assert.equal(cleaned.musicVolume, 0);
  assert.equal(cleaned.selectedSkinId, DEFAULT_SETTINGS.selectedSkinId);
  assert.equal(cleaned.selectedBackgroundId, DEFAULT_SETTINGS.selectedBackgroundId);
  assert.equal(cleaned.selectedMusicTrackId, DEFAULT_SETTINGS.selectedMusicTrackId);
  assert.equal(cleaned.sfxToggles.eat, false);
  assert.equal(cleaned.sfxToggles.gameover, false);
  assert.equal(cleaned.sfxToggles.start, false);
  assert.equal(cleaned.vfx.intensity, 1);
  assert.equal(cleaned.vfx.screenShake, false);
  assert.equal(cleaned.vfx.snakeTrail, false);
});
