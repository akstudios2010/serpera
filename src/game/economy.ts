import { BACKGROUND_THEMES, getBackgroundById, isValidBackgroundId } from './backgrounds';
import {
  createDefaultLevelConfig,
  createDefaultLevelsState,
  getDynamicLevelRewardCoins,
  isMysteryBoxMilestoneLevel,
  MYSTERY_BOX_MILESTONE_LEVELS,
  sanitizeLevelConfig,
  TOTAL_LEVELS,
} from './levels';
import { getMusicTrackById, isValidMusicTrackId, MUSIC_TRACKS } from './musicTracks';
import {
  FREE_LEGENDARY_ABILITY_SKIN_IDS,
  getExclusiveLegendaryAbility,
  getShopItem,
  getSkinAbilityUnlock,
  getSkinCategory,
  getSkinPricing,
  getSkinRarityLabel,
  hasUnlockedPremiumAbility,
  isLegendarySkin,
  LEGENDARY_ABILITIES,
  PREMIUM_ABILITIES,
  SHOP_CATALOG,
  STARTER_BACKGROUND_IDS,
  STARTER_MUSIC_IDS,
  STARTER_SKIN_IDS,
  STARTER_SOUND_EFFECT_IDS,
  STARTER_SOUND_PACK_IDS,
  STARTER_VISUAL_EFFECT_IDS,
  type CosmeticTier,
  type LegendaryAbilityDefinition,
  type PremiumAbilityDefinition,
  type ShopCategory,
} from './shopCatalog';
import { getSkinById, type SnakeSkin } from './skins';
import {
  getSoundPackById,
  isValidSoundEffectId,
  isValidSoundPackId,
  SOUND_PACKS,
} from './soundEffects';
import { PARTICLE_VARIATIONS } from './particles';
import {
  loadHighScore,
  loadSettings,
  sanitizeSettings,
  saveHighScore,
  saveSettings,
} from './storage';
import type {
  AchievementId,
  AchievementRecord,
  BackgroundThemeId,
  BotDifficulty,
  BotMatchCount,
  BotSpeed,
  BoxOpeningStats,
  DailyRewardState,
  GameSettings,
  LevelConfig,
  MusicTrackId,
  MysteryBoxItem,
  MysteryBoxRewardResult,
  MysteryBoxTier,
  ParticleVariationId,
  PendingWorldReward,
  PlayerSaveDataV2,
  PremiumAbilityId,
  RewardSource,
  RewardTransactionRecord,
  SoundEffectId,
  SoundPackId,
  SpinWheelSegment,
  SpinWheelState,
} from './types';

export const SAVE_V2_KEY = 'minimal_snake_save_v2';
export const FIRST_VICTORY_BONUS_COINS = 50;
export const OPEN_WORLD_VICTORY_COINS = 300;
export const PLAYER_NAME_MAX_LENGTH = 18;

export const DAILY_REWARD_AMOUNTS: readonly number[] = [
  15, // Day 1
  20, // Day 2
  30, // Day 3
  35, // Day 4
  45, // Day 5
  60, // Day 6
  100, // Day 7
]; // Total = 305 coins per 7-day cycle

export type AchievementScope = 'match' | 'lifetime' | 'streak';

export type AchievementIconKey =
  | 'trophy'
  | 'crosshair'
  | 'award'
  | 'swords'
  | 'shield'
  | 'flame'
  | 'sparkles'
  | 'crown'
  | 'apple'
  | 'ruler'
  | 'timer'
  | 'clock'
  | 'trending'
  | 'skull'
  | 'users'
  | 'medal'
  | 'zap';

export interface AchievementDefinition {
  id: AchievementId;
  name: string;
  description: string;
  rewardCoins: number;
  target: number;
  unitLabel: string;
  scope: AchievementScope;
  icon: AchievementIconKey;
}

export const ACHIEVEMENTS_CATALOG: AchievementDefinition[] = [
  // Existing 1..10 (Preserved untouched)
  {
    id: 'first-victory',
    name: 'First Victory',
    description: 'Win your first eligible multiplayer match against bots.',
    rewardCoins: 25,
    target: 1,
    unitLabel: 'Win',
    scope: 'lifetime',
    icon: 'trophy',
  },
  {
    id: 'bot-hunter',
    name: 'Bot Hunter',
    description: 'Reach 5 eligible multiplayer victories.',
    rewardCoins: 50,
    target: 5,
    unitLabel: 'Wins',
    scope: 'lifetime',
    icon: 'crosshair',
  },
  {
    id: 'champion',
    name: 'Champion',
    description: 'Reach 10 eligible multiplayer victories.',
    rewardCoins: 100,
    target: 10,
    unitLabel: 'Wins',
    scope: 'lifetime',
    icon: 'award',
  },
  {
    id: 'triple-threat',
    name: 'Triple Threat',
    description: 'Win an eligible match with 3 bots participating.',
    rewardCoins: 40,
    target: 1,
    unitLabel: 'Win',
    scope: 'match',
    icon: 'swords',
  },
  {
    id: 'level-rookie',
    name: 'Level Rookie',
    description: 'Complete Level 1.',
    rewardCoins: 25,
    target: 1,
    unitLabel: 'Level',
    scope: 'lifetime',
    icon: 'shield',
  },
  {
    id: 'level-veteran',
    name: 'Level Veteran',
    description: 'Complete Level 5.',
    rewardCoins: 75,
    target: 1,
    unitLabel: 'Level',
    scope: 'lifetime',
    icon: 'shield',
  },
  {
    id: 'level-master',
    name: 'Level Master',
    description: 'Complete Level 10.',
    rewardCoins: 250,
    target: 1,
    unitLabel: 'Level',
    scope: 'lifetime',
    icon: 'crown',
  },
  {
    id: 'unstoppable',
    name: 'Unstoppable',
    description: 'Win 3 eligible matches consecutively.',
    rewardCoins: 75,
    target: 3,
    unitLabel: 'Streak',
    scope: 'streak',
    icon: 'flame',
  },
  {
    id: 'perfect-victory',
    name: 'Perfect Victory',
    description: 'Win an eligible match cleanly without collision.',
    rewardCoins: 50,
    target: 1,
    unitLabel: 'Win',
    scope: 'match',
    icon: 'sparkles',
  },
  {
    id: 'grand-champion',
    name: 'Grand Champion',
    description: 'Complete all 10 multiplayer levels.',
    rewardCoins: 250,
    target: 10,
    unitLabel: 'Levels',
    scope: 'lifetime',
    icon: 'crown',
  },
  // New Achievements #11..#40
  {
    id: 'double-hunter',
    name: 'Double Hunter',
    description: 'Eliminate 2 opponents in a single match.',
    rewardCoins: 75,
    target: 2,
    unitLabel: 'Elims',
    scope: 'match',
    icon: 'crosshair',
  },
  {
    id: 'food-frenzy',
    name: 'Food Frenzy',
    description: 'Collect 30 foods in one match.',
    rewardCoins: 50,
    target: 30,
    unitLabel: 'Foods',
    scope: 'match',
    icon: 'apple',
  },
  {
    id: 'snake-builder',
    name: 'Snake Builder',
    description: 'Reach 20 snake segments in a match.',
    rewardCoins: 75,
    target: 20,
    unitLabel: 'Segs',
    scope: 'match',
    icon: 'ruler',
  },
  {
    id: 'speed-winner',
    name: 'Speed Winner',
    description: 'Win a match in under 3 minutes.',
    rewardCoins: 100,
    target: 1,
    unitLabel: 'Win <3m',
    scope: 'match',
    icon: 'zap',
  },
  {
    id: 'survivor',
    name: 'Survivor',
    description: 'Survive 5 minutes in a single match.',
    rewardCoins: 100,
    target: 300,
    unitLabel: 'Sec',
    scope: 'match',
    icon: 'timer',
  },
  {
    id: 'score-chaser',
    name: 'Score Chaser',
    description: 'Score 500 points in a single match.',
    rewardCoins: 100,
    target: 500,
    unitLabel: 'Pts',
    scope: 'match',
    icon: 'trending',
  },
  {
    id: 'five-time-champion',
    name: 'Five-Time Champion',
    description: 'Win 5 multiplayer matches.',
    rewardCoins: 150,
    target: 5,
    unitLabel: 'Wins',
    scope: 'lifetime',
    icon: 'award',
  },
  {
    id: 'revenge-hunter',
    name: 'Revenge Hunter',
    description: 'Eliminate a player who eliminated you in a previous match.',
    rewardCoins: 100,
    target: 1,
    unitLabel: 'Revenge',
    scope: 'lifetime',
    icon: 'swords',
  },
  {
    id: 'triple-elimination',
    name: 'Triple Elimination',
    description: 'Eliminate 3 opponents in one match.',
    rewardCoins: 150,
    target: 3,
    unitLabel: 'Elims',
    scope: 'match',
    icon: 'skull',
  },
  {
    id: 'flawless-victory',
    name: 'Perfect Victory',
    description: 'Win without being eliminated even once.',
    rewardCoins: 125,
    target: 1,
    unitLabel: 'Win',
    scope: 'match',
    icon: 'sparkles',
  },
  {
    id: 'snake-giant',
    name: 'Snake Giant',
    description: 'Reach 50 segments in a match.',
    rewardCoins: 150,
    target: 50,
    unitLabel: 'Segs',
    scope: 'match',
    icon: 'ruler',
  },
  {
    id: 'ten-time-champion',
    name: 'Ten-Time Champion',
    description: 'Win 10 multiplayer matches.',
    rewardCoins: 250,
    target: 10,
    unitLabel: 'Wins',
    scope: 'lifetime',
    icon: 'trophy',
  },
  {
    id: 'crowd-slayer',
    name: 'Crowd Slayer',
    description: 'Eliminate 5 opponents in one match.',
    rewardCoins: 200,
    target: 5,
    unitLabel: 'Elims',
    scope: 'match',
    icon: 'swords',
  },
  {
    id: 'food-master',
    name: 'Food Master',
    description: 'Collect 100 foods across multiplayer matches.',
    rewardCoins: 100,
    target: 100,
    unitLabel: 'Foods',
    scope: 'lifetime',
    icon: 'apple',
  },
  {
    id: 'last-survivor',
    name: 'Last Survivor',
    description: 'Win a match with at least 5 opponents.',
    rewardCoins: 200,
    target: 1,
    unitLabel: 'Win 5+ Bots',
    scope: 'match',
    icon: 'users',
  },
  {
    id: 'score-monster',
    name: 'Score Monster',
    description: 'Score 1,000 points in a single match.',
    rewardCoins: 200,
    target: 1000,
    unitLabel: 'Pts',
    scope: 'match',
    icon: 'trending',
  },
  {
    id: 'win-streak',
    name: 'Win Streak',
    description: 'Win 3 matches consecutively.',
    rewardCoins: 250,
    target: 3,
    unitLabel: 'Streak',
    scope: 'streak',
    icon: 'flame',
  },
  {
    id: 'elimination-collector',
    name: 'Elimination Collector',
    description: 'Get 25 total eliminations across multiplayer matches.',
    rewardCoins: 200,
    target: 25,
    unitLabel: 'Elims',
    scope: 'lifetime',
    icon: 'skull',
  },
  {
    id: 'marathon',
    name: 'Marathon',
    description: 'Survive 10 minutes in a single match.',
    rewardCoins: 250,
    target: 600,
    unitLabel: 'Sec',
    scope: 'match',
    icon: 'clock',
  },
  {
    id: 'top-player',
    name: 'Top Player',
    description: 'Finish first 10 times.',
    rewardCoins: 250,
    target: 10,
    unitLabel: '1st Places',
    scope: 'lifetime',
    icon: 'medal',
  },
  {
    id: 'snake-titan',
    name: 'Snake Titan',
    description: 'Reach 75 segments in a match.',
    rewardCoins: 300,
    target: 75,
    unitLabel: 'Segs',
    scope: 'match',
    icon: 'ruler',
  },
  {
    id: 'assassin',
    name: 'Assassin',
    description: 'Eliminate 10 opponents in a single match.',
    rewardCoins: 350,
    target: 10,
    unitLabel: 'Elims',
    scope: 'match',
    icon: 'skull',
  },
  {
    id: 'twenty-five-wins',
    name: 'Twenty-Five Wins',
    description: 'Win 25 multiplayer matches.',
    rewardCoins: 500,
    target: 25,
    unitLabel: 'Wins',
    scope: 'lifetime',
    icon: 'trophy',
  },
  {
    id: 'unstoppable-streak',
    name: 'Unstoppable Streak',
    description: 'Win 5 matches consecutively.',
    rewardCoins: 500,
    target: 5,
    unitLabel: 'Streak',
    scope: 'streak',
    icon: 'flame',
  },
  {
    id: 'score-legend',
    name: 'Score Legend',
    description: 'Score 2,500 points in a single match.',
    rewardCoins: 500,
    target: 2500,
    unitLabel: 'Pts',
    scope: 'match',
    icon: 'trending',
  },
  {
    id: 'hunter-legend',
    name: 'Hunter Legend',
    description: 'Get 50 total eliminations across multiplayer matches.',
    rewardCoins: 400,
    target: 50,
    unitLabel: 'Elims',
    scope: 'lifetime',
    icon: 'swords',
  },
  {
    id: 'survival-legend',
    name: 'Survival Legend',
    description: 'Survive 15 minutes in a single match.',
    rewardCoins: 350,
    target: 900,
    unitLabel: 'Sec',
    scope: 'match',
    icon: 'clock',
  },
  {
    id: 'snake-overlord',
    name: 'Snake Overlord',
    description: 'Reach 100 segments in a match.',
    rewardCoins: 500,
    target: 100,
    unitLabel: 'Segs',
    scope: 'match',
    icon: 'crown',
  },
  {
    id: 'fifty-time-champion',
    name: 'Fifty-Time Champion',
    description: 'Win 50 multiplayer matches.',
    rewardCoins: 750,
    target: 50,
    unitLabel: 'Wins',
    scope: 'lifetime',
    icon: 'crown',
  },
  {
    id: 'multiplayer-master',
    name: 'Multiplayer Master',
    description: 'Get 100 total eliminations across multiplayer matches.',
    rewardCoins: 1000,
    target: 100,
    unitLabel: 'Elims',
    scope: 'lifetime',
    icon: 'crown',
  },
  // Hard Achievements #41..#60 (200 coins each)
  {
    id: 'double-marathon',
    name: 'Double Marathon',
    description: 'Survive 20 minutes in a single match.',
    rewardCoins: 200,
    target: 1200,
    unitLabel: 'Sec',
    scope: 'match',
    icon: 'clock',
  },
  {
    id: 'immortal-coil',
    name: 'Immortal Coil',
    description: 'Survive 25 minutes in a single match.',
    rewardCoins: 200,
    target: 1500,
    unitLabel: 'Sec',
    scope: 'match',
    icon: 'timer',
  },
  {
    id: 'grand-collector',
    name: 'Grand Collector',
    description: 'Collect 500 foods across multiplayer matches.',
    rewardCoins: 200,
    target: 500,
    unitLabel: 'Foods',
    scope: 'lifetime',
    icon: 'apple',
  },
  {
    id: 'apex-predator',
    name: 'Apex Predator',
    description: 'Reach 200 total eliminations across multiplayer matches.',
    rewardCoins: 200,
    target: 200,
    unitLabel: 'Elims',
    scope: 'lifetime',
    icon: 'skull',
  },
  {
    id: 'rat-tracker',
    name: 'Rat Tracker',
    description: 'Catch 3 elusive Wild Rats across matches.',
    rewardCoins: 200,
    target: 3,
    unitLabel: 'Rats',
    scope: 'lifetime',
    icon: 'crosshair',
  },
  {
    id: 'rat-exterminator',
    name: 'Rat Exterminator',
    description: 'Catch 10 Wild Rats across matches.',
    rewardCoins: 200,
    target: 10,
    unitLabel: 'Rats',
    scope: 'lifetime',
    icon: 'swords',
  },
  {
    id: 'high-roller',
    name: 'High Roller',
    description: 'Score 5,000 points in a single match.',
    rewardCoins: 200,
    target: 5000,
    unitLabel: 'Pts',
    scope: 'match',
    icon: 'trending',
  },
  {
    id: 'titanic-length',
    name: 'Titanic Length',
    description: 'Reach 125 snake segments in a match.',
    rewardCoins: 200,
    target: 125,
    unitLabel: 'Segs',
    scope: 'match',
    icon: 'ruler',
  },
  {
    id: 'leviathan-coil',
    name: 'Leviathan Coil',
    description: 'Reach 150 snake segments in a match.',
    rewardCoins: 200,
    target: 150,
    unitLabel: 'Segs',
    scope: 'match',
    icon: 'crown',
  },
  {
    id: 'world-traveler',
    name: 'World Traveler',
    description: 'Complete Level 20 and conquer the Forest region.',
    rewardCoins: 200,
    target: 1,
    unitLabel: 'Level 20',
    scope: 'lifetime',
    icon: 'award',
  },
  {
    id: 'forest-conqueror',
    name: 'Forest Conqueror',
    description: 'Complete all 10 Forest levels (Levels 11–20).',
    rewardCoins: 200,
    target: 10,
    unitLabel: 'Levels',
    scope: 'lifetime',
    icon: 'shield',
  },
  {
    id: 'alpine-master',
    name: 'Alpine Master',
    description: 'Complete Level 40 and conquer Desert & Cave.',
    rewardCoins: 200,
    target: 1,
    unitLabel: 'Level 40',
    scope: 'lifetime',
    icon: 'medal',
  },
  {
    id: 'campaign-legend',
    name: 'Campaign Legend',
    description: 'Complete all 50 world campaign levels.',
    rewardCoins: 200,
    target: 50,
    unitLabel: 'Levels',
    scope: 'lifetime',
    icon: 'crown',
  },
  {
    id: 'hardcore-challenger',
    name: 'Hardcore Challenger',
    description: 'Win 10 eligible matches on Hard bot difficulty.',
    rewardCoins: 200,
    target: 10,
    unitLabel: 'Hard Wins',
    scope: 'lifetime',
    icon: 'swords',
  },
  {
    id: 'blitz-master',
    name: 'Blitz Master',
    description: 'Win 10 eligible matches at Fast bot speed.',
    rewardCoins: 200,
    target: 10,
    unitLabel: 'Fast Wins',
    scope: 'lifetime',
    icon: 'zap',
  },
  {
    id: 'five-bot-frenzy',
    name: 'Five-Bot Frenzy',
    description: 'Win 5 eligible matches with 5+ bots competing.',
    rewardCoins: 200,
    target: 5,
    unitLabel: '5+ Bot Wins',
    scope: 'lifetime',
    icon: 'users',
  },
  {
    id: 'unbroken-champion',
    name: 'Unbroken Champion',
    description: 'Win 10 eligible bot matches consecutively.',
    rewardCoins: 200,
    target: 10,
    unitLabel: 'Streak',
    scope: 'streak',
    icon: 'flame',
  },
  {
    id: 'clean-sweep',
    name: 'Clean Sweep',
    description: 'Win an eligible 5+ bot match without a collision.',
    rewardCoins: 200,
    target: 1,
    unitLabel: 'Clean Win',
    scope: 'match',
    icon: 'sparkles',
  },
  {
    id: 'coin-tycoon',
    name: 'Coin Tycoon',
    description: 'Earn 5,000 total coins across rewards & victories.',
    rewardCoins: 200,
    target: 5000,
    unitLabel: 'Coins',
    scope: 'lifetime',
    icon: 'trophy',
  },
  {
    id: 'apex-overlord',
    name: 'Apex Overlord',
    description: 'Reach 100 eligible multiplayer victories.',
    rewardCoins: 200,
    target: 100,
    unitLabel: 'Wins',
    scope: 'lifetime',
    icon: 'crown',
  },
];

const ACHIEVEMENT_MAP = new Map<AchievementId, AchievementDefinition>(
  ACHIEVEMENTS_CATALOG.map((a) => [a.id, a]),
);

export const SPIN_WHEEL_DAILY_LIMIT = 1;

export const SPIN_WHEEL_SEGMENTS: readonly SpinWheelSegment[] = [
  {
    id: 'spin-50',
    label: '50 Coins',
    shortLabel: '50',
    rewardType: 'coins',
    coinAmount: 50,
    color: '#0F172A',
    accentColor: '#38BDF8',
  },
  {
    id: 'spin-skin-galaxy',
    label: 'Galaxy Skin',
    shortLabel: 'Galaxy',
    rewardType: 'skin',
    skinId: 'galaxy',
    duplicateCoinFallback: 100,
    color: '#1E1B4B',
    accentColor: '#A855F7',
  },
  {
    id: 'spin-100',
    label: '100 Coins',
    shortLabel: '100',
    rewardType: 'coins',
    coinAmount: 100,
    color: '#0B1324',
    accentColor: '#22C55E',
  },
  {
    id: 'spin-75',
    label: '75 Coins',
    shortLabel: '75',
    rewardType: 'coins',
    coinAmount: 75,
    color: '#172033',
    accentColor: '#60A5FA',
  },
  {
    id: 'spin-150',
    label: '150 Coins',
    shortLabel: '150',
    rewardType: 'coins',
    coinAmount: 150,
    color: '#0F172A',
    accentColor: '#F59E0B',
  },
  {
    id: 'spin-bg-aurora',
    label: 'Aurora Arena',
    shortLabel: 'Aurora',
    rewardType: 'background',
    backgroundId: 'aurora',
    duplicateCoinFallback: 100,
    color: '#062624',
    accentColor: '#34D399',
  },
  {
    id: 'spin-200',
    label: '200 Coins',
    shortLabel: '200',
    rewardType: 'coins',
    coinAmount: 200,
    color: '#2A1810',
    accentColor: '#FACC15',
  },
  {
    id: 'spin-125',
    label: '125 Coins',
    shortLabel: '125',
    rewardType: 'coins',
    coinAmount: 125,
    color: '#1A1328',
    accentColor: '#EC4899',
  },
];

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getPreviousLocalDateKey(dateKey: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!m) return null;
  const year = Number.parseInt(m[1], 10);
  const month = Number.parseInt(m[2], 10);
  const day = Number.parseInt(m[3], 10);
  const d = new Date(year, month - 1, day);
  d.setDate(d.getDate() - 1);
  return getLocalDateKey(d);
}

export function validatePlayerName(rawName: string): {
  valid: boolean;
  trimmed: string;
  error: string | null;
} {
  const normalized = rawName.replace(/[\r\n\t]/g, ' ').trim();
  if (normalized.length === 0) {
    return {
      valid: false,
      trimmed: '',
      error: 'Player name cannot be empty.',
    };
  }
  if (normalized.length > PLAYER_NAME_MAX_LENGTH) {
    return {
      valid: false,
      trimmed: normalized.slice(0, PLAYER_NAME_MAX_LENGTH),
      error: `Player name must be ${PLAYER_NAME_MAX_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true, trimmed: normalized, error: null };
}

function createDefaultAchievements(): Record<AchievementId, AchievementRecord> {
  const out = {} as Record<AchievementId, AchievementRecord>;
  for (const def of ACHIEVEMENTS_CATALOG) {
    out[def.id] = {
      id: def.id,
      unlocked: false,
      claimed: false,
      unlockedAt: null,
      claimedAt: null,
    };
  }
  return out;
}

export function createDefaultSaveData(
  legacySettings?: GameSettings,
  legacyHighScore?: number,
): PlayerSaveDataV2 {
  const settings = sanitizeSettings(legacySettings ?? null);
  const ownedSkins = Array.from(
    new Set([
      ...STARTER_SKIN_IDS,
      ...FREE_LEGENDARY_ABILITY_SKIN_IDS,
      settings.selectedSkinId,
    ]),
  );
  const ownedBackgrounds = Array.from(
    new Set([...STARTER_BACKGROUND_IDS, settings.selectedBackgroundId]),
  );
  const ownedMusic = Array.from(
    new Set([...STARTER_MUSIC_IDS, settings.selectedMusicTrackId]),
  );
  const ownedSoundPacks = Array.from(
    new Set([...STARTER_SOUND_PACK_IDS, settings.selectedSoundPackId]),
  );
  const ownedSoundEffectsSet = new Set<SoundEffectId>([
    ...STARTER_SOUND_EFFECT_IDS,
    settings.selectedSoundEffectId,
    ...(settings.selectedClickEffectId ? [settings.selectedClickEffectId] : []),
  ]);
  for (const packId of ownedSoundPacks) {
    const pack = getSoundPackById(packId);
    ownedSoundEffectsSet.add(pack.eatEffect);
    ownedSoundEffectsSet.add(pack.collisionEffect);
    ownedSoundEffectsSet.add(pack.clickEffect);
    ownedSoundEffectsSet.add(pack.startEffect);
    ownedSoundEffectsSet.add(pack.scoreEffect);
  }
  const ownedVisualEffectsSet = new Set<ParticleVariationId>([
    ...STARTER_VISUAL_EFFECT_IDS,
    ...(settings.vfx.eatParticleStyle &&
    settings.vfx.eatParticleStyle !== 'auto'
      ? [settings.vfx.eatParticleStyle]
      : []),
  ]);

  return {
    version: 2,
    playerName: '',
    highScore: Math.max(0, Math.floor(legacyHighScore ?? 0)),
    walletBalance: 0,
    totalCoinsEarned: 0,
    totalCoinsSpent: 0,
    dailyRewardCoinsEarned: 0,
    spinCoinsEarned: 0,
    spinRewardsCollected: 0,
    boxStats: {
      totalOpened: 0,
      normalOpened: 0,
      epicOpened: 0,
      premiumOpened: 0,
    },
    chestStats: {
      totalOpened: 0,
      normalOpened: 0,
      epicOpened: 0,
      premiumOpened: 0,
    },
    eligibleGameplayCoins: 0,
    worldRewardProgressCoins: 0,
    pendingWorldRewards: [],
    firstVictoryBonusClaimed: false,
    eligibleBotWins: 0,
    consecutiveBotWins: 0,
    tripleThreatWon: false,
    perfectVictoryWon: false,
    totalMultiplayerFoods: 0,
    totalMultiplayerEliminations: 0,
    firstPlaceFinishes: 0,
    revengeHunterDone: false,
    nemesisOpponentIds: [],
    lastSurvivorWon: false,
    speedWinnerWon: false,
    totalRatsCaught: 0,
    bestSingleMatchScore: 0,
    bestSingleMatchSegments: 0,
    longestSurvivalMs: 0,
    hardBotsWins: 0,
    fastSpeedWins: 0,
    fiveBotWins: 0,
    cleanSweepWon: false,
    levels: createDefaultLevelsState(),
    achievements: createDefaultAchievements(),
    dailyReward: {
      cycleDay: 1,
      lastClaimDate: null,
      lastClaimedCycleDay: null,
      totalClaims: 0,
      currentStreak: 0,
    },
    spinWheel: {
      lastSpinDate: null,
      spinsUsedToday: 0,
      dailyLimit: SPIN_WHEEL_DAILY_LIMIT,
      totalSpins: 0,
      lastWonSegmentId: null,
    },
    rewardTransactions: [],
    claimedTransactionKeys: [],
    ownedSkins,
    ownedBackgrounds,
    ownedMusic,
    ownedSoundPacks,
    ownedSoundEffects: Array.from(ownedSoundEffectsSet),
    ownedVisualEffects: Array.from(ownedVisualEffectsSet),
    purchaseHistory: [],
    mysteryBoxes: [],
    claimedMysteryMilestones: [],
    settings,
  };
}

function nonNegInt(val: unknown, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.floor(val));
}

export function sanitizeSaveData(
  raw: unknown,
  legacySettings?: GameSettings,
  legacyHighScore?: number,
): PlayerSaveDataV2 {
  const fallback = createDefaultSaveData(legacySettings, legacyHighScore);
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const obj = raw as Partial<PlayerSaveDataV2>;
  const settings = sanitizeSettings(obj.settings ?? fallback.settings);

  const playerName =
    typeof obj.playerName === 'string'
      ? obj.playerName.replace(/[\r\n\t]/g, ' ').trim().slice(0, PLAYER_NAME_MAX_LENGTH)
      : '';

  const highScore = Math.max(
    nonNegInt(obj.highScore, 0),
    nonNegInt(legacyHighScore, 0),
  );

  const walletBalance = nonNegInt(obj.walletBalance, 0);
  const totalCoinsEarned = nonNegInt(obj.totalCoinsEarned, walletBalance);

  // Sanitize levels with strict monotonic unlock invariant (Level 1 always unlocked)
  const levels = createDefaultLevelsState();
  const rawLevels =
    obj.levels && typeof obj.levels === 'object' ? obj.levels : {};
  for (let lvl = 1; lvl <= TOTAL_LEVELS; lvl++) {
    const entry = (rawLevels as Record<string, unknown>)[String(lvl)] ??
      (rawLevels as Record<number, unknown>)[lvl];
    if (entry && typeof entry === 'object') {
      const e = entry as Partial<(typeof levels)[number]>;
      levels[lvl] = {
        levelNumber: lvl,
        unlocked: lvl === 1 ? true : Boolean(e.unlocked),
        completed: Boolean(e.completed),
        bestScore: nonNegInt(e.bestScore, 0),
        rewardClaimed: Boolean(e.rewardClaimed),
        config: sanitizeLevelConfig(lvl, e.config),
      };
    }
  }
  // Ensure completion of N guarantees N+1 unlocked
  for (let lvl = 1; lvl < TOTAL_LEVELS; lvl++) {
    if (levels[lvl].completed) {
      levels[lvl + 1].unlocked = true;
    }
  }

  const achievements = createDefaultAchievements();
  const rawAch =
    obj.achievements && typeof obj.achievements === 'object'
      ? (obj.achievements as Record<string, Partial<AchievementRecord>>)
      : {};
  for (const def of ACHIEVEMENTS_CATALOG) {
    const r = rawAch[def.id];
    if (r && typeof r === 'object') {
      const claimed = Boolean(r.claimed);
      const unlocked = claimed || Boolean(r.unlocked);
      achievements[def.id] = {
        id: def.id,
        unlocked,
        claimed,
        unlockedAt: typeof r.unlockedAt === 'number' ? r.unlockedAt : null,
        claimedAt: typeof r.claimedAt === 'number' ? r.claimedAt : null,
      };
    }
  }

  const rawDaily = (obj.dailyReward ?? {}) as Partial<DailyRewardState>;
  const cycleDayNum = nonNegInt(rawDaily.cycleDay, 1);
  const cycleDay = cycleDayNum >= 1 && cycleDayNum <= 7 ? cycleDayNum : 1;
  const lastClaimDate =
    typeof rawDaily.lastClaimDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(rawDaily.lastClaimDate)
      ? rawDaily.lastClaimDate
      : null;
  const lastClaimedDayNum =
    typeof rawDaily.lastClaimedCycleDay === 'number'
      ? rawDaily.lastClaimedCycleDay
      : null;
  const lastClaimedCycleDay =
    lastClaimedDayNum !== null &&
    lastClaimedDayNum >= 1 &&
    lastClaimedDayNum <= 7
      ? lastClaimedDayNum
      : null;

  const claimedTransactionKeys = Array.isArray(obj.claimedTransactionKeys)
    ? Array.from(
        new Set(
          obj.claimedTransactionKeys.filter(
            (k): k is string => typeof k === 'string' && k.length > 0,
          ),
        ),
      )
    : [];

  const rewardTransactions: RewardTransactionRecord[] = Array.isArray(
    obj.rewardTransactions,
  )
    ? obj.rewardTransactions
        .filter(
          (tx): tx is RewardTransactionRecord =>
            Boolean(tx) &&
            typeof tx === 'object' &&
            typeof tx.id === 'string' &&
            typeof tx.label === 'string' &&
            typeof tx.amount === 'number' &&
            tx.amount > 0,
        )
        .slice(0, 120)
    : [];

  // Ownership sets always retain starter cosmetics + free ability skins + currently equipped cosmetics
  const ownedSkinsSet = new Set<string>([
    ...STARTER_SKIN_IDS,
    ...FREE_LEGENDARY_ABILITY_SKIN_IDS,
    settings.selectedSkinId,
  ]);
  if (Array.isArray(obj.ownedSkins)) {
    for (const s of obj.ownedSkins) {
      if (typeof s === 'string') {
        ownedSkinsSet.add(getSkinById(s).id);
      }
    }
  }

  const ownedBgsSet = new Set<BackgroundThemeId>([
    ...STARTER_BACKGROUND_IDS,
    settings.selectedBackgroundId,
  ]);
  if (Array.isArray(obj.ownedBackgrounds)) {
    for (const b of obj.ownedBackgrounds) {
      if (isValidBackgroundId(b)) ownedBgsSet.add(b);
    }
  }

  const ownedMusicSet = new Set<MusicTrackId>([
    ...STARTER_MUSIC_IDS,
    settings.selectedMusicTrackId,
  ]);
  if (Array.isArray(obj.ownedMusic)) {
    for (const m of obj.ownedMusic) {
      if (isValidMusicTrackId(m)) ownedMusicSet.add(m);
    }
  }

  const ownedPacksSet = new Set<SoundPackId>([
    ...STARTER_SOUND_PACK_IDS,
    settings.selectedSoundPackId,
  ]);
  if (Array.isArray(obj.ownedSoundPacks)) {
    for (const p of obj.ownedSoundPacks) {
      if (isValidSoundPackId(p)) ownedPacksSet.add(p);
    }
  }

  const ownedSoundEffectsSet = new Set<SoundEffectId>([
    ...STARTER_SOUND_EFFECT_IDS,
    settings.selectedSoundEffectId,
    ...(settings.selectedClickEffectId ? [settings.selectedClickEffectId] : []),
  ]);
  for (const packId of ownedPacksSet) {
    const pack = getSoundPackById(packId);
    ownedSoundEffectsSet.add(pack.eatEffect);
    ownedSoundEffectsSet.add(pack.collisionEffect);
    ownedSoundEffectsSet.add(pack.clickEffect);
    ownedSoundEffectsSet.add(pack.startEffect);
    ownedSoundEffectsSet.add(pack.scoreEffect);
  }
  if (Array.isArray(obj.ownedSoundEffects)) {
    for (const fx of obj.ownedSoundEffects) {
      if (isValidSoundEffectId(fx)) ownedSoundEffectsSet.add(fx);
    }
  }

  const ownedVisualEffectsSet = new Set<ParticleVariationId>([
    ...STARTER_VISUAL_EFFECT_IDS,
    ...(settings.vfx.eatParticleStyle &&
    settings.vfx.eatParticleStyle !== 'auto'
      ? [settings.vfx.eatParticleStyle]
      : []),
  ]);
  if (Array.isArray(obj.ownedVisualEffects)) {
    for (const vfxId of obj.ownedVisualEffects) {
      if (PARTICLE_VARIATIONS.includes(vfxId as ParticleVariationId)) {
        ownedVisualEffectsSet.add(vfxId as ParticleVariationId);
      }
    }
  }

  const purchaseHistory = Array.isArray(obj.purchaseHistory)
    ? obj.purchaseHistory
        .filter(
          (p) =>
            Boolean(p) &&
            typeof p === 'object' &&
            typeof p.itemId === 'string' &&
            typeof p.price === 'number',
        )
        .slice(0, 120)
    : [];

  const mysteryBoxes: MysteryBoxItem[] = Array.isArray(obj.mysteryBoxes)
    ? obj.mysteryBoxes
        .filter((box): box is MysteryBoxItem => {
          if (!box || typeof box !== 'object') return false;
          const b = box as Partial<MysteryBoxItem>;
          const validTier =
            b.tier === 'normal' || b.tier === 'epic' || b.tier === 'premium';
          return (
            typeof b.id === 'string' &&
            b.id.length > 0 &&
            validTier &&
            typeof b.milestoneLevel === 'number' &&
            Number.isFinite(b.milestoneLevel)
          );
        })
        .map((b): MysteryBoxItem => {
          const r = b.opened && b.reward && typeof b.reward === 'object' ? b.reward : null;
          const rewardType: MysteryBoxRewardResult['rewardType'] =
            r?.rewardType === 'skin' ||
            r?.rewardType === 'background' ||
            r?.rewardType === 'music'
              ? r.rewardType
              : 'coins';
          return {
            id: b.id,
            tier: b.tier,
            milestoneLevel: Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(b.milestoneLevel))),
            earnedAt: typeof b.earnedAt === 'number' && Number.isFinite(b.earnedAt) ? b.earnedAt : 0,
            opened: Boolean(b.opened),
            openedAt:
              b.opened && typeof b.openedAt === 'number' && Number.isFinite(b.openedAt)
                ? b.openedAt
                : null,
            reward: r
              ? {
                  rewardType,
                  coinsAwarded: nonNegInt(r.coinsAwarded, 0),
                  itemId: typeof r.itemId === 'string' ? r.itemId : undefined,
                  itemName: typeof r.itemName === 'string' ? r.itemName : undefined,
                  label: typeof r.label === 'string' ? r.label : 'Mystery Reward',
                }
              : null,
          };
        })
        .slice(0, 60)
    : [];

  const claimedMysteryMilestones = Array.isArray(obj.claimedMysteryMilestones)
    ? Array.from(
        new Set(
          obj.claimedMysteryMilestones.filter(
            (lvl): lvl is number =>
              typeof lvl === 'number' &&
              Number.isInteger(lvl) &&
              MYSTERY_BOX_MILESTONE_LEVELS.includes(lvl),
          ),
        ),
      ).sort((a, b) => a - b)
    : [];

  const purchaseCoinsSum = purchaseHistory.reduce(
    (sum, p) => sum + nonNegInt(p.price, 0),
    0,
  );
  const totalCoinsSpent = Math.max(
    nonNegInt(obj.totalCoinsSpent, 0),
    purchaseCoinsSum,
  );

  const dailyCoinsFromTx = rewardTransactions
    .filter((tx) => tx.source === 'daily_login')
    .reduce((sum, tx) => sum + nonNegInt(tx.amount, 0), 0);
  const dailyRewardCoinsEarned = Math.max(
    nonNegInt(obj.dailyRewardCoinsEarned, 0),
    dailyCoinsFromTx,
  );

  const spinCoinsFromTx = rewardTransactions
    .filter((tx) => tx.source === 'spin_wheel')
    .reduce((sum, tx) => sum + nonNegInt(tx.amount, 0), 0);
  const spinCoinsEarned = Math.max(
    nonNegInt(obj.spinCoinsEarned, 0),
    spinCoinsFromTx,
  );

  const rawSpinObj = (obj.spinWheel ?? {}) as Partial<SpinWheelState>;
  const sanitizedTotalSpins = nonNegInt(rawSpinObj.totalSpins, 0);
  const spinRewardsCollected = Math.max(
    nonNegInt(obj.spinRewardsCollected, 0),
    sanitizedTotalSpins,
  );

  const rawBoxStats = (obj.boxStats ?? {}) as Partial<BoxOpeningStats>;
  const openedBoxes = mysteryBoxes.filter((b) => b.opened);
  const normalOpened = Math.max(
    nonNegInt(rawBoxStats.normalOpened, 0),
    openedBoxes.filter((b) => b.tier === 'normal').length,
  );
  const epicOpened = Math.max(
    nonNegInt(rawBoxStats.epicOpened, 0),
    openedBoxes.filter((b) => b.tier === 'epic').length,
  );
  const premiumOpened = Math.max(
    nonNegInt(rawBoxStats.premiumOpened, 0),
    openedBoxes.filter((b) => b.tier === 'premium').length,
  );
  const boxStats: BoxOpeningStats = {
    totalOpened: Math.max(
      nonNegInt(rawBoxStats.totalOpened, 0),
      normalOpened + epicOpened + premiumOpened,
    ),
    normalOpened,
    epicOpened,
    premiumOpened,
  };

  const dailyTotalClaims = nonNegInt(rawDaily.totalClaims, 0);
  const dailyCurrentStreak =
    typeof rawDaily.currentStreak === 'number' &&
    Number.isFinite(rawDaily.currentStreak)
      ? Math.max(0, Math.floor(rawDaily.currentStreak))
      : lastClaimDate
        ? Math.max(1, lastClaimedCycleDay ?? 1)
        : 0;

  const rawChestStats = (obj.chestStats ?? {}) as Partial<BoxOpeningStats>;
  const chestNormalOpened = nonNegInt(rawChestStats.normalOpened, 0);
  const chestEpicOpened = nonNegInt(rawChestStats.epicOpened, 0);
  const chestPremiumOpened = nonNegInt(rawChestStats.premiumOpened, 0);
  const chestStats: BoxOpeningStats = {
    totalOpened: Math.max(
      nonNegInt(rawChestStats.totalOpened, 0),
      chestNormalOpened + chestEpicOpened + chestPremiumOpened,
    ),
    normalOpened: chestNormalOpened,
    epicOpened: chestEpicOpened,
    premiumOpened: chestPremiumOpened,
  };

  const eligibleGameplayCoins = nonNegInt(obj.eligibleGameplayCoins, 0);
  const worldRewardProgressCoins = nonNegInt(obj.worldRewardProgressCoins, 0) % 100;
  const pendingWorldRewards: PendingWorldReward[] = Array.isArray(obj.pendingWorldRewards)
    ? obj.pendingWorldRewards
        .filter((item): item is PendingWorldReward => {
          if (!item || typeof item !== 'object') return false;
          const p = item as Partial<PendingWorldReward>;
          const validKind = p.entityKind === 'chest' || p.entityKind === 'mystery-box';
          const validTier = p.tier === 'normal' || p.tier === 'epic' || p.tier === 'premium';
          return typeof p.id === 'string' && p.id.length > 0 && validKind && validTier;
        })
        .map((p): PendingWorldReward => ({
          id: p.id,
          entityKind: p.entityKind,
          tier: p.tier,
          source: p.source === 'random_spawn' ? 'random_spawn' : 'coin_milestone',
          unlockedAt: typeof p.unlockedAt === 'number' && Number.isFinite(p.unlockedAt) ? p.unlockedAt : 0,
        }))
        .slice(0, 32)
    : [];

  const sanitized: PlayerSaveDataV2 = {
    version: 2,
    playerName,
    highScore,
    walletBalance,
    totalCoinsEarned,
    totalCoinsSpent,
    dailyRewardCoinsEarned,
    spinCoinsEarned,
    spinRewardsCollected,
    boxStats,
    chestStats,
    eligibleGameplayCoins,
    worldRewardProgressCoins,
    pendingWorldRewards,
    firstVictoryBonusClaimed: Boolean(obj.firstVictoryBonusClaimed),
    eligibleBotWins: nonNegInt(obj.eligibleBotWins, 0),
    consecutiveBotWins: nonNegInt(obj.consecutiveBotWins, 0),
    tripleThreatWon: Boolean(obj.tripleThreatWon),
    perfectVictoryWon: Boolean(obj.perfectVictoryWon),
    totalMultiplayerFoods: nonNegInt(obj.totalMultiplayerFoods, 0),
    totalMultiplayerEliminations: nonNegInt(obj.totalMultiplayerEliminations, 0),
    firstPlaceFinishes: nonNegInt(obj.firstPlaceFinishes, nonNegInt(obj.eligibleBotWins, 0)),
    revengeHunterDone: Boolean(obj.revengeHunterDone),
    nemesisOpponentIds: Array.isArray(obj.nemesisOpponentIds)
      ? Array.from(
          new Set(
            obj.nemesisOpponentIds.filter(
              (id): id is string => typeof id === 'string' && id.length > 0,
            ),
          ),
        ).slice(0, 64)
      : [],
    lastSurvivorWon: Boolean(obj.lastSurvivorWon),
    speedWinnerWon: Boolean(obj.speedWinnerWon),
    totalRatsCaught: nonNegInt(obj.totalRatsCaught, 0),
    bestSingleMatchScore: nonNegInt(obj.bestSingleMatchScore, 0),
    bestSingleMatchSegments: nonNegInt(obj.bestSingleMatchSegments, 0),
    longestSurvivalMs: nonNegInt(obj.longestSurvivalMs, 0),
    hardBotsWins: nonNegInt(obj.hardBotsWins, 0),
    fastSpeedWins: nonNegInt(obj.fastSpeedWins, 0),
    fiveBotWins: nonNegInt(obj.fiveBotWins, 0),
    cleanSweepWon: Boolean(obj.cleanSweepWon),
    levels,
    achievements,
    dailyReward: {
      cycleDay,
      lastClaimDate,
      lastClaimedCycleDay,
      totalClaims: dailyTotalClaims,
      currentStreak: dailyCurrentStreak,
    },
    spinWheel: (() => {
      const lastSpinDate =
        typeof rawSpinObj.lastSpinDate === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(rawSpinObj.lastSpinDate)
          ? rawSpinObj.lastSpinDate
          : null;
      return {
        lastSpinDate,
        spinsUsedToday: nonNegInt(rawSpinObj.spinsUsedToday, 0),
        dailyLimit: SPIN_WHEEL_DAILY_LIMIT,
        totalSpins: sanitizedTotalSpins,
        lastWonSegmentId:
          typeof rawSpinObj.lastWonSegmentId === 'string'
            ? rawSpinObj.lastWonSegmentId
            : null,
      };
    })(),
    rewardTransactions,
    claimedTransactionKeys,
    ownedSkins: Array.from(ownedSkinsSet),
    ownedBackgrounds: Array.from(ownedBgsSet),
    ownedMusic: Array.from(ownedMusicSet),
    ownedSoundPacks: Array.from(ownedPacksSet),
    ownedSoundEffects: Array.from(ownedSoundEffectsSet),
    ownedVisualEffects: Array.from(ownedVisualEffectsSet),
    purchaseHistory,
    mysteryBoxes,
    claimedMysteryMilestones,
    settings,
  };

  return evaluateAchievements(sanitized);
}

export function loadSaveData(): PlayerSaveDataV2 {
  const legacySettings = loadSettings();
  const legacyHighScore = loadHighScore();
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultSaveData(legacySettings, legacyHighScore);
    }
    const raw = window.localStorage.getItem(SAVE_V2_KEY);
    if (!raw) {
      return createDefaultSaveData(legacySettings, legacyHighScore);
    }
    const parsed = JSON.parse(raw) as unknown;
    return sanitizeSaveData(parsed, legacySettings, legacyHighScore);
  } catch {
    return createDefaultSaveData(legacySettings, legacyHighScore);
  }
}

export function persistSaveData(save: PlayerSaveDataV2): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(SAVE_V2_KEY, JSON.stringify(save));
    saveHighScore(save.highScore);
    saveSettings(save.settings);
  } catch {
    // Ignore quota/storage restrictions cleanly
  }
}

// ---------- Daily Login Rewards ----------

export type DailyDayVisualState = 'claimed' | 'available' | 'upcoming';

export interface DailyRewardStatus {
  availableToday: boolean;
  cycleDayToClaim: number; // 1..7
  rewardAmount: number;
  lastClaimDate: string | null;
  todayKey: string;
  days: {
    day: number;
    amount: number;
    state: DailyDayVisualState;
  }[];
}

export function checkDailyRewardAvailability(
  save: PlayerSaveDataV2,
  date: Date | string = new Date(),
): DailyRewardStatus {
  const todayKey = typeof date === 'string' ? date : getLocalDateKey(date);
  const claimedToday = save.dailyReward.lastClaimDate === todayKey;
  const nextCycleDay = save.dailyReward.cycleDay;

  const days: DailyRewardStatus['days'] = [];
  for (let day = 1; day <= 7; day++) {
    const amount = DAILY_REWARD_AMOUNTS[day - 1];
    let state: DailyDayVisualState;
    if (claimedToday) {
      const claimedDay = save.dailyReward.lastClaimedCycleDay ?? 7;
      state = day <= claimedDay ? 'claimed' : 'upcoming';
    } else {
      if (day < nextCycleDay) state = 'claimed';
      else if (day === nextCycleDay) state = 'available';
      else state = 'upcoming';
    }
    days.push({ day, amount, state });
  }

  return {
    availableToday: !claimedToday,
    cycleDayToClaim: nextCycleDay,
    rewardAmount: DAILY_REWARD_AMOUNTS[nextCycleDay - 1] ?? DAILY_REWARD_AMOUNTS[0],
    lastClaimDate: save.dailyReward.lastClaimDate,
    todayKey,
    days,
  };
}

// ---------- Centralized Reward Transaction System ----------

export interface RewardClaimInput {
  source: RewardSource;
  rewardId: string;
  expectedAmount: number;
  dateKey?: string;
  nowMs?: number;
}

export interface RewardClaimResult {
  ok: boolean;
  reason?: string;
  amountAwarded: number;
  save: PlayerSaveDataV2;
  transaction?: RewardTransactionRecord;
}

export function claimRewardTransaction(
  save: PlayerSaveDataV2,
  input: RewardClaimInput,
): RewardClaimResult {
  const dateKey = input.dateKey ?? getLocalDateKey();
  const nowMs = input.nowMs ?? Date.now();
  const { source, rewardId, expectedAmount } = input;

  if (!Number.isFinite(expectedAmount) || expectedAmount <= 0) {
    return { ok: false, reason: 'Invalid reward amount.', amountAwarded: 0, save };
  }

  let authoritativeAmount = 0;
  let txKey = '';
  let label = '';

  if (source === 'level_completion') {
    const match = /^level-(\d+)$/.exec(rewardId);
    const levelNumber = match ? Number.parseInt(match[1], 10) : NaN;
    if (
      !Number.isInteger(levelNumber) ||
      levelNumber < 1 ||
      levelNumber > TOTAL_LEVELS
    ) {
      return { ok: false, reason: 'Invalid level ID.', amountAwarded: 0, save };
    }
    const levelEntry = save.levels[levelNumber];
    if (!levelEntry || !levelEntry.completed) {
      return {
        ok: false,
        reason: 'Level has not been completed.',
        amountAwarded: 0,
        save,
      };
    }
    if (levelEntry.rewardClaimed) {
      return {
        ok: false,
        reason: 'Level reward already claimed.',
        amountAwarded: 0,
        save,
      };
    }
    authoritativeAmount = getDynamicLevelRewardCoins(
      levelNumber,
      levelEntry.config,
    );
    txKey = `level:${levelNumber}`;
    label = `Level ${levelNumber} Completion`;
  } else if (source === 'first_victory_bonus') {
    if (rewardId !== 'first-victory-bonus') {
      return { ok: false, reason: 'Invalid bonus ID.', amountAwarded: 0, save };
    }
    const anyCompleted = Object.values(save.levels).some((l) => l.completed);
    if (!anyCompleted) {
      return {
        ok: false,
        reason: 'No completed level yet.',
        amountAwarded: 0,
        save,
      };
    }
    if (save.firstVictoryBonusClaimed) {
      return {
        ok: false,
        reason: 'First-ever victory bonus already claimed.',
        amountAwarded: 0,
        save,
      };
    }
    authoritativeAmount = FIRST_VICTORY_BONUS_COINS;
    txKey = 'first_victory_bonus';
    label = 'First-Ever Level Victory Bonus';
  } else if (source === 'achievement') {
    const def = ACHIEVEMENT_MAP.get(rewardId as AchievementId);
    if (!def) {
      return {
        ok: false,
        reason: 'Unknown achievement ID.',
        amountAwarded: 0,
        save,
      };
    }
    const rec = save.achievements[def.id];
    if (!rec || !rec.unlocked) {
      return {
        ok: false,
        reason: 'Achievement is still locked.',
        amountAwarded: 0,
        save,
      };
    }
    if (rec.claimed) {
      return {
        ok: false,
        reason: 'Achievement reward already claimed.',
        amountAwarded: 0,
        save,
      };
    }
    authoritativeAmount = def.rewardCoins;
    txKey = `achievement:${def.id}`;
    label = `Achievement: ${def.name}`;
  } else if (source === 'daily_login') {
    const availability = checkDailyRewardAvailability(save, dateKey);
    if (!availability.availableToday) {
      return {
        ok: false,
        reason: 'Daily reward already claimed today.',
        amountAwarded: 0,
        save,
      };
    }
    const expectedId = `daily-day-${availability.cycleDayToClaim}-${dateKey}`;
    if (rewardId !== expectedId) {
      return {
        ok: false,
        reason: 'Daily reward mismatch for current day/cycle.',
        amountAwarded: 0,
        save,
      };
    }
    authoritativeAmount = availability.rewardAmount;
    txKey = `daily:${dateKey}:day${availability.cycleDayToClaim}`;
    label = `Daily Reward · Day ${availability.cycleDayToClaim}`;
  } else if (source === 'spin_wheel') {
    const seg = SPIN_WHEEL_SEGMENTS.find((s) => s.id === rewardId);
    if (!seg) {
      return {
        ok: false,
        reason: 'Unknown Spin the Wheel segment.',
        amountAwarded: 0,
        save,
      };
    }
    const segCoins =
      seg.rewardType === 'coins'
        ? (seg.coinAmount ?? 0)
        : (seg.duplicateCoinFallback ?? 100);
    authoritativeAmount = segCoins;
    txKey = `spin:${dateKey}:${save.spinWheel.totalSpins}`;
    label = `Spin the Wheel · ${seg.label}`;
  } else if (source === 'open_world_victory') {
    if (!rewardId || typeof rewardId !== 'string') {
      return {
        ok: false,
        reason: 'Invalid Open World match ID.',
        amountAwarded: 0,
        save,
      };
    }
    authoritativeAmount = OPEN_WORLD_VICTORY_COINS;
    txKey = `openworld:${rewardId}`;
    label = 'Open World Victory Bonus';
  } else {
    return {
      ok: false,
      reason: 'Unsupported reward source.',
      amountAwarded: 0,
      save,
    };
  }

  if (expectedAmount !== authoritativeAmount) {
    return {
      ok: false,
      reason: 'Reward amount does not match authoritative table.',
      amountAwarded: 0,
      save,
    };
  }

  if (save.claimedTransactionKeys.includes(txKey)) {
    return {
      ok: false,
      reason: 'Duplicate transaction blocked.',
      amountAwarded: 0,
      save,
    };
  }

  const transaction: RewardTransactionRecord = {
    id: `${txKey}:${nowMs}`,
    txKey,
    source,
    rewardId,
    label,
    amount: authoritativeAmount,
    timestamp: nowMs,
    dateKey,
  };

  let nextSave: PlayerSaveDataV2 = {
    ...save,
    walletBalance: save.walletBalance + authoritativeAmount,
    totalCoinsEarned: save.totalCoinsEarned + authoritativeAmount,
    claimedTransactionKeys: [...save.claimedTransactionKeys, txKey],
    rewardTransactions: [transaction, ...save.rewardTransactions].slice(0, 120),
  };

  if (source === 'level_completion') {
    const levelNumber = Number.parseInt(rewardId.replace('level-', ''), 10);
    nextSave = {
      ...nextSave,
      levels: {
        ...nextSave.levels,
        [levelNumber]: {
          ...nextSave.levels[levelNumber],
          rewardClaimed: true,
        },
      },
    };
  } else if (source === 'first_victory_bonus') {
    nextSave = {
      ...nextSave,
      firstVictoryBonusClaimed: true,
    };
  } else if (source === 'achievement') {
    const achId = rewardId as AchievementId;
    nextSave = {
      ...nextSave,
      achievements: {
        ...nextSave.achievements,
        [achId]: {
          ...nextSave.achievements[achId],
          claimed: true,
          claimedAt: nowMs,
        },
      },
    };
  } else if (source === 'daily_login') {
    const claimedDay = save.dailyReward.cycleDay;
    const nextCycleDay = claimedDay >= 7 ? 1 : claimedDay + 1;
    const prevDate = save.dailyReward.lastClaimDate;
    const prevStreak = Math.max(
      0,
      Math.floor(save.dailyReward.currentStreak ?? (prevDate ? 1 : 0)),
    );
    const yesterdayKey = getPreviousLocalDateKey(dateKey);
    const nextStreak = prevDate && yesterdayKey && prevDate === yesterdayKey
      ? prevStreak + 1
      : 1;
    nextSave = {
      ...nextSave,
      dailyRewardCoinsEarned:
        (nextSave.dailyRewardCoinsEarned ?? 0) + authoritativeAmount,
      dailyReward: {
        cycleDay: nextCycleDay,
        lastClaimDate: dateKey,
        lastClaimedCycleDay: claimedDay,
        totalClaims: save.dailyReward.totalClaims + 1,
        currentStreak: nextStreak,
      },
    };
  }

  return {
    ok: true,
    amountAwarded: authoritativeAmount,
    save: nextSave,
    transaction,
  };
}

export function claimDailyReward(
  save: PlayerSaveDataV2,
  date: Date | string = new Date(),
): RewardClaimResult {
  const availability = checkDailyRewardAvailability(save, date);
  if (!availability.availableToday) {
    return {
      ok: false,
      reason: 'Daily reward already claimed today.',
      amountAwarded: 0,
      save,
    };
  }
  return claimRewardTransaction(save, {
    source: 'daily_login',
    rewardId: `daily-day-${availability.cycleDayToClaim}-${availability.todayKey}`,
    expectedAmount: availability.rewardAmount,
    dateKey: availability.todayKey,
  });
}

export function claimAchievementReward(
  save: PlayerSaveDataV2,
  achievementId: AchievementId,
): RewardClaimResult {
  const def = ACHIEVEMENT_MAP.get(achievementId);
  if (!def) {
    return { ok: false, reason: 'Unknown achievement.', amountAwarded: 0, save };
  }
  return claimRewardTransaction(save, {
    source: 'achievement',
    rewardId: achievementId,
    expectedAmount: def.rewardCoins,
  });
}

export function awardOpenWorldVictory(
  save: PlayerSaveDataV2,
  matchId: string,
  nowMs: number = Date.now(),
): RewardClaimResult {
  const res = claimRewardTransaction(save, {
    source: 'open_world_victory',
    rewardId: matchId,
    expectedAmount: OPEN_WORLD_VICTORY_COINS,
    nowMs,
  });
  if (!res.ok) return res;
  const evaluated = evaluateAchievements(res.save, nowMs);
  return {
    ...res,
    save: evaluated,
  };
}

export interface SpinWheelAvailability {
  todayKey: string;
  spinsUsedToday: number;
  dailyLimit: number;
  spinsRemainingToday: number;
  canSpinToday: boolean;
  segments: readonly SpinWheelSegment[];
}

export function checkSpinWheelAvailability(
  save: PlayerSaveDataV2,
  date: Date | string = new Date(),
): SpinWheelAvailability {
  const todayKey = typeof date === 'string' ? date : getLocalDateKey(date);
  const dailyLimit = Math.max(1, save.spinWheel?.dailyLimit ?? SPIN_WHEEL_DAILY_LIMIT);
  const usedOnSameDay =
    save.spinWheel?.lastSpinDate === todayKey
      ? Math.max(0, save.spinWheel.spinsUsedToday)
      : 0;
  const spinsRemainingToday = Math.max(0, dailyLimit - usedOnSameDay);

  return {
    todayKey,
    spinsUsedToday: usedOnSameDay,
    dailyLimit,
    spinsRemainingToday,
    canSpinToday: spinsRemainingToday > 0,
    segments: SPIN_WHEEL_SEGMENTS,
  };
}

export interface SpinWheelAwardResult {
  ok: boolean;
  reason?: string;
  save: PlayerSaveDataV2;
  segment?: SpinWheelSegment;
  coinsAwarded: number;
  unlockedItemName: string | null;
  unlockedCategory: 'skin' | 'background' | 'coins' | null;
  alreadyOwnedFallback: boolean;
}

export function performSpinWheelReward(
  save: PlayerSaveDataV2,
  segmentId: string,
  date: Date | string = new Date(),
  nowMs: number = Date.now(),
): SpinWheelAwardResult {
  const availability = checkSpinWheelAvailability(save, date);
  if (!availability.canSpinToday) {
    return {
      ok: false,
      reason: 'Daily spin limit reached. Come back tomorrow!',
      save,
      coinsAwarded: 0,
      unlockedItemName: null,
      unlockedCategory: null,
      alreadyOwnedFallback: false,
    };
  }

  const segment = SPIN_WHEEL_SEGMENTS.find((s) => s.id === segmentId);
  if (!segment) {
    return {
      ok: false,
      reason: 'Invalid wheel segment.',
      save,
      coinsAwarded: 0,
      unlockedItemName: null,
      unlockedCategory: null,
      alreadyOwnedFallback: false,
    };
  }

  const updatedSpinState: SpinWheelState = {
    lastSpinDate: availability.todayKey,
    spinsUsedToday: availability.spinsUsedToday + 1,
    dailyLimit: availability.dailyLimit,
    totalSpins: (save.spinWheel?.totalSpins ?? 0) + 1,
    lastWonSegmentId: segment.id,
  };

  let workingSave: PlayerSaveDataV2 = {
    ...save,
    spinWheel: updatedSpinState,
  };

  let coinsAwarded = 0;
  let unlockedItemName: string | null = null;
  let unlockedCategory: 'skin' | 'background' | 'coins' = 'coins';
  let alreadyOwnedFallback = false;

  if (segment.rewardType === 'skin' && segment.skinId) {
    const targetSkin = getSkinById(segment.skinId);
    if (workingSave.ownedSkins.includes(targetSkin.id)) {
      alreadyOwnedFallback = true;
      const fallbackCoins = segment.duplicateCoinFallback ?? 100;
      const tx = claimRewardTransaction(workingSave, {
        source: 'spin_wheel',
        rewardId: segment.id,
        expectedAmount: fallbackCoins,
        dateKey: availability.todayKey,
        nowMs,
      });
      if (tx.ok) {
        workingSave = tx.save;
        coinsAwarded = tx.amountAwarded;
      }
      unlockedCategory = 'coins';
      unlockedItemName = `${targetSkin.name} (Owned · +${fallbackCoins} Coins)`;
    } else {
      workingSave = {
        ...workingSave,
        ownedSkins: [...workingSave.ownedSkins, targetSkin.id],
      };
      unlockedCategory = 'skin';
      unlockedItemName = targetSkin.name;
    }
  } else if (segment.rewardType === 'background' && segment.backgroundId) {
    const bgId = segment.backgroundId;
    if (workingSave.ownedBackgrounds.includes(bgId)) {
      alreadyOwnedFallback = true;
      const fallbackCoins = segment.duplicateCoinFallback ?? 100;
      const tx = claimRewardTransaction(workingSave, {
        source: 'spin_wheel',
        rewardId: segment.id,
        expectedAmount: fallbackCoins,
        dateKey: availability.todayKey,
        nowMs,
      });
      if (tx.ok) {
        workingSave = tx.save;
        coinsAwarded = tx.amountAwarded;
      }
      unlockedCategory = 'coins';
      unlockedItemName = `${segment.label} (Owned · +${fallbackCoins} Coins)`;
    } else {
      workingSave = {
        ...workingSave,
        ownedBackgrounds: [...workingSave.ownedBackgrounds, bgId],
      };
      unlockedCategory = 'background';
      unlockedItemName = segment.label;
    }
  } else {
    const coinVal = segment.coinAmount ?? 50;
    const tx = claimRewardTransaction(workingSave, {
      source: 'spin_wheel',
      rewardId: segment.id,
      expectedAmount: coinVal,
      dateKey: availability.todayKey,
      nowMs,
    });
    if (!tx.ok) {
      return {
        ok: false,
        reason: tx.reason ?? 'Could not grant spin reward.',
        save,
        coinsAwarded: 0,
        unlockedItemName: null,
        unlockedCategory: null,
        alreadyOwnedFallback: false,
      };
    }
    workingSave = tx.save;
    coinsAwarded = tx.amountAwarded;
    unlockedCategory = 'coins';
  }

  workingSave = {
    ...workingSave,
    spinRewardsCollected:
      (save.spinRewardsCollected ?? save.spinWheel?.totalSpins ?? 0) + 1,
    spinCoinsEarned: (save.spinCoinsEarned ?? 0) + coinsAwarded,
  };

  workingSave = evaluateAchievements(workingSave, nowMs);

  return {
    ok: true,
    save: workingSave,
    segment,
    coinsAwarded,
    unlockedItemName,
    unlockedCategory,
    alreadyOwnedFallback,
  };
}

// ---------- Achievements Evaluation ----------

export interface LiveMatchStats {
  eliminations: number;
  foodsEaten: number;
  maxSegments: number;
  survivalMs: number;
  score: number;
}

export function getCompletedLevelCount(save: PlayerSaveDataV2): number {
  let count = 0;
  for (let lvl = 1; lvl <= TOTAL_LEVELS; lvl++) {
    if (save.levels[lvl]?.completed) count++;
  }
  return count;
}

export function getClassicCompletedLevelCount(save: PlayerSaveDataV2): number {
  let count = 0;
  for (let lvl = 1; lvl <= 10; lvl++) {
    if (save.levels[lvl]?.completed) count++;
  }
  return count;
}

export function getRegionCompletedLevelCount(
  save: PlayerSaveDataV2,
  minLevel: number,
  maxLevel: number,
): number {
  let count = 0;
  for (let lvl = minLevel; lvl <= maxLevel; lvl++) {
    if (save.levels[lvl]?.completed) count++;
  }
  return count;
}

export function getAchievementProgress(
  save: PlayerSaveDataV2,
  id: AchievementId,
  liveMatch?: LiveMatchStats | null,
): { current: number; target: number; unitLabel: string } {
  const def = ACHIEVEMENT_MAP.get(id);
  const target = def?.target ?? 1;
  const unitLabel = def?.unitLabel ?? '';
  const unlocked = Boolean(save.achievements[id]?.unlocked);

  switch (id) {
    // Original 1..10
    case 'first-victory':
      return { current: Math.min(1, save.eligibleBotWins), target: 1, unitLabel };
    case 'bot-hunter':
      return { current: Math.min(5, save.eligibleBotWins), target: 5, unitLabel };
    case 'champion':
      return { current: Math.min(10, save.eligibleBotWins), target: 10, unitLabel };
    case 'triple-threat':
      return { current: save.tripleThreatWon ? 1 : 0, target: 1, unitLabel };
    case 'level-rookie':
      return { current: save.levels[1]?.completed ? 1 : 0, target: 1, unitLabel };
    case 'level-veteran':
      return { current: save.levels[5]?.completed ? 1 : 0, target: 1, unitLabel };
    case 'level-master':
      return { current: save.levels[10]?.completed ? 1 : 0, target: 1, unitLabel };
    case 'unstoppable':
      return {
        current: unlocked ? 3 : Math.min(3, save.consecutiveBotWins),
        target: 3,
        unitLabel,
      };
    case 'perfect-victory':
      return { current: save.perfectVictoryWon ? 1 : 0, target: 1, unitLabel };
    case 'grand-champion':
      return { current: getClassicCompletedLevelCount(save), target: 10, unitLabel };

    // New 11..40 (Match-scoped reset when not unlocked; lifetime/streak persist)
    case 'double-hunter':
    case 'triple-elimination':
    case 'crowd-slayer':
    case 'assassin':
      return {
        current: unlocked
          ? target
          : Math.min(target, Math.max(0, liveMatch?.eliminations ?? 0)),
        target,
        unitLabel,
      };
    case 'food-frenzy':
      return {
        current: unlocked
          ? target
          : Math.min(target, Math.max(0, liveMatch?.foodsEaten ?? 0)),
        target,
        unitLabel,
      };
    case 'snake-builder':
    case 'snake-giant':
    case 'snake-titan':
    case 'snake-overlord':
    case 'titanic-length':
    case 'leviathan-coil':
      return {
        current: unlocked
          ? target
          : Math.min(target, Math.max(0, liveMatch?.maxSegments ?? 0)),
        target,
        unitLabel,
      };
    case 'speed-winner':
      return {
        current: unlocked || save.speedWinnerWon ? 1 : 0,
        target: 1,
        unitLabel,
      };
    case 'survivor':
    case 'marathon':
    case 'survival-legend':
    case 'double-marathon':
    case 'immortal-coil': {
      const elapsedSec = Math.floor(Math.max(0, liveMatch?.survivalMs ?? 0) / 1000);
      return {
        current: unlocked ? target : Math.min(target, elapsedSec),
        target,
        unitLabel,
      };
    }
    case 'score-chaser':
    case 'score-monster':
    case 'score-legend':
    case 'high-roller':
      return {
        current: unlocked
          ? target
          : Math.min(target, Math.max(0, liveMatch?.score ?? 0)),
        target,
        unitLabel,
      };
    case 'five-time-champion':
    case 'ten-time-champion':
    case 'twenty-five-wins':
    case 'fifty-time-champion':
    case 'apex-overlord':
      return {
        current: unlocked ? target : Math.min(target, save.eligibleBotWins),
        target,
        unitLabel,
      };
    case 'revenge-hunter':
      return {
        current: unlocked || save.revengeHunterDone ? 1 : 0,
        target: 1,
        unitLabel,
      };
    case 'flawless-victory':
      return {
        current: unlocked || save.perfectVictoryWon ? 1 : 0,
        target: 1,
        unitLabel,
      };
    case 'food-master':
    case 'grand-collector':
      return {
        current: unlocked ? target : Math.min(target, save.totalMultiplayerFoods),
        target,
        unitLabel,
      };
    case 'last-survivor':
      return {
        current: unlocked || save.lastSurvivorWon ? 1 : 0,
        target: 1,
        unitLabel,
      };
    case 'win-streak':
    case 'unstoppable-streak':
    case 'unbroken-champion':
      return {
        current: unlocked ? target : Math.min(target, save.consecutiveBotWins),
        target,
        unitLabel,
      };
    case 'elimination-collector':
    case 'hunter-legend':
    case 'multiplayer-master':
    case 'apex-predator':
      return {
        current: unlocked
          ? target
          : Math.min(target, save.totalMultiplayerEliminations),
        target,
        unitLabel,
      };
    case 'top-player':
      return {
        current: unlocked ? target : Math.min(target, save.firstPlaceFinishes),
        target,
        unitLabel,
      };
    case 'rat-tracker':
    case 'rat-exterminator':
      return {
        current: unlocked ? target : Math.min(target, save.totalRatsCaught ?? 0),
        target,
        unitLabel,
      };
    case 'world-traveler':
      return { current: save.levels[20]?.completed ? 1 : 0, target: 1, unitLabel };
    case 'forest-conqueror':
      return {
        current: getRegionCompletedLevelCount(save, 11, 20),
        target: 10,
        unitLabel,
      };
    case 'alpine-master':
      return { current: save.levels[40]?.completed ? 1 : 0, target: 1, unitLabel };
    case 'campaign-legend':
      return { current: getCompletedLevelCount(save), target: TOTAL_LEVELS, unitLabel };
    case 'hardcore-challenger':
      return {
        current: unlocked ? target : Math.min(target, save.hardBotsWins ?? 0),
        target,
        unitLabel,
      };
    case 'blitz-master':
      return {
        current: unlocked ? target : Math.min(target, save.fastSpeedWins ?? 0),
        target,
        unitLabel,
      };
    case 'five-bot-frenzy':
      return {
        current: unlocked ? target : Math.min(target, save.fiveBotWins ?? 0),
        target,
        unitLabel,
      };
    case 'clean-sweep':
      return {
        current: unlocked || save.cleanSweepWon ? 1 : 0,
        target: 1,
        unitLabel,
      };
    case 'coin-tycoon':
      return {
        current: unlocked ? target : Math.min(target, save.totalCoinsEarned),
        target,
        unitLabel,
      };
  }
}

export function evaluateAchievements(
  save: PlayerSaveDataV2,
  nowMs: number = Date.now(),
  liveMatch?: LiveMatchStats | null,
): PlayerSaveDataV2 {
  const completedCount = getCompletedLevelCount(save);
  const classicCompletedCount = getClassicCompletedLevelCount(save);
  const forestCompletedCount = getRegionCompletedLevelCount(save, 11, 20);
  const elims = Math.max(0, liveMatch?.eliminations ?? 0);
  const foods = Math.max(0, liveMatch?.foodsEaten ?? 0);
  const segs = Math.max(0, liveMatch?.maxSegments ?? 0);
  const survivalMs = Math.max(0, liveMatch?.survivalMs ?? 0);
  const matchScore = Math.max(0, liveMatch?.score ?? 0);

  const conditionMet: Record<AchievementId, boolean> = {
    // 1..10
    'first-victory': save.eligibleBotWins >= 1,
    'bot-hunter': save.eligibleBotWins >= 5,
    champion: save.eligibleBotWins >= 10,
    'triple-threat': save.tripleThreatWon,
    'level-rookie': Boolean(save.levels[1]?.completed),
    'level-veteran': Boolean(save.levels[5]?.completed),
    'level-master': Boolean(save.levels[10]?.completed),
    unstoppable: save.consecutiveBotWins >= 3,
    'perfect-victory': save.perfectVictoryWon,
    'grand-champion': classicCompletedCount >= 10,

    // 11..40
    'double-hunter': elims >= 2,
    'food-frenzy': foods >= 30,
    'snake-builder': segs >= 20,
    'speed-winner': save.speedWinnerWon,
    survivor: survivalMs >= 300_000,
    'score-chaser': matchScore >= 500,
    'five-time-champion': save.eligibleBotWins >= 5,
    'revenge-hunter': save.revengeHunterDone,
    'triple-elimination': elims >= 3,
    'flawless-victory': save.perfectVictoryWon,
    'snake-giant': segs >= 50,
    'ten-time-champion': save.eligibleBotWins >= 10,
    'crowd-slayer': elims >= 5,
    'food-master': save.totalMultiplayerFoods >= 100,
    'last-survivor': save.lastSurvivorWon,
    'score-monster': matchScore >= 1000,
    'win-streak': save.consecutiveBotWins >= 3,
    'elimination-collector': save.totalMultiplayerEliminations >= 25,
    marathon: survivalMs >= 600_000,
    'top-player': save.firstPlaceFinishes >= 10,
    'snake-titan': segs >= 75,
    assassin: elims >= 10,
    'twenty-five-wins': save.eligibleBotWins >= 25,
    'unstoppable-streak': save.consecutiveBotWins >= 5,
    'score-legend': matchScore >= 2500,
    'hunter-legend': save.totalMultiplayerEliminations >= 50,
    'survival-legend': survivalMs >= 900_000,
    'snake-overlord': segs >= 100,
    'fifty-time-champion': save.eligibleBotWins >= 50,
    'multiplayer-master': save.totalMultiplayerEliminations >= 100,

    // 41..60 Hard Achievements
    'double-marathon': survivalMs >= 1_200_000,
    'immortal-coil': survivalMs >= 1_500_000,
    'grand-collector': save.totalMultiplayerFoods >= 500,
    'apex-predator': save.totalMultiplayerEliminations >= 200,
    'rat-tracker': (save.totalRatsCaught ?? 0) >= 3,
    'rat-exterminator': (save.totalRatsCaught ?? 0) >= 10,
    'high-roller': matchScore >= 5000,
    'titanic-length': segs >= 125,
    'leviathan-coil': segs >= 150,
    'world-traveler': Boolean(save.levels[20]?.completed),
    'forest-conqueror': forestCompletedCount >= 10,
    'alpine-master': Boolean(save.levels[40]?.completed),
    'campaign-legend': completedCount >= TOTAL_LEVELS,
    'hardcore-challenger': (save.hardBotsWins ?? 0) >= 10,
    'blitz-master': (save.fastSpeedWins ?? 0) >= 10,
    'five-bot-frenzy': (save.fiveBotWins ?? 0) >= 5,
    'unbroken-champion': save.consecutiveBotWins >= 10,
    'clean-sweep': Boolean(save.cleanSweepWon),
    'coin-tycoon': save.totalCoinsEarned >= 5000,
    'apex-overlord': save.eligibleBotWins >= 100,
  };

  let changed = false;
  const nextAchievements = { ...save.achievements };
  for (const def of ACHIEVEMENTS_CATALOG) {
    const existing = nextAchievements[def.id] ?? {
      id: def.id,
      unlocked: false,
      claimed: false,
      unlockedAt: null,
      claimedAt: null,
    };
    if (!existing.unlocked && conditionMet[def.id]) {
      changed = true;
      nextAchievements[def.id] = {
        ...existing,
        unlocked: true,
        unlockedAt: nowMs,
      };
    }
  }

  return changed ? { ...save, achievements: nextAchievements } : save;
}

export interface LiveMatchProgressInput {
  foodsDelta?: number;
  ratsCaughtDelta?: number;
  playerEliminatedVictimIds?: string[];
  eliminatedPlayerByOpponentId?: string | null;
  liveMatch: LiveMatchStats;
  nowMs?: number;
}

export function applyLiveMatchProgress(
  save: PlayerSaveDataV2,
  input: LiveMatchProgressInput,
): {
  save: PlayerSaveDataV2;
  newlyUnlockedAchievements: AchievementId[];
} {
  const nowMs = input.nowMs ?? Date.now();
  const foodsDelta = Math.max(0, Math.floor(input.foodsDelta ?? 0));
  const ratsDelta = Math.max(0, Math.floor(input.ratsCaughtDelta ?? 0));
  const kills = input.playerEliminatedVictimIds ?? [];

  const previouslyUnlocked = new Set<AchievementId>(
    ACHIEVEMENTS_CATALOG.filter((a) => save.achievements[a.id]?.unlocked).map(
      (a) => a.id,
    ),
  );

  let nextSave: PlayerSaveDataV2 = {
    ...save,
    totalMultiplayerFoods: save.totalMultiplayerFoods + foodsDelta,
    totalMultiplayerEliminations:
      save.totalMultiplayerEliminations + kills.length,
    totalRatsCaught: (save.totalRatsCaught ?? 0) + ratsDelta,
    bestSingleMatchScore: Math.max(
      save.bestSingleMatchScore ?? 0,
      Math.max(0, Math.floor(input.liveMatch.score)),
    ),
    bestSingleMatchSegments: Math.max(
      save.bestSingleMatchSegments ?? 0,
      Math.max(0, Math.floor(input.liveMatch.maxSegments)),
    ),
    longestSurvivalMs: Math.max(
      save.longestSurvivalMs ?? 0,
      Math.max(0, Math.floor(input.liveMatch.survivalMs)),
    ),
  };

  // Check Revenge Hunter against nemeses recorded from PREVIOUS matches BEFORE recording current death
  if (
    !nextSave.revengeHunterDone &&
    kills.length > 0 &&
    kills.some((victimId) => nextSave.nemesisOpponentIds.includes(victimId))
  ) {
    nextSave.revengeHunterDone = true;
  }

  // Record opponent who eliminated the player so a future match elimination triggers Revenge Hunter
  if (
    input.eliminatedPlayerByOpponentId &&
    !nextSave.nemesisOpponentIds.includes(input.eliminatedPlayerByOpponentId)
  ) {
    nextSave.nemesisOpponentIds = [
      ...nextSave.nemesisOpponentIds,
      input.eliminatedPlayerByOpponentId,
    ].slice(-64);
  }

  nextSave = evaluateAchievements(nextSave, nowMs, input.liveMatch);

  const newlyUnlockedAchievements = ACHIEVEMENTS_CATALOG.filter(
    (a) =>
      nextSave.achievements[a.id]?.unlocked && !previouslyUnlocked.has(a.id),
  ).map((a) => a.id);

  return {
    save: nextSave,
    newlyUnlockedAchievements,
  };
}

// ---------- Match Outcomes (Play with Bot & Level Mode) ----------

export interface MatchOutcomeInput {
  won: boolean;
  eligible: boolean; // false if abandoned, restarted mid-match, or invalid
  botCount: BotMatchCount;
  score: number;
  playerHadZeroCollisions: boolean;
  levelNumber?: number; // present only in Level Mode
  matchDurationMs?: number;
  liveMatch?: LiveMatchStats;
  isFirstPlace?: boolean;
  botDifficulty?: BotDifficulty;
  botSpeed?: BotSpeed;
  ratsCaughtDelta?: number;
  rng?: () => number;
}

export interface LevelMatchRewardBreakdown {
  levelNumber: number;
  levelCoinsAwarded: number;
  firstVictoryBonusAwarded: number;
  totalCoinsAwarded: number;
  alreadyClaimedBefore: boolean;
  walletBalanceAfter: number;
  newlyUnlockedLevel: number | null;
  isCampaignComplete: boolean;
  unlockedMysteryBox?: MysteryBoxItem | null;
}

export interface MatchOutcomeResult {
  save: PlayerSaveDataV2;
  newlyUnlockedAchievements: AchievementId[];
  levelRewardResult?: LevelMatchRewardBreakdown;
}

export function pickRandomMysteryBoxTier(
  rng: () => number = Math.random,
): MysteryBoxTier {
  const roll = Math.max(0, Math.min(0.9999999, rng()));
  if (roll < 0.5) return 'normal';
  if (roll < 0.82) return 'epic';
  return 'premium';
}

export function recordMatchOutcome(
  save: PlayerSaveDataV2,
  outcome: MatchOutcomeInput,
  nowMs: number = Date.now(),
): MatchOutcomeResult {
  const previouslyUnlocked = new Set<AchievementId>(
    ACHIEVEMENTS_CATALOG.filter((a) => save.achievements[a.id]?.unlocked).map(
      (a) => a.id,
    ),
  );

  let nextSave: PlayerSaveDataV2 = { ...save };

  // Non-eligible outcomes (abandoned / restarted) or losses reset streak and NEVER award coins or wins
  if (!outcome.eligible || !outcome.won) {
    nextSave.consecutiveBotWins = 0;

    if (outcome.levelNumber && outcome.levelNumber >= 1 && outcome.levelNumber <= TOTAL_LEVELS) {
      const curLevel = nextSave.levels[outcome.levelNumber];
      const safeScore = Math.max(0, Math.floor(outcome.score));
      if (curLevel && safeScore > curLevel.bestScore) {
        nextSave = {
          ...nextSave,
          levels: {
            ...nextSave.levels,
            [outcome.levelNumber]: {
              ...curLevel,
              bestScore: safeScore,
            },
          },
        };
      }
    }

    if (outcome.liveMatch) {
      nextSave = evaluateAchievements(nextSave, nowMs, outcome.liveMatch);
    } else {
      nextSave = evaluateAchievements(nextSave, nowMs);
    }

    const unlockedOnLoss = ACHIEVEMENTS_CATALOG.filter(
      (a) =>
        nextSave.achievements[a.id]?.unlocked && !previouslyUnlocked.has(a.id),
    ).map((a) => a.id);

    return {
      save: nextSave,
      newlyUnlockedAchievements: unlockedOnLoss,
    };
  }

  // Genuine win! Update cumulative & streak counters
  nextSave.eligibleBotWins = save.eligibleBotWins + 1;
  nextSave.consecutiveBotWins = save.consecutiveBotWins + 1;
  if (outcome.isFirstPlace !== false) {
    nextSave.firstPlaceFinishes = save.firstPlaceFinishes + 1;
  }
  if (outcome.botCount === 3) {
    nextSave.tripleThreatWon = true;
  }
  if (outcome.botCount >= 5) {
    nextSave.lastSurvivorWon = true;
    nextSave.fiveBotWins = (save.fiveBotWins ?? 0) + 1;
    if (outcome.playerHadZeroCollisions) {
      nextSave.cleanSweepWon = true;
    }
  }
  if (outcome.botDifficulty === 'hard') {
    nextSave.hardBotsWins = (save.hardBotsWins ?? 0) + 1;
  }
  if (outcome.botSpeed === 'fast') {
    nextSave.fastSpeedWins = (save.fastSpeedWins ?? 0) + 1;
  }
  if (outcome.ratsCaughtDelta && outcome.ratsCaughtDelta > 0) {
    nextSave.totalRatsCaught = (save.totalRatsCaught ?? 0) + Math.floor(outcome.ratsCaughtDelta);
  }
  if (outcome.playerHadZeroCollisions) {
    nextSave.perfectVictoryWon = true;
  }
  if (
    typeof outcome.matchDurationMs === 'number' &&
    outcome.matchDurationMs >= 0 &&
    outcome.matchDurationMs < 180_000
  ) {
    nextSave.speedWinnerWon = true;
  }

  let levelRewardResult: LevelMatchRewardBreakdown | undefined;

  if (
    outcome.levelNumber &&
    outcome.levelNumber >= 1 &&
    outcome.levelNumber <= TOTAL_LEVELS
  ) {
    const lvl = outcome.levelNumber;
    const prevEntry = nextSave.levels[lvl];
    const alreadyClaimedBefore = Boolean(prevEntry?.rewardClaimed);
    const safeScore = Math.max(0, Math.floor(outcome.score));

    const updatedLevels = {
      ...nextSave.levels,
      [lvl]: {
        ...prevEntry,
        unlocked: true,
        completed: true,
        bestScore: Math.max(prevEntry?.bestScore ?? 0, safeScore),
      },
    };

    let newlyUnlockedLevel: number | null = null;
    if (lvl < TOTAL_LEVELS && !updatedLevels[lvl + 1].unlocked) {
      updatedLevels[lvl + 1] = {
        ...updatedLevels[lvl + 1],
        unlocked: true,
      };
      newlyUnlockedLevel = lvl + 1;
    }

    nextSave = {
      ...nextSave,
      levels: updatedLevels,
    };

    let levelCoinsAwarded = 0;
    if (!alreadyClaimedBefore) {
      const expectedLevelCoins = getDynamicLevelRewardCoins(
        lvl,
        prevEntry?.config ?? createDefaultLevelConfig(lvl),
      );
      const levelTx = claimRewardTransaction(nextSave, {
        source: 'level_completion',
        rewardId: `level-${lvl}`,
        expectedAmount: expectedLevelCoins,
        nowMs,
      });
      if (levelTx.ok) {
        nextSave = levelTx.save;
        levelCoinsAwarded = levelTx.amountAwarded;
      }
    }

    let firstVictoryBonusAwarded = 0;
    if (!nextSave.firstVictoryBonusClaimed) {
      const bonusTx = claimRewardTransaction(nextSave, {
        source: 'first_victory_bonus',
        rewardId: 'first-victory-bonus',
        expectedAmount: FIRST_VICTORY_BONUS_COINS,
        nowMs,
      });
      if (bonusTx.ok) {
        nextSave = bonusTx.save;
        firstVictoryBonusAwarded = bonusTx.amountAwarded;
      }
    }

    let unlockedMysteryBox: MysteryBoxItem | null = null;
    const claimedMilestones = nextSave.claimedMysteryMilestones ?? [];
    if (isMysteryBoxMilestoneLevel(lvl) && !claimedMilestones.includes(lvl)) {
      const box: MysteryBoxItem = {
        id: `mystery-lvl-${lvl}-${nowMs}`,
        tier: pickRandomMysteryBoxTier(outcome.rng),
        milestoneLevel: lvl,
        earnedAt: nowMs,
        opened: false,
        openedAt: null,
        reward: null,
      };
      unlockedMysteryBox = box;
      nextSave = {
        ...nextSave,
        mysteryBoxes: [box, ...(nextSave.mysteryBoxes ?? [])],
        claimedMysteryMilestones: [...claimedMilestones, lvl].sort((a, b) => a - b),
      };
    }

    levelRewardResult = {
      levelNumber: lvl,
      levelCoinsAwarded,
      firstVictoryBonusAwarded,
      totalCoinsAwarded: levelCoinsAwarded + firstVictoryBonusAwarded,
      alreadyClaimedBefore,
      walletBalanceAfter: nextSave.walletBalance,
      newlyUnlockedLevel,
      isCampaignComplete: lvl === TOTAL_LEVELS,
      unlockedMysteryBox,
    };
  }

  nextSave = evaluateAchievements(nextSave, nowMs, outcome.liveMatch);

  const newlyUnlockedAchievements = ACHIEVEMENTS_CATALOG.filter(
    (a) =>
      nextSave.achievements[a.id]?.unlocked && !previouslyUnlocked.has(a.id),
  ).map((a) => a.id);

  return {
    save: nextSave,
    newlyUnlockedAchievements,
    levelRewardResult,
  };
}

// ---------- Mystery Box Opening ----------

export interface OpenMysteryBoxResult {
  ok: boolean;
  reason?: string;
  save: PlayerSaveDataV2;
  box?: MysteryBoxItem;
  reward?: MysteryBoxRewardResult;
}

export type MysteryBoxOpenResult = OpenMysteryBoxResult;

export function openMysteryBox(
  save: PlayerSaveDataV2,
  boxId: string,
  rng: () => number = Math.random,
  nowMs: number = Date.now(),
): OpenMysteryBoxResult {
  const boxes = save.mysteryBoxes ?? [];
  const target = boxes.find((b) => b.id === boxId);
  if (!target) {
    return { ok: false, reason: 'Mystery Box not found.', save };
  }
  if (target.opened) {
    return { ok: false, reason: 'This Mystery Box has already been opened.', save };
  }

  const pick = <T,>(arr: readonly T[]): T | null => {
    if (arr.length === 0) return null;
    const idx = Math.min(arr.length - 1, Math.floor(Math.max(0, Math.min(0.9999999, rng())) * arr.length));
    return arr[idx] ?? null;
  };

  const roll = Math.max(0, Math.min(0.9999999, rng()));
  let nextSave: PlayerSaveDataV2 = { ...save };
  let reward: MysteryBoxRewardResult | null = null;

  if (target.tier === 'normal') {
    const unownedNormalSkins = SHOP_CATALOG.filter(
      (i) =>
        i.category === 'skins' &&
        i.skinCategory === 'normal' &&
        i.price > 0 &&
        !nextSave.ownedSkins.includes(i.id),
    );
    const unownedBasicBgs = SHOP_CATALOG.filter(
      (i) =>
        i.category === 'backgrounds' &&
        i.price > 0 &&
        i.price <= 200 &&
        !nextSave.ownedBackgrounds.includes(i.id as BackgroundThemeId),
    );
    const unownedBasicMusic = SHOP_CATALOG.filter(
      (i) =>
        i.category === 'music' &&
        i.price > 0 &&
        i.price <= 250 &&
        !nextSave.ownedMusic.includes(i.id as MusicTrackId),
    );

    if (roll < 0.45 && unownedNormalSkins.length > 0) {
      const picked = pick(unownedNormalSkins);
      if (picked) {
        nextSave = { ...nextSave, ownedSkins: [...nextSave.ownedSkins, picked.id] };
        reward = {
          rewardType: 'skin',
          coinsAwarded: 0,
          itemId: picked.id,
          itemName: picked.name,
          label: `${picked.name} Skin`,
        };
      }
    } else if (roll < 0.65 && (unownedBasicBgs.length > 0 || unownedBasicMusic.length > 0)) {
      const pool = [...unownedBasicBgs, ...unownedBasicMusic];
      const picked = pick(pool);
      if (picked) {
        if (picked.category === 'backgrounds') {
          nextSave = {
            ...nextSave,
            ownedBackgrounds: [...nextSave.ownedBackgrounds, picked.id as BackgroundThemeId],
          };
          reward = {
            rewardType: 'background',
            coinsAwarded: 0,
            itemId: picked.id,
            itemName: picked.name,
            label: `${picked.name} Theme`,
          };
        } else {
          nextSave = {
            ...nextSave,
            ownedMusic: [...nextSave.ownedMusic, picked.id as MusicTrackId],
          };
          reward = {
            rewardType: 'music',
            coinsAwarded: 0,
            itemId: picked.id,
            itemName: picked.name,
            label: `${picked.name} Track`,
          };
        }
      }
    }

    if (!reward) {
      const coinOptions = [120, 150, 180, 220, 250];
      const coins = pick(coinOptions) ?? 150;
      reward = {
        rewardType: 'coins',
        coinsAwarded: coins,
        label: `+${coins} Coins`,
      };
    }
  } else if (target.tier === 'epic') {
    const unownedEpicSkins = SHOP_CATALOG.filter(
      (i) =>
        i.category === 'skins' &&
        (i.skinCategory === 'epic' || (i.skinCategory === 'normal' && i.price >= 600)) &&
        !nextSave.ownedSkins.includes(i.id),
    );
    const unownedCustom = SHOP_CATALOG.filter(
      (i) =>
        ((i.category === 'backgrounds' &&
          !nextSave.ownedBackgrounds.includes(i.id as BackgroundThemeId)) ||
          (i.category === 'music' &&
            !nextSave.ownedMusic.includes(i.id as MusicTrackId))) &&
        i.price >= 180,
    );

    if (roll < 0.5 && unownedEpicSkins.length > 0) {
      const picked = pick(unownedEpicSkins);
      if (picked) {
        nextSave = { ...nextSave, ownedSkins: [...nextSave.ownedSkins, picked.id] };
        reward = {
          rewardType: 'skin',
          coinsAwarded: 0,
          itemId: picked.id,
          itemName: picked.name,
          label: `${picked.name} Skin`,
        };
      }
    } else if (roll < 0.72 && unownedCustom.length > 0) {
      const picked = pick(unownedCustom);
      if (picked) {
        if (picked.category === 'backgrounds') {
          nextSave = {
            ...nextSave,
            ownedBackgrounds: [...nextSave.ownedBackgrounds, picked.id as BackgroundThemeId],
          };
          reward = {
            rewardType: 'background',
            coinsAwarded: 0,
            itemId: picked.id,
            itemName: picked.name,
            label: `${picked.name} Theme`,
          };
        } else {
          nextSave = {
            ...nextSave,
            ownedMusic: [...nextSave.ownedMusic, picked.id as MusicTrackId],
          };
          reward = {
            rewardType: 'music',
            coinsAwarded: 0,
            itemId: picked.id,
            itemName: picked.name,
            label: `${picked.name} Track`,
          };
        }
      }
    }

    if (!reward) {
      const coinOptions = [350, 420, 500, 600];
      const coins = pick(coinOptions) ?? 450;
      reward = {
        rewardType: 'coins',
        coinsAwarded: coins,
        label: `+${coins} Coins`,
      };
    }
  } else {
    // 'premium' tier — NEVER rewards legendary skins or boxes
    const unownedPremiumSkins = SHOP_CATALOG.filter(
      (i) =>
        i.category === 'skins' &&
        i.skinCategory === 'premium' &&
        !nextSave.ownedSkins.includes(i.id),
    );
    const unownedEpicFallbackSkins = SHOP_CATALOG.filter(
      (i) =>
        i.category === 'skins' &&
        i.skinCategory === 'epic' &&
        !nextSave.ownedSkins.includes(i.id),
    );
    const unownedPremiumCustom = SHOP_CATALOG.filter(
      (i) =>
        ((i.category === 'backgrounds' &&
          !nextSave.ownedBackgrounds.includes(i.id as BackgroundThemeId)) ||
          (i.category === 'music' &&
            !nextSave.ownedMusic.includes(i.id as MusicTrackId))) &&
        i.price >= 350,
    );

    if (roll < 0.55 && (unownedPremiumSkins.length > 0 || unownedEpicFallbackSkins.length > 0)) {
      const picked = pick(
        unownedPremiumSkins.length > 0 ? unownedPremiumSkins : unownedEpicFallbackSkins,
      );
      if (picked) {
        nextSave = { ...nextSave, ownedSkins: [...nextSave.ownedSkins, picked.id] };
        reward = {
          rewardType: 'skin',
          coinsAwarded: 0,
          itemId: picked.id,
          itemName: picked.name,
          label: `${picked.name} Skin`,
        };
      }
    } else if (roll < 0.72 && unownedPremiumCustom.length > 0) {
      const picked = pick(unownedPremiumCustom);
      if (picked) {
        if (picked.category === 'backgrounds') {
          nextSave = {
            ...nextSave,
            ownedBackgrounds: [...nextSave.ownedBackgrounds, picked.id as BackgroundThemeId],
          };
          reward = {
            rewardType: 'background',
            coinsAwarded: 0,
            itemId: picked.id,
            itemName: picked.name,
            label: `${picked.name} Theme`,
          };
        } else {
          nextSave = {
            ...nextSave,
            ownedMusic: [...nextSave.ownedMusic, picked.id as MusicTrackId],
          };
          reward = {
            rewardType: 'music',
            coinsAwarded: 0,
            itemId: picked.id,
            itemName: picked.name,
            label: `${picked.name} Track`,
          };
        }
      }
    }

    if (!reward) {
      const coinOptions = [750, 900, 1050, 1200];
      const coins = pick(coinOptions) ?? 900;
      reward = {
        rewardType: 'coins',
        coinsAwarded: coins,
        label: `+${coins} Coins`,
      };
    }
  }

  if (reward.coinsAwarded > 0) {
    const txKey = `mystery:${target.id}`;
    if (!nextSave.claimedTransactionKeys.includes(txKey)) {
      const dateKey = getLocalDateKey(new Date(nowMs));
      const tx: RewardTransactionRecord = {
        id: `${txKey}:${nowMs}`,
        txKey,
        source: 'mystery_box',
        rewardId: target.id,
        label: `${target.tier.toUpperCase()} Mystery Box (Lvl ${target.milestoneLevel})`,
        amount: reward.coinsAwarded,
        timestamp: nowMs,
        dateKey,
      };
      nextSave = {
        ...nextSave,
        walletBalance: nextSave.walletBalance + reward.coinsAwarded,
        totalCoinsEarned: nextSave.totalCoinsEarned + reward.coinsAwarded,
        claimedTransactionKeys: [...nextSave.claimedTransactionKeys, txKey],
        rewardTransactions: [tx, ...nextSave.rewardTransactions].slice(0, 120),
      };
    }
  }

  const updatedBox: MysteryBoxItem = {
    ...target,
    opened: true,
    openedAt: nowMs,
    reward,
  };

  const prevBoxStats = nextSave.boxStats ?? {
    totalOpened: boxes.filter((b) => b.opened).length,
    normalOpened: boxes.filter((b) => b.opened && b.tier === 'normal').length,
    epicOpened: boxes.filter((b) => b.opened && b.tier === 'epic').length,
    premiumOpened: boxes.filter((b) => b.opened && b.tier === 'premium').length,
  };

  const updatedBoxStats: BoxOpeningStats = {
    totalOpened: prevBoxStats.totalOpened + 1,
    normalOpened: prevBoxStats.normalOpened + (target.tier === 'normal' ? 1 : 0),
    epicOpened: prevBoxStats.epicOpened + (target.tier === 'epic' ? 1 : 0),
    premiumOpened: prevBoxStats.premiumOpened + (target.tier === 'premium' ? 1 : 0),
  };

  nextSave = {
    ...nextSave,
    mysteryBoxes: boxes.map((b) => (b.id === target.id ? updatedBox : b)),
    boxStats: updatedBoxStats,
  };

  nextSave = evaluateAchievements(nextSave, nowMs);

  return {
    ok: true,
    save: nextSave,
    box: updatedBox,
    reward,
  };
}

// ---------- Rewards Overview Summary ----------

export interface RewardsOverviewSummary {
  walletBalance: number;
  totalCoinsEarned: number;
  dailyAvailable: boolean;
  dailyAmount: number;
  dailyCycleDay: number;
  unlockedAchievementsCount: number;
  claimedAchievementsCount: number;
  unclaimedAchievementsCount: number;
  unopenedMysteryBoxesCount: number;
  mysteryMilestoneEarnedCount: number;
  totalClaimableItemsCount: number;
  hasNotification: boolean;
}

export function getRewardsOverview(
  save: PlayerSaveDataV2,
  date: Date | string = new Date(),
): RewardsOverviewSummary {
  const daily = checkDailyRewardAvailability(save, date);
  let unlocked = 0;
  let claimed = 0;
  for (const def of ACHIEVEMENTS_CATALOG) {
    const rec = save.achievements[def.id];
    if (rec?.unlocked) unlocked++;
    if (rec?.claimed) claimed++;
  }
  const unclaimedAchievementsCount = Math.max(0, unlocked - claimed);
  const unopenedMysteryBoxesCount = (save.mysteryBoxes ?? []).filter(
    (b) => !b.opened,
  ).length;
  const mysteryMilestoneEarnedCount = (save.claimedMysteryMilestones ?? []).length;
  const totalClaimableItemsCount =
    (daily.availableToday ? 1 : 0) +
    unclaimedAchievementsCount +
    unopenedMysteryBoxesCount;

  return {
    walletBalance: save.walletBalance,
    totalCoinsEarned: save.totalCoinsEarned,
    dailyAvailable: daily.availableToday,
    dailyAmount: daily.rewardAmount,
    dailyCycleDay: daily.cycleDayToClaim,
    unlockedAchievementsCount: unlocked,
    claimedAchievementsCount: claimed,
    unclaimedAchievementsCount,
    unopenedMysteryBoxesCount,
    mysteryMilestoneEarnedCount,
    totalClaimableItemsCount,
    hasNotification: totalClaimableItemsCount > 0,
  };
}

// ---------- Shop Purchase & Ownership Helpers ----------

export function isCosmeticOwned(
  save: PlayerSaveDataV2,
  category: ShopCategory,
  itemId: string,
): boolean {
  switch (category) {
    case 'skins':
      return save.ownedSkins.includes(itemId);
    case 'backgrounds':
      return save.ownedBackgrounds.includes(itemId as BackgroundThemeId);
    case 'music':
      return save.ownedMusic.includes(itemId as MusicTrackId);
    case 'sound-packs':
      return save.ownedSoundPacks.includes(itemId as SoundPackId);
    case 'sound-effects':
      return (save.ownedSoundEffects ?? STARTER_SOUND_EFFECT_IDS).includes(
        itemId as SoundEffectId,
      );
    case 'visual-effects':
      return (save.ownedVisualEffects ?? STARTER_VISUAL_EFFECT_IDS).includes(
        itemId as ParticleVariationId,
      );
  }
}

export function isCosmeticEquipped(
  save: PlayerSaveDataV2,
  category: ShopCategory,
  itemId: string,
): boolean {
  switch (category) {
    case 'skins':
      return save.settings.selectedSkinId === itemId;
    case 'backgrounds':
      return save.settings.selectedBackgroundId === itemId;
    case 'music':
      return save.settings.selectedMusicTrackId === itemId;
    case 'sound-packs':
      return save.settings.selectedSoundPackId === itemId;
    case 'sound-effects':
      return (
        save.settings.selectedSoundEffectId === itemId ||
        (save.settings.selectedClickEffectId ?? 'menu-blip') === itemId
      );
    case 'visual-effects':
      return save.settings.vfx.eatParticleStyle === itemId;
  }
}

export interface ShopPurchaseResult {
  ok: boolean;
  reason?: string;
  insufficientFunds?: boolean;
  requiredCoins?: number;
  currentBalance?: number;
  save: PlayerSaveDataV2;
}

export function purchaseShopItem(
  save: PlayerSaveDataV2,
  category: ShopCategory,
  itemId: string,
  nowMs: number = Date.now(),
): ShopPurchaseResult {
  const item = getShopItem(category, itemId);
  if (!item) {
    return { ok: false, reason: 'Item not found in shop.', save };
  }

  if (isCosmeticOwned(save, category, itemId)) {
    return { ok: false, reason: 'Item is already owned.', save };
  }

  if (item.price < 0 || !Number.isFinite(item.price)) {
    return { ok: false, reason: 'Invalid item price.', save };
  }

  if (save.walletBalance < item.price) {
    return {
      ok: false,
      insufficientFunds: true,
      requiredCoins: item.price,
      currentBalance: save.walletBalance,
      reason: `Insufficient coins: requires ${item.price} coins, you have ${save.walletBalance} coins.`,
      save,
    };
  }

  const nextBalance = save.walletBalance - item.price;
  if (nextBalance < 0) {
    return {
      ok: false,
      insufficientFunds: true,
      requiredCoins: item.price,
      currentBalance: save.walletBalance,
      reason: 'Negative balance prevented.',
      save,
    };
  }

  const nextSave: PlayerSaveDataV2 = {
    ...save,
    walletBalance: nextBalance,
    totalCoinsSpent: (save.totalCoinsSpent ?? 0) + item.price,
    purchaseHistory: [
      { itemId, category, price: item.price, timestamp: nowMs },
      ...save.purchaseHistory,
    ].slice(0, 120),
  };

  if (category === 'skins') {
    nextSave.ownedSkins = [...save.ownedSkins, itemId];
  } else if (category === 'backgrounds') {
    nextSave.ownedBackgrounds = [
      ...save.ownedBackgrounds,
      itemId as BackgroundThemeId,
    ];
  } else if (category === 'music') {
    nextSave.ownedMusic = [...save.ownedMusic, itemId as MusicTrackId];
  } else if (category === 'sound-packs') {
    const pack = getSoundPackById(itemId);
    nextSave.ownedSoundPacks = [...save.ownedSoundPacks, itemId as SoundPackId];
    nextSave.ownedSoundEffects = Array.from(
      new Set<SoundEffectId>([
        ...(save.ownedSoundEffects ?? STARTER_SOUND_EFFECT_IDS),
        pack.eatEffect,
        pack.collisionEffect,
        pack.clickEffect,
        pack.startEffect,
        pack.scoreEffect,
      ]),
    );
  } else if (category === 'sound-effects') {
    nextSave.ownedSoundEffects = Array.from(
      new Set<SoundEffectId>([
        ...(save.ownedSoundEffects ?? STARTER_SOUND_EFFECT_IDS),
        itemId as SoundEffectId,
      ]),
    );
  } else if (category === 'visual-effects') {
    nextSave.ownedVisualEffects = Array.from(
      new Set<ParticleVariationId>([
        ...(save.ownedVisualEffects ?? STARTER_VISUAL_EFFECT_IDS),
        itemId as ParticleVariationId,
      ]),
    );
  }

  return { ok: true, save: nextSave };
}

export function equipOwnedCosmetic(
  save: PlayerSaveDataV2,
  category: ShopCategory,
  itemId: string,
): { ok: boolean; reason?: string; save: PlayerSaveDataV2 } {
  if (!isCosmeticOwned(save, category, itemId)) {
    return {
      ok: false,
      reason: 'Purchase this item in the Shop before equipping.',
      save,
    };
  }

  const settings = { ...save.settings, vfx: { ...save.settings.vfx } };
  if (category === 'skins') {
    settings.selectedSkinId = itemId;
    const exclusiveAbility = getExclusiveLegendaryAbility(itemId);
    if (exclusiveAbility?.id === 'infinite-magnet') {
      settings.infiniteMagnetEnabled = true;
    } else if (exclusiveAbility?.id === 'infinite-shield') {
      settings.infiniteShieldEnabled = true;
    } else if (exclusiveAbility?.id === 'triple-fruit') {
      settings.tripleFruitEnabled = true;
    }
  } else if (category === 'backgrounds') {
    settings.selectedBackgroundId = itemId as BackgroundThemeId;
  } else if (category === 'music') {
    settings.selectedMusicTrackId = itemId as MusicTrackId;
  } else if (category === 'sound-packs') {
    const pack = getSoundPackById(itemId);
    settings.selectedSoundPackId = pack.id;
    settings.selectedSoundEffectId = pack.eatEffect;
    settings.selectedClickEffectId = pack.clickEffect;
  } else if (category === 'sound-effects') {
    if (
      itemId === 'menu-blip' ||
      itemId === 'arcade-turn' ||
      itemId === 'pause-down' ||
      itemId === 'resume-up' ||
      itemId === 'metallic-click'
    ) {
      settings.selectedClickEffectId = itemId as SoundEffectId;
    } else {
      settings.selectedSoundEffectId = itemId as SoundEffectId;
    }
  } else if (category === 'visual-effects') {
    settings.vfx.eatParticleStyle = itemId as ParticleVariationId;
    settings.vfx.eatParticles = true;
  }

  return {
    ok: true,
    save: {
      ...save,
      settings,
    },
  };
}

export function updateLevelConfiguration(
  save: PlayerSaveDataV2,
  levelNumber: number,
  patch: Partial<LevelConfig>,
): PlayerSaveDataV2 {
  const existing = save.levels[levelNumber];
  if (!existing || !existing.unlocked) return save;

  const merged = sanitizeLevelConfig(levelNumber, {
    ...existing.config,
    ...patch,
    levelNumber,
  });

  // Ensure level config never uses unowned player skins/backgrounds/music
  if (!save.ownedSkins.includes(merged.playerSkinId)) {
    merged.playerSkinId = existing.config.playerSkinId;
  }
  if (!save.ownedBackgrounds.includes(merged.backgroundId)) {
    merged.backgroundId = existing.config.backgroundId;
  }
  if (!save.ownedMusic.includes(merged.musicTrackId)) {
    merged.musicTrackId = existing.config.musicTrackId;
  }

  return {
    ...save,
    levels: {
      ...save.levels,
      [levelNumber]: {
        ...existing,
        config: merged,
      },
    },
  };
}

// ---------- Wallet Strictly-Owned Inventory Helper ----------

export interface WalletOwnedSkinEntry {
  id: string;
  name: string;
  styleTag: string;
  rarityLabel: string;
  tier: CosmeticTier;
  category: 'normal' | 'epic' | 'premium' | 'legendary';
  price: number;
  skin: SnakeSkin;
  equipped: boolean;
  abilityUnlock: PremiumAbilityId | null;
  exclusiveAbility: LegendaryAbilityDefinition | null;
}

export interface WalletUnlockedAbilityEntry {
  key: string;
  kind: 'premium' | 'legendary';
  name: string;
  description: string;
  sourceLabel: string;
  iconKind: 'magnet' | 'shield' | 'triple' | 'double';
  active: boolean;
  toggleKey?: 'infiniteMagnetEnabled' | 'eternalShieldEnabled' | 'doubleBitesEnabled';
  snakeId?: string;
}

export interface WalletOwnedCustomizationEntry {
  id: string;
  category: 'backgrounds' | 'music' | 'sound-packs';
  name: string;
  subtitle: string;
  rarityLabel: string;
  equipped: boolean;
  isStarter: boolean;
  price: number;
  accentColor: string;
  secondaryColor?: string;
}

export interface WalletInventorySummary {
  ownedSnakeSkins: WalletOwnedSkinEntry[];
  purchasedLegendarySnakes: WalletOwnedSkinEntry[];
  unlockedSpecialAbilities: WalletUnlockedAbilityEntry[];
  collectedItems: MysteryBoxItem[];
  purchasedCustomizationItems: WalletOwnedCustomizationEntry[];
  totalOwnedCount: number;
}

export function getWalletInventory(save: PlayerSaveDataV2): WalletInventorySummary {
  const uniqueOwnedSkinIds = Array.from(new Set(save.ownedSkins));

  const ownedSnakeSkins: WalletOwnedSkinEntry[] = [];
  const purchasedLegendarySnakes: WalletOwnedSkinEntry[] = [];

  for (const skinId of uniqueOwnedSkinIds) {
    const skin = getSkinById(skinId);
    const pricing = getSkinPricing(skin.id);
    const exclusiveAbility = getExclusiveLegendaryAbility(skin.id);
    const entry: WalletOwnedSkinEntry = {
      id: skin.id,
      name: skin.name,
      styleTag: skin.styleTag,
      rarityLabel: getSkinRarityLabel(skin.id),
      tier: pricing.tier,
      category: getSkinCategory(skin.id),
      price: pricing.price,
      skin,
      equipped: save.settings.selectedSkinId === skin.id,
      abilityUnlock: getSkinAbilityUnlock(skin.id),
      exclusiveAbility,
    };

    if (isLegendarySkin(skin.id)) {
      purchasedLegendarySnakes.push(entry);
    } else {
      ownedSnakeSkins.push(entry);
    }
  }

  const unlockedSpecialAbilities: WalletUnlockedAbilityEntry[] = [];

  for (const ab of PREMIUM_ABILITIES) {
    if (hasUnlockedPremiumAbility(uniqueOwnedSkinIds, ab.id)) {
      const toggleKey: WalletUnlockedAbilityEntry['toggleKey'] =
        ab.id === 'infinite-magnet'
          ? 'infiniteMagnetEnabled'
          : ab.id === 'eternal-shield'
            ? 'eternalShieldEnabled'
            : 'doubleBitesEnabled';
      const iconKind: WalletUnlockedAbilityEntry['iconKind'] =
        ab.id === 'infinite-magnet'
          ? 'magnet'
          : ab.id === 'eternal-shield'
            ? 'shield'
            : 'double';
      unlockedSpecialAbilities.push({
        key: `prem:${ab.id}`,
        kind: 'premium',
        name: ab.name,
        description: ab.description,
        sourceLabel: `Unlocked via ${ab.requiredSkinName} / High-Tier Skin`,
        iconKind,
        active: Boolean(save.settings[toggleKey]),
        toggleKey,
      });
    }
  }

  for (const legAb of LEGENDARY_ABILITIES) {
    if (uniqueOwnedSkinIds.includes(legAb.snakeId)) {
      const iconKind: WalletUnlockedAbilityEntry['iconKind'] =
        legAb.id === 'infinite-magnet'
          ? 'magnet'
          : legAb.id === 'infinite-shield'
            ? 'shield'
            : 'triple';
      unlockedSpecialAbilities.push({
        key: `leg:${legAb.id}`,
        kind: 'legendary',
        name: `${legAb.name} (Exclusive)`,
        description: legAb.description,
        sourceLabel: legAb.snakeName,
        iconKind,
        active: save.settings.selectedSkinId === legAb.snakeId,
        snakeId: legAb.snakeId,
      });
    }
  }

  const purchasedCustomizationItems: WalletOwnedCustomizationEntry[] = [];

  for (const bgId of Array.from(new Set(save.ownedBackgrounds))) {
    const bg = getBackgroundById(bgId);
    const shopMeta = getShopItem('backgrounds', bg.id);
    purchasedCustomizationItems.push({
      id: bg.id,
      category: 'backgrounds',
      name: bg.name,
      subtitle: bg.styleTag,
      rarityLabel: shopMeta?.tier ?? 'Starter',
      equipped: save.settings.selectedBackgroundId === bg.id,
      isStarter: Boolean(shopMeta?.starterOwned),
      price: shopMeta?.price ?? 0,
      accentColor: bg.accentColor,
      secondaryColor: bg.secondaryColor,
    });
  }

  for (const trackId of Array.from(new Set(save.ownedMusic))) {
    const track = getMusicTrackById(trackId);
    const shopMeta = getShopItem('music', track.id);
    purchasedCustomizationItems.push({
      id: track.id,
      category: 'music',
      name: track.name,
      subtitle: `${track.genre} · ${track.bpm} BPM`,
      rarityLabel: shopMeta?.tier ?? 'Starter',
      equipped: save.settings.selectedMusicTrackId === track.id,
      isStarter: Boolean(shopMeta?.starterOwned),
      price: shopMeta?.price ?? 0,
      accentColor: track.accentColor,
    });
  }

  for (const packId of Array.from(new Set(save.ownedSoundPacks))) {
    const pack = SOUND_PACKS.find((p) => p.id === packId) ?? getSoundPackById(packId);
    const shopMeta = getShopItem('sound-packs', pack.id);
    purchasedCustomizationItems.push({
      id: pack.id,
      category: 'sound-packs',
      name: pack.name,
      subtitle: pack.description,
      rarityLabel: shopMeta?.tier ?? 'Sound Pack',
      equipped: save.settings.selectedSoundPackId === pack.id,
      isStarter: Boolean(shopMeta?.starterOwned),
      price: shopMeta?.price ?? 0,
      accentColor: '#38BDF8',
    });
  }

  const collectedItems = [...(save.mysteryBoxes ?? [])];

  const totalOwnedCount =
    ownedSnakeSkins.length +
    purchasedLegendarySnakes.length +
    unlockedSpecialAbilities.length +
    collectedItems.length +
    purchasedCustomizationItems.length;

  return {
    ownedSnakeSkins,
    purchasedLegendarySnakes,
    unlockedSpecialAbilities,
    collectedItems,
    purchasedCustomizationItems,
    totalOwnedCount,
  };
}

export interface WalletMoneyStats {
  currency: {
    coinsAvailable: number;
    totalCoinsEarned: number;
    totalCoinsSpent: number;
    eligibleGameplayCoins: number;
    worldRewardProgressCoins: number;
    pendingWorldRewardsCount: number;
  };
  mysteryBoxes: {
    totalOpened: number;
    normalOpened: number;
    epicOpened: number;
    premiumOpened: number;
    unopenedPending: number;
  };
  chests: {
    totalOpened: number;
    normalOpened: number;
    epicOpened: number;
    premiumOpened: number;
    pendingWorldChests: number;
  };
  dailyRewards: {
    totalCollected: number;
    totalClaims: number;
    currentStreak: number;
    totalCoinsEarned: number;
  };
  spinRewards: {
    totalSpinsCompleted: number;
    totalRewardsCollected: number;
    totalCoinsEarned: number;
  };
}

export function getWalletMoneyStats(
  save: PlayerSaveDataV2,
  date: Date | string = new Date(),
): WalletMoneyStats {
  const todayKey = typeof date === 'string' ? date : getLocalDateKey(date);
  const yesterdayKey = getPreviousLocalDateKey(todayKey);

  const historySpent = (save.purchaseHistory ?? []).reduce(
    (sum, p) => sum + Math.max(0, Math.floor(p.price ?? 0)),
    0,
  );
  const totalCoinsSpent = Math.max(save.totalCoinsSpent ?? 0, historySpent);

  const boxes = save.mysteryBoxes ?? [];
  const openedBoxes = boxes.filter((b) => b.opened);
  const normalOpened = Math.max(
    save.boxStats?.normalOpened ?? 0,
    openedBoxes.filter((b) => b.tier === 'normal').length,
  );
  const epicOpened = Math.max(
    save.boxStats?.epicOpened ?? 0,
    openedBoxes.filter((b) => b.tier === 'epic').length,
  );
  const premiumOpened = Math.max(
    save.boxStats?.premiumOpened ?? 0,
    openedBoxes.filter((b) => b.tier === 'premium').length,
  );
  const totalOpened = Math.max(
    save.boxStats?.totalOpened ?? 0,
    normalOpened + epicOpened + premiumOpened,
  );
  const unopenedPending = boxes.filter((b) => !b.opened).length;

  const chestNormalOpened = Math.max(0, save.chestStats?.normalOpened ?? 0);
  const chestEpicOpened = Math.max(0, save.chestStats?.epicOpened ?? 0);
  const chestPremiumOpened = Math.max(0, save.chestStats?.premiumOpened ?? 0);
  const chestTotalOpened = Math.max(
    save.chestStats?.totalOpened ?? 0,
    chestNormalOpened + chestEpicOpened + chestPremiumOpened,
  );
  const pendingWorldRewards = save.pendingWorldRewards ?? [];
  const pendingWorldChests = pendingWorldRewards.filter(
    (r) => r.entityKind === 'chest',
  ).length;

  const dailyFromTx = (save.rewardTransactions ?? [])
    .filter((tx) => tx.source === 'daily_login')
    .reduce((sum, tx) => sum + Math.max(0, Math.floor(tx.amount ?? 0)), 0);
  const dailyTotalCoinsEarned = Math.max(
    save.dailyRewardCoinsEarned ?? 0,
    dailyFromTx,
  );
  const totalClaims = Math.max(0, Math.floor(save.dailyReward?.totalClaims ?? 0));
  const lastDate = save.dailyReward?.lastClaimDate ?? null;
  const storedStreak = Math.max(
    0,
    Math.floor(save.dailyReward?.currentStreak ?? (lastDate ? 1 : 0)),
  );
  const isStreakActive =
    lastDate !== null &&
    (lastDate === todayKey || (yesterdayKey !== null && lastDate === yesterdayKey));
  const currentStreak = isStreakActive ? storedStreak : 0;

  const spinFromTx = (save.rewardTransactions ?? [])
    .filter((tx) => tx.source === 'spin_wheel')
    .reduce((sum, tx) => sum + Math.max(0, Math.floor(tx.amount ?? 0)), 0);
  const totalSpinsCompleted = Math.max(
    0,
    Math.floor(save.spinWheel?.totalSpins ?? 0),
  );
  const totalSpinRewardsCollected = Math.max(
    save.spinRewardsCollected ?? 0,
    totalSpinsCompleted,
  );
  const totalSpinCoinsEarned = Math.max(save.spinCoinsEarned ?? 0, spinFromTx);

  return {
    currency: {
      coinsAvailable: Math.max(0, Math.floor(save.walletBalance ?? 0)),
      totalCoinsEarned: Math.max(0, Math.floor(save.totalCoinsEarned ?? 0)),
      totalCoinsSpent,
      eligibleGameplayCoins: Math.max(0, Math.floor(save.eligibleGameplayCoins ?? 0)),
      worldRewardProgressCoins: Math.max(
        0,
        Math.floor(save.worldRewardProgressCoins ?? 0) % 100,
      ),
      pendingWorldRewardsCount: pendingWorldRewards.length,
    },
    mysteryBoxes: {
      totalOpened,
      normalOpened,
      epicOpened,
      premiumOpened,
      unopenedPending,
    },
    chests: {
      totalOpened: chestTotalOpened,
      normalOpened: chestNormalOpened,
      epicOpened: chestEpicOpened,
      premiumOpened: chestPremiumOpened,
      pendingWorldChests,
    },
    dailyRewards: {
      totalCollected: totalClaims,
      totalClaims,
      currentStreak,
      totalCoinsEarned: dailyTotalCoinsEarned,
    },
    spinRewards: {
      totalSpinsCompleted,
      totalRewardsCollected: totalSpinRewardsCollected,
      totalCoinsEarned: totalSpinCoinsEarned,
    },
  };
}
