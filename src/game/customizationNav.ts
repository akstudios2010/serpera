import { MUSIC_TRACKS } from './musicTracks';
import { SOUND_EFFECTS } from './soundEffects';
import type { CustomizationCategory, SfxToggles, VisualEffectsSettings } from './types';

export type CustomizationScreenMode = 'hub' | 'subpage';

export type CustomizationHubItemId = CustomizationCategory | 'back';

export interface CustomizationHubItem {
  id: CustomizationHubItemId;
  label: string;
  description: string;
}

export const CUSTOMIZATION_HUB_ITEMS: CustomizationHubItem[] = [
  {
    id: 'skins',
    label: 'Skins',
    description: '80 visual patterns & styles',
  },
  {
    id: 'backgrounds',
    label: 'Backgrounds',
    description: '24 arena themes & live preview',
  },
  {
    id: 'music',
    label: 'Music',
    description: '30 arcade soundtrack tracks',
  },
  {
    id: 'effects',
    label: 'Effects',
    description: '20 sound effects & visual FX',
  },
  {
    id: 'back',
    label: 'Back',
    description: 'Return to previous menu',
  },
];

export const SFX_ORDER: (keyof SfxToggles)[] = [
  'eat',
  'collision',
  'gameover',
  'click',
  'start',
  'score',
];

export const VFX_ORDER: Exclude<
  keyof VisualEffectsSettings,
  'intensity' | 'eatParticleStyle'
>[] = [
  'collisionImpact',
  'screenShake',
  'deathAnimation',
  'foodGlow',
  'snakeTrail',
  'eatParticles',
  'gameOverAnimation',
  'smoothMovement',
];

/**
 * Row layout per customization subpage:
 * - skins:
 *   0: Skin Category Tabs (Normal | Epic | Premium)
 *   1: Skin Carousel (←/→ step skin within active category, Enter equips / purchases)
 *   2: Action Footer (col 0 = Equip/Unlock, col 1 = Back)
 * - backgrounds:
 *   0: Live Preview Button
 *   1: Background Carousel
 *   2: Action Footer (col 0 = Select/Buy, col 1 = Back)
 * - music:
 *   0: Music Master Toggle
 *   1: Music Volume Slider
 *   2..11: MUSIC_TRACKS[0..9] (col 0 = Preview/Stop, col 1 = Select/Buy)
 *   12: Back Button
 * - effects:
 *   0: Sound Effects Master Toggle
 *   1: SFX Volume Slider
 *   2..7: SFX_ORDER[0..5] (col 0 = Preview, col 1 = Toggle)
 *   8: Visual Effects Intensity Slider
 *   9..16: VFX_ORDER[0..7] (Enter/←/→ toggles)
 *   17..36: SOUND_EFFECTS[0..19] (20 distinct effects: col 0 = Preview, col 1 = Select)
 *   37: Back Button
 */
export const EFFECTS_LIBRARY_START_ROW = 2 + SFX_ORDER.length + 1 + VFX_ORDER.length; // 17
export const EFFECTS_BACK_ROW = EFFECTS_LIBRARY_START_ROW + SOUND_EFFECTS.length; // 37

export function getSubpageRowCount(category: CustomizationCategory): number {
  switch (category) {
    case 'skins':
      return 3;
    case 'backgrounds':
      return 3;
    case 'music':
      return 2 + MUSIC_TRACKS.length + 1; // 13
    case 'effects':
      return EFFECTS_BACK_ROW + 1; // 38
  }
}

export function getDefaultColForRow(
  category: CustomizationCategory,
  row: number,
): 0 | 1 {
  if (category === 'music' && row >= 2 && row < 2 + MUSIC_TRACKS.length) {
    return 1;
  }
  if (category === 'effects' && row >= 2 && row < 2 + SFX_ORDER.length) {
    return 1;
  }
  if (
    category === 'effects' &&
    row >= EFFECTS_LIBRARY_START_ROW &&
    row < EFFECTS_BACK_ROW
  ) {
    return 1;
  }
  return 0;
}

export function stepHubIndex(currentIndex: number, delta: -1 | 1): number {
  const total = CUSTOMIZATION_HUB_ITEMS.length;
  return Math.max(0, Math.min(total - 1, currentIndex + delta));
}

export function stepSubpageRow(
  category: CustomizationCategory,
  currentRow: number,
  delta: -1 | 1,
): { row: number; col: 0 | 1 } {
  const total = getSubpageRowCount(category);
  const nextRow = Math.max(0, Math.min(total - 1, currentRow + delta));
  return {
    row: nextRow,
    col: getDefaultColForRow(category, nextRow),
  };
}

export function stepSubpageCol(
  category: CustomizationCategory,
  row: number,
  currentCol: number,
  delta: -1 | 1,
): 0 | 1 | null {
  const hasTwoCols =
    (category === 'skins' && row === 2) ||
    (category === 'backgrounds' && row === 2) ||
    (category === 'music' && row >= 2 && row < 2 + MUSIC_TRACKS.length) ||
    (category === 'effects' && row >= 2 && row < 2 + SFX_ORDER.length) ||
    (category === 'effects' &&
      row >= EFFECTS_LIBRARY_START_ROW &&
      row < EFFECTS_BACK_ROW);

  if (!hasTwoCols) return null;
  const next = (((currentCol + delta) % 2) + 2) % 2;
  return next === 0 ? 0 : 1;
}

export function stepLivePeekFocus(currentIndex: number, delta: -1 | 1): number {
  return ((currentIndex + delta) % 4 + 4) % 4;
}

export function adjustClampedPercent01(
  current: number,
  deltaPercent: number,
): number {
  const next = Math.round((current + deltaPercent / 100) * 100) / 100;
  return Math.min(1, Math.max(0, next));
}
