import { BACKGROUND_THEMES, type BackgroundTheme } from './backgrounds';
import { MUSIC_TRACKS, type MusicTrackDefinition } from './musicTracks';
import { getSkinById, SNAKE_SKINS, type SnakeSkin } from './skins';
import {
  SOUND_EFFECTS,
  SOUND_PACKS,
  type SoundEffectDefinition,
  type SoundPackDefinition,
} from './soundEffects';
import type {
  BackgroundThemeId,
  GameSettings,
  LegendaryAbilityId,
  MusicTrackId,
  ParticleVariationId,
  PremiumAbilityId,
  SoundEffectId,
  SoundPackId,
} from './types';

export type ShopCategory =
  | 'skins'
  | 'backgrounds'
  | 'music'
  | 'sound-packs'
  | 'sound-effects'
  | 'visual-effects';

export type ShopSectionId = 'hub' | 'snakes' | 'backgrounds' | 'music' | 'effects';
export type ShopBgFilterId = 'normal' | 'epic' | 'premium' | 'legendary';
export type ShopMusicFilterId = 'all' | 'basic' | 'rare' | 'premium';
export type ShopEffectFilterId = 'sound' | 'click' | 'visual' | 'packs';

export type SkinCategoryId = 'normal' | 'epic' | 'premium' | 'legendary';

export type CosmeticTier =
  | 'Starter'
  | 'Basic'
  | 'Uncommon'
  | 'Rare'
  | 'Epic'
  | 'Premium'
  | 'Legendary'
  | 'Sound Pack';

export interface ShopCatalogItem {
  id: string;
  category: ShopCategory;
  name: string;
  subtitle: string;
  tier: CosmeticTier;
  price: number;
  starterOwned: boolean;
  abilityUnlock?: PremiumAbilityId;
  legendaryAbility?: LegendaryAbilityId;
  skinGroup?: 'regular' | 'premium' | 'legendary';
  skinCategory?: SkinCategoryId;
}

export interface PremiumAbilityDefinition {
  id: PremiumAbilityId;
  name: string;
  description: string;
  requiredSkinId: string;
  requiredSkinName: string;
  cooldownSec?: number;
}

export interface LegendaryAbilityDefinition {
  id: LegendaryAbilityId;
  name: string;
  shortLabel: string;
  description: string;
  snakeId: string;
  snakeName: string;
  price: number;
  tierLabel: string;
}

export const FREE_LEGENDARY_ABILITY_SKIN_IDS = [
  'infinite-magnet-snake',
  'infinite-shield-snake',
  'triple-fruit-snake',
] as const;

export const LEGENDARY_ABILITIES: readonly LegendaryAbilityDefinition[] = [
  {
    id: 'infinite-magnet',
    name: 'Infinite Magnet',
    shortLabel: 'Inf. Magnet',
    description:
      'Permanent magnetic field automatically pulls nearby fruits toward your snake with zero cooldown or energy cost.',
    snakeId: 'infinite-magnet-snake',
    snakeName: 'Infinite Magnet Snake',
    price: 0,
    tierLabel: 'Free Legendary',
  },
  {
    id: 'infinite-shield',
    name: 'Infinite Shield',
    shortLabel: 'Inf. Shield',
    description:
      'Permanent protective barrier absorbs normal collision-based elimination with no duration limit or cooldown.',
    snakeId: 'infinite-shield-snake',
    snakeName: 'Infinite Shield Snake',
    price: 0,
    tierLabel: 'Free Legendary',
  },
  {
    id: 'triple-fruit',
    name: 'Triple Fruit',
    shortLabel: '3x Fruit',
    description:
      'Every normal fruit pickup counts as 3 fruits (+3 score, +3 growth, and 3x fruit progression).',
    snakeId: 'triple-fruit-snake',
    snakeName: 'Triple Fruit Snake',
    price: 0,
    tierLabel: 'Free Legendary',
  },
];

export const EXCLUSIVE_LEGENDARY_ABILITY_BY_SKIN: Record<
  string,
  LegendaryAbilityDefinition
> = Object.fromEntries(LEGENDARY_ABILITIES.map((ab) => [ab.snakeId, ab]));

export function getExclusiveLegendaryAbility(
  skinId: string,
): LegendaryAbilityDefinition | null {
  return EXCLUSIVE_LEGENDARY_ABILITY_BY_SKIN[skinId] ?? null;
}

export interface ActiveEquippedAbilities {
  infiniteMagnet: boolean;
  infiniteShield: boolean;
  tripleFruit: boolean;
  eternalShield: boolean;
  doubleBites: boolean;
}

export interface SettingsRowLayout {
  equippedPowerAbility: LegendaryAbilityDefinition | null;
  hasAbilityRow: boolean;
  abilityRow: number | null;
  customizationsRow: number;
  backRow: number;
  totalRows: number;
}

export function getEquippedPowerSnakeAbility(
  selectedSkinId: string,
  ownedSkins?: readonly string[],
): LegendaryAbilityDefinition | null {
  if (ownedSkins && !ownedSkins.includes(selectedSkinId)) {
    return null;
  }
  return getExclusiveLegendaryAbility(selectedSkinId);
}

export function resolveEquippedSnakeAbilities(params: {
  selectedSkinId: string;
  ownedSkins: readonly string[];
  settings: Pick<
    GameSettings,
    'infiniteMagnetEnabled' | 'infiniteShieldEnabled' | 'tripleFruitEnabled'
  >;
  abilitiesAllowedInMode?: boolean;
}): ActiveEquippedAbilities {
  const {
    selectedSkinId,
    ownedSkins,
    settings,
    abilitiesAllowedInMode = true,
  } = params;
  if (!abilitiesAllowedInMode) {
    return {
      infiniteMagnet: false,
      infiniteShield: false,
      tripleFruit: false,
      eternalShield: false,
      doubleBites: false,
    };
  }
  const equippedPowerAbility = getEquippedPowerSnakeAbility(
    selectedSkinId,
    ownedSkins,
  );
  return {
    infiniteMagnet:
      equippedPowerAbility?.id === 'infinite-magnet' &&
      settings.infiniteMagnetEnabled,
    infiniteShield:
      equippedPowerAbility?.id === 'infinite-shield' &&
      settings.infiniteShieldEnabled,
    tripleFruit:
      equippedPowerAbility?.id === 'triple-fruit' &&
      settings.tripleFruitEnabled,
    eternalShield: false,
    doubleBites: false,
  };
}

export function getSettingsRowLayout(
  selectedSkinId: string,
  ownedSkins?: readonly string[],
): SettingsRowLayout {
  const equippedPowerAbility = getEquippedPowerSnakeAbility(
    selectedSkinId,
    ownedSkins,
  );
  const hasAbilityRow = equippedPowerAbility !== null;
  return {
    equippedPowerAbility,
    hasAbilityRow,
    abilityRow: hasAbilityRow ? 7 : null,
    customizationsRow: hasAbilityRow ? 8 : 7,
    backRow: hasAbilityRow ? 9 : 8,
    totalRows: hasAbilityRow ? 10 : 9,
  };
}

export const ABILITY_UNLOCK_SKINS: Record<PremiumAbilityId, readonly string[]> = {
  'infinite-magnet': ['magna-vortex', 'obsidian-gold'],
  'eternal-shield': ['aegis-bastion'],
  'double-bites': ['twin-fang-sovereign', 'aurora-shift'],
};

export const PREMIUM_ABILITIES: readonly PremiumAbilityDefinition[] = [
  {
    id: 'infinite-magnet',
    name: 'Infinite Magnet',
    description:
      'Continuously attracts nearby food within 5 tiles without pickups. Does not expire or clutter the HUD.',
    requiredSkinId: 'magna-vortex',
    requiredSkinName: 'Magna Vortex',
  },
  {
    id: 'eternal-shield',
    name: 'Eternal Shield',
    description:
      'Automatically absorbs 1 fatal collision when ready, then recharges over an 18s cooldown.',
    requiredSkinId: 'aegis-bastion',
    requiredSkinName: 'Aegis Bastion',
    cooldownSec: 18,
  },
  {
    id: 'double-bites',
    name: 'Double Bites',
    description:
      'Awards +2 score and +2 snake growth per normal food eaten while counting 1 physical pickup toward thresholds.',
    requiredSkinId: 'twin-fang-sovereign',
    requiredSkinName: 'Twin-Fang Sovereign',
  },
];

export const SKIN_ABILITY_UNLOCK_MAP: Record<string, PremiumAbilityId> = {
  'magna-vortex': 'infinite-magnet',
  'aegis-bastion': 'eternal-shield',
  'twin-fang-sovereign': 'double-bites',
  // Legacy compatibility for existing players
  'obsidian-gold': 'infinite-magnet',
  'aurora-shift': 'double-bites',
};

export function getSkinAbilityUnlock(skinId: string): PremiumAbilityId | null {
  return SKIN_ABILITY_UNLOCK_MAP[skinId] ?? null;
}

export function getPremiumAbilityDef(
  abilityId: PremiumAbilityId,
): PremiumAbilityDefinition {
  return (
    PREMIUM_ABILITIES.find((a) => a.id === abilityId) ?? PREMIUM_ABILITIES[0]
  );
}

export const STARTER_SKIN_IDS: string[] = [
  'cobalt-classic',
  'crimson-viper',
  'sunset-coral',
  'pastel-mint',
  'lime-pixel',
  'stealth-slate',
];

export const STARTER_BACKGROUND_IDS: BackgroundThemeId[] = [
  'dotted-dark',
  'midnight',
  'minimal-grey',
  'shadow-veil',
];

export const STARTER_MUSIC_IDS: MusicTrackId[] = [
  'arcade-retro',
  'chill-synth',
  'lo-fi-arcade',
];

export const STARTER_SOUND_PACK_IDS: SoundPackId[] = ['standard-arcade'];

export const STARTER_SOUND_EFFECT_IDS: SoundEffectId[] = [
  'classic-eat',
  'arcade-turn',
  'pause-down',
  'resume-up',
  'collision-crunch',
  'gameover-fade',
  'match-start',
  'menu-blip',
];

export const STARTER_VISUAL_EFFECT_IDS: ParticleVariationId[] = [
  'fruit-shaped',
  'circular',
  'glowing-dot',
];

export interface VisualEffectCatalogSpec {
  id: ParticleVariationId;
  name: string;
  subtitle: string;
  textureTag: string;
  tier: CosmeticTier;
  price: number;
  accentColor: string;
  secondaryColor: string;
}

export const VISUAL_EFFECT_CATALOG: readonly VisualEffectCatalogSpec[] = [
  {
    id: 'fruit-shaped',
    name: 'Fruit Burst',
    subtitle: 'Mini fruit-tinted petals radiate from pickups',
    textureTag: 'Organic',
    tier: 'Starter',
    price: 0,
    accentColor: '#FB7185',
    secondaryColor: '#FACC15',
  },
  {
    id: 'circular',
    name: 'Classic Orbs',
    subtitle: 'Crisp spherical sparks with clean radial decay',
    textureTag: 'Clean',
    tier: 'Starter',
    price: 0,
    accentColor: '#38BDF8',
    secondaryColor: '#BAE6FD',
  },
  {
    id: 'glowing-dot',
    name: 'Luminous Dots',
    subtitle: 'Soft neon pinpoints with bright inner cores',
    textureTag: 'Neon',
    tier: 'Starter',
    price: 0,
    accentColor: '#4ADE80',
    secondaryColor: '#DCFCE7',
  },
  {
    id: 'leaf',
    name: 'Botanical Leaves',
    subtitle: 'Fluttering emerald leaves with upward lift',
    textureTag: 'Nature',
    tier: 'Basic',
    price: 100,
    accentColor: '#22C55E',
    secondaryColor: '#A3E635',
  },
  {
    id: 'sparkle',
    name: 'Diamond Sparkle',
    subtitle: '4-point star glint shards on every harvest',
    textureTag: 'Glint',
    tier: 'Basic',
    price: 120,
    accentColor: '#FDE047',
    secondaryColor: '#FFFFFF',
  },
  {
    id: 'mini-star',
    name: 'Starlight Shower',
    subtitle: 'Rotating golden mini stars across the grid',
    textureTag: 'Cosmic',
    tier: 'Rare',
    price: 160,
    accentColor: '#F59E0B',
    secondaryColor: '#FEF08A',
  },
  {
    id: 'burst',
    name: 'Radial Streaks',
    subtitle: 'High-velocity kinetic rays streaking outward',
    textureTag: 'Kinetic',
    tier: 'Basic',
    price: 140,
    accentColor: '#F97316',
    secondaryColor: '#FED7AA',
  },
  {
    id: 'polygon',
    name: 'Cyber Shards',
    subtitle: 'Spinning geometric polygons with crisp edges',
    textureTag: 'Geometric',
    tier: 'Rare',
    price: 180,
    accentColor: '#818CF8',
    secondaryColor: '#C7D2FE',
  },
  {
    id: 'confetti',
    name: 'Arcade Confetti',
    subtitle: 'Tumbling festival ribbons bursting on score',
    textureTag: 'Festive',
    tier: 'Rare',
    price: 180,
    accentColor: '#EC4899',
    secondaryColor: '#38BDF8',
  },
  {
    id: 'fruit-colored',
    name: 'Nectar Splash',
    subtitle: 'Saturated juice droplets matching each fruit',
    textureTag: 'Juicy',
    tier: 'Basic',
    price: 120,
    accentColor: '#FB923C',
    secondaryColor: '#F43F5E',
  },
  {
    id: 'soft-glow',
    name: 'Velvet Halo',
    subtitle: 'Diffused ambient orbs with dreamy bloom',
    textureTag: 'Ambient',
    tier: 'Rare',
    price: 200,
    accentColor: '#C084FC',
    secondaryColor: '#F5D0FE',
  },
  {
    id: 'floating',
    name: 'Rising Embers',
    subtitle: 'Buoyant sparks drifting skyward after pickup',
    textureTag: 'Thermal',
    tier: 'Rare',
    price: 200,
    accentColor: '#F43F5E',
    secondaryColor: '#FBBF24',
  },
  {
    id: 'ring',
    name: 'Pulse Rings',
    subtitle: 'Expanding concentric sonar rings per bite',
    textureTag: 'Sonar',
    tier: 'Epic',
    price: 240,
    accentColor: '#2DD4BF',
    secondaryColor: '#99F6E4',
  },
  {
    id: 'pixel',
    name: 'Retro Pixels',
    subtitle: 'Crisp 8-bit voxel squares with arcade snap',
    textureTag: '8-Bit',
    tier: 'Basic',
    price: 140,
    accentColor: '#84CC16',
    secondaryColor: '#D9F99D',
  },
  {
    id: 'mixed-fruit',
    name: 'Prismatic Harvest',
    subtitle: 'Multi-fruit rainbow burst across the palette',
    textureTag: 'Prismatic',
    tier: 'Premium',
    price: 300,
    accentColor: '#A855F7',
    secondaryColor: '#FACC15',
  },
];

const SOUND_EFFECT_PRICE_MAP: Record<SoundEffectId, { tier: CosmeticTier; price: number }> = {
  'classic-eat': { tier: 'Starter', price: 0 },
  'arcade-turn': { tier: 'Starter', price: 0 },
  'pause-down': { tier: 'Starter', price: 0 },
  'resume-up': { tier: 'Starter', price: 0 },
  'collision-crunch': { tier: 'Starter', price: 0 },
  'gameover-fade': { tier: 'Starter', price: 0 },
  'match-start': { tier: 'Starter', price: 0 },
  'menu-blip': { tier: 'Starter', price: 0 },
  'victory-fanfare': { tier: 'Basic', price: 80 },
  'milestone-chime': { tier: 'Basic', price: 80 },
  'digital-blip': { tier: 'Basic', price: 120 },
  'soft-bubble': { tier: 'Basic', price: 120 },
  'metallic-click': { tier: 'Basic', price: 120 },
  'retro-arcade': { tier: 'Rare', price: 140 },
  'spring-bounce': { tier: 'Rare', price: 140 },
  'deep-impact': { tier: 'Rare', price: 160 },
  'whoosh-sweep': { tier: 'Rare', price: 160 },
  'glitch-zap': { tier: 'Rare', price: 180 },
  'crystal-chime': { tier: 'Rare', price: 180 },
  'electric-pulse': { tier: 'Epic', price: 220 },
};

export const NEW_PREMIUM_SKIN_IDS: readonly string[] = [
  'starlight-nebula',
  'emerald-sovereign',
  'glacial-colossus',
];

export const LEGENDARY_SKIN_IDS: readonly string[] = [
  'solar-emperor',
  'chrono-spectra',
  'astral-dragon',
  'magna-vortex',
  'aegis-bastion',
  'infinite-magnet-snake',
  'twin-fang-sovereign',
  'imperial-infinity',
  'infinite-shield-snake',
  'triple-fruit-snake',
];

export const EPIC_PRICE_TIERS = [1000, 1200, 1500, 1800, 1999] as const;
export const PREMIUM_PRICE_TIERS = [2000] as const;
export const LEGENDARY_PRICE_TIERS = [3000, 4000, 5000] as const;

const SKIN_TIER_MAP: Record<
  string,
  { tier: CosmeticTier; price: number; category: SkinCategoryId }
> = {
  // ================= NORMAL CATEGORY (0 – 999 Coins) =================
  // Starter (0 coins — auto-unlocked)
  'cobalt-classic': { tier: 'Starter', price: 0, category: 'normal' },
  'crimson-viper': { tier: 'Starter', price: 0, category: 'normal' },
  'sunset-coral': { tier: 'Starter', price: 0, category: 'normal' },
  'pastel-mint': { tier: 'Starter', price: 0, category: 'normal' },
  'lime-pixel': { tier: 'Starter', price: 0, category: 'normal' },
  'stealth-slate': { tier: 'Starter', price: 0, category: 'normal' },

  // Basic Normal (100 – 300 coins)
  'cyber-cyan': { tier: 'Basic', price: 100, category: 'normal' },
  'berry-polka': { tier: 'Basic', price: 100, category: 'normal' },
  'tangerine-volt': { tier: 'Basic', price: 100, category: 'normal' },
  'lavender-dream': { tier: 'Basic', price: 100, category: 'normal' },
  'monochrome-noir': { tier: 'Basic', price: 100, category: 'normal' },
  'turquoise-tide': { tier: 'Basic', price: 100, category: 'normal' },
  'cherry-blossom': { tier: 'Basic', price: 100, category: 'normal' },
  'peach-sorbet': { tier: 'Basic', price: 100, category: 'normal' },
  'toxic-green': { tier: 'Basic', price: 120, category: 'normal' },
  'pixel-snake': { tier: 'Basic', price: 120, category: 'normal' },
  'shadow-snake': { tier: 'Basic', price: 120, category: 'normal' },
  'candy-stripe': { tier: 'Basic', price: 120, category: 'normal' },
  'forest-camo': { tier: 'Basic', price: 120, category: 'normal' },
  'desert-sand': { tier: 'Basic', price: 120, category: 'normal' },
  'midnight-blue': { tier: 'Basic', price: 140, category: 'normal' },
  'bubble-pop': { tier: 'Basic', price: 140, category: 'normal' },
  marble: { tier: 'Basic', price: 150, category: 'normal' },
  'ocean-wave': { tier: 'Basic', price: 150, category: 'normal' },
  sakura: { tier: 'Basic', price: 150, category: 'normal' },
  firefly: { tier: 'Basic', price: 220, category: 'normal' },
  'polar-frost': { tier: 'Basic', price: 220, category: 'normal' },
  'jungle-pattern': { tier: 'Basic', price: 220, category: 'normal' },
  chrome: { tier: 'Basic', price: 240, category: 'normal' },
  'arcade-checker': { tier: 'Basic', price: 250, category: 'normal' },
  'silver-chrome': { tier: 'Basic', price: 250, category: 'normal' },
  'solar-flare': { tier: 'Basic', price: 250, category: 'normal' },
  'bubblegum-pop': { tier: 'Basic', price: 250, category: 'normal' },
  'arctic-frost': { tier: 'Basic', price: 250, category: 'normal' },
  'amber-honeycomb': { tier: 'Basic', price: 250, category: 'normal' },
  'deep-ocean': { tier: 'Basic', price: 250, category: 'normal' },
  'ruby-blocks': { tier: 'Basic', price: 250, category: 'normal' },
  'lava-serpent': { tier: 'Basic', price: 250, category: 'normal' },
  'glacier-crystal': { tier: 'Basic', price: 250, category: 'normal' },
  'golden-stripe': { tier: 'Basic', price: 250, category: 'normal' },
  lightning: { tier: 'Basic', price: 260, category: 'normal' },
  meteor: { tier: 'Basic', price: 260, category: 'normal' },

  // Uncommon Normal (400 – 600 coins)
  galaxy: { tier: 'Uncommon', price: 400, category: 'normal' },
  'rainbow-flow': { tier: 'Uncommon', price: 400, category: 'normal' },
  'sunburst-corona': { tier: 'Uncommon', price: 400, category: 'normal' },
  holographic: { tier: 'Uncommon', price: 450, category: 'normal' },
  'cosmic-dust': { tier: 'Uncommon', price: 450, category: 'normal' },
  'prism-spectrum': { tier: 'Uncommon', price: 500, category: 'normal' },
  'glitch-snake': { tier: 'Uncommon', price: 500, category: 'normal' },
  'emerald-matrix': { tier: 'Uncommon', price: 550, category: 'normal' },
  'electric-violet': { tier: 'Uncommon', price: 600, category: 'normal' },
  'amethyst-royal': { tier: 'Uncommon', price: 600, category: 'normal' },

  // Rare Normal (700 – 999 coins)
  'neon-circuit': { tier: 'Rare', price: 700, category: 'normal' },
  'electric-purple': { tier: 'Rare', price: 750, category: 'normal' },
  'crimson-scale': { tier: 'Rare', price: 800, category: 'normal' },
  'emerald-scale': { tier: 'Rare', price: 850, category: 'normal' },
  'obsidian-gold': { tier: 'Rare', price: 900, category: 'normal' },
  'aurora-shift': { tier: 'Rare', price: 900, category: 'normal' },
  'bronze-titan': { tier: 'Rare', price: 999, category: 'normal' },

  // ================= EPIC CATEGORY (1,000 – 1,999 Coins) =================
  'molten-core': { tier: 'Epic', price: 1000, category: 'epic' },
  'frostbite-crown': { tier: 'Epic', price: 1000, category: 'epic' },
  'acid-arcade': { tier: 'Epic', price: 1000, category: 'epic' },
  'venom-flux': { tier: 'Epic', price: 1200, category: 'epic' },
  'prism-refraction': { tier: 'Epic', price: 1200, category: 'epic' },
  'cyber-katana': { tier: 'Epic', price: 1500, category: 'epic' },
  'celestial-wyrm': { tier: 'Epic', price: 1500, category: 'epic' },
  'void-revenant': { tier: 'Epic', price: 1500, category: 'epic' },
  'plasma-seraph': { tier: 'Epic', price: 1800, category: 'epic' },
  'quantum-glitch': { tier: 'Epic', price: 1800, category: 'epic' },
  'infernal-monarch': { tier: 'Epic', price: 1999, category: 'epic' },

  // ================= PREMIUM CATEGORY (2,000 – 2,999 Coins) =================
  'starlight-nebula': { tier: 'Premium', price: 2000, category: 'premium' },
  'emerald-sovereign': { tier: 'Premium', price: 2000, category: 'premium' },
  'glacial-colossus': { tier: 'Premium', price: 2000, category: 'premium' },

  // ================= LEGENDARY CATEGORY (Free Ability Snakes + 3,000–5,000 Coins) =================
  // Tier 1 (3,000 coins)
  'solar-emperor': { tier: 'Legendary', price: 3000, category: 'legendary' },
  'chrono-spectra': { tier: 'Legendary', price: 3000, category: 'legendary' },
  'astral-dragon': { tier: 'Legendary', price: 3000, category: 'legendary' },
  // Tier 2 (4,000 coins)
  'magna-vortex': { tier: 'Legendary', price: 4000, category: 'legendary' },
  'aegis-bastion': { tier: 'Legendary', price: 4000, category: 'legendary' },
  // Tier 3 (5,000 coins)
  'twin-fang-sovereign': { tier: 'Legendary', price: 5000, category: 'legendary' },
  'imperial-infinity': { tier: 'Legendary', price: 5000, category: 'legendary' },
  // Free Exclusive Ability Legendary Snakes (0 coins · auto-unlocked)
  'infinite-magnet-snake': { tier: 'Legendary', price: 0, category: 'legendary' },
  'infinite-shield-snake': { tier: 'Legendary', price: 0, category: 'legendary' },
  'triple-fruit-snake': { tier: 'Legendary', price: 0, category: 'legendary' },
};

export function getSkinCategory(skinId: string): SkinCategoryId {
  const entry = SKIN_TIER_MAP[skinId];
  if (entry) return entry.category;
  return 'normal';
}

export function isPremiumSkin(skinId: string): boolean {
  return getSkinCategory(skinId) === 'premium';
}

export function isLegendarySkin(skinId: string): boolean {
  return getSkinCategory(skinId) === 'legendary';
}

export function isHighTierAbilitySkin(skinId: string): boolean {
  if ((FREE_LEGENDARY_ABILITY_SKIN_IDS as readonly string[]).includes(skinId)) {
    return false;
  }
  const cat = getSkinCategory(skinId);
  return cat === 'premium' || cat === 'legendary';
}

export function getSkinsByCategory(category: SkinCategoryId): SnakeSkin[] {
  return SNAKE_SKINS.filter((skin) => getSkinCategory(skin.id) === category);
}

export function getSkinRarityLabel(skinId: string): string {
  const entry = SKIN_TIER_MAP[skinId];
  if (!entry) return 'Basic';
  if (entry.tier === 'Rare') return 'Rare Normal';
  return entry.tier;
}

export function hasUnlockedPremiumAbility(
  ownedSkins: readonly string[],
  abilityId: PremiumAbilityId,
): boolean {
  if (ownedSkins.some((skinId) => isHighTierAbilitySkin(skinId))) {
    return true;
  }
  const legacyCandidates = ABILITY_UNLOCK_SKINS[abilityId] ?? [];
  return legacyCandidates.some((skinId) => ownedSkins.includes(skinId));
}

const BG_TIER_MAP: Record<
  BackgroundThemeId,
  { tier: CosmeticTier; price: number; category: ShopBgFilterId }
> = {
  // ================= NORMAL (6) =================
  'dotted-dark': { tier: 'Starter', price: 0, category: 'normal' },
  midnight: { tier: 'Starter', price: 0, category: 'normal' },
  'minimal-grey': { tier: 'Starter', price: 0, category: 'normal' },
  'cyber-grid': { tier: 'Basic', price: 150, category: 'normal' },
  'ocean-depth': { tier: 'Basic', price: 150, category: 'normal' },
  'forest-canopy': { tier: 'Basic', price: 180, category: 'normal' },

  // ================= EPIC (6) =================
  'deep-space': { tier: 'Epic', price: 450, category: 'epic' },
  sunset: { tier: 'Epic', price: 450, category: 'epic' },
  'crimson-forge': { tier: 'Epic', price: 550, category: 'epic' },
  'emerald-matrix': { tier: 'Epic', price: 600, category: 'epic' },
  'royal-amethyst': { tier: 'Epic', price: 650, category: 'epic' },
  'arctic-tundra': { tier: 'Epic', price: 700, category: 'epic' },

  // ================= PREMIUM (6) =================
  aurora: { tier: 'Premium', price: 900, category: 'premium' },
  'neon-city': { tier: 'Premium', price: 950, category: 'premium' },
  'glass-world': { tier: 'Premium', price: 1000, category: 'premium' },
  'solar-eclipse': { tier: 'Premium', price: 1200, category: 'premium' },
  'prism-horizon': { tier: 'Premium', price: 1350, category: 'premium' },
  'velvet-nebula': { tier: 'Premium', price: 1500, category: 'premium' },

  // ================= LEGENDARY (6 · Last Section) =================
  'shadow-veil': { tier: 'Legendary', price: 0, category: 'legendary' },
  'astral-cathedral': { tier: 'Legendary', price: 2000, category: 'legendary' },
  'quantum-rift': { tier: 'Legendary', price: 2200, category: 'legendary' },
  'imperial-obsidian': { tier: 'Legendary', price: 2400, category: 'legendary' },
  'chrono-void': { tier: 'Legendary', price: 2600, category: 'legendary' },
  'dragon-sanctum': { tier: 'Legendary', price: 3000, category: 'legendary' },
};

const MUSIC_TIER_MAP: Record<MusicTrackId, { tier: CosmeticTier; price: number }> = {
  // Original 10 (Preserved)
  'arcade-retro': { tier: 'Starter', price: 0 },
  'chill-synth': { tier: 'Starter', price: 0 },
  'lo-fi-arcade': { tier: 'Starter', price: 0 },
  'cyber-pulse': { tier: 'Basic', price: 200 },
  'dark-ambient': { tier: 'Basic', price: 200 },
  'minimal-tech': { tier: 'Basic', price: 200 },
  'space-atmosphere': { tier: 'Basic', price: 200 },
  'eight-bit-adventure': { tier: 'Premium', price: 450 },
  'electronic-rush': { tier: 'Premium', price: 450 },
  'energetic-game-loop': { tier: 'Premium', price: 450 },
  // +20 New Tracks
  'chill-lo-fi': { tier: 'Basic', price: 150 },
  'happy-arcade': { tier: 'Basic', price: 150 },
  'neon-rush': { tier: 'Rare', price: 250 },
  'deep-focus': { tier: 'Basic', price: 150 },
  'hyper-beat': { tier: 'Rare', price: 300 },
  'tropical-bounce': { tier: 'Basic', price: 180 },
  'dark-pulse': { tier: 'Rare', price: 250 },
  'retro-8-bit': { tier: 'Rare', price: 250 },
  'cyber-drive': { tier: 'Rare', price: 280 },
  'dreamy-clouds': { tier: 'Basic', price: 180 },
  'boss-rush': { tier: 'Premium', price: 450 },
  'jungle-groove': { tier: 'Basic', price: 200 },
  'electro-pop': { tier: 'Rare', price: 250 },
  'midnight-drift': { tier: 'Basic', price: 200 },
  'speed-frenzy': { tier: 'Premium', price: 480 },
  'crystal-ambient': { tier: 'Rare', price: 260 },
  'funky-bounce': { tier: 'Rare', price: 240 },
  'storm-chase': { tier: 'Epic', price: 380 },
  'victory-vibes': { tier: 'Premium', price: 420 },
  'cosmic-journey': { tier: 'Premium', price: 500 },
};

export const SHOP_CATALOG: ShopCatalogItem[] = [
  ...SNAKE_SKINS.map((skin) => {
    const resolvedSkin = getSkinById(skin.id);
    const pricing = SKIN_TIER_MAP[resolvedSkin.id] ?? {
      tier: 'Basic' as CosmeticTier,
      price: 100,
      category: 'normal' as SkinCategoryId,
    };
    const isPrem = pricing.category === 'premium';
    const isLeg = pricing.category === 'legendary';
    const exclusiveLeg = getExclusiveLegendaryAbility(resolvedSkin.id);
    const abilityUnlock =
      (isPrem || isLeg) && !exclusiveLeg
        ? (getSkinAbilityUnlock(resolvedSkin.id) ?? 'infinite-magnet')
        : undefined;
    const subtitle = exclusiveLeg
      ? `${resolvedSkin.styleTag} · Exclusive: ${exclusiveLeg.name}`
      : isLeg
        ? `${resolvedSkin.styleTag} · Legendary Prestige`
        : isPrem
          ? `${resolvedSkin.styleTag} · All 3 Premium Abilities`
          : resolvedSkin.styleTag;
    return {
      id: resolvedSkin.id,
      category: 'skins' as const,
      name: resolvedSkin.name,
      subtitle,
      tier: pricing.tier,
      price: pricing.price,
      starterOwned: pricing.price === 0,
      abilityUnlock,
      legendaryAbility: exclusiveLeg?.id,
      skinGroup: isLeg
        ? ('legendary' as const)
        : isPrem
          ? ('premium' as const)
          : ('regular' as const),
      skinCategory: pricing.category,
    };
  }),
  ...BACKGROUND_THEMES.map((bg) => {
    const pricing = BG_TIER_MAP[bg.id] ?? { tier: 'Basic' as CosmeticTier, price: 150 };
    return {
      id: bg.id,
      category: 'backgrounds' as const,
      name: bg.name,
      subtitle: bg.styleTag,
      tier: pricing.tier,
      price: pricing.price,
      starterOwned: pricing.price === 0,
    };
  }),
  ...MUSIC_TRACKS.map((track) => {
    const pricing = MUSIC_TIER_MAP[track.id] ?? { tier: 'Basic' as CosmeticTier, price: 200 };
    return {
      id: track.id,
      category: 'music' as const,
      name: track.name,
      subtitle: `${track.genre} · ${track.bpm} BPM`,
      tier: pricing.tier,
      price: pricing.price,
      starterOwned: pricing.price === 0,
    };
  }),
  ...SOUND_PACKS.map((pack) => ({
    id: pack.id,
    category: 'sound-packs' as const,
    name: pack.name,
    subtitle: pack.description,
    tier: (pack.price === 0 ? 'Starter' : 'Sound Pack') as CosmeticTier,
    price: pack.price,
    starterOwned: pack.price === 0,
  })),
  ...SOUND_EFFECTS.map((fx) => {
    const pricing = SOUND_EFFECT_PRICE_MAP[fx.id] ?? {
      tier: 'Basic' as CosmeticTier,
      price: 120,
    };
    return {
      id: fx.id,
      category: 'sound-effects' as const,
      name: fx.name,
      subtitle: `${fx.textureTag} · ${fx.description}`,
      tier: pricing.tier,
      price: pricing.price,
      starterOwned: pricing.price === 0,
    };
  }),
  ...VISUAL_EFFECT_CATALOG.map((vfx) => ({
    id: vfx.id,
    category: 'visual-effects' as const,
    name: vfx.name,
    subtitle: `${vfx.textureTag} · ${vfx.subtitle}`,
    tier: vfx.tier,
    price: vfx.price,
    starterOwned: vfx.price === 0,
  })),
];

const SHOP_ITEM_KEY_MAP = new Map<string, ShopCatalogItem>(
  SHOP_CATALOG.map((item) => [`${item.category}:${item.id}`, item]),
);

export function getShopItem(
  category: ShopCategory,
  id: string,
): ShopCatalogItem | undefined {
  return SHOP_ITEM_KEY_MAP.get(`${category}:${id}`);
}

export function getShopItemsByCategory(category: ShopCategory): ShopCatalogItem[] {
  return SHOP_CATALOG.filter((item) => item.category === category);
}

export function getShopSkinsByCategory(
  skinCategory: SkinCategoryId,
): ShopCatalogItem[] {
  return SHOP_CATALOG.filter(
    (item) => item.category === 'skins' && item.skinCategory === skinCategory,
  );
}

export function getSkinPricing(skinId: string): {
  tier: CosmeticTier;
  price: number;
  category: SkinCategoryId;
} {
  const entry = SKIN_TIER_MAP[skinId];
  return entry
    ? { tier: entry.tier, price: entry.price, category: entry.category }
    : { tier: 'Basic', price: 100, category: 'normal' };
}

export function getBackgroundPricing(bgId: BackgroundThemeId): {
  tier: CosmeticTier;
  price: number;
  category: ShopBgFilterId;
} {
  return BG_TIER_MAP[bgId] ?? { tier: 'Basic', price: 150, category: 'normal' };
}

export function getMusicPricing(trackId: MusicTrackId): {
  tier: CosmeticTier;
  price: number;
} {
  return MUSIC_TIER_MAP[trackId] ?? { tier: 'Basic', price: 200 };
}

export function getSoundEffectPricing(fxId: SoundEffectId): {
  tier: CosmeticTier;
  price: number;
} {
  return SOUND_EFFECT_PRICE_MAP[fxId] ?? { tier: 'Basic', price: 120 };
}

export function getVisualEffectSpec(
  vfxId: ParticleVariationId,
): VisualEffectCatalogSpec {
  return (
    VISUAL_EFFECT_CATALOG.find((item) => item.id === vfxId) ??
    VISUAL_EFFECT_CATALOG[0]
  );
}

export function getBackgroundsByShopFilter(
  filter: ShopBgFilterId,
): BackgroundTheme[] {
  return BACKGROUND_THEMES.filter(
    (bg) => getBackgroundPricing(bg.id).category === filter,
  );
}

export function getMusicByShopFilter(
  filter: ShopMusicFilterId,
): MusicTrackDefinition[] {
  if (filter === 'all') return [...MUSIC_TRACKS];
  return MUSIC_TRACKS.filter((track) => {
    const tier = getMusicPricing(track.id).tier;
    if (filter === 'basic') return tier === 'Starter' || tier === 'Basic';
    if (filter === 'rare') return tier === 'Rare' || tier === 'Epic';
    return tier === 'Premium';
  });
}

export interface ShopEffectCatalogEntry {
  id: string;
  category: 'sound-effects' | 'visual-effects' | 'sound-packs';
  kind: 'sound' | 'click' | 'visual' | 'pack';
  name: string;
  subtitle: string;
  textureTag: string;
  tier: CosmeticTier;
  price: number;
  starterOwned: boolean;
  accentColor: string;
  secondaryColor: string;
  soundEffect?: SoundEffectDefinition;
  visualEffect?: VisualEffectCatalogSpec;
  soundPack?: SoundPackDefinition;
}

const CLICK_EVENT_EFFECT_IDS = new Set<SoundEffectId>([
  'menu-blip',
  'arcade-turn',
  'pause-down',
  'resume-up',
  'metallic-click',
]);

const EVENT_ACCENT_COLORS: Record<string, { accent: string; secondary: string }> = {
  eat: { accent: '#4ADE80', secondary: '#22C55E' },
  click: { accent: '#38BDF8', secondary: '#818CF8' },
  collision: { accent: '#FB7185', secondary: '#F43F5E' },
  gameover: { accent: '#F59E0B', secondary: '#FB923C' },
  score: { accent: '#FACC15', secondary: '#FDE047' },
  start: { accent: '#A855F7', secondary: '#C084FC' },
};

const PACK_ACCENT_COLORS: Record<SoundPackId, { accent: string; secondary: string }> = {
  'standard-arcade': { accent: '#4ADE80', secondary: '#38BDF8' },
  'futuristic-synth': { accent: '#38BDF8', secondary: '#A855F7' },
  'tactile-bounce': { accent: '#F472B6', secondary: '#FACC15' },
  'impact-retro': { accent: '#F97316', secondary: '#EF4444' },
};

export function getEffectsByShopFilter(
  filter: ShopEffectFilterId,
): ShopEffectCatalogEntry[] {
  if (filter === 'sound') {
    return SOUND_EFFECTS.filter((fx) => !CLICK_EVENT_EFFECT_IDS.has(fx.id)).map(
      (fx) => {
        const pricing = getSoundEffectPricing(fx.id);
        const palette = EVENT_ACCENT_COLORS[fx.assignedEvent] ?? EVENT_ACCENT_COLORS.eat;
        return {
          id: fx.id,
          category: 'sound-effects',
          kind: 'sound',
          name: fx.name,
          subtitle: fx.description,
          textureTag: fx.textureTag,
          tier: pricing.tier,
          price: pricing.price,
          starterOwned: pricing.price === 0,
          accentColor: palette.accent,
          secondaryColor: palette.secondary,
          soundEffect: fx,
        };
      },
    );
  }
  if (filter === 'click') {
    return SOUND_EFFECTS.filter((fx) => CLICK_EVENT_EFFECT_IDS.has(fx.id)).map(
      (fx) => {
        const pricing = getSoundEffectPricing(fx.id);
        return {
          id: fx.id,
          category: 'sound-effects',
          kind: 'click',
          name: fx.name,
          subtitle: fx.description,
          textureTag: fx.textureTag,
          tier: pricing.tier,
          price: pricing.price,
          starterOwned: pricing.price === 0,
          accentColor: '#38BDF8',
          secondaryColor: '#818CF8',
          soundEffect: fx,
        };
      },
    );
  }
  if (filter === 'visual') {
    return VISUAL_EFFECT_CATALOG.map((vfx) => ({
      id: vfx.id,
      category: 'visual-effects',
      kind: 'visual',
      name: vfx.name,
      subtitle: vfx.subtitle,
      textureTag: vfx.textureTag,
      tier: vfx.tier,
      price: vfx.price,
      starterOwned: vfx.price === 0,
      accentColor: vfx.accentColor,
      secondaryColor: vfx.secondaryColor,
      visualEffect: vfx,
    }));
  }
  return SOUND_PACKS.map((pack) => {
    const palette = PACK_ACCENT_COLORS[pack.id] ?? PACK_ACCENT_COLORS['standard-arcade'];
    return {
      id: pack.id,
      category: 'sound-packs',
      kind: 'pack',
      name: pack.name,
      subtitle: pack.description,
      textureTag: 'Full Pack',
      tier: pack.price === 0 ? 'Starter' : 'Sound Pack',
      price: pack.price,
      starterOwned: pack.price === 0,
      accentColor: palette.accent,
      secondaryColor: palette.secondary,
      soundPack: pack,
    };
  });
}
