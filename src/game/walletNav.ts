import { BACKGROUND_THEMES, type BackgroundTheme } from './backgrounds';
import { SFX_ORDER, VFX_ORDER } from './customizationNav';
import { MUSIC_TRACKS, type MusicTrackDefinition } from './musicTracks';
import { PARTICLE_VARIATIONS } from './particles';
import {
  getExclusiveLegendaryAbility,
  getShopItem,
  getSkinAbilityUnlock,
  getSkinCategory,
  getSkinPricing,
  getSkinRarityLabel,
  type CosmeticTier,
  type LegendaryAbilityDefinition,
  type SkinCategoryId,
} from './shopCatalog';
import { SNAKE_SKINS, type SnakeSkin } from './skins';
import { SOUND_EFFECTS, SOUND_PACKS } from './soundEffects';
import type {
  BackgroundThemeId,
  EatParticleStyleSetting,
  MusicTrackId,
  PlayerSaveDataV2,
  PremiumAbilityId,
  SfxToggles,
  SoundEffectId,
  SoundPackId,
  VisualEffectsSettings,
} from './types';

export type WalletSectionId =
  | 'skins'
  | 'backgrounds'
  | 'effects'
  | 'musics'
  | 'money';

export interface WalletSectionMeta {
  id: WalletSectionId;
  label: string;
  description: string;
}

export const WALLET_SECTIONS: readonly WalletSectionMeta[] = [
  {
    id: 'skins',
    label: 'Skins',
    description: 'Browse, preview, and equip snake skins',
  },
  {
    id: 'backgrounds',
    label: 'Backgrounds',
    description: 'Arena themes with live animated preview',
  },
  {
    id: 'effects',
    label: 'Effects',
    description: 'Visual FX intensity, particles & sound effects',
  },
  {
    id: 'musics',
    label: 'Musics',
    description: 'Preview and equip arcade soundtrack tracks',
  },
  {
    id: 'money',
    label: 'Money',
    description: 'Coins, mystery boxes, chests, daily & spin stats',
  },
];

export type WalletFocusZone = 'tabs' | 'content' | 'footer';

export interface WalletSkinEntry {
  id: string;
  skin: SnakeSkin;
  name: string;
  styleTag: string;
  rarityLabel: string;
  tier: CosmeticTier;
  category: SkinCategoryId;
  price: number;
  unlocked: boolean;
  equipped: boolean;
  unlockRequirement: string;
  abilityUnlock: PremiumAbilityId | null;
  exclusiveAbility: LegendaryAbilityDefinition | null;
}

export interface WalletBackgroundEntry {
  id: BackgroundThemeId;
  theme: BackgroundTheme;
  name: string;
  styleTag: string;
  rarityLabel: string;
  tier: CosmeticTier;
  price: number;
  unlocked: boolean;
  equipped: boolean;
  unlockRequirement: string;
}

export interface WalletMusicEntry {
  id: MusicTrackId;
  track: MusicTrackDefinition;
  name: string;
  subtitle: string;
  rarityLabel: string;
  tier: CosmeticTier;
  price: number;
  unlocked: boolean;
  equipped: boolean;
  unlockRequirement: string;
}

export interface WalletSoundPackEntry {
  id: SoundPackId;
  name: string;
  description: string;
  price: number;
  unlocked: boolean;
  equipped: boolean;
  unlockRequirement: string;
}

export function getWalletSkinsCatalog(save: PlayerSaveDataV2): WalletSkinEntry[] {
  const ownedSet = new Set(save.ownedSkins);
  const selectedId = save.settings.selectedSkinId;

  const entries: WalletSkinEntry[] = SNAKE_SKINS.map((skin) => {
    const pricing = getSkinPricing(skin.id);
    const category = getSkinCategory(skin.id);
    const unlocked = ownedSet.has(skin.id) || pricing.price === 0;
    const equipped = selectedId === skin.id;
    const unlockRequirement = equipped
      ? 'Equipped'
      : unlocked
        ? pricing.price === 0 && category === 'legendary'
          ? 'Free Legendary'
          : 'Unlocked'
        : pricing.price > 0
          ? `Unlock for ${pricing.price.toLocaleString()} Coins`
          : 'Starter Unlocked';

    return {
      id: skin.id,
      skin,
      name: skin.name,
      styleTag: skin.styleTag,
      rarityLabel: getSkinRarityLabel(skin.id),
      tier: pricing.tier,
      category,
      price: pricing.price,
      unlocked,
      equipped,
      unlockRequirement,
      abilityUnlock: getSkinAbilityUnlock(skin.id),
      exclusiveAbility: getExclusiveLegendaryAbility(skin.id),
    };
  });

  // Sort unlocked first (equipped at index 0), then locked by price ascending
  return entries.sort((a, b) => {
    if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
    if (a.unlocked && b.unlocked) {
      if (a.equipped !== b.equipped) return a.equipped ? -1 : 1;
    }
    if (a.price !== b.price) return a.price - b.price;
    return a.name.localeCompare(b.name);
  });
}

export function getWalletBackgroundsCatalog(
  save: PlayerSaveDataV2,
): WalletBackgroundEntry[] {
  const ownedSet = new Set(save.ownedBackgrounds);
  const selectedId = save.settings.selectedBackgroundId;

  const entries: WalletBackgroundEntry[] = BACKGROUND_THEMES.map((theme) => {
    const shopMeta = getShopItem('backgrounds', theme.id);
    const price = shopMeta?.price ?? 0;
    const tier = shopMeta?.tier ?? 'Starter';
    const unlocked = ownedSet.has(theme.id) || price === 0;
    const equipped = selectedId === theme.id;
    const unlockRequirement = equipped
      ? 'Equipped'
      : unlocked
        ? price === 0 && tier === 'Legendary'
          ? 'Free Legendary'
          : 'Unlocked'
        : `Unlock for ${price.toLocaleString()} Coins`;

    return {
      id: theme.id,
      theme,
      name: theme.name,
      styleTag: theme.styleTag,
      rarityLabel: tier,
      tier,
      price,
      unlocked,
      equipped,
      unlockRequirement,
    };
  });

  return entries.sort((a, b) => {
    if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
    if (a.unlocked && b.unlocked) {
      if (a.equipped !== b.equipped) return a.equipped ? -1 : 1;
    }
    if (a.price !== b.price) return a.price - b.price;
    return a.name.localeCompare(b.name);
  });
}

export function getWalletMusicCatalog(save: PlayerSaveDataV2): WalletMusicEntry[] {
  const ownedSet = new Set(save.ownedMusic);
  const selectedId = save.settings.selectedMusicTrackId;

  const entries: WalletMusicEntry[] = MUSIC_TRACKS.map((track) => {
    const shopMeta = getShopItem('music', track.id);
    const price = shopMeta?.price ?? 0;
    const tier = shopMeta?.tier ?? 'Starter';
    const unlocked = ownedSet.has(track.id) || price === 0;
    const equipped = selectedId === track.id;
    const unlockRequirement = equipped
      ? 'Equipped'
      : unlocked
        ? 'Unlocked'
        : `Unlock for ${price.toLocaleString()} Coins`;

    return {
      id: track.id,
      track,
      name: track.name,
      subtitle: `${track.genre} · ${track.bpm} BPM`,
      rarityLabel: tier,
      tier,
      price,
      unlocked,
      equipped,
      unlockRequirement,
    };
  });

  return entries.sort((a, b) => {
    if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
    if (a.unlocked && b.unlocked) {
      if (a.equipped !== b.equipped) return a.equipped ? -1 : 1;
    }
    if (a.price !== b.price) return a.price - b.price;
    return a.name.localeCompare(b.name);
  });
}

export function getWalletSoundPacksCatalog(
  save: PlayerSaveDataV2,
): WalletSoundPackEntry[] {
  const ownedSet = new Set(save.ownedSoundPacks);
  const selectedId = save.settings.selectedSoundPackId;
  return SOUND_PACKS.map((pack) => {
    const unlocked = ownedSet.has(pack.id) || pack.price === 0;
    const equipped = selectedId === pack.id;
    return {
      id: pack.id,
      name: pack.name,
      description: pack.description,
      price: pack.price,
      unlocked,
      equipped,
      unlockRequirement: equipped
        ? 'Equipped'
        : unlocked
          ? 'Unlocked'
          : `Unlock for ${pack.price.toLocaleString()} Coins`,
    };
  });
}

// ---------- Effects Tab Row Layout ----------
// Structured flat list of focusable items inside Wallet -> Effects tab:
// 0: VFX Intensity slider
// 1: Particle Burst Preset selector (Auto / 15 variations)
// 2 .. 2 + VFX_ORDER.length - 1 (9): VFX toggles (8 items)
// 10: Sound Effects Master Toggle
// 11: SFX Volume slider
// 12 .. 12 + SOUND_PACKS.length - 1 (15): Sound Packs (4 items)
// 16 .. 16 + SFX_ORDER.length - 1 (21): Per-Event SFX controls (6 items; col 0=Preview, col 1=Toggle)
// 22 .. 22 + SOUND_EFFECTS.length - 1 (41): Distinct Sound Effects Library (20 items; col 0=Preview, col 1=Select)
export const WALLET_EFFECTS_INTENSITY_ROW = 0;
export const WALLET_EFFECTS_PARTICLE_STYLE_ROW = 1;
export const WALLET_EFFECTS_VFX_START_ROW = 2;
export const WALLET_EFFECTS_SFX_MASTER_ROW =
  WALLET_EFFECTS_VFX_START_ROW + VFX_ORDER.length; // 10
export const WALLET_EFFECTS_SFX_VOLUME_ROW = WALLET_EFFECTS_SFX_MASTER_ROW + 1; // 11
export const WALLET_EFFECTS_PACKS_START_ROW = WALLET_EFFECTS_SFX_VOLUME_ROW + 1; // 12
export const WALLET_EFFECTS_EVENT_START_ROW =
  WALLET_EFFECTS_PACKS_START_ROW + SOUND_PACKS.length; // 16
export const WALLET_EFFECTS_LIBRARY_START_ROW =
  WALLET_EFFECTS_EVENT_START_ROW + SFX_ORDER.length; // 22
export const WALLET_EFFECTS_TOTAL_ROWS =
  WALLET_EFFECTS_LIBRARY_START_ROW + SOUND_EFFECTS.length; // 42

export type WalletEffectsRowDescriptor =
  | { kind: 'vfx-intensity' }
  | { kind: 'particle-style' }
  | { kind: 'vfx-toggle'; key: Exclude<keyof VisualEffectsSettings, 'intensity' | 'eatParticleStyle'> }
  | { kind: 'sfx-master' }
  | { kind: 'sfx-volume' }
  | { kind: 'sound-pack'; packId: SoundPackId }
  | { kind: 'sfx-event'; key: keyof SfxToggles }
  | { kind: 'sound-effect'; effectId: SoundEffectId };

export function getWalletEffectsRowDescriptor(
  row: number,
): WalletEffectsRowDescriptor | null {
  if (row === WALLET_EFFECTS_INTENSITY_ROW) return { kind: 'vfx-intensity' };
  if (row === WALLET_EFFECTS_PARTICLE_STYLE_ROW) {
    return { kind: 'particle-style' };
  }
  if (
    row >= WALLET_EFFECTS_VFX_START_ROW &&
    row < WALLET_EFFECTS_SFX_MASTER_ROW
  ) {
    const key = VFX_ORDER[row - WALLET_EFFECTS_VFX_START_ROW];
    return key ? { kind: 'vfx-toggle', key } : null;
  }
  if (row === WALLET_EFFECTS_SFX_MASTER_ROW) return { kind: 'sfx-master' };
  if (row === WALLET_EFFECTS_SFX_VOLUME_ROW) return { kind: 'sfx-volume' };
  if (
    row >= WALLET_EFFECTS_PACKS_START_ROW &&
    row < WALLET_EFFECTS_EVENT_START_ROW
  ) {
    const pack = SOUND_PACKS[row - WALLET_EFFECTS_PACKS_START_ROW];
    return pack ? { kind: 'sound-pack', packId: pack.id } : null;
  }
  if (
    row >= WALLET_EFFECTS_EVENT_START_ROW &&
    row < WALLET_EFFECTS_LIBRARY_START_ROW
  ) {
    const key = SFX_ORDER[row - WALLET_EFFECTS_EVENT_START_ROW];
    return key ? { kind: 'sfx-event', key } : null;
  }
  if (
    row >= WALLET_EFFECTS_LIBRARY_START_ROW &&
    row < WALLET_EFFECTS_TOTAL_ROWS
  ) {
    const fx = SOUND_EFFECTS[row - WALLET_EFFECTS_LIBRARY_START_ROW];
    return fx ? { kind: 'sound-effect', effectId: fx.id } : null;
  }
  return null;
}

export function cycleParticleStyleSetting(
  current: EatParticleStyleSetting | undefined,
  delta: -1 | 1,
): EatParticleStyleSetting {
  const options: readonly EatParticleStyleSetting[] = [
    'auto',
    ...PARTICLE_VARIATIONS,
  ];
  const curIdx = Math.max(0, options.indexOf(current ?? 'auto'));
  const nextIdx = ((curIdx + delta) % options.length + options.length) % options.length;
  return options[nextIdx] ?? 'auto';
}

// ---------- Musics Tab Row Layout ----------
// 0: Music Master Toggle
// 1: Music Volume Slider
// 2 .. 2 + MUSIC_TRACKS.length - 1: Track items (col 0 = Play/Pause Preview, col 1 = Select/Unlock)
export const WALLET_MUSIC_MASTER_ROW = 0;
export const WALLET_MUSIC_VOLUME_ROW = 1;
export const WALLET_MUSIC_TRACKS_START_ROW = 2;
export const WALLET_MUSIC_TOTAL_ROWS =
  WALLET_MUSIC_TRACKS_START_ROW + MUSIC_TRACKS.length;

// ---------- Money Tab Sections ----------
export const WALLET_MONEY_SECTION_COUNT = 5;

// ---------- Pure Keyboard Navigation Reducer Helpers ----------

export function stepWalletTab(
  current: WalletSectionId,
  delta: -1 | 1,
): WalletSectionId {
  const idx = Math.max(
    0,
    WALLET_SECTIONS.findIndex((s) => s.id === current),
  );
  const nextIdx =
    ((idx + delta) % WALLET_SECTIONS.length + WALLET_SECTIONS.length) %
    WALLET_SECTIONS.length;
  return WALLET_SECTIONS[nextIdx].id;
}

export type WalletSkinFilter = 'all' | 'unlocked' | SkinCategoryId;

export interface IndexedWalletSkin {
  entry: WalletSkinEntry;
  catalogIdx: number;
}

export function filterWalletSkins(
  skinsCatalog: readonly WalletSkinEntry[],
  filter: WalletSkinFilter,
): IndexedWalletSkin[] {
  const indexed = skinsCatalog.map((entry, catalogIdx) => ({ entry, catalogIdx }));
  if (filter === 'all') return indexed;
  if (filter === 'unlocked') {
    return indexed.filter(({ entry }) => entry.unlocked);
  }
  return indexed.filter(({ entry }) => entry.category === filter);
}

export function stepSectionedWalletGrid(
  currentIndex: number,
  sections: readonly (readonly number[])[],
  cols: number,
  key: 'left' | 'right' | 'up' | 'down',
): { zone: WalletFocusZone; index: number } {
  const safeCols = Math.max(1, Math.floor(cols));
  const rows: number[][] = [];
  for (const section of sections) {
    for (let i = 0; i < section.length; i += safeCols) {
      rows.push(section.slice(i, i + safeCols));
    }
  }
  const flatOrder = rows.flat();
  if (flatOrder.length === 0) {
    return {
      zone: key === 'up' ? 'tabs' : 'footer',
      index: 0,
    };
  }

  let curRow = -1;
  let curCol = 0;
  for (let r = 0; r < rows.length; r++) {
    const c = rows[r].indexOf(currentIndex);
    if (c !== -1) {
      curRow = r;
      curCol = c;
      break;
    }
  }

  if (curRow === -1) {
    return { zone: 'content', index: flatOrder[0] };
  }

  if (key === 'left') {
    const flatIdx = flatOrder.indexOf(currentIndex);
    const prevIdx = Math.max(0, flatIdx - 1);
    return { zone: 'content', index: flatOrder[prevIdx] };
  }
  if (key === 'right') {
    const flatIdx = flatOrder.indexOf(currentIndex);
    const nextIdx = Math.min(flatOrder.length - 1, flatIdx + 1);
    return { zone: 'content', index: flatOrder[nextIdx] };
  }
  if (key === 'up') {
    if (curRow > 0) {
      const targetRow = rows[curRow - 1];
      return {
        zone: 'content',
        index: targetRow[Math.min(curCol, targetRow.length - 1)],
      };
    }
    return { zone: 'tabs', index: currentIndex };
  }
  // down
  if (curRow + 1 < rows.length) {
    const targetRow = rows[curRow + 1];
    return {
      zone: 'content',
      index: targetRow[Math.min(curCol, targetRow.length - 1)],
    };
  }
  return { zone: 'footer', index: currentIndex };
}

export function stepWalletGridPosition(
  currentIndex: number,
  totalItems: number,
  cols: number,
  key: 'left' | 'right' | 'up' | 'down',
): { zone: WalletFocusZone; index: number } {
  if (totalItems <= 0) {
    return {
      zone: key === 'up' ? 'tabs' : 'footer',
      index: 0,
    };
  }
  const safeCols = Math.max(1, Math.floor(cols));
  const clamped = Math.max(0, Math.min(totalItems - 1, currentIndex));

  if (key === 'left') {
    const next = (clamped - 1 + totalItems) % totalItems;
    return { zone: 'content', index: next };
  }
  if (key === 'right') {
    const next = (clamped + 1) % totalItems;
    return { zone: 'content', index: next };
  }
  if (key === 'up') {
    if (clamped - safeCols >= 0) {
      return { zone: 'content', index: clamped - safeCols };
    }
    return { zone: 'tabs', index: clamped };
  }
  // down
  if (clamped + safeCols < totalItems) {
    return { zone: 'content', index: clamped + safeCols };
  }
  return { zone: 'footer', index: clamped };
}

export function stepWalletVerticalList(
  currentRow: number,
  totalRows: number,
  key: 'up' | 'down',
): { zone: WalletFocusZone; row: number } {
  if (totalRows <= 0) {
    return { zone: key === 'up' ? 'tabs' : 'footer', row: 0 };
  }
  if (key === 'up') {
    if (currentRow <= 0) {
      return { zone: 'tabs', row: 0 };
    }
    return { zone: 'content', row: currentRow - 1 };
  }
  if (currentRow >= totalRows - 1) {
    return { zone: 'footer', row: totalRows - 1 };
  }
  return { zone: 'content', row: currentRow + 1 };
}
