import { DEFAULT_BACKGROUND_ID, isValidBackgroundId } from './backgrounds';
import { DEFAULT_MUSIC_TRACK_ID, isValidMusicTrackId } from './musicTracks';
import {
  STARTER_BACKGROUND_IDS,
  STARTER_MUSIC_IDS,
  STARTER_SKIN_IDS,
} from './shopCatalog';
import { DEFAULT_SKIN_ID, getSkinById, SNAKE_SKINS } from './skins';
import type {
  BackgroundThemeId,
  BotDifficulty,
  BotSpeed,
  LevelConfig,
  LevelGameSpeed,
  LevelObjective,
  LevelProgressEntry,
  MusicTrackId,
  SpeedPreset,
} from './types';

export const TOTAL_LEVELS = 100;

export const MYSTERY_BOX_MILESTONE_LEVELS: readonly number[] = [
  10, 20, 30, 40, 50, 60, 70, 80, 90, 100,
];

export function isMysteryBoxMilestoneLevel(levelNumber: number): boolean {
  return MYSTERY_BOX_MILESTONE_LEVELS.includes(Math.floor(levelNumber));
}

export interface LevelRegionInfo {
  id: string;
  name: string;
  subtitle: string;
  biome:
    | 'classic'
    | 'forest'
    | 'grassland'
    | 'desert'
    | 'snow'
    | 'volcano'
    | 'crystal'
    | 'sky'
    | 'cyber'
    | 'sanctum';
  levels: readonly number[];
  accentColor: string;
  badgeColor: string;
  pathStroke: string;
  backdropGradient: string;
}

export const LEVEL_REGIONS: readonly LevelRegionInfo[] = [
  {
    id: 'classic-arena',
    name: 'Classic Arena',
    subtitle: 'Foundational stages & core rival battles',
    biome: 'classic',
    levels: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    accentColor: '#38BDF8',
    badgeColor: '#0284C7',
    pathStroke: 'rgba(56, 189, 248, 0.55)',
    backdropGradient:
      'linear-gradient(180deg, rgba(14, 34, 62, 0.72) 0%, rgba(10, 18, 34, 0.88) 100%)',
  },
  {
    id: 'forest',
    name: 'Forest',
    subtitle: 'Emerald canopy trails, foraging bounties & ambush hunts',
    biome: 'forest',
    levels: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
    accentColor: '#34D399',
    badgeColor: '#059669',
    pathStroke: 'rgba(52, 211, 153, 0.58)',
    backdropGradient:
      'linear-gradient(180deg, rgba(6, 78, 59, 0.56) 0%, rgba(5, 34, 28, 0.86) 100%)',
  },
  {
    id: 'grassland-rocky',
    name: 'Grassland and Rocky Terrain',
    subtitle: 'Breezy highland plains, granite ridges & fierce packs',
    biome: 'grassland',
    levels: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30],
    accentColor: '#A3E635',
    badgeColor: '#65A30D',
    pathStroke: 'rgba(163, 230, 53, 0.58)',
    backdropGradient:
      'linear-gradient(180deg, rgba(54, 83, 20, 0.52) 0%, rgba(28, 35, 24, 0.88) 100%)',
  },
  {
    id: 'desert-cave',
    name: 'Desert and Cave',
    subtitle: 'Sunlit sandstone dunes descending into glowing crystal caverns',
    biome: 'desert',
    levels: [31, 32, 33, 34, 35, 36, 37, 38, 39, 40],
    accentColor: '#FB923C',
    badgeColor: '#EA580C',
    pathStroke: 'rgba(251, 146, 60, 0.6)',
    backdropGradient:
      'linear-gradient(180deg, rgba(124, 45, 18, 0.56) 0%, rgba(28, 20, 26, 0.9) 100%)',
  },
  {
    id: 'snow-final',
    name: 'Snow & Glacial Peaks',
    subtitle: 'Frozen glacial peaks leading beyond the summit',
    biome: 'snow',
    levels: [41, 42, 43, 44, 45, 46, 47, 48, 49, 50],
    accentColor: '#BAE6FD',
    badgeColor: '#6366F1',
    pathStroke: 'rgba(186, 230, 253, 0.65)',
    backdropGradient:
      'linear-gradient(180deg, rgba(30, 58, 138, 0.54) 0%, rgba(15, 23, 42, 0.92) 100%)',
  },
  {
    id: 'volcanic-rift',
    name: 'Volcanic Rift',
    subtitle: 'Molten magma fissures & high-tempo thermal arenas',
    biome: 'volcano',
    levels: [51, 52, 53, 54, 55, 56, 57, 58, 59, 60],
    accentColor: '#2DD4BF',
    badgeColor: '#0D9488',
    pathStroke: 'rgba(45, 212, 191, 0.62)',
    backdropGradient:
      'linear-gradient(180deg, rgba(17, 94, 89, 0.56) 0%, rgba(12, 22, 28, 0.92) 100%)',
  },
  {
    id: 'crystal-abyss',
    name: 'Crystal Abyss',
    subtitle: 'Prismatic deep-core vaults teeming with rival hunters',
    biome: 'crystal',
    levels: [61, 62, 63, 64, 65, 66, 67, 68, 69, 70],
    accentColor: '#F472B6',
    badgeColor: '#DB2777',
    pathStroke: 'rgba(244, 114, 182, 0.62)',
    backdropGradient:
      'linear-gradient(180deg, rgba(131, 24, 67, 0.52) 0%, rgba(20, 12, 30, 0.92) 100%)',
  },
  {
    id: 'sky-citadel',
    name: 'Sky Citadel',
    subtitle: 'Solar battlements high above the clouds',
    biome: 'sky',
    levels: [71, 72, 73, 74, 75, 76, 77, 78, 79, 80],
    accentColor: '#FACC15',
    badgeColor: '#CA8A04',
    pathStroke: 'rgba(250, 204, 21, 0.62)',
    backdropGradient:
      'linear-gradient(180deg, rgba(113, 63, 18, 0.52) 0%, rgba(20, 18, 12, 0.92) 100%)',
  },
  {
    id: 'cyber-nexus',
    name: 'Cyber Nexus',
    subtitle: 'Hyper-speed quantum grids & relentless rival swarms',
    biome: 'cyber',
    levels: [81, 82, 83, 84, 85, 86, 87, 88, 89, 90],
    accentColor: '#818CF8',
    badgeColor: '#4F46E5',
    pathStroke: 'rgba(129, 140, 248, 0.62)',
    backdropGradient:
      'linear-gradient(180deg, rgba(49, 46, 129, 0.54) 0%, rgba(12, 14, 34, 0.92) 100%)',
  },
  {
    id: 'apex-sanctum',
    name: 'Apex Sanctum',
    subtitle: 'The ultimate 10-stage gauntlet toward Level 100 mastery',
    biome: 'sanctum',
    levels: [91, 92, 93, 94, 95, 96, 97, 98, 99, 100],
    accentColor: '#FB7185',
    badgeColor: '#E11D48',
    pathStroke: 'rgba(251, 113, 133, 0.66)',
    backdropGradient:
      'linear-gradient(180deg, rgba(136, 19, 55, 0.56) 0%, rgba(18, 10, 20, 0.94) 100%)',
  },
];

const LEVEL_NAMES: Record<number, string> = {
  // 1..10 Classic Arena
  1: 'First Slither',
  2: 'Grid Skirmish',
  3: 'Dual Threat',
  4: 'Neon Crossing',
  5: 'Tempo Shift',
  6: 'Crossfire Arena',
  7: 'Hard Edge',
  8: 'Turbo Gauntlet',
  9: 'Viper Sprint',
  10: 'Classic Crown',
  // 11..20 Forest
  11: 'Mossy Path',
  12: 'Canopy Feast',
  13: 'Fern Ambush',
  14: 'Timber Run',
  15: 'Grove Guardian',
  16: 'Briar Hunt',
  17: 'Emerald Harvest',
  18: 'Deep Thicket',
  19: 'Wild Trail',
  20: 'Forest Warden',
  // 21..30 Grassland & Rocky Terrain
  21: 'Meadow Stride',
  22: 'Pebble Sprint',
  23: 'Windy Ridge',
  24: 'Granite Coil',
  25: 'Plateau Clash',
  26: 'Boulders Edge',
  27: 'Sunlit Steppe',
  28: 'Crag Ambush',
  29: 'Highland Frenzy',
  30: 'Ridge Champion',
  // 31..40 Desert & Cave
  31: 'Sunlit Dunes',
  32: 'Mirage Hunt',
  33: 'Oasis Bounty',
  34: 'Scorpion Pass',
  35: 'Sandstorm Trail',
  36: 'Cavern Gate',
  37: 'Echoing Tunnels',
  38: 'Amber Crystal',
  39: 'Stalactite Vault',
  40: 'Subterranean King',
  // 41..50 Snow & Final Region
  41: 'Frostbite Step',
  42: 'Powder Drift',
  43: 'Ice Sheet',
  44: 'Blizzard Coil',
  45: 'Glacier Vault',
  46: 'Aurora Ridge',
  47: 'Permafrost Gauntlet',
  48: 'Summit Ascension',
  49: 'Apex Citadel',
  50: 'Grand Final Crown',
  // 51..60 Volcanic Rift
  51: 'Cinder Crossing',
  52: 'Magma Current',
  53: 'Obsidian Ridge',
  54: 'Basalt Hunt',
  55: 'Ember Vortex',
  56: 'Caldera Sprint',
  57: 'Pyroclast Trial',
  58: 'Sulfur Gorge',
  59: 'Inferno Forge',
  60: 'Volcanic Sovereign',
  // 61..70 Crystal Abyss
  61: 'Quartz Hollow',
  62: 'Prism Corridor',
  63: 'Sapphire Vein',
  64: 'Geode Ambush',
  65: 'Amethyst Rift',
  66: 'Luminous Chasm',
  67: 'Faceted Gauntlet',
  68: 'Refraction Spire',
  69: 'Diamond Core',
  70: 'Abyssal Warden',
  // 71..80 Sky Citadel
  71: 'Cloudbreak Gate',
  72: 'Zephyr Rampart',
  73: 'Nimbus Bridge',
  74: 'Gale Courtyard',
  75: 'Solar Terrace',
  76: 'Thunder Spire',
  77: 'Stratosphere Coil',
  78: 'Celestial Arch',
  79: 'Suncrest Bastion',
  80: 'Citadel Champion',
  // 81..90 Cyber Nexus
  81: 'Circuit Entry',
  82: 'Data Stream',
  83: 'Firewall Breach',
  84: 'Photon Relay',
  85: 'Overclock Lane',
  86: 'Binary Labyrinth',
  87: 'Quantum Node',
  88: 'Hyperlink Surge',
  89: 'Mainframe Core',
  90: 'Nexus Architect',
  // 91..100 Apex Sanctum
  91: 'Astral Threshold',
  92: 'Starlight Trial',
  93: 'Gravity Well',
  94: 'Nova Gauntlet',
  95: 'Eclipse Chamber',
  96: 'Crown Ascent',
  97: 'Immortal Trial',
  98: 'Sovereign Clash',
  99: 'Penultimate Throne',
  100: 'Eternal Grandmaster',
};

export function getLevelName(levelNumber: number): string {
  return LEVEL_NAMES[levelNumber] ?? `Stage ${levelNumber}`;
}

export function getLevelRegion(levelNumber: number): LevelRegionInfo {
  return (
    LEVEL_REGIONS.find((r) => r.levels.includes(levelNumber)) ?? LEVEL_REGIONS[0]
  );
}

/**
 * Authoritative dynamic reward table based on Bot Count (1..5) and Bot Speed (slow | normal | fast):
 * - 1 Bot: 10 / 15 / 20
 * - 2 Bots: 15 / 20 / 25
 * - 3 Bots: 20 / 25 / 30
 * - 4 Bots: 25 / 30 / 35
 * - 5 Bots: 30 / 35 / 40
 */
export function calculateDynamicLevelReward(
  botCount: 1 | 2 | 3 | 4 | 5,
  gameSpeed: LevelGameSpeed,
): number {
  const safeBots = Math.max(1, Math.min(5, Math.round(botCount)));
  const speedBonus =
    gameSpeed === 'slow' ? 0 : gameSpeed === 'normal' ? 5 : 10;
  return 5 + safeBots * 5 + speedBonus;
}

export function getLevelRewardCoins(levelNumber: number): number {
  const def = createDefaultLevelConfig(levelNumber);
  return calculateDynamicLevelReward(def.botCount, def.gameSpeed);
}

export function getDynamicLevelRewardCoins(
  levelNumber: number,
  config?: Pick<LevelConfig, 'botCount' | 'gameSpeed'> | null,
): number {
  if (levelNumber < 1 || levelNumber > TOTAL_LEVELS) return 0;
  const resolved = config ?? createDefaultLevelConfig(levelNumber);
  return calculateDynamicLevelReward(resolved.botCount, resolved.gameSpeed);
}

export function levelSpeedToPresets(gameSpeed: LevelGameSpeed): {
  speedPreset: SpeedPreset;
  botSpeed: BotSpeed;
} {
  switch (gameSpeed) {
    case 'slow':
      return { speedPreset: 'relaxed', botSpeed: 'slow' };
    case 'normal':
      return { speedPreset: 'standard', botSpeed: 'medium' };
    case 'fast':
      return { speedPreset: 'fast', botSpeed: 'fast' };
  }
}

export function getLevelObjective(
  levelNumber: number,
  config?: Pick<LevelConfig, 'botCount'> | null,
): LevelObjective {
  const safeLevel = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelNumber)));
  const botCount = config?.botCount ?? createDefaultLevelConfig(safeLevel).botCount;

  // Preserve Levels 1..10 classic eliminate-all-bots objective cleanly
  if (safeLevel <= 10) {
    return {
      type: 'eliminate_bots',
      target: botCount,
      title: botCount === 1 ? 'Eliminate 1 Bot' : `Eliminate All ${botCount} Bots`,
      description:
        botCount === 1
          ? 'Eliminate the rival bot and survive as the last snake standing.'
          : `Eliminate all ${botCount} rival bots and survive as the last snake standing.`,
    };
  }

  // Varied challenge objectives across Levels 11..100
  const mod = safeLevel % 6;
  const tier = Math.floor((safeLevel - 11) / 10); // 0..8

  if (
    safeLevel === 20 ||
    safeLevel === 30 ||
    safeLevel === 40 ||
    safeLevel === 50 ||
    safeLevel === 60 ||
    safeLevel === 70 ||
    safeLevel === 80 ||
    safeLevel === 90 ||
    safeLevel === 100
  ) {
    const targetScore = safeLevel === 100 ? 180 : 25 + tier * 18;
    return {
      type: 'reach_score',
      target: targetScore,
      title:
        safeLevel === 100
          ? `Final Boss · ${targetScore} Score`
          : `Region Boss · ${targetScore} Score`,
      description: `Reach ${targetScore} points OR eliminate all ${botCount} rival bots to conquer this milestone.`,
    };
  }

  switch (mod) {
    case 0: {
      const targetScore = 18 + tier * 10 + (safeLevel - 10);
      return {
        type: 'reach_score',
        target: targetScore,
        title: `Reach ${targetScore} Points`,
        description: `Score ${targetScore} points in the arena without being eliminated.`,
      };
    }
    case 1: {
      return {
        type: 'eliminate_bots',
        target: botCount,
        title: botCount === 1 ? 'Eliminate 1 Bot' : `Eliminate All ${botCount} Bots`,
        description: `Outmaneuver and eliminate all ${botCount} rival bots in combat.`,
      };
    }
    case 2: {
      const foodsTarget = 12 + tier * 6 + Math.floor((safeLevel - 10) / 2);
      return {
        type: 'eat_foods',
        target: foodsTarget,
        title: `Eat ${foodsTarget} Foods`,
        description: `Forage ${foodsTarget} natural foods while dodging rival snakes.`,
      };
    }
    case 3: {
      const lenTarget = 16 + tier * 6 + Math.floor((safeLevel - 10) / 3);
      return {
        type: 'reach_length',
        target: lenTarget,
        title: `Grow to ${lenTarget} Segments`,
        description: `Reach a snake length of ${lenTarget} segments before falling.`,
      };
    }
    case 4: {
      const secTarget = 40 + tier * 15;
      return {
        type: 'survive_seconds',
        target: secTarget,
        title: `Survive ${secTarget} Seconds`,
        description: `Stay alive for ${secTarget} seconds against roaming rivals.`,
      };
    }
    case 5:
    default: {
      const targetScore = 30 + tier * 12;
      return {
        type: 'reach_score',
        target: targetScore,
        title: `Score ${targetScore} Points`,
        description: `Reach ${targetScore} points via food and combat eliminations.`,
      };
    }
  }
}

export function getLevelWinConditionLabel(
  botCount: 1 | 2 | 3 | 4 | 5,
  levelNumber?: number,
): string {
  if (typeof levelNumber === 'number') {
    return getLevelObjective(levelNumber, { botCount }).description;
  }
  return botCount === 1
    ? 'Eliminate the rival bot and survive as the last snake standing.'
    : `Eliminate all ${botCount} rival bots and survive as the last snake standing.`;
}

export interface LevelObjectiveProgressInput {
  levelNumber: number;
  botCount: 1 | 2 | 3 | 4 | 5;
  botsEliminated: number;
  foodsEaten: number;
  score: number;
  maxLength: number;
  elapsedMs: number;
  ratsCaught: number;
  allBotsEliminated: boolean;
}

export function evaluateLevelObjectiveProgress(
  input: LevelObjectiveProgressInput,
): {
  objective: LevelObjective;
  current: number;
  target: number;
  completed: boolean;
  progressLabel: string;
} {
  const objective = getLevelObjective(input.levelNumber, {
    botCount: input.botCount,
  });

  switch (objective.type) {
    case 'eliminate_bots': {
      const current = Math.min(objective.target, input.botsEliminated);
      return {
        objective,
        current,
        target: objective.target,
        completed: input.allBotsEliminated || current >= objective.target,
        progressLabel: `${current}/${objective.target} Bots`,
      };
    }
    case 'eat_foods': {
      const current = Math.min(objective.target, input.foodsEaten);
      return {
        objective,
        current,
        target: objective.target,
        completed: current >= objective.target || input.allBotsEliminated,
        progressLabel: `${current}/${objective.target} Foods`,
      };
    }
    case 'reach_score': {
      const current = Math.min(objective.target, input.score);
      return {
        objective,
        current,
        target: objective.target,
        completed: current >= objective.target || input.allBotsEliminated,
        progressLabel: `${current}/${objective.target} Pts`,
      };
    }
    case 'reach_length': {
      const current = Math.min(objective.target, input.maxLength);
      return {
        objective,
        current,
        target: objective.target,
        completed: current >= objective.target || input.allBotsEliminated,
        progressLabel: `${current}/${objective.target} Segs`,
      };
    }
    case 'survive_seconds': {
      const currentSec = Math.min(
        objective.target,
        Math.floor(Math.max(0, input.elapsedMs) / 1000),
      );
      return {
        objective,
        current: currentSec,
        target: objective.target,
        completed: currentSec >= objective.target || input.allBotsEliminated,
        progressLabel: `${currentSec}s / ${objective.target}s`,
      };
    }
    case 'catch_rat': {
      const current = Math.min(objective.target, input.ratsCaught);
      return {
        objective,
        current,
        target: objective.target,
        completed: current >= objective.target || input.allBotsEliminated,
        progressLabel: `${current}/${objective.target} Rats`,
      };
    }
  }
}

export function createDefaultLevelConfig(levelNumber: number): LevelConfig {
  const safeLevel = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelNumber)));

  let botCount: 1 | 2 | 3 | 4 | 5;
  let botDifficulty: BotDifficulty;
  let gameSpeed: LevelGameSpeed;

  if (safeLevel <= 10) {
    botCount = safeLevel <= 2 ? 1 : safeLevel <= 6 ? 2 : 3;
    botDifficulty = safeLevel <= 3 ? 'easy' : safeLevel <= 7 ? 'normal' : 'hard';
    gameSpeed = safeLevel <= 2 ? 'slow' : safeLevel <= 7 ? 'normal' : 'fast';
  } else if (safeLevel <= 20) {
    // Region 2: Forest
    botCount = safeLevel <= 13 ? 2 : safeLevel <= 18 ? 3 : 4;
    botDifficulty = safeLevel <= 14 ? 'easy' : 'normal';
    gameSpeed = safeLevel <= 13 ? 'slow' : safeLevel <= 18 ? 'normal' : 'fast';
  } else if (safeLevel <= 30) {
    // Region 3: Grassland & Rocky Terrain
    botCount = safeLevel <= 24 ? 3 : 4;
    botDifficulty = safeLevel <= 26 ? 'normal' : 'hard';
    gameSpeed = safeLevel <= 25 ? 'normal' : 'fast';
  } else if (safeLevel <= 40) {
    // Region 4: Desert & Cave
    botCount = safeLevel <= 34 ? 3 : safeLevel <= 38 ? 4 : 5;
    botDifficulty = safeLevel <= 33 ? 'normal' : 'hard';
    gameSpeed = safeLevel <= 35 ? 'normal' : 'fast';
  } else if (safeLevel <= 50) {
    // Region 5: Snow & Glacial Peaks
    botCount = safeLevel <= 44 ? 4 : 5;
    botDifficulty = 'hard';
    gameSpeed = 'fast';
  } else if (safeLevel <= 60) {
    // Region 6: Volcanic Rift
    botCount = safeLevel <= 54 ? 4 : 5;
    botDifficulty = safeLevel <= 53 ? 'normal' : 'hard';
    gameSpeed = safeLevel <= 52 ? 'normal' : 'fast';
  } else if (safeLevel <= 70) {
    // Region 7: Crystal Abyss
    botCount = safeLevel <= 63 ? 4 : 5;
    botDifficulty = 'hard';
    gameSpeed = safeLevel <= 62 ? 'normal' : 'fast';
  } else if (safeLevel <= 80) {
    // Region 8: Sky Citadel
    botCount = 5;
    botDifficulty = 'hard';
    gameSpeed = 'fast';
  } else if (safeLevel <= 90) {
    // Region 9: Cyber Nexus
    botCount = 5;
    botDifficulty = 'hard';
    gameSpeed = 'fast';
  } else {
    // Region 10: Apex Sanctum (91..100)
    botCount = 5;
    botDifficulty = 'hard';
    gameSpeed = 'fast';
  }

  const bgId =
    STARTER_BACKGROUND_IDS[(safeLevel - 1) % STARTER_BACKGROUND_IDS.length] ??
    DEFAULT_BACKGROUND_ID;
  const trackId =
    STARTER_MUSIC_IDS[(safeLevel - 1) % STARTER_MUSIC_IDS.length] ??
    DEFAULT_MUSIC_TRACK_ID;
  const playerSkinId =
    STARTER_SKIN_IDS[(safeLevel - 1) % STARTER_SKIN_IDS.length] ??
    DEFAULT_SKIN_ID;

  return {
    levelNumber: safeLevel,
    botCount,
    botDifficulty,
    gameSpeed,
    backgroundId: bgId,
    musicTrackId: trackId,
    playerSkinId,
    botSkinMode: 'auto',
    botSkinIds: [
      'crimson-viper',
      'sunset-coral',
      'lime-pixel',
      'cyber-cyan',
      'electric-violet',
    ],
  };
}

export function createDefaultLevelsState(): Record<number, LevelProgressEntry> {
  const levels: Record<number, LevelProgressEntry> = {};
  for (let lvl = 1; lvl <= TOTAL_LEVELS; lvl++) {
    levels[lvl] = {
      levelNumber: lvl,
      unlocked: lvl === 1,
      completed: false,
      bestScore: 0,
      rewardClaimed: false,
      config: createDefaultLevelConfig(lvl),
    };
  }
  return levels;
}

export function sanitizeLevelConfig(
  levelNumber: number,
  raw: Partial<LevelConfig> | null | undefined,
): LevelConfig {
  const fallback = createDefaultLevelConfig(levelNumber);
  if (!raw || typeof raw !== 'object') return fallback;

  const botCount: 1 | 2 | 3 | 4 | 5 =
    raw.botCount === 1 ||
    raw.botCount === 2 ||
    raw.botCount === 3 ||
    raw.botCount === 4 ||
    raw.botCount === 5
      ? raw.botCount
      : fallback.botCount;

  const botDifficulty: BotDifficulty =
    raw.botDifficulty === 'easy' ||
    raw.botDifficulty === 'normal' ||
    raw.botDifficulty === 'hard'
      ? raw.botDifficulty
      : fallback.botDifficulty;

  const gameSpeed: LevelGameSpeed =
    raw.gameSpeed === 'slow' ||
    raw.gameSpeed === 'normal' ||
    raw.gameSpeed === 'fast'
      ? raw.gameSpeed
      : fallback.gameSpeed;

  const backgroundId: BackgroundThemeId = isValidBackgroundId(raw.backgroundId)
    ? raw.backgroundId
    : fallback.backgroundId;

  const musicTrackId: MusicTrackId = isValidMusicTrackId(raw.musicTrackId)
    ? raw.musicTrackId
    : fallback.musicTrackId;

  const playerSkinId = getSkinById(
    typeof raw.playerSkinId === 'string' ? raw.playerSkinId : fallback.playerSkinId,
  ).id;

  const botSkinMode: 'auto' | 'custom' =
    raw.botSkinMode === 'custom' ? 'custom' : 'auto';

  const rawBots = Array.isArray(raw.botSkinIds) ? raw.botSkinIds : [];
  const botSkinIds: string[] = [0, 1, 2, 3, 4].map((idx) =>
    getSkinById(
      typeof rawBots[idx] === 'string'
        ? rawBots[idx]
        : (fallback.botSkinIds[idx] ?? 'crimson-viper'),
    ).id,
  );

  return {
    levelNumber,
    botCount,
    botDifficulty,
    gameSpeed,
    backgroundId,
    musicTrackId,
    playerSkinId,
    botSkinMode,
    botSkinIds,
  };
}

export function randomizeLevelConfig(
  current: LevelConfig,
  ownedSkins: readonly string[],
  ownedBackgrounds: readonly BackgroundThemeId[],
  ownedMusic: readonly MusicTrackId[],
  rng: () => number = Math.random,
): LevelConfig {
  const pick = <T,>(arr: readonly T[], fallback: T): T => {
    if (arr.length === 0) return fallback;
    const idx = Math.floor(rng() * arr.length) % arr.length;
    return arr[idx] ?? fallback;
  };

  const botCounts: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];
  const difficulties: BotDifficulty[] = ['easy', 'normal', 'hard'];
  const speeds: LevelGameSpeed[] = ['slow', 'normal', 'fast'];

  const playerSkinId = pick(ownedSkins, current.playerSkinId);
  const botSkinPool = SNAKE_SKINS.map((s) => s.id).filter(
    (id) => id !== playerSkinId,
  );
  const botSkinIds: string[] = [];
  for (let i = 0; i < 5; i++) {
    const candidate = pick(
      botSkinPool.filter((id) => !botSkinIds.includes(id)),
      'crimson-viper',
    );
    botSkinIds.push(candidate);
  }

  return {
    ...current,
    botCount: pick(botCounts, current.botCount),
    botDifficulty: pick(difficulties, current.botDifficulty),
    gameSpeed: pick(speeds, current.gameSpeed),
    backgroundId: pick(ownedBackgrounds, current.backgroundId),
    musicTrackId: pick(ownedMusic, current.musicTrackId),
    playerSkinId,
    botSkinMode: 'auto',
    botSkinIds,
  };
}

export type CampaignColorTierId =
  | 'red'
  | 'green'
  | 'blue'
  | 'purple'
  | 'orange'
  | 'teal'
  | 'pink'
  | 'gold'
  | 'indigo'
  | 'crimson';

export interface CampaignColorStyle {
  id: CampaignColorTierId;
  strokeHex: string;
  glowRgba: string;
  lockedStrokeRgba: string;
  borderClass: string;
  bgClass: string;
  textClass: string;
  lockedBorderClass: string;
  lockedBgClass: string;
  lockedTextClass: string;
  plaqueBottomClass: string;
  badgeBgClass: string;
}

export const CAMPAIGN_COLOR_STYLES: Record<CampaignColorTierId, CampaignColorStyle> = {
  red: {
    id: 'red',
    strokeHex: '#EF4444',
    glowRgba: 'rgba(239, 68, 68, 0.45)',
    lockedStrokeRgba: 'rgba(239, 68, 68, 0.55)',
    borderClass: 'border-red-500',
    bgClass: 'bg-[#20090d]',
    textClass: 'text-white',
    lockedBorderClass: 'border-red-500/75',
    lockedBgClass: 'bg-[#18070b]',
    lockedTextClass: 'text-red-500',
    plaqueBottomClass: 'border-b-red-500',
    badgeBgClass: 'bg-red-500',
  },
  green: {
    id: 'green',
    strokeHex: '#22C55E',
    glowRgba: 'rgba(34, 197, 94, 0.45)',
    lockedStrokeRgba: 'rgba(34, 197, 94, 0.55)',
    borderClass: 'border-green-500',
    bgClass: 'bg-[#091c11]',
    textClass: 'text-white',
    lockedBorderClass: 'border-green-500/75',
    lockedBgClass: 'bg-[#07150d]',
    lockedTextClass: 'text-green-500',
    plaqueBottomClass: 'border-b-green-500',
    badgeBgClass: 'bg-green-500',
  },
  blue: {
    id: 'blue',
    strokeHex: '#38BDF8',
    glowRgba: 'rgba(56, 189, 248, 0.45)',
    lockedStrokeRgba: 'rgba(56, 189, 248, 0.55)',
    borderClass: 'border-sky-400',
    bgClass: 'bg-[#081928]',
    textClass: 'text-white',
    lockedBorderClass: 'border-sky-400/75',
    lockedBgClass: 'bg-[#061320]',
    lockedTextClass: 'text-sky-400',
    plaqueBottomClass: 'border-b-sky-400',
    badgeBgClass: 'bg-sky-400',
  },
  purple: {
    id: 'purple',
    strokeHex: '#A855F7',
    glowRgba: 'rgba(168, 85, 247, 0.45)',
    lockedStrokeRgba: 'rgba(168, 85, 247, 0.55)',
    borderClass: 'border-purple-500',
    bgClass: 'bg-[#190a28]',
    textClass: 'text-white',
    lockedBorderClass: 'border-purple-500/75',
    lockedBgClass: 'bg-[#12071d]',
    lockedTextClass: 'text-purple-400',
    plaqueBottomClass: 'border-b-purple-500',
    badgeBgClass: 'bg-purple-500',
  },
  orange: {
    id: 'orange',
    strokeHex: '#F97316',
    glowRgba: 'rgba(249, 115, 22, 0.45)',
    lockedStrokeRgba: 'rgba(249, 115, 22, 0.55)',
    borderClass: 'border-orange-500',
    bgClass: 'bg-[#211006]',
    textClass: 'text-white',
    lockedBorderClass: 'border-orange-500/75',
    lockedBgClass: 'bg-[#180b04]',
    lockedTextClass: 'text-orange-400',
    plaqueBottomClass: 'border-b-orange-500',
    badgeBgClass: 'bg-orange-500',
  },
  teal: {
    id: 'teal',
    strokeHex: '#14B8A6',
    glowRgba: 'rgba(20, 184, 166, 0.45)',
    lockedStrokeRgba: 'rgba(20, 184, 166, 0.55)',
    borderClass: 'border-teal-400',
    bgClass: 'bg-[#061d1c]',
    textClass: 'text-white',
    lockedBorderClass: 'border-teal-400/75',
    lockedBgClass: 'bg-[#051514]',
    lockedTextClass: 'text-teal-400',
    plaqueBottomClass: 'border-b-teal-400',
    badgeBgClass: 'bg-teal-400',
  },
  pink: {
    id: 'pink',
    strokeHex: '#EC4899',
    glowRgba: 'rgba(236, 72, 153, 0.45)',
    lockedStrokeRgba: 'rgba(236, 72, 153, 0.55)',
    borderClass: 'border-pink-500',
    bgClass: 'bg-[#240919]',
    textClass: 'text-white',
    lockedBorderClass: 'border-pink-500/75',
    lockedBgClass: 'bg-[#1a0712]',
    lockedTextClass: 'text-pink-400',
    plaqueBottomClass: 'border-b-pink-500',
    badgeBgClass: 'bg-pink-500',
  },
  gold: {
    id: 'gold',
    strokeHex: '#EAB308',
    glowRgba: 'rgba(234, 179, 8, 0.48)',
    lockedStrokeRgba: 'rgba(234, 179, 8, 0.55)',
    borderClass: 'border-yellow-400',
    bgClass: 'bg-[#211a05]',
    textClass: 'text-white',
    lockedBorderClass: 'border-yellow-400/75',
    lockedBgClass: 'bg-[#171204]',
    lockedTextClass: 'text-yellow-400',
    plaqueBottomClass: 'border-b-yellow-400',
    badgeBgClass: 'bg-yellow-400',
  },
  indigo: {
    id: 'indigo',
    strokeHex: '#6366F1',
    glowRgba: 'rgba(99, 102, 241, 0.48)',
    lockedStrokeRgba: 'rgba(99, 102, 241, 0.55)',
    borderClass: 'border-indigo-400',
    bgClass: 'bg-[#0e102b]',
    textClass: 'text-white',
    lockedBorderClass: 'border-indigo-400/75',
    lockedBgClass: 'bg-[#0a0b1f]',
    lockedTextClass: 'text-indigo-400',
    plaqueBottomClass: 'border-b-indigo-400',
    badgeBgClass: 'bg-indigo-400',
  },
  crimson: {
    id: 'crimson',
    strokeHex: '#F43F5E',
    glowRgba: 'rgba(244, 63, 94, 0.52)',
    lockedStrokeRgba: 'rgba(244, 63, 94, 0.55)',
    borderClass: 'border-rose-500',
    bgClass: 'bg-[#260812]',
    textClass: 'text-white',
    lockedBorderClass: 'border-rose-500/75',
    lockedBgClass: 'bg-[#1b060d]',
    lockedTextClass: 'text-rose-400',
    plaqueBottomClass: 'border-b-rose-500',
    badgeBgClass: 'bg-rose-500',
  },
};

export function getCampaignColorTier(levelNumber: number): CampaignColorStyle {
  const safeLevel = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelNumber)));
  if (safeLevel <= 10) return CAMPAIGN_COLOR_STYLES.red;
  if (safeLevel <= 20) return CAMPAIGN_COLOR_STYLES.green;
  if (safeLevel <= 30) return CAMPAIGN_COLOR_STYLES.blue;
  if (safeLevel <= 40) return CAMPAIGN_COLOR_STYLES.purple;
  if (safeLevel <= 50) return CAMPAIGN_COLOR_STYLES.orange;
  if (safeLevel <= 60) return CAMPAIGN_COLOR_STYLES.teal;
  if (safeLevel <= 70) return CAMPAIGN_COLOR_STYLES.pink;
  if (safeLevel <= 80) return CAMPAIGN_COLOR_STYLES.gold;
  if (safeLevel <= 90) return CAMPAIGN_COLOR_STYLES.indigo;
  return CAMPAIGN_COLOR_STYLES.crimson;
}

export interface CampaignNodeCoord {
  level: number;
  row: number;
  col: number;
  xPct: number;
  xSvg: number;
  yPx: number;
}

export const CAMPAIGN_MAP_COLUMNS = 5;
export const CAMPAIGN_MAP_ROWS = TOTAL_LEVELS / CAMPAIGN_MAP_COLUMNS; // 10
export const CAMPAIGN_MAP_SVG_WIDTH = 1000;
export const CAMPAIGN_MAP_FIRST_ROW_Y = 76;
export const CAMPAIGN_MAP_ROW_HEIGHT = 144;
export const CAMPAIGN_MAP_TOTAL_HEIGHT =
  CAMPAIGN_MAP_FIRST_ROW_Y +
  (CAMPAIGN_MAP_ROWS - 1) * CAMPAIGN_MAP_ROW_HEIGHT +
  96;

const CAMPAIGN_COL_XPCT = [10, 30, 50, 70, 90] as const;

export function getCampaignNodeCoord(levelNumber: number): CampaignNodeCoord {
  const safeLevel = Math.max(1, Math.min(TOTAL_LEVELS, Math.floor(levelNumber)));
  const idx = safeLevel - 1;
  const row = Math.floor(idx / CAMPAIGN_MAP_COLUMNS);
  const posInRow = idx % CAMPAIGN_MAP_COLUMNS;
  const col = row % 2 === 0 ? posInRow : CAMPAIGN_MAP_COLUMNS - 1 - posInRow;
  const xPct = CAMPAIGN_COL_XPCT[col] ?? 50;
  return {
    level: safeLevel,
    row,
    col,
    xPct,
    xSvg: (xPct / 100) * CAMPAIGN_MAP_SVG_WIDTH,
    yPx: CAMPAIGN_MAP_FIRST_ROW_Y + row * CAMPAIGN_MAP_ROW_HEIGHT,
  };
}

export function getCampaignLevelIndexAtRowCol(row: number, col: number): number {
  const safeRow = Math.max(0, Math.min(CAMPAIGN_MAP_ROWS - 1, row));
  const safeCol = Math.max(0, Math.min(CAMPAIGN_MAP_COLUMNS - 1, col));
  const posInRow =
    safeRow % 2 === 0 ? safeCol : CAMPAIGN_MAP_COLUMNS - 1 - safeCol;
  return safeRow * CAMPAIGN_MAP_COLUMNS + posInRow;
}

export function stepCampaignFocusIndex(
  currentIndex: number,
  direction: 'left' | 'right' | 'up' | 'down',
): number {
  const backIdx = TOTAL_LEVELS;
  if (currentIndex === backIdx) {
    if (direction === 'down' || direction === 'right') return 0;
    return TOTAL_LEVELS - 1;
  }

  const clamped = Math.max(0, Math.min(TOTAL_LEVELS - 1, currentIndex));
  const coord = getCampaignNodeCoord(clamped + 1);

  if (direction === 'left') {
    if (coord.col > 0) {
      return getCampaignLevelIndexAtRowCol(coord.row, coord.col - 1);
    }
    if (coord.row > 0) {
      return coord.row % 2 === 0 ? clamped - 1 : clamped + 1;
    }
    return backIdx;
  }

  if (direction === 'right') {
    if (coord.col < CAMPAIGN_MAP_COLUMNS - 1) {
      return getCampaignLevelIndexAtRowCol(coord.row, coord.col + 1);
    }
    if (coord.row < CAMPAIGN_MAP_ROWS - 1) {
      return coord.row % 2 === 0 ? clamped + 1 : clamped - 1;
    }
    return backIdx;
  }

  if (direction === 'up') {
    if (coord.row === 0) return backIdx;
    return getCampaignLevelIndexAtRowCol(coord.row - 1, coord.col);
  }

  // down
  if (coord.row >= CAMPAIGN_MAP_ROWS - 1) return backIdx;
  return getCampaignLevelIndexAtRowCol(coord.row + 1, coord.col);
}

/**
 * Horizontal-only sequential campaign navigation (Level 01 -> Level 02 -> ... -> Level 50).
 * Clamped to valid level indices 0..TOTAL_LEVELS - 1 so vertical navigation is never triggered.
 */
export function stepHorizontalCampaignIndex(
  currentIndex: number,
  direction: 'left' | 'right',
): number {
  if (currentIndex === TOTAL_LEVELS) {
    return 0;
  }
  const clamped = Math.max(0, Math.min(TOTAL_LEVELS - 1, currentIndex));
  return direction === 'right'
    ? Math.min(TOTAL_LEVELS - 1, clamped + 1)
    : Math.max(0, clamped - 1);
}

