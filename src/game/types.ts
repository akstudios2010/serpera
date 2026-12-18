export type GameState =
  | 'title'
  | 'playzone'
  | 'multiplayer'
  | 'room'
  | 'botsetup'
  | 'limitedtime_setup'
  | 'openworld_setup'
  | 'snake3d_setup'
  | 'levels'
  | 'levelconfig'
  | 'levelvictory'
  | 'customizations'
  | 'skins'
  | 'rewards'
  | 'wallet'
  | 'shop'
  | 'profile'
  | 'playing'
  | 'paused'
  | 'dying'
  | 'gameover'
  | 'settings';

export type CustomizationCategory = 'skins' | 'backgrounds' | 'music' | 'effects';

export type GameMode = 'single' | 'bots' | 'level' | 'limited' | 'openworld' | '3d' | 'p2p';

export interface LimitedTimeConfig {
  skinId: string;
  backgroundId: BackgroundThemeId;
  effectId: EatParticleStyleSetting;
  musicTrackId: MusicTrackId;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  timeLimitSeconds: number;
  foodGoal: number;
}

export interface OpenWorldConfig {
  skinId: string;
  backgroundId: BackgroundThemeId;
  effectId: EatParticleStyleSetting;
  musicTrackId: MusicTrackId;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  botCount: number;
}

export interface Snake3DConfig {
  skinId: string;
  backgroundId: BackgroundThemeId;
  effectId: EatParticleStyleSetting;
  musicTrackId: MusicTrackId;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  botCount: number;
  speedPreset: SpeedPreset;
}

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export interface ActivePlayerAbilities {
  infiniteMagnet?: boolean;
  eternalShield?: boolean;
  infiniteShield?: boolean;
  doubleBites?: boolean;
  tripleFruit?: boolean;
}

export type SpeedPreset = 'relaxed' | 'standard' | 'fast';

export type BotSpeed = 'slow' | 'medium' | 'fast';

export type BotDifficulty = 'easy' | 'normal' | 'hard';

export type BackgroundThemeId =
  | 'dotted-dark'
  | 'midnight'
  | 'minimal-grey'
  | 'cyber-grid'
  | 'ocean-depth'
  | 'forest-canopy'
  | 'deep-space'
  | 'sunset'
  | 'crimson-forge'
  | 'emerald-matrix'
  | 'royal-amethyst'
  | 'arctic-tundra'
  | 'aurora'
  | 'neon-city'
  | 'glass-world'
  | 'solar-eclipse'
  | 'prism-horizon'
  | 'velvet-nebula'
  | 'shadow-veil'
  | 'astral-cathedral'
  | 'quantum-rift'
  | 'imperial-obsidian'
  | 'chrono-void'
  | 'dragon-sanctum';

export type MusicTrackId =
  | 'arcade-retro'
  | 'chill-synth'
  | 'cyber-pulse'
  | 'dark-ambient'
  | 'eight-bit-adventure'
  | 'lo-fi-arcade'
  | 'electronic-rush'
  | 'minimal-tech'
  | 'space-atmosphere'
  | 'energetic-game-loop'
  | 'chill-lo-fi'
  | 'happy-arcade'
  | 'neon-rush'
  | 'deep-focus'
  | 'hyper-beat'
  | 'tropical-bounce'
  | 'dark-pulse'
  | 'retro-8-bit'
  | 'cyber-drive'
  | 'dreamy-clouds'
  | 'boss-rush'
  | 'jungle-groove'
  | 'electro-pop'
  | 'midnight-drift'
  | 'speed-frenzy'
  | 'crystal-ambient'
  | 'funky-bounce'
  | 'storm-chase'
  | 'victory-vibes'
  | 'cosmic-journey';

export type SoundEffectId =
  | 'classic-eat'
  | 'arcade-turn'
  | 'pause-down'
  | 'resume-up'
  | 'collision-crunch'
  | 'gameover-fade'
  | 'victory-fanfare'
  | 'match-start'
  | 'milestone-chime'
  | 'menu-blip'
  | 'digital-blip'
  | 'retro-arcade'
  | 'soft-bubble'
  | 'metallic-click'
  | 'deep-impact'
  | 'glitch-zap'
  | 'crystal-chime'
  | 'spring-bounce'
  | 'whoosh-sweep'
  | 'electric-pulse';

export type SoundPackId =
  | 'standard-arcade'
  | 'futuristic-synth'
  | 'tactile-bounce'
  | 'impact-retro';

export interface SfxToggles {
  eat: boolean;
  collision: boolean;
  gameover: boolean;
  click: boolean;
  start: boolean;
  score: boolean;
}

export type ParticleVariationId =
  | 'fruit-shaped'
  | 'circular'
  | 'leaf'
  | 'sparkle'
  | 'mini-star'
  | 'glowing-dot'
  | 'burst'
  | 'polygon'
  | 'confetti'
  | 'fruit-colored'
  | 'soft-glow'
  | 'floating'
  | 'ring'
  | 'pixel'
  | 'mixed-fruit';

export type EatParticleStyleSetting = 'auto' | ParticleVariationId;

export interface VisualEffectsSettings {
  intensity: number; // 0 to 1
  collisionImpact: boolean;
  screenShake: boolean;
  deathAnimation: boolean;
  foodGlow: boolean;
  snakeTrail: boolean;
  eatParticles: boolean;
  gameOverAnimation: boolean;
  smoothMovement: boolean;
  eatParticleStyle?: EatParticleStyleSetting;
}

export interface GridPoint {
  x: number;
  y: number;
}

export interface GridDimensions {
  cols: number;
  rows: number;
  cellSize: number;
  offsetX: number;
  offsetY: number;
}

export type NaturalFoodId =
  | 'orange'
  | 'apple'
  | 'strawberry'
  | 'banana'
  | 'grapes'
  | 'watermelon'
  | 'pineapple'
  | 'pear'
  | 'cherry'
  | 'blueberry'
  | 'mango'
  | 'peach'
  | 'lemon'
  | 'coconut'
  | 'kiwi'
  | 'plum'
  | 'raspberry'
  | 'dragon-fruit'
  | 'avocado'
  | 'melon';

export type PremiumAbilityId = 'infinite-magnet' | 'eternal-shield' | 'double-bites';

export type LegendaryAbilityId = 'infinite-magnet' | 'infinite-shield' | 'triple-fruit';

export interface GameSettings {
  soundEnabled: boolean;
  sfxVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  muted: boolean;
  speedPreset: SpeedPreset;
  backgroundSnakesEnabled: boolean;
  infiniteMagnetEnabled: boolean;
  infiniteShieldEnabled: boolean;
  tripleFruitEnabled: boolean;
  eternalShieldEnabled: boolean;
  doubleBitesEnabled: boolean;
  selectedSkinId: string;
  selectedBackgroundId: BackgroundThemeId;
  selectedMusicTrackId: MusicTrackId;
  selectedSoundEffectId: SoundEffectId;
  selectedClickEffectId?: SoundEffectId;
  selectedSoundPackId: SoundPackId;
  sfxToggles: SfxToggles;
  vfx: VisualEffectsSettings;
}

export type PowerUpKind = 'magnet' | 'shield' | 'speed';

export interface PowerUpProp {
  id: number;
  kind: PowerUpKind;
  x: number;
  y: number;
  ttlMs: number;
}

export type WorldCollectibleKind = 'chest' | 'mystery-box';

export type WorldCollectibleTier = 'normal' | 'epic' | 'premium';

export interface PendingWorldReward {
  id: string;
  entityKind: WorldCollectibleKind;
  tier: WorldCollectibleTier;
  source: 'coin_milestone' | 'random_spawn' | 'food_milestone';
  unlockedAt: number;
  milestoneFoodCount?: number;
  rewardName?: string;
}

export interface WorldCollectibleItem {
  id: string;
  entityKind: WorldCollectibleKind;
  tier: WorldCollectibleTier;
  x: number;
  y: number;
  floatX: number;
  floatY: number;
  pulledByMagnet: boolean;
  ttlMs: number;
  source: 'coin_milestone' | 'random_spawn' | 'food_milestone';
  queueRewardId?: string;
  milestoneFoodCount?: number;
  rewardName?: string;
}

export interface WildRatState {
  id: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  floatX: number;
  floatY: number;
  direction: Direction;
  moveAccumulatorMs: number;
  lifetimeMs: number;
  stepsSinceTurn: number;
}

export interface NormalFoodItem {
  id: number;
  x: number;
  y: number;
  floatX: number;
  floatY: number;
  foodKind: NaturalFoodId;
  pulledByMagnet: boolean;
}

export interface PlayableSnakeState {
  cols: number;
  rows: number;
  segments: GridPoint[];
  prevSegments: GridPoint[];
  direction: Direction;
  directionQueue: Direction[];
  food: GridPoint;
  foodKind?: NaturalFoodId;
  foodFloatX?: number;
  foodFloatY?: number;
  foodPulledByMagnet?: boolean;
  foods?: NormalFoodItem[];
  nextFoodId?: number;
  syncedFoodAnchor?: GridPoint;
  score: number;
  pendingGrowth: number;
  alive: boolean;
  justAte: boolean;
  eatPulseTimer: number;
  lastEatPoint: GridPoint | null;
  lastEatFoodKind?: NaturalFoodId;
  normalFoodsCollected?: number;
  ratBonusFoods?: number;
  ratsCaught?: number;
  magnetRemainingMs?: number;
  shieldRemainingMs?: number;
  speedRemainingMs?: number;
  ratSpeedRemainingMs?: number;
  ratProtectionRemainingMs?: number;
  eternalShieldCooldownMs?: number;
  eternalShieldFlashMs?: number;
  powerUps?: PowerUpProp[];
  worldCollectibles?: WorldCollectibleItem[];
  nextPowerUpId?: number;
  powerUpSpawnTimerMs?: number;
  shieldSpawnTimerMs?: number;
  lastShieldSpawnPoint?: GridPoint | null;
  rat?: WildRatState | null;
  nextRatId?: number;
  ratEligibleReached?: boolean;
  ratSpawnDelayMs?: number;
  ratFirstTargetFoods?: number;
  ratCompletedMilestoneIndex?: number;
}

export interface SharedFoodItem {
  id: number;
  x: number;
  y: number;
  floatX?: number;
  floatY?: number;
  pulledBySnakeId?: string | null;
  foodKind?: NaturalFoodId;
  color: string;
  highlightColor: string;
}

export interface BotMatchSnake {
  id: string;
  name: string;
  isBot: boolean;
  skinId: string;
  color: string;
  bodyColor: string;
  outlineColor: string;
  highlightColor: string;
  segments: GridPoint[];
  prevSegments: GridPoint[];
  direction: Direction;
  directionQueue: Direction[];
  score: number;
  scoreTransferred: boolean;
  pendingGrowth: number;
  moveAccumulatorMs: number;
  alive: boolean;
  justAte: boolean;
  lastEatPoint: GridPoint | null;
  lastEatColor: string | null;
  lastEatFoodKind?: NaturalFoodId;
  magnetRemainingMs?: number;
  shieldRemainingMs?: number;
  speedRemainingMs?: number;
  ratSpeedRemainingMs?: number;
  ratProtectionRemainingMs?: number;
  eternalShieldCooldownMs?: number;
  eternalShieldFlashMs?: number;
}

export type BotMatchCount = 1 | 2 | 3 | 4 | 5 | 10;

export interface MatchEliminationEvent {
  killerId: string | null;
  killerIsBot: boolean;
  victimId: string;
  victimIsBot: boolean;
  isSelfCollision: boolean;
  isHeadToHead: boolean;
}

export interface BotMatchState {
  cols: number;
  rows: number;
  botCount: BotMatchCount;
  botSpeed: BotSpeed;
  botDifficulty: BotDifficulty;
  snakes: BotMatchSnake[];
  foods: SharedFoodItem[];
  nextFoodId: number;
  lastTickEliminations: MatchEliminationEvent[];
  status: 'playing' | 'player_lost' | 'player_won';
  normalFoodsCollected?: number;
  ratBonusFoods?: number;
  ratsCaught?: number;
  powerUps?: PowerUpProp[];
  worldCollectibles?: WorldCollectibleItem[];
  nextPowerUpId?: number;
  powerUpSpawnTimerMs?: number;
  shieldSpawnTimerMs?: number;
  lastShieldSpawnPoint?: GridPoint | null;
  rat?: WildRatState | null;
  nextRatId?: number;
  ratEligibleReached?: boolean;
  ratSpawnDelayMs?: number;
  ratFirstTargetFoods?: number;
  ratCompletedMilestoneIndex?: number;
}

export interface ArenaSnapshotSnake {
  segments: GridPoint[];
  direction: Direction;
  skinId: string;
  alive: boolean;
  isPlayer: boolean;
  shieldActive?: boolean;
  ratProtectionActive?: boolean;
  eternalShieldReady?: boolean;
  infiniteShieldActive?: boolean;
}

export interface ArenaSnapshot {
  cols: number;
  rows: number;
  snakes: ArenaSnapshotSnake[];
  foods: {
    x: number;
    y: number;
    color: string;
    highlightColor: string;
    foodKind?: NaturalFoodId;
  }[];
  powerUps?: { kind: PowerUpKind; x: number; y: number }[];
  rat?: { x: number; y: number; direction: Direction } | null;
}

export interface RunSummary {
  mode: GameMode;
  levelNumber?: number;
  score: number;
  bestScore: number;
  isNewRecord: boolean;
  length: number;
  skinId: string;
  outcome?: 'won' | 'lost';
  foodCollected?: number;
  foodGoal?: number;
  elapsedMs?: number;
  timeLimitMs?: number;
  timeoutLost?: boolean;
  botsEliminated?: number;
  totalBots?: number;
  coinsAwarded?: number;
  kills?: number;
  deathReason?: 'boundary' | 'collision' | 'self' | null;
  killerName?: string | null;
  arenaSnapshot?: ArenaSnapshot;
  standings?: {
    id: string;
    name: string;
    color: string;
    skinId: string;
    score: number;
    alive: boolean;
    isBot: boolean;
  }[];
  levelRewardResult?: {
    levelNumber: number;
    levelCoinsAwarded: number;
    firstVictoryBonusAwarded: number;
    totalCoinsAwarded: number;
    alreadyClaimedBefore: boolean;
    walletBalanceAfter: number;
    newlyUnlockedLevel: number | null;
    isCampaignComplete: boolean;
    unlockedMysteryBox?: MysteryBoxItem | null;
  };
}

export interface BackgroundSnake {
  id: number;
  color: string;
  headColor: string;
  opacity: number;
  speed: number;
  angle: number;
  turnPhase: number;
  turnFreqA: number;
  turnFreqB: number;
  turnBias: number;
  segmentCount: number;
  segmentSpacing: number;
  radius: number;
  points: { x: number; y: number }[];
}

export type LevelGameSpeed = 'slow' | 'normal' | 'fast';

export type LevelObjectiveType =
  | 'eliminate_bots'
  | 'eat_foods'
  | 'reach_score'
  | 'reach_length'
  | 'survive_seconds'
  | 'catch_rat';

export interface LevelObjective {
  type: LevelObjectiveType;
  target: number;
  title: string;
  description: string;
}

export interface LevelConfig {
  levelNumber: number;
  botCount: 1 | 2 | 3 | 4 | 5;
  botDifficulty: BotDifficulty;
  gameSpeed: LevelGameSpeed;
  backgroundId: BackgroundThemeId;
  musicTrackId: MusicTrackId;
  playerSkinId: string;
  botSkinMode: 'auto' | 'custom';
  botSkinIds: string[];
}

export interface LevelProgressEntry {
  levelNumber: number;
  unlocked: boolean;
  completed: boolean;
  bestScore: number;
  rewardClaimed: boolean;
  config: LevelConfig;
}

export type RewardSource =
  | 'level_completion'
  | 'first_victory_bonus'
  | 'achievement'
  | 'daily_login'
  | 'spin_wheel'
  | 'mystery_box'
  | 'world_chest'
  | 'open_world_victory';

export type MysteryBoxTier = 'normal' | 'epic' | 'premium';

export interface MysteryBoxRewardResult {
  rewardType: 'coins' | 'skin' | 'background' | 'music';
  coinsAwarded: number;
  itemId?: string;
  itemName?: string;
  label: string;
}

export interface MysteryBoxItem {
  id: string;
  tier: MysteryBoxTier;
  milestoneLevel: number;
  earnedAt: number;
  opened: boolean;
  openedAt: number | null;
  reward: MysteryBoxRewardResult | null;
}

export type SpinWheelRewardType = 'coins' | 'skin' | 'background';

export interface SpinWheelSegment {
  id: string;
  label: string;
  shortLabel: string;
  rewardType: SpinWheelRewardType;
  coinAmount?: number;
  skinId?: string;
  backgroundId?: BackgroundThemeId;
  duplicateCoinFallback?: number;
  color: string;
  accentColor: string;
}

export interface SpinWheelState {
  lastSpinDate: string | null;
  spinsUsedToday: number;
  dailyLimit: number;
  totalSpins: number;
  lastWonSegmentId: string | null;
}

export type AchievementId =
  | 'first-victory'
  | 'bot-hunter'
  | 'champion'
  | 'triple-threat'
  | 'level-rookie'
  | 'level-veteran'
  | 'level-master'
  | 'unstoppable'
  | 'perfect-victory'
  | 'grand-champion'
  | 'double-hunter'
  | 'food-frenzy'
  | 'snake-builder'
  | 'speed-winner'
  | 'survivor'
  | 'score-chaser'
  | 'five-time-champion'
  | 'revenge-hunter'
  | 'triple-elimination'
  | 'flawless-victory'
  | 'snake-giant'
  | 'ten-time-champion'
  | 'crowd-slayer'
  | 'food-master'
  | 'last-survivor'
  | 'score-monster'
  | 'win-streak'
  | 'elimination-collector'
  | 'marathon'
  | 'top-player'
  | 'snake-titan'
  | 'assassin'
  | 'twenty-five-wins'
  | 'unstoppable-streak'
  | 'score-legend'
  | 'hunter-legend'
  | 'survival-legend'
  | 'snake-overlord'
  | 'fifty-time-champion'
  | 'multiplayer-master'
  | 'double-marathon'
  | 'immortal-coil'
  | 'grand-collector'
  | 'apex-predator'
  | 'rat-tracker'
  | 'rat-exterminator'
  | 'high-roller'
  | 'titanic-length'
  | 'leviathan-coil'
  | 'world-traveler'
  | 'forest-conqueror'
  | 'alpine-master'
  | 'campaign-legend'
  | 'hardcore-challenger'
  | 'blitz-master'
  | 'five-bot-frenzy'
  | 'unbroken-champion'
  | 'clean-sweep'
  | 'coin-tycoon'
  | 'apex-overlord';

export interface AchievementRecord {
  id: AchievementId;
  unlocked: boolean;
  claimed: boolean;
  unlockedAt: number | null;
  claimedAt: number | null;
}

export interface DailyRewardState {
  cycleDay: number; // 1..7 next day to claim
  lastClaimDate: string | null; // YYYY-MM-DD local date
  lastClaimedCycleDay: number | null; // 1..7 most recently claimed
  totalClaims: number;
  currentStreak?: number;
}

export interface BoxOpeningStats {
  totalOpened: number;
  normalOpened: number;
  epicOpened: number;
  premiumOpened: number;
}

export interface RewardTransactionRecord {
  id: string;
  txKey: string;
  source: RewardSource;
  rewardId: string;
  label: string;
  amount: number;
  timestamp: number;
  dateKey: string;
}

export interface ShopPurchaseRecord {
  itemId: string;
  category:
    | 'skins'
    | 'backgrounds'
    | 'music'
    | 'sound-packs'
    | 'sound-effects'
    | 'visual-effects';
  price: number;
  timestamp: number;
}

export interface PlayerSaveDataV2 {
  version: 2;
  playerName: string;
  highScore: number;
  walletBalance: number;
  totalCoinsEarned: number;
  totalCoinsSpent?: number;
  dailyRewardCoinsEarned?: number;
  spinCoinsEarned?: number;
  spinRewardsCollected?: number;
  boxStats?: BoxOpeningStats;
  chestStats?: BoxOpeningStats;
  eligibleGameplayCoins?: number;
  worldRewardProgressCoins?: number;
  pendingWorldRewards?: PendingWorldReward[];
  firstVictoryBonusClaimed: boolean;
  eligibleBotWins: number;
  consecutiveBotWins: number;
  tripleThreatWon: boolean;
  perfectVictoryWon: boolean;
  totalMultiplayerFoods: number;
  totalMultiplayerEliminations: number;
  firstPlaceFinishes: number;
  revengeHunterDone: boolean;
  nemesisOpponentIds: string[];
  lastSurvivorWon: boolean;
  speedWinnerWon: boolean;
  totalRatsCaught: number;
  bestSingleMatchScore: number;
  bestSingleMatchSegments: number;
  longestSurvivalMs: number;
  hardBotsWins: number;
  fastSpeedWins: number;
  fiveBotWins: number;
  cleanSweepWon?: boolean;
  levels: Record<number, LevelProgressEntry>;
  achievements: Record<AchievementId, AchievementRecord>;
  dailyReward: DailyRewardState;
  spinWheel: SpinWheelState;
  rewardTransactions: RewardTransactionRecord[];
  claimedTransactionKeys: string[];
  ownedSkins: string[];
  ownedBackgrounds: BackgroundThemeId[];
  ownedMusic: MusicTrackId[];
  ownedSoundPacks: SoundPackId[];
  ownedSoundEffects?: SoundEffectId[];
  ownedVisualEffects?: ParticleVariationId[];
  purchaseHistory: ShopPurchaseRecord[];
  mysteryBoxes: MysteryBoxItem[];
  claimedMysteryMilestones: number[];
  settings: GameSettings;
}
