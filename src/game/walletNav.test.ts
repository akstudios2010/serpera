import assert from 'node:assert/strict';
import test from 'node:test';
import { BACKGROUND_THEMES } from './backgrounds';
import { createDefaultSaveData, purchaseShopItem } from './economy';
import { MUSIC_TRACKS } from './musicTracks';
import { PARTICLE_VARIATIONS } from './particles';
import {
  buildInterpolatedSnakePoints,
  computeSmoothHeadAngle,
} from './renderer';
import { SNAKE_SKINS } from './skins';
import {
  cycleParticleStyleSetting,
  filterWalletSkins,
  getWalletBackgroundsCatalog,
  getWalletEffectsRowDescriptor,
  getWalletMusicCatalog,
  getWalletSkinsCatalog,
  getWalletSoundPacksCatalog,
  stepSectionedWalletGrid,
  stepWalletGridPosition,
  stepWalletTab,
  stepWalletVerticalList,
  WALLET_EFFECTS_TOTAL_ROWS,
  WALLET_MUSIC_TOTAL_ROWS,
  WALLET_SECTIONS,
} from './walletNav';

test('Creative Wallet strictly exposes 5 distinct sections and wraps tab navigation cleanly', () => {
  assert.deepEqual(
    WALLET_SECTIONS.map((s) => s.id),
    ['skins', 'backgrounds', 'effects', 'musics', 'money'],
  );

  assert.equal(stepWalletTab('skins', 1), 'backgrounds');
  assert.equal(stepWalletTab('money', 1), 'skins');
  assert.equal(stepWalletTab('skins', -1), 'money');
  assert.equal(stepWalletTab('musics', -1), 'effects');
});

test('Wallet catalogs separate unlocked/equipped items first and list all skins, backgrounds, music, and sound packs', () => {
  let save = createDefaultSaveData();
  save.walletBalance = 5000;

  const boughtSkin = purchaseShopItem(save, 'skins', 'solar-emperor');
  assert.equal(boughtSkin.ok, true);
  save = boughtSkin.save;

  const skins = getWalletSkinsCatalog(save);
  assert.equal(skins.length, SNAKE_SKINS.length);
  assert.equal(skins[0].equipped, true);
  const firstLockedIdx = skins.findIndex((s) => !s.unlocked);
  assert.ok(firstLockedIdx > 0);
  // Every skin before firstLockedIdx is unlocked; every skin from firstLockedIdx onward is locked
  assert.equal(
    skins.slice(0, firstLockedIdx).every((s) => s.unlocked),
    true,
  );
  assert.equal(
    skins.slice(firstLockedIdx).every((s) => !s.unlocked),
    true,
  );
  const magEntry = skins.find((s) => s.id === 'infinite-magnet-snake');
  assert.equal(magEntry?.unlocked, true);
  assert.equal(magEntry?.price, 0);
  assert.ok(magEntry?.exclusiveAbility);
  const solarEntry = skins.find((s) => s.id === 'solar-emperor');
  assert.equal(solarEntry?.unlocked, true);

  const bgs = getWalletBackgroundsCatalog(save);
  assert.equal(bgs.length, BACKGROUND_THEMES.length);
  assert.equal(bgs[0].equipped, true);

  const music = getWalletMusicCatalog(save);
  assert.equal(music.length, MUSIC_TRACKS.length);
  assert.equal(music[0].equipped, true);

  const packs = getWalletSoundPacksCatalog(save);
  assert.equal(packs.length, 4);
  assert.equal(packs[0].equipped, true);
});

test('Wallet 2D grid and vertical list keyboard reducers transition between tabs, content, and footer cleanly', () => {
  // Grid 3 columns across 8 items
  assert.deepEqual(stepWalletGridPosition(0, 8, 3, 'right'), {
    zone: 'content',
    index: 1,
  });
  assert.deepEqual(stepWalletGridPosition(0, 8, 3, 'left'), {
    zone: 'content',
    index: 7,
  });
  assert.deepEqual(stepWalletGridPosition(1, 8, 3, 'down'), {
    zone: 'content',
    index: 4,
  });
  assert.deepEqual(stepWalletGridPosition(1, 8, 3, 'up'), {
    zone: 'tabs',
    index: 1,
  });
  assert.deepEqual(stepWalletGridPosition(6, 8, 3, 'down'), {
    zone: 'footer',
    index: 6,
  });

  // Vertical list for Effects & Musics
  assert.equal(WALLET_EFFECTS_TOTAL_ROWS, 42);
  assert.equal(WALLET_MUSIC_TOTAL_ROWS, 2 + MUSIC_TRACKS.length);
  assert.deepEqual(stepWalletVerticalList(0, WALLET_EFFECTS_TOTAL_ROWS, 'up'), {
    zone: 'tabs',
    row: 0,
  });
  assert.deepEqual(
    stepWalletVerticalList(
      WALLET_EFFECTS_TOTAL_ROWS - 1,
      WALLET_EFFECTS_TOTAL_ROWS,
      'down',
    ),
    {
      zone: 'footer',
      row: WALLET_EFFECTS_TOTAL_ROWS - 1,
    },
  );
  assert.equal(getWalletEffectsRowDescriptor(0)?.kind, 'vfx-intensity');
  assert.equal(getWalletEffectsRowDescriptor(1)?.kind, 'particle-style');
  assert.equal(
    getWalletEffectsRowDescriptor(WALLET_EFFECTS_TOTAL_ROWS - 1)?.kind,
    'sound-effect',
  );
});

test('cycleParticleStyleSetting steps through auto and all 15 particle variations', () => {
  let cur = cycleParticleStyleSetting('auto', 1);
  assert.equal(cur, PARTICLE_VARIATIONS[0]);
  cur = cycleParticleStyleSetting('auto', -1);
  assert.equal(cur, PARTICLE_VARIATIONS[PARTICLE_VARIATIONS.length - 1]);
  cur = cycleParticleStyleSetting(cur, 1);
  assert.equal(cur, 'auto');
});

test('buildInterpolatedSnakePoints preserves 90-degree turn and rapid double-turn corners without diagonal cutting', () => {
  const cellSize = 20;
  // Snake turning RIGHT -> DOWN at corner (10, 5)
  const prev = [
    { x: 10, y: 5 },
    { x: 9, y: 5 },
    { x: 8, y: 5 },
  ];
  const curr = [
    { x: 10, y: 6 },
    { x: 10, y: 5 },
    { x: 9, y: 5 },
  ];

  const pts = buildInterpolatedSnakePoints(curr, prev, 30, 20, cellSize, 0.5);
  // Corner (10, 5) center is (210, 110) and must be inserted between head (210, 120) and body (200, 110)
  assert.equal(pts.length, 4);
  assert.deepEqual(pts[0], { x: 210, y: 120 });
  assert.deepEqual(pts[1], { x: 210, y: 110 });
  assert.deepEqual(pts[2], { x: 200, y: 110 });

  // Rapid multi-turn: DOWN -> LEFT on the very next tick preserves both corners (10,6) & (10,5)
  const prev2 = [
    { x: 10, y: 6 },
    { x: 10, y: 5 },
    { x: 9, y: 5 },
  ];
  const curr2 = [
    { x: 9, y: 6 },
    { x: 10, y: 6 },
    { x: 10, y: 5 },
  ];
  const pts2 = buildInterpolatedSnakePoints(curr2, prev2, 30, 20, cellSize, 0.5);
  assert.equal(pts2.length, 5);
  assert.deepEqual(pts2[1], { x: 210, y: 130 });
  assert.deepEqual(pts2[3], { x: 210, y: 110 });
});

test('computeSmoothHeadAngle eases turns smoothly instead of wobbling diagonally at 45 degrees', () => {
  const prev = [
    { x: 10, y: 5 },
    { x: 9, y: 5 },
    { x: 8, y: 5 },
  ];
  // Facing RIGHT (0) previously, now turning DOWN (PI/2)
  const startAngle = computeSmoothHeadAngle('DOWN', prev, 30, 20, 0);
  const midAngle = computeSmoothHeadAngle('DOWN', prev, 30, 20, 0.225);
  const settledAngle = computeSmoothHeadAngle('DOWN', prev, 30, 20, 0.5);

  assert.ok(Math.abs(startAngle - 0) < 1e-6);
  assert.ok(midAngle > 0 && midAngle < Math.PI / 2);
  // Ease-out finishes faster than linear diagonal interpolation, settling cleanly before mid-tick
  assert.ok(Math.abs(settledAngle - Math.PI / 2) < 1e-6);

  // Facing RIGHT with ArrowLeft/UP queued mid-tick (>0.35) pre-banks cleanly toward queued direction
  const bankedUp = computeSmoothHeadAngle('RIGHT', prev, 30, 20, 0.85, 'UP');
  assert.ok(bankedUp < 0 && bankedUp > -Math.PI / 4);
});

test('filterWalletSkins and stepSectionedWalletGrid step monotonically through Unlocked -> Locked rows without jumping back to top', () => {
  const save = createDefaultSaveData();
  const skins = getWalletSkinsCatalog(save);

  const unlockedOnly = filterWalletSkins(skins, 'unlocked');
  assert.ok(unlockedOnly.length >= 1);
  assert.equal(unlockedOnly.every(({ entry }) => entry.unlocked), true);

  const legendaryOnly = filterWalletSkins(skins, 'legendary');
  assert.ok(legendaryOnly.length >= 3);
  assert.equal(
    legendaryOnly.every(({ entry }) => entry.category === 'legendary'),
    true,
  );

  // Partitioned layout: Unlocked = [0, 1, 2, 3] (2 rows of 3 cols), Locked = [4, 5, 6, 7]
  const sections = [
    [0, 1, 2, 3],
    [4, 5, 6, 7],
  ];
  assert.deepEqual(stepSectionedWalletGrid(0, sections, 3, 'down'), {
    zone: 'content',
    index: 3,
  });
  // From lone trailing card 3 in Unlocked, pressing down moves to start of Locked (4), never skipping rows or wrapping to top
  assert.deepEqual(stepSectionedWalletGrid(3, sections, 3, 'down'), {
    zone: 'content',
    index: 4,
  });
  assert.deepEqual(stepSectionedWalletGrid(5, sections, 3, 'down'), {
    zone: 'content',
    index: 7,
  });
  assert.deepEqual(stepSectionedWalletGrid(7, sections, 3, 'down'), {
    zone: 'footer',
    index: 7,
  });
  assert.deepEqual(stepSectionedWalletGrid(0, sections, 3, 'left'), {
    zone: 'content',
    index: 0,
  });
  assert.deepEqual(stepSectionedWalletGrid(7, sections, 3, 'right'), {
    zone: 'content',
    index: 7,
  });
});

