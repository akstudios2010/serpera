import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CinematicRewardModal,
  type RewardRevealPayload,
} from './components/CinematicRewardModal';
import {
  GameOverlays,
  type AbilityHudInfo,
  type BotHudScore,
  type LevelObjectiveHudInfo,
  type PowerUpHudFlags,
} from './components/GameOverlays';
import { LimitedTimeHud } from './components/LimitedTimeHud';
import {
  MAIN_MENU_OPTIONS,
  MenuScreens,
  MULTIPLAYER_OPTIONS,
  type MenuOption,
  type MultiplayerOption,
  type RoomActionHandle,
} from './components/MenuScreens';
import { MultiplayerArenaHud } from './components/MultiplayerArenaHud';
import type { MultiplayerEntryTab } from './components/MultiplayerRoomScreen';
import {
  OpenWorldHud,
  type OpenWorldLeaderboardEntry,
} from './components/OpenWorldHud';
import { NamePromptModal } from './components/PlayerProfileScreen';
import {
  PLAYZONE_CARDS,
  type PlayzoneOptionId,
} from './components/PlayzoneScreen';
import type { RewardsSubView } from './components/RewardsHubScreen';
import {
  SHOP_HUB_SECTIONS,
  SHOP_SKIN_CATEGORIES,
  type ShopFeedbackMessage,
} from './components/ShopScreen';
import {
  detectSoftwareWebGL,
  Snake3DCanvas,
} from './components/Snake3DCanvas';
import { Snake3DHud } from './components/Snake3DHud';
import { soundManager } from './game/audio';
import { BACKGROUND_THEMES } from './game/backgrounds';
import {
  createBackgroundSnakes,
  stepBackgroundSnakes,
} from './game/backgroundSnakes';
import {
  advanceBotMatch,
  createInitialBotMatch,
  enqueuePlayerBotMatchDirection,
  getBotTickIntervalMs,
} from './game/botEngine';
import {
  adjustClampedPercent01,
  CUSTOMIZATION_HUB_ITEMS,
  EFFECTS_BACK_ROW,
  EFFECTS_LIBRARY_START_ROW,
  getDefaultColForRow,
  SFX_ORDER,
  stepHubIndex,
  stepLivePeekFocus,
  stepSubpageCol,
  stepSubpageRow,
  VFX_ORDER,
  type CustomizationScreenMode,
} from './game/customizationNav';
import {
  ACHIEVEMENTS_CATALOG,
  applyLiveMatchProgress,
  awardOpenWorldVictory,
  claimAchievementReward,
  claimDailyReward,
  equipOwnedCosmetic,
  isCosmeticOwned,
  loadSaveData,
  OPEN_WORLD_VICTORY_COINS,
  openMysteryBox,
  performSpinWheelReward,
  persistSaveData,
  purchaseShopItem,
  recordMatchOutcome,
  updateLevelConfiguration,
  type LiveMatchStats,
  type MysteryBoxOpenResult,
  type SpinWheelAwardResult,
} from './game/economy';
import {
  createInitialSnakeState,
  computeGridDimensions,
  enqueueDirection,
  FIXED_GRID_COLS,
  FIXED_GRID_ROWS,
  fitGridToViewport,
  getTickIntervalMs,
  stepSinglePlayerEffects,
  stepSnakeWithEvents,
  type ActivePlayerAbilities,
} from './game/engine';
import {
  evaluateLevelObjectiveProgress,
  getLevelObjective,
  levelSpeedToPresets,
  randomizeLevelConfig,
  stepHorizontalCampaignIndex,
  TOTAL_LEVELS,
} from './game/levels';
import {
  createLimitedTimeMatch,
  enqueueLimitedTimeDirection,
  stepLimitedTimeMatch,
  type LimitedTimeState,
} from './game/limitedTimeEngine';
import {
  buildOwnedEffectOptions,
  getModeSetupRowLayout,
  LIMITED_FOOD_GOAL_PRESETS,
  LIMITED_TIME_PRESETS,
  OPEN_WORLD_BOT_PRESETS,
  SNAKE_3D_BOT_PRESETS,
  SNAKE_3D_SPEED_PRESETS,
  stepPresetValue,
  stepWrappedRow,
} from './game/modeSetupNav';
import { MUSIC_TRACKS } from './game/musicTracks';
import {
  createOpenWorldMatch,
  enqueueOpenWorldPlayerDirection,
  getNextOpenWorldRatMilestone,
  getOpenWorldBoundaryDistance,
  OPEN_WORLD_COLS,
  OPEN_WORLD_ROWS,
  stepOpenWorldMatch,
  type OpenWorldBoundaryDistanceInfo,
  type OpenWorldState,
} from './game/openWorldEngine';
import {
  drawOpenWorldArena,
  type OpenWorldCamera,
} from './game/openWorldRenderer';
import {
  clearParticlePool,
  createParticlePool,
  spawnEatBurst,
  spawnTripleFruitBurst,
  stepParticlePool,
  type ParticlePool,
} from './game/particles';
import {
  addLateJoinPlayerToP2PGame,
  advanceP2PGameState,
  createInitialP2PGameState,
  disconnectP2PPlayer,
  endP2PGameState,
  enqueueP2PPlayerDirection,
  P2P_ARENA_COLS,
  P2P_ARENA_ROWS,
  syncP2PRenderBuffer,
  toP2PGameSnapshot,
  type P2PGameState,
} from './game/p2pEngine';
import { P2PInterpolator } from './game/p2pInterpolator';
import {
  P2PGuestSession,
  P2PHostSession,
  type P2PConnectionStatus,
} from './game/p2pNetwork';
import {
  computeAdaptiveBroadcastIntervalMs,
  P2P_FIXED_SIM_TICK_MS,
  shouldApplyP2PStateUpdate,
  type P2PGameSnapshot,
  type P2PLobbySnapshot,
  type P2PRoundEvent,
} from './game/p2pProtocol';
import {
  getEffectiveIntervalMs,
  getPowerUpHudRatios,
  isEternalShieldReady,
  NATURAL_FOOD_COLOR,
  NATURAL_FOOD_HIGHLIGHT,
  type SnakeEffectTimers,
} from './game/powerups';
import {
  drawCircularRadarMinimap,
  type RadarMinimapActor,
} from './game/radarMinimap';
import {
  ANIMATED_BACKGROUND_IDS,
  drawBackgroundSnakes,
  drawBackgroundTheme,
  drawBotMatch,
  drawPlayableGame,
} from './game/renderer';
import {
  getBackgroundsByShopFilter,
  getEffectsByShopFilter,
  getExclusiveLegendaryAbility,
  getMusicByShopFilter,
  getSettingsRowLayout,
  getShopItem,
  getShopSkinsByCategory,
  getSkinCategory,
  getSkinsByCategory,
  resolveEquippedSnakeAbilities,
  type ShopBgFilterId,
  type ShopCatalogItem,
  type ShopCategory,
  type ShopEffectCatalogEntry,
  type ShopEffectFilterId,
  type ShopMusicFilterId,
  type ShopSectionId,
  type SkinCategoryId,
} from './game/shopCatalog';
import { getSkinById } from './game/skins';
import {
  createInitialSnake3DState,
  enqueueSnake3DRelativeCommand,
  SNAKE_3D_GRID_SIZE,
  stepSnake3DState,
  type HeadRelativeCommand,
  type Snake3DState,
} from './game/snake3dEngine';
import { SOUND_EFFECTS } from './game/soundEffects';
import type {
  AchievementId,
  BackgroundSnake,
  BackgroundThemeId,
  BotDifficulty,
  BotMatchCount,
  BotMatchState,
  BotSpeed,
  CustomizationCategory,
  Direction,
  EatParticleStyleSetting,
  GameMode,
  GameSettings,
  GameState,
  GridDimensions,
  GridPoint,
  LevelConfig,
  LevelGameSpeed,
  LimitedTimeConfig,
  MusicTrackId,
  OpenWorldConfig,
  PlayableSnakeState,
  PlayerSaveDataV2,
  RunSummary,
  SfxToggles,
  Snake3DConfig,
  SoundEffectId,
  SoundPackId,
  SpeedPreset,
  WorldCollectibleItem,
} from './game/types';
import {
  collectAndOpenWorldReward,
  creditGameplayCoins,
  evaluateFoodMilestones,
  MAX_ACTIVE_WORLD_COLLECTIBLES,
  spawnWorldCollectible,
  stepWorldCollectibles,
  WORLD_MILESTONE_COLLECTIBLE_TTL_MS,
} from './game/worldChests';
import {
  cycleParticleStyleSetting,
  filterWalletSkins,
  getWalletBackgroundsCatalog,
  getWalletEffectsRowDescriptor,
  getWalletMusicCatalog,
  getWalletSkinsCatalog,
  stepSectionedWalletGrid,
  stepWalletTab,
  stepWalletVerticalList,
  WALLET_EFFECTS_TOTAL_ROWS,
  WALLET_MONEY_SECTION_COUNT,
  WALLET_MUSIC_MASTER_ROW,
  WALLET_MUSIC_TOTAL_ROWS,
  WALLET_MUSIC_TRACKS_START_ROW,
  WALLET_MUSIC_VOLUME_ROW,
  type WalletFocusZone,
  type WalletSectionId,
  type WalletSkinFilter,
} from './game/walletNav';

const DEATH_ANIMATION_DURATION_SEC = 0.62;

type PendingLaunchAction =
  | { type: 'single' }
  | { type: 'bots' }
  | { type: 'level'; levelNumber: number }
  | { type: 'limited' }
  | { type: 'openworld' }
  | { type: '3d' };

function toBotHudScores(match: BotMatchState): BotHudScore[] {
  return match.snakes.map((s) => ({
    id: s.id,
    name: s.name,
    color: s.color,
    score: s.score,
    alive: s.alive,
  }));
}

export default function App() {
  const [saveData, setSaveData] = useState<PlayerSaveDataV2>(() =>
    loadSaveData(),
  );

  const [gameState, setGameState] = useState<GameState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        return 'playing';
      }
    }
    return 'title';
  });

  const [gameMode, setGameMode] = useState<GameMode>('single');
  const [activeLevelNumber, setActiveLevelNumber] = useState<number | null>(
    null,
  );
  const [botCount, setBotCount] = useState<BotMatchCount>(2);
  const [botSpeed, setBotSpeed] = useState<BotSpeed>('medium');
  const [botSetupFocusRow, setBotSetupFocusRow] = useState<number>(1);
  const [score, setScore] = useState(0);
  const [botScores, setBotScores] = useState<BotHudScore[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [menuSelectedIndex, setMenuSelectedIndex] = useState(0);
  const [playzoneFocusIndex, setPlayzoneFocusIndex] = useState(0);
  const [multiplayerSelectedIndex, setMultiplayerSelectedIndex] = useState(0);
  const [limitedConfig, setLimitedConfig] = useState<LimitedTimeConfig>(() => ({
    skinId: saveData.ownedSkins.includes(saveData.settings.selectedSkinId)
      ? saveData.settings.selectedSkinId
      : (saveData.ownedSkins[0] ?? 'acid-arcade'),
    backgroundId: saveData.ownedBackgrounds.includes(
      saveData.settings.selectedBackgroundId,
    )
      ? saveData.settings.selectedBackgroundId
      : (saveData.ownedBackgrounds[0] ?? 'dotted-dark'),
    effectId: saveData.settings.vfx.eatParticleStyle ?? 'auto',
    musicTrackId: saveData.ownedMusic.includes(
      saveData.settings.selectedMusicTrackId,
    )
      ? saveData.settings.selectedMusicTrackId
      : (saveData.ownedMusic[0] ?? 'arcade-retro'),
    musicEnabled: saveData.settings.musicEnabled,
    sfxEnabled: saveData.settings.soundEnabled,
    timeLimitSeconds: 60,
    foodGoal: 15,
  }));
  const [openWorldConfig, setOpenWorldConfig] = useState<OpenWorldConfig>(
    () => ({
      skinId: saveData.ownedSkins.includes(saveData.settings.selectedSkinId)
        ? saveData.settings.selectedSkinId
        : (saveData.ownedSkins[0] ?? 'acid-arcade'),
      backgroundId: saveData.ownedBackgrounds.includes(
        saveData.settings.selectedBackgroundId,
      )
        ? saveData.settings.selectedBackgroundId
        : (saveData.ownedBackgrounds[0] ?? 'dotted-dark'),
      effectId: saveData.settings.vfx.eatParticleStyle ?? 'auto',
      musicTrackId: saveData.ownedMusic.includes(
        saveData.settings.selectedMusicTrackId,
      )
        ? saveData.settings.selectedMusicTrackId
        : (saveData.ownedMusic[0] ?? 'arcade-retro'),
      musicEnabled: saveData.settings.musicEnabled,
      sfxEnabled: saveData.settings.soundEnabled,
      botCount: 30,
    }),
  );
  const [snake3dConfig, setSnake3dConfig] = useState<Snake3DConfig>(() => ({
    skinId: saveData.ownedSkins.includes(saveData.settings.selectedSkinId)
      ? saveData.settings.selectedSkinId
      : (saveData.ownedSkins[0] ?? 'acid-arcade'),
    backgroundId: saveData.ownedBackgrounds.includes(
      saveData.settings.selectedBackgroundId,
    )
      ? saveData.settings.selectedBackgroundId
      : (saveData.ownedBackgrounds[0] ?? 'dotted-dark'),
    effectId: saveData.settings.vfx.eatParticleStyle ?? 'auto',
    musicTrackId: saveData.ownedMusic.includes(
      saveData.settings.selectedMusicTrackId,
    )
      ? saveData.settings.selectedMusicTrackId
      : (saveData.ownedMusic[0] ?? 'arcade-retro'),
    musicEnabled: saveData.settings.musicEnabled,
    sfxEnabled: saveData.settings.soundEnabled,
    botCount: 4,
    speedPreset: saveData.settings.speedPreset,
  }));
  const [modeSetupFocusRow, setModeSetupFocusRow] = useState<number>(8);
  const [modeSetupActionCol, setModeSetupActionCol] = useState<0 | 1>(1);
  const [limitedHud, setLimitedHud] = useState({
    score: 0,
    foodCollected: 0,
    foodGoal: 15,
    remainingMs: 60_000,
  });
  const [openWorldHud, setOpenWorldHud] = useState<{
    score: number;
    playerLength: number;
    aliveBotCount: number;
    totalBotCount: number;
    totalFoodEatenAllSnakes: number;
    nextRatMilestone: number;
    ratActive: boolean;
    boundaryInfo: OpenWorldBoundaryDistanceInfo | null;
    leaderboard: OpenWorldLeaderboardEntry[];
  }>({
    score: 0,
    playerLength: 5,
    aliveBotCount: 30,
    totalBotCount: 30,
    totalFoodEatenAllSnakes: 0,
    nextRatMilestone: 200,
    ratActive: false,
    boundaryInfo: null,
    leaderboard: [],
  });
  const [snake3dHud, setSnake3dHud] = useState<Snake3DState | null>(null);
  const [customizationScreenMode, setCustomizationScreenMode] =
    useState<CustomizationScreenMode>('hub');
  const [customizationHubIndex, setCustomizationHubIndex] = useState<number>(0);
  const [customizationCategory, setCustomizationCategory] =
    useState<CustomizationCategory>('skins');
  const [customSubFocusRow, setCustomSubFocusRow] = useState<number>(0);
  const [customSubFocusCol, setCustomSubFocusCol] = useState<0 | 1>(0);
  const [livePeekFocusIndex, setLivePeekFocusIndex] = useState<number>(2);
  const [skinCategory, setSkinCategory] = useState<SkinCategoryId>(() =>
    getSkinCategory(saveData.settings.selectedSkinId),
  );
  const [skinCarouselIndex, setSkinCarouselIndex] = useState<number>(() => {
    const cat = getSkinCategory(saveData.settings.selectedSkinId);
    const catSkins = getSkinsByCategory(cat);
    const idx = catSkins.findIndex(
      (s) => s.id === saveData.settings.selectedSkinId,
    );
    return idx >= 0 ? idx : 0;
  });
  const [bgCarouselIndex, setBgCarouselIndex] = useState<number>(() => {
    const idx = BACKGROUND_THEMES.findIndex(
      (b) => b.id === saveData.settings.selectedBackgroundId,
    );
    return idx >= 0 ? idx : 0;
  });
  const [liveBgPeek, setLiveBgPeek] = useState(false);
  const [previewingTrackId, setPreviewingTrackId] =
    useState<MusicTrackId | null>(null);
  const [customNoticeMessage, setCustomNoticeMessage] = useState<string | null>(
    null,
  );

  // New Screen States
  const [rewardsSubView, setRewardsSubView] = useState<RewardsSubView>('hub');
  const [rewardsFocusRow, setRewardsFocusRow] = useState<number>(0);
  const [rewardsClaimToast, setRewardsClaimToast] = useState<string | null>(
    null,
  );
  const [spinWheelResult, setSpinWheelResult] =
    useState<SpinWheelAwardResult | null>(null);
  const [achievementToast, setAchievementToast] = useState<{
    id: AchievementId;
    name: string;
    rewardCoins: number;
  } | null>(null);
  const [shopSection, setShopSection] = useState<ShopSectionId>('hub');
  const [shopHubIndex, setShopHubIndex] = useState<number>(0);
  const [shopCategory, setShopCategory] = useState<SkinCategoryId>('normal');
  const [shopBgFilter, setShopBgFilter] = useState<ShopBgFilterId>('normal');
  const [shopMusicFilter, setShopMusicFilter] = useState<ShopMusicFilterId>('all');
  const [shopEffectFilter, setShopEffectFilter] =
    useState<ShopEffectFilterId>('sound');
  const [shopFocusRow, setShopFocusRow] = useState<number>(1);
  const [shopFocusCol, setShopFocusCol] = useState<0 | 1>(1);
  const [shopPreviewItemId, setShopPreviewItemId] = useState<string | null>(
    null,
  );
  const [shopPreviewPulseKey, setShopPreviewPulseKey] = useState<number>(0);
  const [shopLiveBgPeek, setShopLiveBgPeek] = useState<boolean>(false);
  const [shopFeedback, setShopFeedback] =
    useState<ShopFeedbackMessage | null>(null);
  const [profileFocusRow, setProfileFocusRow] = useState<number>(0);
  const [levelSelectFocusIndex, setLevelSelectFocusIndex] = useState<number>(0);
  const [lockedLevelMessage, setLockedLevelMessage] = useState<string | null>(
    null,
  );
  const [activeConfigLevelNumber, setActiveConfigLevelNumber] =
    useState<number>(1);
  const [levelConfigFocusRow, setLevelConfigFocusRow] = useState<number>(0);
  const [levelConfigFocusCol, setLevelConfigFocusCol] = useState<0 | 1>(0);
  const [levelVictoryFocusIndex, setLevelVictoryFocusIndex] =
    useState<number>(0);
  const [pendingLaunch, setPendingLaunch] =
    useState<PendingLaunchAction | null>(null);

  const [roomFocusIndex, setRoomFocusIndex] = useState<number>(0);
  const [p2pEntryTab, setP2pEntryTab] = useState<MultiplayerEntryTab>('create');
  const [p2pRole, setP2pRole] = useState<'none' | 'host' | 'guest'>('none');
  const [p2pLocalPlayerId, setP2pLocalPlayerId] = useState<string | null>(null);
  const [p2pLobby, setP2pLobby] = useState<P2PLobbySnapshot | null>(null);
  const [p2pConnectionStatus, setP2pConnectionStatus] =
    useState<P2PConnectionStatus>('idle');
  const [p2pStatusMessage, setP2pStatusMessage] = useState<string | null>(null);
  const [p2pErrorMessage, setP2pErrorMessage] = useState<string | null>(null);
  const [p2pNoticeMessage, setP2pNoticeMessage] = useState<string | null>(null);
  const [p2pPingMs, setP2pPingMs] = useState<number | null>(null);
  const [p2pHudSnapshot, setP2pHudSnapshot] = useState<P2PGameSnapshot | null>(
    null,
  );
  const [settingsFocusRow, setSettingsFocusRow] = useState<number>(0);
  const [pauseSelectedIndex, setPauseSelectedIndex] = useState(0);
  const [gameOverSelectedIndex, setGameOverSelectedIndex] = useState(0);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [walletSection, setWalletSection] = useState<WalletSectionId>('skins');
  const [walletFocusZone, setWalletFocusZone] =
    useState<WalletFocusZone>('content');
  const [walletSkinFilter, setWalletSkinFilter] =
    useState<WalletSkinFilter>('all');
  const [walletSkinIndex, setWalletSkinIndex] = useState<number>(0);
  const [walletBgIndex, setWalletBgIndex] = useState<number>(0);
  const [walletEffectRow, setWalletEffectRow] = useState<number>(0);
  const [walletEffectCol, setWalletEffectCol] = useState<0 | 1>(0);
  const [walletMusicRow, setWalletMusicRow] = useState<number>(
    WALLET_MUSIC_TRACKS_START_ROW,
  );
  const [walletMusicCol, setWalletMusicCol] = useState<0 | 1>(1);
  const [walletMoneySection, setWalletMoneySection] = useState<number>(0);
  const [walletFooterCol, setWalletFooterCol] = useState<0 | 1>(0);
  const [walletPreviewPulseKey, setWalletPreviewPulseKey] = useState<number>(0);
  const [walletToast, setWalletToast] = useState<string | null>(null);
  const [cinematicRewardModal, setCinematicRewardModal] =
    useState<RewardRevealPayload | null>(null);
  const [worldMilestoneToast, setWorldMilestoneToast] = useState<string | null>(
    null,
  );
  const [powerUpHud, setPowerUpHud] = useState<PowerUpHudFlags>({
    magnet: false,
    shield: false,
    speed: false,
    rat: false,
  });
  const [levelObjectiveHud, setLevelObjectiveHud] =
    useState<LevelObjectiveHudInfo | null>(null);
  const [abilityHud, setAbilityHud] = useState<AbilityHudInfo>({
    infiniteMagnetActive: false,
    doubleBitesActive: false,
    tripleFruitActive: false,
    infiniteShieldActive: false,
    eternalShieldEnabled: false,
    eternalShieldReady: false,
    eternalShieldCooldownMs: 0,
  });

  const [displayHighScore, setDisplayHighScore] = useState<number>(
    () => saveData.highScore,
  );
  const settings = saveData.settings;
  const highScore = Math.max(saveData.highScore, displayHighScore);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const roomActionsRef = useRef<RoomActionHandle | null>(null);

  // Mutable refs for 60 FPS loop decoupled from React re-renders
  const saveDataRef = useRef<PlayerSaveDataV2>(saveData);
  const gameStateRef = useRef<GameState>(gameState);
  const gameModeRef = useRef<GameMode>(gameMode);
  const activeLevelNumberRef = useRef<number | null>(activeLevelNumber);
  const activeLevelConfigRef = useRef<LevelConfig | null>(null);
  const botCountRef = useRef<BotMatchCount>(botCount);
  const botSpeedRef = useRef<BotSpeed>(botSpeed);
  const botSetupFocusRowRef = useRef<number>(botSetupFocusRow);
  const settingsRef = useRef<GameSettings>(settings);
  const highScoreRef = useRef<number>(highScore);
  const runStartHighScoreRef = useRef<number>(highScore);
  const menuSelectedRef = useRef<number>(menuSelectedIndex);
  const playzoneFocusRef = useRef<number>(playzoneFocusIndex);
  const playzoneOriginRef = useRef<'playzone' | 'multiplayer'>('playzone');
  const multiplayerSelectedRef = useRef<number>(multiplayerSelectedIndex);
  const limitedConfigRef = useRef<LimitedTimeConfig>(limitedConfig);
  const openWorldConfigRef = useRef<OpenWorldConfig>(openWorldConfig);
  const snake3dConfigRef = useRef<Snake3DConfig>(snake3dConfig);
  const modeSetupFocusRowRef = useRef<number>(modeSetupFocusRow);
  const modeSetupActionColRef = useRef<0 | 1>(modeSetupActionCol);
  const customizationScreenModeRef = useRef<CustomizationScreenMode>(
    customizationScreenMode,
  );
  const customizationHubIndexRef = useRef<number>(customizationHubIndex);
  const customizationCategoryRef =
    useRef<CustomizationCategory>(customizationCategory);
  const customSubFocusRowRef = useRef<number>(customSubFocusRow);
  const customSubFocusColRef = useRef<0 | 1>(customSubFocusCol);
  const livePeekFocusIndexRef = useRef<number>(livePeekFocusIndex);
  const skinCategoryRef = useRef<SkinCategoryId>(skinCategory);
  const skinCarouselIndexRef = useRef<number>(skinCarouselIndex);
  const lockedLevelTimerRef = useRef<number | null>(null);
  const bgCarouselIndexRef = useRef<number>(bgCarouselIndex);
  const liveBgPeekRef = useRef<boolean>(liveBgPeek);
  const customizationReturnStateRef = useRef<'title' | 'settings'>('title');
  const rewardsSubViewRef = useRef<RewardsSubView>(rewardsSubView);
  const rewardsFocusRowRef = useRef<number>(rewardsFocusRow);
  const shopSectionRef = useRef<ShopSectionId>(shopSection);
  const shopHubIndexRef = useRef<number>(shopHubIndex);
  const shopCategoryRef = useRef<SkinCategoryId>(shopCategory);
  const shopBgFilterRef = useRef<ShopBgFilterId>(shopBgFilter);
  const shopMusicFilterRef = useRef<ShopMusicFilterId>(shopMusicFilter);
  const shopEffectFilterRef = useRef<ShopEffectFilterId>(shopEffectFilter);
  const shopFocusRowRef = useRef<number>(shopFocusRow);
  const shopFocusColRef = useRef<0 | 1>(shopFocusCol);
  const shopPreviewItemIdRef = useRef<string | null>(shopPreviewItemId);
  const shopLiveBgPeekRef = useRef<boolean>(shopLiveBgPeek);
  const profileFocusRowRef = useRef<number>(profileFocusRow);
  const levelSelectFocusIndexRef = useRef<number>(levelSelectFocusIndex);
  const activeConfigLevelNumberRef = useRef<number>(activeConfigLevelNumber);
  const levelConfigFocusRowRef = useRef<number>(levelConfigFocusRow);
  const levelConfigFocusColRef = useRef<0 | 1>(levelConfigFocusCol);
  const levelVictoryFocusIndexRef = useRef<number>(levelVictoryFocusIndex);
  const pendingLaunchRef = useRef<PendingLaunchAction | null>(pendingLaunch);

  const roomFocusIndexRef = useRef<number>(roomFocusIndex);
  const p2pRoleRef = useRef<'none' | 'host' | 'guest'>(p2pRole);
  const p2pLocalPlayerIdRef = useRef<string | null>(p2pLocalPlayerId);
  const p2pLobbyRef = useRef<P2PLobbySnapshot | null>(p2pLobby);
  const p2pConnectionStatusRef = useRef<P2PConnectionStatus>(p2pConnectionStatus);
  const hostSessionRef = useRef<P2PHostSession | null>(null);
  const guestSessionRef = useRef<P2PGuestSession | null>(null);
  const p2pHostGameRef = useRef<P2PGameState | null>(null);
  const p2pLatestSnapshotRef = useRef<P2PGameSnapshot | null>(null);
  const p2pInterpolatorRef = useRef<P2PInterpolator>(new P2PInterpolator());
  const p2pHostRenderBufRef = useRef<BotMatchState | null>(null);
  const p2pHostRenderSeqRef = useRef<number>(-1);
  const p2pLastSimTickAtRef = useRef<number>(0);
  const p2pPendingEventsRef = useRef<P2PRoundEvent[]>([]);
  const p2pLastSnapshotAtRef = useRef<number>(0);
  const p2pLastBroadcastAtRef = useRef<number>(0);
  const p2pLastHudSyncAtRef = useRef<number>(0);
  const p2pLocalInputSeqRef = useRef<number>(0);
  const p2pLastJoinAttemptRef = useRef<{
    username: string;
    roomCode: string;
    password: string;
  } | null>(null);
  const p2pAppliedSeqRef = useRef<number>(0);
  const p2pAppliedTickRef = useRef<number>(0);
  const triggerCanvasResizeRef = useRef<() => void>(() => {});
  const settingsFocusRowRef = useRef<number>(settingsFocusRow);
  const pauseSelectedRef = useRef<number>(pauseSelectedIndex);
  const gameOverSelectedRef = useRef<number>(gameOverSelectedIndex);
  const pendingOutcomeRef = useRef<'won' | 'lost'>('lost');
  const pendingNextStateRef = useRef<'gameover' | 'levelvictory'>('gameover');
  const isFullscreenRef = useRef<boolean>(false);
  const wasFullscreenRef = useRef<boolean>(false);
  const walletSectionRef = useRef<WalletSectionId>(walletSection);
  const walletFocusZoneRef = useRef<WalletFocusZone>(walletFocusZone);
  const walletSkinFilterRef = useRef<WalletSkinFilter>(walletSkinFilter);
  const walletGridColsRef = useRef<number>(3);
  const walletSkinIndexRef = useRef<number>(walletSkinIndex);
  const walletBgIndexRef = useRef<number>(walletBgIndex);
  const walletEffectRowRef = useRef<number>(walletEffectRow);
  const walletEffectColRef = useRef<0 | 1>(walletEffectCol);
  const walletMusicRowRef = useRef<number>(walletMusicRow);
  const walletMusicColRef = useRef<0 | 1>(walletMusicCol);
  const walletMoneySectionRef = useRef<number>(walletMoneySection);
  const walletFooterColRef = useRef<0 | 1>(walletFooterCol);
  const walletToastTimerRef = useRef<number | null>(null);

  const viewportRef = useRef<{ width: number; height: number }>({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  });

  const gridRef = useRef<GridDimensions>(
    computeGridDimensions(
      viewportRef.current.width,
      viewportRef.current.height,
    ),
  );

  const snakeStateRef = useRef<PlayableSnakeState | null>(null);
  const botMatchRef = useRef<BotMatchState | null>(null);
  const limitedMatchRef = useRef<LimitedTimeState | null>(null);
  const limitedHudStampRef = useRef<{
    score: number;
    foodCollected: number;
    foodGoal: number;
    displayBucket: number;
  }>({
    score: -1,
    foodCollected: -1,
    foodGoal: -1,
    displayBucket: -1,
  });
  const openWorldMatchRef = useRef<OpenWorldState | null>(null);
  const openWorldCamRef = useRef<OpenWorldCamera>({
    x: OPEN_WORLD_COLS / 2,
    y: OPEN_WORLD_ROWS / 2,
  });
  const openWorldMinimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastOpenWorldHudSyncRef = useRef<number>(0);
  const snake3dStateRef = useRef<Snake3DState | null>(null);
  const snake3dMinimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastSnake3dHudSyncRef = useRef<number>(0);
  const bgSnakesRef = useRef<BackgroundSnake[]>(
    createBackgroundSnakes(
      viewportRef.current.width,
      viewportRef.current.height,
    ),
  );
  const bgOpacityRef = useRef<number>(gameState === 'playing' ? 0 : 1);
  const tickAccumulatorRef = useRef<number>(0);
  const eatEffectAgeRef = useRef<number | null>(null);
  const deathAgeRef = useRef<number | null>(null);
  const deadBotFadeRef = useRef<Map<string, number>>(new Map());
  const particlePoolRef = useRef<ParticlePool>(createParticlePool(96));
  const lastFrozenDrawKeyRef = useRef<string>('');
  const ensureRafRef = useRef<() => void>(() => {});
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const achievementToastTimerRef = useRef<number | null>(null);
  const customNoticeTimerRef = useRef<number | null>(null);
  const cinematicRewardModalRef = useRef<RewardRevealPayload | null>(null);
  const rewardQueueRef = useRef<RewardRevealPayload[]>([]);
  const worldMilestoneToastTimerRef = useRef<number | null>(null);
  const runFoodEatenRef = useRef<number>(0);
  const triggeredFoodMilestonesRef = useRef<Set<number>>(new Set());
  const pendingFoodRewardsRef = useRef<
    import('./game/types').PendingWorldReward[]
  >([]);
  const powerUpHudRef = useRef<PowerUpHudFlags>({
    magnet: false,
    shield: false,
    speed: false,
    rat: false,
  });
  const magnetBarRef = useRef<HTMLDivElement | null>(null);
  const shieldBarRef = useRef<HTMLDivElement | null>(null);
  const speedBarRef = useRef<HTMLDivElement | null>(null);
  const ratBarRef = useRef<HTMLDivElement | null>(null);
  const matchLiveStatsRef = useRef<LiveMatchStats>({
    eliminations: 0,
    foodsEaten: 0,
    maxSegments: 0,
    survivalMs: 0,
    score: 0,
  });
  const matchRatsCaughtRef = useRef<number>(0);
  const matchBotsEliminatedRef = useRef<number>(0);
  const matchLastLiveCheckSecRef = useRef<number>(0);
  const levelObjectiveHudKeyRef = useRef<string>('');
  const abilityHudKeyRef = useRef<string>('');
  const lastLiveFlushMsRef = useRef<number>(0);
  const lastFastTurnAtRef = useRef<number>(0);
  const pendingMatchProgressRef = useRef<{
    foodsDelta: number;
    ratsCaughtDelta: number;
    killVictimIds: string[];
  }>({
    foodsDelta: 0,
    ratsCaughtDelta: 0,
    killVictimIds: [],
  });

  const syncPowerUpHud = useCallback((timers?: SnakeEffectTimers | null) => {
    const ratios = getPowerUpHudRatios(timers);
    const nextFlags: PowerUpHudFlags = {
      magnet: ratios.magnet > 0,
      shield: ratios.shield > 0,
      speed: ratios.speed > 0,
      rat: ratios.rat > 0,
    };
    if (
      nextFlags.magnet !== powerUpHudRef.current.magnet ||
      nextFlags.shield !== powerUpHudRef.current.shield ||
      nextFlags.speed !== powerUpHudRef.current.speed ||
      nextFlags.rat !== powerUpHudRef.current.rat
    ) {
      powerUpHudRef.current = nextFlags;
      setPowerUpHud(nextFlags);
    }
    if (magnetBarRef.current) {
      magnetBarRef.current.style.transform = `scaleX(${ratios.magnet.toFixed(4)})`;
    }
    if (shieldBarRef.current) {
      shieldBarRef.current.style.transform = `scaleX(${ratios.shield.toFixed(4)})`;
    }
    if (speedBarRef.current) {
      speedBarRef.current.style.transform = `scaleX(${ratios.speed.toFixed(4)})`;
    }
    if (ratBarRef.current) {
      ratBarRef.current.style.transform = `scaleX(${ratios.rat.toFixed(4)})`;
    }
  }, []);

  const syncAbilityHud = useCallback(
    (abilities?: ActivePlayerAbilities | null, timers?: SnakeEffectTimers | null) => {
      const inf = Boolean(abilities?.infiniteMagnet);
      const tri = Boolean(abilities?.tripleFruit);
      const dbl = !tri && Boolean(abilities?.doubleBites);
      const infShield = Boolean(abilities?.infiniteShield);
      const shEnabled = !infShield && Boolean(abilities?.eternalShield);
      const cooldownMs = Math.max(0, timers?.eternalShieldCooldownMs ?? 0);
      const ready = shEnabled && isEternalShieldReady(timers ?? {});
      const cooldownCeilSec = shEnabled && !ready ? Math.max(1, Math.ceil(cooldownMs / 1000)) : 0;
      const key = `${inf ? 1 : 0}:${tri ? 1 : 0}:${dbl ? 1 : 0}:${infShield ? 1 : 0}:${shEnabled ? 1 : 0}:${ready ? 1 : 0}:${cooldownCeilSec}`;
      if (key !== abilityHudKeyRef.current) {
        abilityHudKeyRef.current = key;
        setAbilityHud({
          infiniteMagnetActive: inf,
          doubleBitesActive: dbl,
          tripleFruitActive: tri,
          infiniteShieldActive: infShield,
          eternalShieldEnabled: shEnabled,
          eternalShieldReady: ready,
          eternalShieldCooldownMs: cooldownMs,
        });
      }
    },
    [],
  );

  const syncLevelObjectiveHud = useCallback(
    (next: LevelObjectiveHudInfo | null) => {
      const key = next
        ? `${next.title}|${next.progressLabel}|${next.completed ? 1 : 0}`
        : 'none';
      if (key !== levelObjectiveHudKeyRef.current) {
        levelObjectiveHudKeyRef.current = key;
        setLevelObjectiveHud(next);
      }
    },
    [],
  );

  const resetMatchLiveStats = useCallback((initialSegments = 0) => {
    matchLiveStatsRef.current = {
      eliminations: 0,
      foodsEaten: 0,
      maxSegments: initialSegments,
      survivalMs: 0,
      score: 0,
    };
    matchRatsCaughtRef.current = 0;
    matchBotsEliminatedRef.current = 0;
    matchLastLiveCheckSecRef.current = 0;
    lastLiveFlushMsRef.current = performance.now();
    lastFastTurnAtRef.current = 0;
    pendingMatchProgressRef.current = {
      foodsDelta: 0,
      ratsCaughtDelta: 0,
      killVictimIds: [],
    };
  }, []);

  const showUnlockedAchievementToasts = useCallback(
    (unlockedIds: AchievementId[]) => {
      if (unlockedIds.length === 0) return;
      const firstDef = ACHIEVEMENTS_CATALOG.find((a) => a.id === unlockedIds[0]);
      if (!firstDef) return;
      soundManager.playAchievement();
      if (achievementToastTimerRef.current !== null) {
        window.clearTimeout(achievementToastTimerRef.current);
      }
      setAchievementToast({
        id: firstDef.id,
        name:
          unlockedIds.length > 1
            ? `${firstDef.name} (+${unlockedIds.length - 1} more)`
            : firstDef.name,
        rewardCoins: firstDef.rewardCoins,
      });
      achievementToastTimerRef.current = window.setTimeout(() => {
        setAchievementToast(null);
        achievementToastTimerRef.current = null;
      }, 3200);
    },
    [],
  );

  // Unified save mutator helper keeping ref, React state, and LocalStorage synchronized
  const commitSaveData = useCallback(
    (updater: (prev: PlayerSaveDataV2) => PlayerSaveDataV2) => {
      const next = updater(saveDataRef.current);
      saveDataRef.current = next;
      settingsRef.current = next.settings;
      highScoreRef.current = Math.max(highScoreRef.current, next.highScore);
      setDisplayHighScore(next.highScore);
      persistSaveData(next);
      lastFrozenDrawKeyRef.current = '';
      ensureRafRef.current();
      setSaveData(next);
      return next;
    },
    [],
  );

  const openOrQueueRewardReveal = useCallback(
    (payload: RewardRevealPayload) => {
      if (!cinematicRewardModalRef.current) {
        cinematicRewardModalRef.current = payload;
        setCinematicRewardModal(payload);
      } else {
        rewardQueueRef.current.push(payload);
      }
    },
    [],
  );

  const handleCollectRewardModal = useCallback(() => {
    soundManager.playMenuSelect();
    const next = rewardQueueRef.current.shift() ?? null;
    cinematicRewardModalRef.current = next;
    setCinematicRewardModal(next);
  }, []);

  const showWorldMilestoneNotice = useCallback((text: string) => {
    if (worldMilestoneToastTimerRef.current !== null) {
      window.clearTimeout(worldMilestoneToastTimerRef.current);
    }
    setWorldMilestoneToast(text);
    worldMilestoneToastTimerRef.current = window.setTimeout(() => {
      setWorldMilestoneToast(null);
      worldMilestoneToastTimerRef.current = null;
    }, 3400);
  }, []);

  const resetRunFoodMilestoneState = useCallback(() => {
    runFoodEatenRef.current = 0;
    triggeredFoodMilestonesRef.current = new Set();
    pendingFoodRewardsRef.current = [];
  }, []);

  const recordPlayerFoodEatenForRun = useCallback((foodDelta: number) => {
    const safeDelta = Math.max(0, Math.floor(foodDelta));
    if (safeDelta <= 0) return;
    const prevCount = runFoodEatenRef.current;
    const nextCount = prevCount + safeDelta;
    runFoodEatenRef.current = nextCount;
    const evalRes = evaluateFoodMilestones({
      prevFoodCount: prevCount,
      nextFoodCount: nextCount,
      triggeredMilestones: triggeredFoodMilestonesRef.current,
    });
    if (evalRes.unlocked.length > 0) {
      triggeredFoodMilestonesRef.current = new Set(evalRes.triggeredMilestones);
      for (const reward of evalRes.unlocked) {
        const alreadyQueued = pendingFoodRewardsRef.current.some(
          (q) =>
            q.milestoneFoodCount !== undefined &&
            q.milestoneFoodCount === reward.milestoneFoodCount,
        );
        if (!alreadyQueued) {
          pendingFoodRewardsRef.current.push(reward);
        }
      }
    }
  }, []);

  const awardInMatchGameplayCoins = useCallback(
    (coinsEarned: number) => {
      if (coinsEarned <= 0) return;
      const prog = creditGameplayCoins(
        saveDataRef.current,
        coinsEarned,
        Date.now(),
      );
      commitSaveData(() => prog.save);
    },
    [commitSaveData],
  );

  const stepAndCollectWorldRewardsForMode = useCallback(
    (params: {
      cols: number;
      rows: number;
      items: WorldCollectibleItem[] | undefined;
      occupiedPoints: GridPoint[];
      playerHead: GridPoint | null;
      dtMs: number;
      magnetActive: boolean;
      toroidal: boolean;
      spawnParticles: boolean;
    }): WorldCollectibleItem[] => {
      const {
        cols,
        rows,
        items,
        occupiedPoints,
        playerHead,
        dtMs,
        magnetActive,
        toroidal,
        spawnParticles,
      } = params;

      const working = items ? items.slice() : [];

      if (
        pendingFoodRewardsRef.current.length > 0 &&
        working.length < MAX_ACTIVE_WORLD_COLLECTIBLES
      ) {
        const nextReward = pendingFoodRewardsRef.current[0];
        const alreadyOnMap = working.some(
          (active) =>
            active.queueRewardId === nextReward.id ||
            (nextReward.milestoneFoodCount !== undefined &&
              active.milestoneFoodCount === nextReward.milestoneFoodCount),
        );
        if (alreadyOnMap) {
          pendingFoodRewardsRef.current.shift();
        } else {
          const isLargeArena = Math.max(cols, rows) > 60;
          const spawned = spawnWorldCollectible({
            cols,
            rows,
            activeItems: working,
            occupiedPoints,
            playerHead,
            entityKind: nextReward.entityKind,
            tier: nextReward.tier,
            source: 'food_milestone',
            queueRewardId: nextReward.id,
            milestoneFoodCount: nextReward.milestoneFoodCount,
            rewardName: nextReward.rewardName,
            ttlMs: WORLD_MILESTONE_COLLECTIBLE_TTL_MS,
            maxHeadDistance: isLargeArena ? 22 : undefined,
          });
          if (spawned) {
            pendingFoodRewardsRef.current.shift();
            working.push(spawned);
            soundManager.playAchievement();
            const rewardLabel =
              nextReward.rewardName ??
              (nextReward.entityKind === 'chest'
                ? 'Normal Chest'
                : 'Mystery Box');
            const foodMilestoneLabel =
              nextReward.milestoneFoodCount !== undefined
                ? `${nextReward.milestoneFoodCount.toLocaleString()} Food`
                : 'Food Milestone';
            showWorldMilestoneNotice(
              `${foodMilestoneLabel} Milestone! ${rewardLabel} appeared in arena`,
            );
          }
        }
      }

      if (working.length === 0) return working;

      const stepRes = stepWorldCollectibles({
        items: working,
        dtMs,
        playerHead,
        cols,
        rows,
        magnetActive,
        toroidal,
      });

      for (const picked of stepRes.collected) {
        const colRes = collectAndOpenWorldReward(saveDataRef.current, picked);
        if (colRes.ok && colRes.reward) {
          commitSaveData(() => colRes.save);
          soundManager.playVictory();
          if (spawnParticles) {
            spawnEatBurst(
              particlePoolRef.current,
              picked.x,
              picked.y,
              20,
              Math.random,
              picked.tier === 'premium'
                ? '#FACC15'
                : picked.tier === 'epic'
                  ? '#C084FC'
                  : '#38BDF8',
            );
          }
          const fallbackTitle =
            picked.entityKind === 'chest'
              ? `${picked.tier === 'premium' ? 'Premium' : picked.tier === 'epic' ? 'Epic' : 'Normal'} Chest`
              : 'Mystery Box';
          const exactTitle = picked.rewardName ?? fallbackTitle;
          openOrQueueRewardReveal({
            id: picked.id,
            category:
              picked.entityKind === 'chest' ? 'world-chest' : 'mystery-box',
            entityKind: picked.entityKind,
            tier: picked.tier,
            rarityLabel: `${picked.tier.toUpperCase()} TIER`,
            title: exactTitle,
            subtitle:
              picked.milestoneFoodCount !== undefined
                ? `${picked.milestoneFoodCount.toLocaleString()} Food Milestone`
                : 'Arena Milestone Reward',
            rewardLabel: colRes.reward.label,
            coinsAwarded:
              colRes.reward.coinsAwarded > 0
                ? colRes.reward.coinsAwarded
                : undefined,
            skipOpeningStage: false,
          });
        }
      }

      return stepRes.remaining;
    },
    [commitSaveData, openOrQueueRewardReveal, showWorldMilestoneNotice],
  );

  const flushBufferedProgress = useCallback(
    (persistNow: boolean) => {
      if (gameModeRef.current === 'single') {
        if (highScoreRef.current > saveDataRef.current.highScore) {
          if (persistNow) {
            commitSaveData((prev) => ({
              ...prev,
              highScore: Math.max(prev.highScore, highScoreRef.current),
            }));
            lastLiveFlushMsRef.current = performance.now();
          }
        }
        return;
      }

      const pending = pendingMatchProgressRef.current;
      const hasPending =
        pending.foodsDelta > 0 ||
        pending.ratsCaughtDelta > 0 ||
        pending.killVictimIds.length > 0;
      if (hasPending) {
        const liveRes = applyLiveMatchProgress(saveDataRef.current, {
          foodsDelta: pending.foodsDelta,
          ratsCaughtDelta: pending.ratsCaughtDelta,
          playerEliminatedVictimIds: pending.killVictimIds,
          eliminatedPlayerByOpponentId: null,
          liveMatch: matchLiveStatsRef.current,
        });
        pendingMatchProgressRef.current = {
          foodsDelta: 0,
          ratsCaughtDelta: 0,
          killVictimIds: [],
        };
        saveDataRef.current = liveRes.save;
        if (liveRes.newlyUnlockedAchievements.length > 0) {
          showUnlockedAchievementToasts(liveRes.newlyUnlockedAchievements);
        }
        if (persistNow) {
          commitSaveData(() => liveRes.save);
          lastLiveFlushMsRef.current = performance.now();
        }
      } else if (persistNow) {
        commitSaveData((prev) => prev);
        lastLiveFlushMsRef.current = performance.now();
      }
    },
    [commitSaveData, showUnlockedAchievementToasts],
  );

  // Clamp dynamic Settings row index cleanly if equipped power skin changes
  useEffect(() => {
    if (gameState !== 'settings') return;
    const layout = getSettingsRowLayout(
      saveData.settings.selectedSkinId,
      saveData.ownedSkins,
    );
    if (settingsFocusRow >= layout.totalRows) {
      settingsFocusRowRef.current = layout.backRow;
      setSettingsFocusRow(layout.backRow);
    }
  }, [gameState, saveData.ownedSkins, saveData.settings.selectedSkinId, settingsFocusRow]);

  // Unlock Web Audio safely on first user gesture (no autoplay violations)
  useEffect(() => {
    const handleUnlock = () => {
      soundManager.unlock();
    };
    window.addEventListener('pointerdown', handleUnlock, {
      passive: true,
      once: true,
    });
    window.addEventListener('keydown', handleUnlock, {
      passive: true,
      once: true,
    });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  const shouldHideCursor =
    isFullscreen || (gameState === 'playing' && !cinematicRewardModal);

  const applyCursorVisibility = useCallback((hidden: boolean) => {
    const root = document.documentElement;
    const body = document.body;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const fsEl = document.fullscreenElement;

    if (hidden) {
      root.dataset.hideCursor = 'true';
      root.style.setProperty('cursor', 'none', 'important');
      body.dataset.cursorHidden = 'true';
      body.style.setProperty('cursor', 'none', 'important');
      if (container) {
        container.dataset.hideCursor = 'true';
        container.style.setProperty('cursor', 'none', 'important');
      }
      if (canvas) {
        canvas.style.setProperty('cursor', 'none', 'important');
      }
      if (fsEl instanceof HTMLElement) {
        fsEl.dataset.hideCursor = 'true';
        fsEl.style.setProperty('cursor', 'none', 'important');
      }
    } else {
      delete root.dataset.hideCursor;
      root.style.removeProperty('cursor');
      body.dataset.cursorHidden = 'false';
      body.style.removeProperty('cursor');
      if (container) {
        delete container.dataset.hideCursor;
        container.style.removeProperty('cursor');
      }
      if (canvas) {
        canvas.style.removeProperty('cursor');
      }
      if (fsEl instanceof HTMLElement && fsEl !== root && fsEl !== container) {
        delete fsEl.dataset.hideCursor;
        fsEl.style.removeProperty('cursor');
      }
    }
  }, []);

  const syncCursorVisibility = useCallback(() => {
    const activeFullscreen =
      Boolean(document.fullscreenElement) || isFullscreenRef.current;
    applyCursorVisibility(
      activeFullscreen ||
        (gameStateRef.current === 'playing' && !cinematicRewardModalRef.current),
    );
  }, [applyCursorVisibility]);

  // Sync refs & cursor visibility state with React state
  useEffect(() => {
    gameStateRef.current = gameState;
    document.body.dataset.state = gameState;
    if (gameState === 'playing') {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    } else if (document.activeElement instanceof HTMLButtonElement) {
      document.activeElement.blur();
    }
    lastFrozenDrawKeyRef.current = '';
    ensureRafRef.current();
  }, [gameState]);

  useEffect(() => {
    isFullscreenRef.current = isFullscreen;
    document.body.dataset.fullscreen = isFullscreen ? 'true' : 'false';
  }, [isFullscreen]);

  useEffect(() => {
    applyCursorVisibility(shouldHideCursor);

    if (!shouldHideCursor) {
      return () => {
        syncCursorVisibility();
      };
    }

    const keepHidden = () => {
      if (
        document.fullscreenElement ||
        isFullscreenRef.current ||
        (gameStateRef.current === 'playing' && !cinematicRewardModalRef.current)
      ) {
        applyCursorVisibility(true);
      }
    };
    window.addEventListener('mousemove', keepHidden, { passive: true });
    window.addEventListener('pointermove', keepHidden, { passive: true });
    window.addEventListener('mousedown', keepHidden, { passive: true });
    window.addEventListener('pointerdown', keepHidden, { passive: true });
    document.addEventListener('mousemove', keepHidden, { passive: true });
    document.addEventListener('pointermove', keepHidden, { passive: true });

    return () => {
      window.removeEventListener('mousemove', keepHidden);
      window.removeEventListener('pointermove', keepHidden);
      window.removeEventListener('mousedown', keepHidden);
      window.removeEventListener('pointerdown', keepHidden);
      document.removeEventListener('mousemove', keepHidden);
      document.removeEventListener('pointermove', keepHidden);
      syncCursorVisibility();
    };
  }, [applyCursorVisibility, shouldHideCursor, syncCursorVisibility]);

  useEffect(() => {
    saveDataRef.current = saveData;
    settingsRef.current = saveData.settings;
    highScoreRef.current = Math.max(highScoreRef.current, saveData.highScore);
    const isLimitedScope =
      gameState === 'limitedtime_setup' || gameMode === 'limited';
    const isOpenWorldScope =
      gameState === 'openworld_setup' || gameMode === 'openworld';
    const is3dScope =
      gameState === 'snake3d_setup' || gameMode === '3d';
    const resolvedSoundEnabled = isLimitedScope
      ? limitedConfig.sfxEnabled
      : isOpenWorldScope
        ? openWorldConfig.sfxEnabled
        : is3dScope
          ? snake3dConfig.sfxEnabled
          : saveData.settings.soundEnabled;
    const resolvedMusicEnabled = isLimitedScope
      ? limitedConfig.musicEnabled
      : isOpenWorldScope
        ? openWorldConfig.musicEnabled
        : is3dScope
          ? snake3dConfig.musicEnabled
          : saveData.settings.musicEnabled;
    const resolvedMusicTrackId = isLimitedScope
      ? limitedConfig.musicTrackId
      : isOpenWorldScope
        ? openWorldConfig.musicTrackId
        : is3dScope
          ? snake3dConfig.musicTrackId
          : gameModeRef.current === 'level' && activeLevelConfigRef.current
            ? activeLevelConfigRef.current.musicTrackId
            : saveData.settings.selectedMusicTrackId;

    soundManager.applySettings({
      soundEnabled: resolvedSoundEnabled,
      sfxVolume: saveData.settings.sfxVolume,
      musicEnabled: resolvedMusicEnabled,
      musicVolume: saveData.settings.musicVolume,
      muted: saveData.settings.muted,
      selectedMusicTrackId: resolvedMusicTrackId,
      selectedSoundEffectId: saveData.settings.selectedSoundEffectId,
      selectedClickEffectId: saveData.settings.selectedClickEffectId,
      selectedSoundPackId: saveData.settings.selectedSoundPackId,
      sfxToggles: saveData.settings.sfxToggles,
    });
  }, [
    saveData,
    gameMode,
    activeLevelNumber,
    gameState,
    limitedConfig,
    openWorldConfig,
    snake3dConfig,
  ]);

  // Sync dynamic background music track + pause + score intensity + clear previews when leaving music/effects/shop/wallet
  useEffect(() => {
    const inMusicPreviewableScreen =
      (gameState === 'customizations' &&
        customizationScreenMode === 'subpage' &&
        customizationCategory === 'music') ||
      (gameState === 'shop' && shopSection === 'music') ||
      (gameState === 'wallet' && walletSection === 'musics') ||
      gameState === 'limitedtime_setup' ||
      gameState === 'openworld_setup' ||
      gameState === 'snake3d_setup';

    if (!inMusicPreviewableScreen && soundManager.getPreviewTrackId() !== null) {
      soundManager.stopPreviewTrack();
      setPreviewingTrackId(null);
    }

    const inSfxPreviewableScreen =
      gameState === 'customizations' ||
      (gameState === 'shop' &&
        (shopSection === 'effects' || shopSection === 'hub')) ||
      (gameState === 'wallet' && walletSection === 'effects');

    if (!inSfxPreviewableScreen) {
      soundManager.stopSfxPreview();
    }

    if (gameState !== 'shop' || shopSection !== 'backgrounds') {
      setShopLiveBgPeek(false);
    }

    const isMenu =
      gameState === 'title' ||
      gameState === 'playzone' ||
      gameState === 'multiplayer' ||
      gameState === 'room' ||
      gameState === 'botsetup' ||
      gameState === 'limitedtime_setup' ||
      gameState === 'openworld_setup' ||
      gameState === 'snake3d_setup' ||
      gameState === 'levels' ||
      gameState === 'levelconfig' ||
      gameState === 'wallet' ||
      gameState === 'rewards' ||
      gameState === 'shop' ||
      gameState === 'profile' ||
      gameState === 'customizations' ||
      gameState === 'skins' ||
      gameState === 'settings';

    const currentLiveScore =
      snakeStateRef.current?.score ??
      botMatchRef.current?.snakes[0]?.score ??
      limitedMatchRef.current?.snake.score ??
      openWorldMatchRef.current?.snakes[0]?.score ??
      snake3dStateRef.current?.snakes[0]?.score ??
      (p2pLatestSnapshotRef.current?.snakes.find(
        (s) => s.id === p2pLocalPlayerIdRef.current,
      )?.score ?? 0);

    const musicContext =
      gameMode === 'bots' ||
      gameMode === 'level' ||
      gameMode === 'openworld' ||
      gameMode === '3d' ||
      gameMode === 'p2p'
        ? 'bots'
        : 'single';

    if (isMenu) {
      soundManager.setMusicState('menu', false, 0);
    } else if (gameState === 'playing' || (gameMode === 'p2p' && gameState === 'paused')) {
      soundManager.setMusicState(musicContext, false, currentLiveScore);
    } else if (gameState === 'paused') {
      soundManager.setMusicState(musicContext, true, currentLiveScore);
    } else {
      soundManager.setMusicState('none', true, 0);
    }
  }, [
    gameState,
    gameMode,
    customizationScreenMode,
    customizationCategory,
    shopSection,
    shopCategory,
    walletSection,
  ]);

  // Sync mutable state refs
  useEffect(() => {
    gameModeRef.current = gameMode;
    lastFrozenDrawKeyRef.current = '';
    ensureRafRef.current();
  }, [gameMode]);

  useEffect(() => {
    activeLevelNumberRef.current = activeLevelNumber;
  }, [activeLevelNumber]);

  useEffect(() => {
    botCountRef.current = botCount;
  }, [botCount]);

  useEffect(() => {
    botSpeedRef.current = botSpeed;
  }, [botSpeed]);

  useEffect(() => {
    botSetupFocusRowRef.current = botSetupFocusRow;
  }, [botSetupFocusRow]);

  useEffect(() => {
    menuSelectedRef.current = menuSelectedIndex;
  }, [menuSelectedIndex]);

  useEffect(() => {
    playzoneFocusRef.current = playzoneFocusIndex;
  }, [playzoneFocusIndex]);

  useEffect(() => {
    multiplayerSelectedRef.current = multiplayerSelectedIndex;
  }, [multiplayerSelectedIndex]);

  useEffect(() => {
    limitedConfigRef.current = limitedConfig;
  }, [limitedConfig]);

  useEffect(() => {
    openWorldConfigRef.current = openWorldConfig;
  }, [openWorldConfig]);

  useEffect(() => {
    customizationScreenModeRef.current = customizationScreenMode;
  }, [customizationScreenMode]);

  useEffect(() => {
    customizationHubIndexRef.current = customizationHubIndex;
  }, [customizationHubIndex]);

  useEffect(() => {
    customizationCategoryRef.current = customizationCategory;
    if (customizationCategory !== 'backgrounds') {
      setLiveBgPeek(false);
    }
  }, [customizationCategory]);

  useEffect(() => {
    customSubFocusRowRef.current = customSubFocusRow;
  }, [customSubFocusRow]);

  useEffect(() => {
    customSubFocusColRef.current = customSubFocusCol;
  }, [customSubFocusCol]);

  useEffect(() => {
    livePeekFocusIndexRef.current = livePeekFocusIndex;
  }, [livePeekFocusIndex]);

  useEffect(() => {
    skinCategoryRef.current = skinCategory;
  }, [skinCategory]);

  useEffect(() => {
    skinCarouselIndexRef.current = skinCarouselIndex;
  }, [skinCarouselIndex]);

  useEffect(() => {
    bgCarouselIndexRef.current = bgCarouselIndex;
  }, [bgCarouselIndex]);

  useEffect(() => {
    liveBgPeekRef.current = liveBgPeek;
  }, [liveBgPeek]);

  useEffect(() => {
    rewardsSubViewRef.current = rewardsSubView;
  }, [rewardsSubView]);

  useEffect(() => {
    rewardsFocusRowRef.current = rewardsFocusRow;
  }, [rewardsFocusRow]);

  useEffect(() => {
    shopSectionRef.current = shopSection;
  }, [shopSection]);

  useEffect(() => {
    shopHubIndexRef.current = shopHubIndex;
  }, [shopHubIndex]);

  useEffect(() => {
    shopCategoryRef.current = shopCategory;
  }, [shopCategory]);

  useEffect(() => {
    shopBgFilterRef.current = shopBgFilter;
  }, [shopBgFilter]);

  useEffect(() => {
    shopMusicFilterRef.current = shopMusicFilter;
  }, [shopMusicFilter]);

  useEffect(() => {
    shopEffectFilterRef.current = shopEffectFilter;
  }, [shopEffectFilter]);

  useEffect(() => {
    shopFocusRowRef.current = shopFocusRow;
  }, [shopFocusRow]);

  useEffect(() => {
    shopFocusColRef.current = shopFocusCol;
  }, [shopFocusCol]);

  useEffect(() => {
    shopPreviewItemIdRef.current = shopPreviewItemId;
  }, [shopPreviewItemId]);

  useEffect(() => {
    shopLiveBgPeekRef.current = shopLiveBgPeek;
  }, [shopLiveBgPeek]);

  useEffect(() => {
    profileFocusRowRef.current = profileFocusRow;
  }, [profileFocusRow]);

  useEffect(() => {
    levelSelectFocusIndexRef.current = levelSelectFocusIndex;
  }, [levelSelectFocusIndex]);

  useEffect(() => {
    activeConfigLevelNumberRef.current = activeConfigLevelNumber;
  }, [activeConfigLevelNumber]);

  useEffect(() => {
    walletSectionRef.current = walletSection;
  }, [walletSection]);

  useEffect(() => {
    walletFocusZoneRef.current = walletFocusZone;
  }, [walletFocusZone]);

  useEffect(() => {
    walletSkinFilterRef.current = walletSkinFilter;
  }, [walletSkinFilter]);

  useEffect(() => {
    walletSkinIndexRef.current = walletSkinIndex;
  }, [walletSkinIndex]);

  useEffect(() => {
    walletBgIndexRef.current = walletBgIndex;
  }, [walletBgIndex]);

  useEffect(() => {
    walletEffectRowRef.current = walletEffectRow;
  }, [walletEffectRow]);

  useEffect(() => {
    walletEffectColRef.current = walletEffectCol;
  }, [walletEffectCol]);

  useEffect(() => {
    walletMusicRowRef.current = walletMusicRow;
  }, [walletMusicRow]);

  useEffect(() => {
    walletMusicColRef.current = walletMusicCol;
  }, [walletMusicCol]);

  useEffect(() => {
    walletMoneySectionRef.current = walletMoneySection;
  }, [walletMoneySection]);

  useEffect(() => {
    walletFooterColRef.current = walletFooterCol;
  }, [walletFooterCol]);

  useEffect(() => {
    levelConfigFocusRowRef.current = levelConfigFocusRow;
  }, [levelConfigFocusRow]);

  useEffect(() => {
    levelConfigFocusColRef.current = levelConfigFocusCol;
  }, [levelConfigFocusCol]);

  useEffect(() => {
    levelVictoryFocusIndexRef.current = levelVictoryFocusIndex;
  }, [levelVictoryFocusIndex]);

  useEffect(() => {
    pendingLaunchRef.current = pendingLaunch;
  }, [pendingLaunch]);

  useEffect(() => {
    roomFocusIndexRef.current = roomFocusIndex;
  }, [roomFocusIndex]);

  useEffect(() => {
    settingsFocusRowRef.current = settingsFocusRow;
  }, [settingsFocusRow]);

  useEffect(() => {
    pauseSelectedRef.current = pauseSelectedIndex;
  }, [pauseSelectedIndex]);

  useEffect(() => {
    gameOverSelectedRef.current = gameOverSelectedIndex;
  }, [gameOverSelectedIndex]);

  // Read-only state accessor for automated E2E steering tests
  useEffect(() => {
    const win = window as Window & {
      __SNAKE_TEST_STATE__?: () => unknown;
    };
    win.__SNAKE_TEST_STATE__ = () => ({
      gameState: gameStateRef.current,
      gameMode: gameModeRef.current,
      activeLevelNumber: activeLevelNumberRef.current,
      playerName: saveDataRef.current.playerName,
      walletBalance: saveDataRef.current.walletBalance,
      totalCoinsEarned: saveDataRef.current.totalCoinsEarned,
      achievements: saveDataRef.current.achievements,
      liveMatchStats: matchLiveStatsRef.current,
      levels: saveDataRef.current.levels,
      isFullscreen: isFullscreenRef.current,
      customizationScreenMode: customizationScreenModeRef.current,
      customizationHubIndex: customizationHubIndexRef.current,
      customizationCategory: customizationCategoryRef.current,
      customSubFocusRow: customSubFocusRowRef.current,
      customSubFocusCol: customSubFocusColRef.current,
      skinCategory: skinCategoryRef.current,
      skinCarouselIndex: skinCarouselIndexRef.current,
      levelSelectFocusIndex: levelSelectFocusIndexRef.current,
      liveBgPeek: liveBgPeekRef.current,
      shopSection: shopSectionRef.current,
      shopPreviewItemId: shopPreviewItemIdRef.current,
      shopLiveBgPeek: shopLiveBgPeekRef.current,
      powerUpHud: powerUpHudRef.current,
      playzoneFocusIndex: playzoneFocusRef.current,
      limitedConfig: limitedConfigRef.current,
      openWorldConfig: openWorldConfigRef.current,
      snake3dConfig: snake3dConfigRef.current,
      modeSetupFocusRow: modeSetupFocusRowRef.current,
      modeSetupActionCol: modeSetupActionColRef.current,
      limitedMatch: limitedMatchRef.current,
      openWorldMatch: openWorldMatchRef.current,
      snake3d: snake3dStateRef.current,
      p2pRole: p2pRoleRef.current,
      p2pLocalPlayerId: p2pLocalPlayerIdRef.current,
      p2pConnectionStatus: p2pConnectionStatusRef.current,
      p2pLobby: p2pLobbyRef.current,
      p2pSnapshot: p2pLatestSnapshotRef.current,
      settings: settingsRef.current,
      ownedSkins: saveDataRef.current.ownedSkins,
      highScore: highScoreRef.current,
      grid: gridRef.current,
      snake: snakeStateRef.current,
      botMatch: botMatchRef.current,
    });
    return () => {
      delete win.__SNAKE_TEST_STATE__;
    };
  }, []);

  useEffect(() => {
    const handleUnload = () => {
      hostSessionRef.current?.closeRoom('Host closed browser tab.', true);
      guestSessionRef.current?.leaveRoom(true);
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
      hostSessionRef.current?.closeRoom('Session closed.', true);
      guestSessionRef.current?.leaveRoom(true);
      if (lockedLevelTimerRef.current !== null) {
        window.clearTimeout(lockedLevelTimerRef.current);
        lockedLevelTimerRef.current = null;
      }
      if (walletToastTimerRef.current !== null) {
        window.clearTimeout(walletToastTimerRef.current);
        walletToastTimerRef.current = null;
      }
      if (achievementToastTimerRef.current !== null) {
        window.clearTimeout(achievementToastTimerRef.current);
        achievementToastTimerRef.current = null;
      }
      if (customNoticeTimerRef.current !== null) {
        window.clearTimeout(customNoticeTimerRef.current);
        customNoticeTimerRef.current = null;
      }
      if (worldMilestoneToastTimerRef.current !== null) {
        window.clearTimeout(worldMilestoneToastTimerRef.current);
        worldMilestoneToastTimerRef.current = null;
      }
    };
  }, []);

  // Initialize autostart game if ?autostart=1
  useEffect(() => {
    if (gameStateRef.current === 'playing' && !snakeStateRef.current) {
      const dims = computeGridDimensions(
        viewportRef.current.width,
        viewportRef.current.height,
      );
      gridRef.current = dims;
      snakeStateRef.current = createInitialSnakeState(dims.cols, dims.rows);
      tickAccumulatorRef.current = 0;
    }
  }, []);

  const launchSinglePlayerImmediate = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const { width, height } = viewportRef.current;
    const dims = computeGridDimensions(width, height);
    gridRef.current = dims;
    activeLevelConfigRef.current = null;
    activeLevelNumberRef.current = null;
    setActiveLevelNumber(null);
    botMatchRef.current = null;
    limitedMatchRef.current = null;
    openWorldMatchRef.current = null;
    snake3dStateRef.current = null;
    setSnake3dHud(null);
    resetRunFoodMilestoneState();
    rewardQueueRef.current = [];
    cinematicRewardModalRef.current = null;
    setCinematicRewardModal(null);
    snakeStateRef.current = createInitialSnakeState(dims.cols, dims.rows);
    tickAccumulatorRef.current = 0;
    eatEffectAgeRef.current = null;
    deathAgeRef.current = null;
    bgOpacityRef.current = 0;
    deadBotFadeRef.current.clear();
    clearParticlePool(particlePoolRef.current);
    runStartHighScoreRef.current = highScoreRef.current;
    gameModeRef.current = 'single';
    setGameMode('single');
    setScore(0);
    setBotScores([]);
    setRunSummary(null);
    syncPowerUpHud(null);
    syncAbilityHud(null, null);
    syncLevelObjectiveHud(null);
    resetMatchLiveStats(0);
    pauseSelectedRef.current = 0;
    gameOverSelectedRef.current = 0;
    setPauseSelectedIndex(0);
    setGameOverSelectedIndex(0);
    gameStateRef.current = 'playing';
    applyCursorVisibility(true);
    setGameState('playing');
    soundManager.playStart();
  }, [applyCursorVisibility, resetMatchLiveStats, syncAbilityHud, syncLevelObjectiveHud, syncPowerUpHud]);

  const launchBotMatchImmediate = useCallback(
    (requestedBotCount?: BotMatchCount, requestedBotSpeed?: BotSpeed) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const count = requestedBotCount ?? botCountRef.current;
      const speed = requestedBotSpeed ?? botSpeedRef.current;
      const { width, height } = viewportRef.current;
      const dims = computeGridDimensions(width, height);
      gridRef.current = dims;
      activeLevelConfigRef.current = null;
      activeLevelNumberRef.current = null;
      setActiveLevelNumber(null);
      snakeStateRef.current = null;
      limitedMatchRef.current = null;
      openWorldMatchRef.current = null;
      snake3dStateRef.current = null;
      setSnake3dHud(null);
      resetRunFoodMilestoneState();
      rewardQueueRef.current = [];
      cinematicRewardModalRef.current = null;
      setCinematicRewardModal(null);
      const match = createInitialBotMatch(
        dims.cols,
        dims.rows,
        count,
        Math.random,
        speed,
        settingsRef.current.selectedSkinId,
        'easy',
        saveDataRef.current.playerName || 'You',
      );
      botMatchRef.current = match;
      resetMatchLiveStats(match.snakes[0]?.segments.length ?? 4);
      tickAccumulatorRef.current = 0;
      eatEffectAgeRef.current = null;
      deathAgeRef.current = null;
      bgOpacityRef.current = 0;
      deadBotFadeRef.current.clear();
      clearParticlePool(particlePoolRef.current);
      gameModeRef.current = 'bots';
      setGameMode('bots');
      setScore(0);
      setBotScores(toBotHudScores(match));
      setRunSummary(null);
      syncPowerUpHud(null);
      syncAbilityHud(null, null);
      syncLevelObjectiveHud(null);
      pauseSelectedRef.current = 0;
      gameOverSelectedRef.current = 0;
      setPauseSelectedIndex(0);
      setGameOverSelectedIndex(0);
      gameStateRef.current = 'playing';
      applyCursorVisibility(true);
      setGameState('playing');
      soundManager.playStart();
    },
    [applyCursorVisibility, resetMatchLiveStats, syncAbilityHud, syncLevelObjectiveHud, syncPowerUpHud],
  );

  const launchLevelImmediate = useCallback(
    (levelNumber: number) => {
      const levelEntry = saveDataRef.current.levels[levelNumber];
      if (!levelEntry || !levelEntry.unlocked) return;
      const cfg = levelEntry.config;
      const { botSpeed: resolvedBotSpeed } = levelSpeedToPresets(cfg.gameSpeed);

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const { width, height } = viewportRef.current;
      const dims = computeGridDimensions(width, height);
      gridRef.current = dims;
      snakeStateRef.current = null;
      limitedMatchRef.current = null;
      openWorldMatchRef.current = null;
      snake3dStateRef.current = null;
      setSnake3dHud(null);
      resetRunFoodMilestoneState();
      rewardQueueRef.current = [];
      cinematicRewardModalRef.current = null;
      setCinematicRewardModal(null);

      activeLevelConfigRef.current = cfg;
      activeLevelNumberRef.current = levelNumber;
      setActiveLevelNumber(levelNumber);

      const match = createInitialBotMatch(
        dims.cols,
        dims.rows,
        cfg.botCount,
        Math.random,
        resolvedBotSpeed,
        cfg.playerSkinId,
        cfg.botDifficulty,
        saveDataRef.current.playerName || 'You',
        cfg.botSkinMode === 'custom' ? cfg.botSkinIds : undefined,
      );
      botMatchRef.current = match;
      resetMatchLiveStats(match.snakes[0]?.segments.length ?? 4);
      tickAccumulatorRef.current = 0;
      eatEffectAgeRef.current = null;
      deathAgeRef.current = null;
      bgOpacityRef.current = 0;
      deadBotFadeRef.current.clear();
      clearParticlePool(particlePoolRef.current);

      soundManager.applySettings({
        selectedMusicTrackId: cfg.musicTrackId,
      });

      gameModeRef.current = 'level';
      setGameMode('level');
      setScore(0);
      setBotScores(toBotHudScores(match));
      setRunSummary(null);
      syncPowerUpHud(null);
      syncAbilityHud(null, null);
      const obj = getLevelObjective(levelNumber, cfg);
      const initProgress = evaluateLevelObjectiveProgress({
        levelNumber,
        botCount: cfg.botCount,
        botsEliminated: 0,
        foodsEaten: 0,
        score: 0,
        maxLength: match.snakes[0]?.segments.length ?? 4,
        elapsedMs: 0,
        ratsCaught: 0,
        allBotsEliminated: false,
      });
      syncLevelObjectiveHud({
        title: obj.title,
        progressLabel: initProgress.progressLabel,
        completed: false,
      });
      pauseSelectedRef.current = 0;
      gameOverSelectedRef.current = 0;
      levelVictoryFocusIndexRef.current = 0;
      setPauseSelectedIndex(0);
      setGameOverSelectedIndex(0);
      setLevelVictoryFocusIndex(0);
      gameStateRef.current = 'playing';
      applyCursorVisibility(true);
      setGameState('playing');
      soundManager.playStart();
    },
    [applyCursorVisibility, resetMatchLiveStats, syncAbilityHud, syncLevelObjectiveHud, syncPowerUpHud],
  );

  const buildOpenWorldHudSnapshot = useCallback((ow: OpenWorldState) => {
    const player = ow.snakes[0];
    const leaderboard: OpenWorldLeaderboardEntry[] = ow.snakes
      .filter((s) => s.alive)
      .sort((a, b) => b.score - a.score || b.segments.length - a.segments.length)
      .slice(0, 12)
      .map((s) => ({
        id: s.id,
        name: s.name,
        color: s.color,
        score: s.score,
        foodCollected: s.foodCollected,
        length: s.segments.length,
        isPlayer: !s.isBot,
      }));
    if (player && !player.alive) {
      leaderboard.push({
        id: player.id,
        name: player.name,
        color: player.color,
        score: player.score,
        foodCollected: player.foodCollected,
        length: player.segments.length,
        isPlayer: true,
      });
    }
    const aliveBotCount = ow.snakes
      .slice(1)
      .reduce((acc, s) => acc + (s.alive ? 1 : 0), 0);
    const pHead = player?.segments[0];
    const boundaryInfo =
      player?.alive && pHead
        ? getOpenWorldBoundaryDistance(pHead.x, pHead.y, ow.cols, ow.rows)
        : null;
    return {
      score: player?.score ?? 0,
      playerLength: player?.segments.length ?? 0,
      aliveBotCount,
      totalBotCount: ow.botCount,
      totalFoodEatenAllSnakes: ow.totalFoodEatenAllSnakes,
      nextRatMilestone: getNextOpenWorldRatMilestone(ow.lastRatMilestoneTriggered),
      ratActive: ow.rat !== null,
      boundaryInfo,
      leaderboard,
    };
  }, []);

  const launchLimitedTimeImmediate = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const { width, height } = viewportRef.current;
    const dims = computeGridDimensions(width, height);
    gridRef.current = dims;
    activeLevelConfigRef.current = null;
    activeLevelNumberRef.current = null;
    setActiveLevelNumber(null);
    snakeStateRef.current = null;
    botMatchRef.current = null;
    openWorldMatchRef.current = null;
    snake3dStateRef.current = null;
    setSnake3dHud(null);
    resetRunFoodMilestoneState();
    rewardQueueRef.current = [];
    cinematicRewardModalRef.current = null;
    setCinematicRewardModal(null);

    const cfg = limitedConfigRef.current;
    const match = createLimitedTimeMatch(dims.cols, dims.rows, cfg);
    limitedMatchRef.current = match;
    limitedHudStampRef.current = {
      score: 0,
      foodCollected: 0,
      foodGoal: match.foodGoal,
      displayBucket: Math.ceil(match.remainingMs / 1000),
    };
    setLimitedHud({
      score: 0,
      foodCollected: 0,
      foodGoal: match.foodGoal,
      remainingMs: match.remainingMs,
    });

    tickAccumulatorRef.current = 0;
    eatEffectAgeRef.current = null;
    deathAgeRef.current = null;
    bgOpacityRef.current = 0;
    deadBotFadeRef.current.clear();
    clearParticlePool(particlePoolRef.current);
    gameModeRef.current = 'limited';
    setGameMode('limited');
    setScore(0);
    setBotScores([]);
    setRunSummary(null);
    syncPowerUpHud(null);
    syncAbilityHud(null, null);
    syncLevelObjectiveHud(null);
    resetMatchLiveStats(match.snake.segments.length);
    setPauseSelectedIndex(0);
    setGameOverSelectedIndex(0);
    gameStateRef.current = 'playing';
    applyCursorVisibility(true);
    setGameState('playing');
    soundManager.playStart();
  }, [
    applyCursorVisibility,
    resetMatchLiveStats,
    syncAbilityHud,
    syncLevelObjectiveHud,
    syncPowerUpHud,
  ]);

  const launchOpenWorldImmediate = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    activeLevelConfigRef.current = null;
    activeLevelNumberRef.current = null;
    setActiveLevelNumber(null);
    snakeStateRef.current = null;
    botMatchRef.current = null;
    limitedMatchRef.current = null;
    snake3dStateRef.current = null;
    setSnake3dHud(null);
    resetRunFoodMilestoneState();
    rewardQueueRef.current = [];
    cinematicRewardModalRef.current = null;
    setCinematicRewardModal(null);

    const cfg = openWorldConfigRef.current;
    const match = createOpenWorldMatch(
      cfg.botCount,
      cfg.skinId,
      saveDataRef.current.playerName || 'You',
      Math.random,
    );
    openWorldMatchRef.current = match;
    const pHead = match.snakes[0]?.segments[0];
    openWorldCamRef.current = pHead
      ? { x: pHead.x, y: pHead.y }
      : { x: match.cols / 2, y: match.rows / 2 };
    setOpenWorldHud(buildOpenWorldHudSnapshot(match));
    lastOpenWorldHudSyncRef.current = performance.now();

    tickAccumulatorRef.current = 0;
    eatEffectAgeRef.current = null;
    deathAgeRef.current = null;
    bgOpacityRef.current = 0;
    deadBotFadeRef.current.clear();
    clearParticlePool(particlePoolRef.current);
    gameModeRef.current = 'openworld';
    setGameMode('openworld');
    setScore(0);
    setBotScores([]);
    setRunSummary(null);
    syncPowerUpHud(null);
    syncAbilityHud(null, null);
    syncLevelObjectiveHud(null);
    resetMatchLiveStats(match.snakes[0]?.segments.length ?? 5);
    setPauseSelectedIndex(0);
    setGameOverSelectedIndex(0);
    gameStateRef.current = 'playing';
    applyCursorVisibility(true);
    setGameState('playing');
    soundManager.playStart();
  }, [
    applyCursorVisibility,
    buildOpenWorldHudSnapshot,
    resetMatchLiveStats,
    syncAbilityHud,
    syncLevelObjectiveHud,
    syncPowerUpHud,
  ]);

  const launch3DSnakeImmediate = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    activeLevelConfigRef.current = null;
    activeLevelNumberRef.current = null;
    setActiveLevelNumber(null);
    snakeStateRef.current = null;
    botMatchRef.current = null;
    limitedMatchRef.current = null;
    openWorldMatchRef.current = null;
    resetRunFoodMilestoneState();
    rewardQueueRef.current = [];
    cinematicRewardModalRef.current = null;
    setCinematicRewardModal(null);

    const cfg = snake3dConfigRef.current;
    const activeSkin = getSkinById(cfg.skinId);
    const sim = createInitialSnake3DState(
      saveDataRef.current.playerName || 'You',
      activeSkin.primaryColor,
      Math.random,
      SNAKE_3D_GRID_SIZE,
      {
        botCount: cfg.botCount,
        speedPreset: cfg.speedPreset,
        skinId: cfg.skinId,
        accentColor: activeSkin.accentColor,
        cinematicIntro: true,
      },
    );
    snake3dStateRef.current = sim;
    setSnake3dHud(sim);
    lastSnake3dHudSyncRef.current = performance.now();

    tickAccumulatorRef.current = 0;
    eatEffectAgeRef.current = null;
    deathAgeRef.current = null;
    bgOpacityRef.current = 0;
    deadBotFadeRef.current.clear();
    clearParticlePool(particlePoolRef.current);
    gameModeRef.current = '3d';
    setGameMode('3d');
    setScore(0);
    setBotScores([]);
    setRunSummary(null);
    syncPowerUpHud(null);
    syncAbilityHud(null, null);
    syncLevelObjectiveHud(null);
    resetMatchLiveStats(sim.snakes[0]?.segments.length ?? 5);
    setPauseSelectedIndex(0);
    setGameOverSelectedIndex(0);
    gameStateRef.current = 'playing';
    applyCursorVisibility(true);
    setGameState('playing');
    soundManager.playStart();
  }, [
    applyCursorVisibility,
    resetMatchLiveStats,
    syncAbilityHud,
    syncLevelObjectiveHud,
    syncPowerUpHud,
  ]);

  // Name-gated launch wrappers
  const requestStartSinglePlayer = useCallback(() => {
    if (!saveDataRef.current.playerName) {
      setPendingLaunch({ type: 'single' });
      return;
    }
    launchSinglePlayerImmediate();
  }, [launchSinglePlayerImmediate]);

  const requestStartBotMatch = useCallback(() => {
    if (!saveDataRef.current.playerName) {
      setPendingLaunch({ type: 'bots' });
      return;
    }
    launchBotMatchImmediate();
  }, [launchBotMatchImmediate]);

  const requestStartLevel = useCallback(
    (levelNumber: number) => {
      if (!saveDataRef.current.playerName) {
        setPendingLaunch({ type: 'level', levelNumber });
        return;
      }
      launchLevelImmediate(levelNumber);
    },
    [launchLevelImmediate],
  );

  const requestStartLimitedTime = useCallback(() => {
    if (!saveDataRef.current.playerName) {
      setPendingLaunch({ type: 'limited' });
      return;
    }
    launchLimitedTimeImmediate();
  }, [launchLimitedTimeImmediate]);

  const requestStartOpenWorld = useCallback(() => {
    if (!saveDataRef.current.playerName) {
      setPendingLaunch({ type: 'openworld' });
      return;
    }
    launchOpenWorldImmediate();
  }, [launchOpenWorldImmediate]);

  const requestStart3DSnake = useCallback(() => {
    if (!saveDataRef.current.playerName) {
      setPendingLaunch({ type: '3d' });
      return;
    }
    launch3DSnakeImmediate();
  }, [launch3DSnakeImmediate]);

  const handleConfirmPromptName = useCallback(
    (trimmedName: string) => {
      commitSaveData((prev) => ({
        ...prev,
        playerName: trimmedName,
      }));
      const pending = pendingLaunchRef.current;
      pendingLaunchRef.current = null;
      setPendingLaunch(null);
      if (pending?.type === 'single') {
        launchSinglePlayerImmediate();
      } else if (pending?.type === 'bots') {
        launchBotMatchImmediate();
      } else if (pending?.type === 'level') {
        launchLevelImmediate(pending.levelNumber);
      } else if (pending?.type === 'limited') {
        launchLimitedTimeImmediate();
      } else if (pending?.type === 'openworld') {
        launchOpenWorldImmediate();
      } else if (pending?.type === '3d') {
        launch3DSnakeImmediate();
      }
    },
    [
      commitSaveData,
      launch3DSnakeImmediate,
      launchBotMatchImmediate,
      launchLevelImmediate,
      launchLimitedTimeImmediate,
      launchOpenWorldImmediate,
      launchSinglePlayerImmediate,
    ],
  );

  const restartActiveMode = useCallback(() => {
    flushBufferedProgress(true);
    // Restarting mid-match forfeits consecutive streak eligibility cleanly
    if (
      (gameModeRef.current === 'bots' || gameModeRef.current === 'level') &&
      (gameStateRef.current === 'playing' || gameStateRef.current === 'paused')
    ) {
      commitSaveData((prev) =>
        recordMatchOutcome(prev, {
          won: false,
          eligible: false,
          botCount: botMatchRef.current?.botCount ?? 1,
          score: botMatchRef.current?.snakes[0]?.score ?? 0,
          playerHadZeroCollisions: false,
          levelNumber: activeLevelNumberRef.current ?? undefined,
        }).save,
      );
    }

    soundManager.playRestart();
    if (
      gameModeRef.current === 'level' &&
      activeLevelNumberRef.current !== null
    ) {
      launchLevelImmediate(activeLevelNumberRef.current);
    } else if (gameModeRef.current === 'bots') {
      launchBotMatchImmediate(botCountRef.current, botSpeedRef.current);
    } else if (gameModeRef.current === 'limited') {
      launchLimitedTimeImmediate();
    } else if (gameModeRef.current === 'openworld') {
      launchOpenWorldImmediate();
    } else if (gameModeRef.current === '3d') {
      launch3DSnakeImmediate();
    } else {
      launchSinglePlayerImmediate();
    }
  }, [
    commitSaveData,
    flushBufferedProgress,
    launch3DSnakeImmediate,
    launchBotMatchImmediate,
    launchLevelImmediate,
    launchLimitedTimeImmediate,
    launchOpenWorldImmediate,
    launchSinglePlayerImmediate,
  ]);

  const pauseGame = useCallback(() => {
    if (gameStateRef.current !== 'playing') return;
    flushBufferedProgress(true);
    soundManager.playPause();
    pauseSelectedRef.current = 0;
    setPauseSelectedIndex(0);
    gameStateRef.current = 'paused';
    syncCursorVisibility();
    setGameState('paused');
  }, [flushBufferedProgress, syncCursorVisibility]);

  const resumeGame = useCallback(() => {
    if (gameStateRef.current !== 'paused') return;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    soundManager.playResume();
    gameStateRef.current = 'playing';
    syncCursorVisibility();
    setGameState('playing');
  }, [syncCursorVisibility]);

  const togglePause = useCallback(() => {
    if (gameStateRef.current === 'playing') {
      pauseGame();
    } else if (gameStateRef.current === 'paused') {
      resumeGame();
    }
  }, [pauseGame, resumeGame]);

  const abandonMidMatchIfNeeded = useCallback(() => {
    flushBufferedProgress(true);
    if (
      (gameModeRef.current === 'bots' || gameModeRef.current === 'level') &&
      (gameStateRef.current === 'playing' || gameStateRef.current === 'paused')
    ) {
      commitSaveData((prev) =>
        recordMatchOutcome(prev, {
          won: false,
          eligible: false,
          botCount: botMatchRef.current?.botCount ?? 1,
          score: botMatchRef.current?.snakes[0]?.score ?? 0,
          playerHadZeroCollisions: false,
          levelNumber: activeLevelNumberRef.current ?? undefined,
        }).save,
      );
    }
  }, [commitSaveData, flushBufferedProgress]);

  const teardownP2PSession = useCallback((notice?: string | null, immediate = false) => {
    if (hostSessionRef.current) {
      hostSessionRef.current.closeRoom(notice ?? 'Host closed the room.', immediate);
      hostSessionRef.current = null;
    }
    if (guestSessionRef.current) {
      guestSessionRef.current.leaveRoom(immediate);
      guestSessionRef.current = null;
    }
    p2pHostGameRef.current = null;
    p2pLatestSnapshotRef.current = null;
    p2pInterpolatorRef.current.reset();
    p2pHostRenderBufRef.current = null;
    p2pHostRenderSeqRef.current = -1;
    p2pLastSimTickAtRef.current = 0;
    p2pPendingEventsRef.current = [];
    p2pLastSnapshotAtRef.current = 0;
    p2pLastBroadcastAtRef.current = 0;
    p2pLastHudSyncAtRef.current = 0;
    p2pLocalInputSeqRef.current = 0;
    p2pAppliedSeqRef.current = 0;
    p2pAppliedTickRef.current = 0;
    p2pLobbyRef.current = null;
    p2pRoleRef.current = 'none';
    p2pLocalPlayerIdRef.current = null;
    p2pConnectionStatusRef.current = 'idle';
    setP2pLobby(null);
    setP2pRole('none');
    setP2pLocalPlayerId(null);
    setP2pConnectionStatus('idle');
    setP2pStatusMessage(null);
    setP2pErrorMessage(null);
    setP2pPingMs(null);
    setP2pHudSnapshot(null);
    if (notice !== undefined) {
      setP2pNoticeMessage(notice);
    }
  }, []);

  const playP2PRoundEvents = useCallback((events: P2PRoundEvent[]) => {
    if (!events || events.length === 0) return;
    const localId = p2pLocalPlayerIdRef.current;
    const currentSettings = settingsRef.current;
    for (const ev of events) {
      if (ev.type === 'eat') {
        if (currentSettings.vfx.eatParticles) {
          spawnEatBurst(
            particlePoolRef.current,
            ev.x,
            ev.y,
            10,
            Math.random,
            undefined,
            ev.foodKind,
          );
        }
        if (ev.playerId === localId) {
          soundManager.playEat();
        }
      } else if (ev.type === 'powerup') {
        if (currentSettings.vfx.eatParticles) {
          spawnEatBurst(
            particlePoolRef.current,
            ev.x,
            ev.y,
            14,
            Math.random,
            ev.color ?? '#38BDF8',
          );
        }
        if (ev.playerId === localId) {
          if (ev.powerUpKind === 'magnet') soundManager.playMagnetPickup();
          else if (ev.powerUpKind === 'speed') soundManager.playSpeedPickup();
          else soundManager.playShieldPickup();
        }
      } else if (ev.type === 'kill') {
        if (currentSettings.vfx.collisionImpact) {
          spawnEatBurst(
            particlePoolRef.current,
            ev.x,
            ev.y,
            18,
            Math.random,
            '#F43F5E',
          );
        }
        if (ev.playerId === localId) {
          soundManager.playCollision();
        } else if (ev.killerId === localId) {
          soundManager.playAchievement();
        }
      }
    }
  }, []);

  const launchP2PArenaUI = useCallback(
    (initialSnapshot: P2PGameSnapshot) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const { width, height } = viewportRef.current;
      gridRef.current = fitGridToViewport(
        initialSnapshot.cols,
        initialSnapshot.rows,
        width,
        height,
      );
      p2pLatestSnapshotRef.current = initialSnapshot;
      p2pInterpolatorRef.current.reset();
      p2pInterpolatorRef.current.pushSnapshot(initialSnapshot, performance.now());
      p2pHostRenderBufRef.current = null;
      p2pHostRenderSeqRef.current = -1;
      p2pLastSimTickAtRef.current = performance.now();
      p2pPendingEventsRef.current = [];
      p2pLastSnapshotAtRef.current = performance.now();
      p2pLastHudSyncAtRef.current = performance.now();
      p2pAppliedSeqRef.current = initialSnapshot.seq;
      p2pAppliedTickRef.current = initialSnapshot.tick;
      setP2pHudSnapshot(initialSnapshot);
      clearParticlePool(particlePoolRef.current);
      bgOpacityRef.current = 0;
      gameModeRef.current = 'p2p';
      setGameMode('p2p');
      const targetState: GameState =
        initialSnapshot.status === 'ended' ? 'gameover' : 'playing';
      gameStateRef.current = targetState;
      syncCursorVisibility();
      setGameState(targetState);
      ensureRafRef.current();
    },
    [syncCursorVisibility],
  );

  const goToMainMenu = useCallback(() => {
    abandonMidMatchIfNeeded();
    if (gameModeRef.current === 'p2p' || p2pRoleRef.current !== 'none') {
      teardownP2PSession();
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    soundManager.playMenuSelect();
    activeLevelConfigRef.current = null;
    activeLevelNumberRef.current = null;
    setActiveLevelNumber(null);
    snakeStateRef.current = null;
    botMatchRef.current = null;
    limitedMatchRef.current = null;
    openWorldMatchRef.current = null;
    snake3dStateRef.current = null;
    setSnake3dHud(null);
    tickAccumulatorRef.current = 0;
    eatEffectAgeRef.current = null;
    deathAgeRef.current = null;
    deadBotFadeRef.current.clear();
    clearParticlePool(particlePoolRef.current);
    gameModeRef.current = 'single';
    setGameMode('single');
    setScore(0);
    setBotScores([]);
    setRunSummary(null);
    syncPowerUpHud(null);
    syncAbilityHud(null, null);
    syncLevelObjectiveHud(null);
    resetMatchLiveStats(0);
    menuSelectedRef.current = 0;
    setMenuSelectedIndex(0);
    gameStateRef.current = 'title';
    syncCursorVisibility();
    setGameState('title');
  }, [abandonMidMatchIfNeeded, resetMatchLiveStats, syncAbilityHud, syncCursorVisibility, syncLevelObjectiveHud, syncPowerUpHud, teardownP2PSession]);

  const goToPlayzone = useCallback(() => {
    abandonMidMatchIfNeeded();
    if (gameModeRef.current === 'p2p' || p2pRoleRef.current !== 'none') {
      teardownP2PSession();
    }
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    soundManager.playMenuSelect();
    activeLevelConfigRef.current = null;
    activeLevelNumberRef.current = null;
    setActiveLevelNumber(null);
    snakeStateRef.current = null;
    botMatchRef.current = null;
    limitedMatchRef.current = null;
    openWorldMatchRef.current = null;
    snake3dStateRef.current = null;
    setSnake3dHud(null);
    tickAccumulatorRef.current = 0;
    eatEffectAgeRef.current = null;
    deathAgeRef.current = null;
    deadBotFadeRef.current.clear();
    clearParticlePool(particlePoolRef.current);
    gameModeRef.current = 'single';
    setGameMode('single');
    setScore(0);
    setBotScores([]);
    setRunSummary(null);
    syncPowerUpHud(null);
    syncAbilityHud(null, null);
    syncLevelObjectiveHud(null);
    resetMatchLiveStats(0);
    gameStateRef.current = 'playzone';
    syncCursorVisibility();
    setGameState('playzone');
  }, [abandonMidMatchIfNeeded, resetMatchLiveStats, syncAbilityHud, syncCursorVisibility, syncLevelObjectiveHud, syncPowerUpHud, teardownP2PSession]);

  const goToLevelSelect = useCallback(() => {
    abandonMidMatchIfNeeded();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    soundManager.playMenuSelect();
    const curLvl = activeLevelNumberRef.current ?? activeConfigLevelNumberRef.current ?? 1;
    activeLevelConfigRef.current = null;
    activeLevelNumberRef.current = null;
    setActiveLevelNumber(null);
    snakeStateRef.current = null;
    botMatchRef.current = null;
    limitedMatchRef.current = null;
    openWorldMatchRef.current = null;
    snake3dStateRef.current = null;
    setSnake3dHud(null);
    tickAccumulatorRef.current = 0;
    eatEffectAgeRef.current = null;
    deathAgeRef.current = null;
    deadBotFadeRef.current.clear();
    clearParticlePool(particlePoolRef.current);
    gameModeRef.current = 'level';
    setGameMode('level');
    setScore(0);
    setBotScores([]);
    setRunSummary(null);
    syncPowerUpHud(null);
    syncAbilityHud(null, null);
    syncLevelObjectiveHud(null);
    resetMatchLiveStats(0);
    setLockedLevelMessage(null);
    const nextIdx = Math.max(0, Math.min(TOTAL_LEVELS - 1, curLvl - 1));
    levelSelectFocusIndexRef.current = nextIdx;
    setLevelSelectFocusIndex(nextIdx);
    gameStateRef.current = 'levels';
    syncCursorVisibility();
    setGameState('levels');
  }, [abandonMidMatchIfNeeded, resetMatchLiveStats, syncAbilityHud, syncCursorVisibility, syncLevelObjectiveHud, syncPowerUpHud]);

  const toggleFullscreen = useCallback(async () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    try {
      if (!document.fullscreenElement) {
        const target = document.documentElement;
        try {
          await target.requestFullscreen({ navigationUI: 'hide' });
        } catch {
          await target.requestFullscreen();
        }
        isFullscreenRef.current = true;
        setIsFullscreen(true);
        applyCursorVisibility(true);
      } else {
        await document.exitFullscreen();
        isFullscreenRef.current = false;
        setIsFullscreen(false);
        syncCursorVisibility();
      }
    } catch {
      // Fullscreen may be blocked by iframe sandbox permissions
    }
  }, [applyCursorVisibility, syncCursorVisibility]);

  useEffect(() => {
    const onFullscreenChange = () => {
      const nextFullscreen = Boolean(document.fullscreenElement);
      const wasFullscreen = wasFullscreenRef.current;
      wasFullscreenRef.current = nextFullscreen;
      isFullscreenRef.current = nextFullscreen;
      setIsFullscreen(nextFullscreen);

      if (nextFullscreen) {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        applyCursorVisibility(true);
        requestAnimationFrame(() => {
          applyCursorVisibility(true);
          triggerCanvasResizeRef.current();
        });
      } else {
        syncCursorVisibility();
        if (wasFullscreen && gameStateRef.current === 'playing') {
          pauseGame();
        }
        requestAnimationFrame(() => {
          triggerCanvasResizeRef.current();
        });
      }
      triggerCanvasResizeRef.current();
      window.setTimeout(() => {
        triggerCanvasResizeRef.current();
      }, 90);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [applyCursorVisibility, pauseGame, syncCursorVisibility]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<GameSettings>) => {
      if (
        patch.selectedSkinId !== undefined ||
        patch.selectedBackgroundId !== undefined ||
        patch.selectedMusicTrackId !== undefined ||
        patch.selectedSoundEffectId !== undefined ||
        patch.selectedSoundPackId !== undefined
      ) {
        soundManager.playMenuSelect();
      }
      commitSaveData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          ...patch,
        },
      }));
    },
    [commitSaveData],
  );

  const showLockedLevelMessage = useCallback((levelNumber: number) => {
    const prev = Math.max(1, levelNumber - 1);
    const msg = `LEVEL ${String(levelNumber).padStart(2, '0')} is locked. Complete LEVEL ${String(prev).padStart(2, '0')} to unlock it.`;
    setLockedLevelMessage(msg);
    if (lockedLevelTimerRef.current !== null) {
      window.clearTimeout(lockedLevelTimerRef.current);
    }
    lockedLevelTimerRef.current = window.setTimeout(() => {
      setLockedLevelMessage((cur) => (cur === msg ? null : cur));
      lockedLevelTimerRef.current = null;
    }, 2800);
  }, []);

  const clearLockedLevelMessage = useCallback(() => {
    if (lockedLevelTimerRef.current !== null) {
      window.clearTimeout(lockedLevelTimerRef.current);
      lockedLevelTimerRef.current = null;
    }
    setLockedLevelMessage(null);
  }, []);

  const showCustomNotice = useCallback((msg: string) => {
    setCustomNoticeMessage(msg);
    if (customNoticeTimerRef.current !== null) {
      window.clearTimeout(customNoticeTimerRef.current);
    }
    customNoticeTimerRef.current = window.setTimeout(() => {
      customNoticeTimerRef.current = null;
      setCustomNoticeMessage((cur) => (cur === msg ? null : cur));
    }, 2600);
  }, []);

  const showWalletToast = useCallback((msg: string) => {
    setWalletToast(msg);
    if (walletToastTimerRef.current !== null) {
      window.clearTimeout(walletToastTimerRef.current);
    }
    walletToastTimerRef.current = window.setTimeout(() => {
      setWalletToast((cur) => (cur === msg ? null : cur));
      walletToastTimerRef.current = null;
    }, 2600);
  }, []);

  const handleSelectOrPurchaseCosmetic = useCallback(
    (category: ShopCategory, itemId: string) => {
      const curSave = saveDataRef.current;
      const equipAttempt = equipOwnedCosmetic(curSave, category, itemId);
      if (equipAttempt.ok) {
        soundManager.playMenuSelect();
        commitSaveData(() => equipAttempt.save);
        setCustomNoticeMessage(null);
        showWalletToast('Equipped!');
        return;
      }

      const buyAttempt = purchaseShopItem(curSave, category, itemId);
      if (buyAttempt.ok) {
        const equipped = equipOwnedCosmetic(buyAttempt.save, category, itemId);
        soundManager.playVictory();
        commitSaveData(() => equipped.save);
        showCustomNotice('Unlocked and equipped!');
        showWalletToast('Unlocked and equipped!');
        return;
      }

      soundManager.playCollision();
      const reason = buyAttempt.reason ?? 'Locked cosmetic.';
      showCustomNotice(reason);
      showWalletToast(reason);
    },
    [commitSaveData, showCustomNotice, showWalletToast],
  );

  // Shop Actions
  const resolveDefaultShopItemId = useCallback(
    (
      targetSection: Exclude<ShopSectionId, 'hub'>,
      opts?: {
        skinCategory?: SkinCategoryId;
        bgFilter?: ShopBgFilterId;
        musicFilter?: ShopMusicFilterId;
        effectFilter?: ShopEffectFilterId;
      },
    ): string | null => {
      const curSettings = settingsRef.current;
      if (targetSection === 'snakes') {
        const list = getShopSkinsByCategory(
          opts?.skinCategory ?? shopCategoryRef.current,
        );
        return (
          list.find((it) => it.id === curSettings.selectedSkinId)?.id ??
          list[0]?.id ??
          null
        );
      }
      if (targetSection === 'backgrounds') {
        const list = getBackgroundsByShopFilter(
          opts?.bgFilter ?? shopBgFilterRef.current,
        );
        return (
          list.find((bg) => bg.id === curSettings.selectedBackgroundId)?.id ??
          list[0]?.id ??
          null
        );
      }
      if (targetSection === 'music') {
        const list = getMusicByShopFilter(
          opts?.musicFilter ?? shopMusicFilterRef.current,
        );
        return (
          list.find((m) => m.id === curSettings.selectedMusicTrackId)?.id ??
          list[0]?.id ??
          null
        );
      }
      const list = getEffectsByShopFilter(
        opts?.effectFilter ?? shopEffectFilterRef.current,
      );
      return (
        list.find(
          (fx) =>
            fx.id === curSettings.selectedSoundEffectId ||
            fx.id === (curSettings.selectedClickEffectId ?? 'menu-blip') ||
            fx.id === (curSettings.vfx.eatParticleStyle ?? 'auto') ||
            fx.id === curSettings.selectedSoundPackId,
        )?.id ??
        list[0]?.id ??
        null
      );
    },
    [],
  );

  const openShopSection = useCallback(
    (nextSection: ShopSectionId) => {
      soundManager.playMenuSelect();
      if (nextSection !== 'music' && soundManager.getPreviewTrackId() !== null) {
        soundManager.stopPreviewTrack();
        setPreviewingTrackId(null);
      }
      if (nextSection !== 'effects') {
        soundManager.stopSfxPreview();
      }
      shopLiveBgPeekRef.current = false;
      setShopLiveBgPeek(false);
      setShopFeedback(null);

      if (nextSection === 'hub') {
        shopSectionRef.current = 'hub';
        setShopSection('hub');
        return;
      }

      const hubIdx = SHOP_HUB_SECTIONS.findIndex((s) => s.id === nextSection);
      if (hubIdx >= 0) {
        shopHubIndexRef.current = hubIdx;
        setShopHubIndex(hubIdx);
      }

      const initialId = resolveDefaultShopItemId(nextSection);
      shopSectionRef.current = nextSection;
      setShopSection(nextSection);
      shopPreviewItemIdRef.current = initialId;
      setShopPreviewItemId(initialId);
      shopFocusRowRef.current = 1;
      setShopFocusRow(1);
      shopFocusColRef.current = 0;
      setShopFocusCol(0);
    },
    [resolveDefaultShopItemId],
  );

  const handleShopBack = useCallback(() => {
    soundManager.playMenuSelect();
    if (shopSectionRef.current === 'backgrounds' && shopLiveBgPeekRef.current) {
      shopLiveBgPeekRef.current = false;
      setShopLiveBgPeek(false);
      return;
    }
    if (soundManager.getPreviewTrackId() !== null) {
      soundManager.stopPreviewTrack();
      setPreviewingTrackId(null);
    }
    soundManager.stopSfxPreview();
    if (shopSectionRef.current !== 'hub') {
      const idx = SHOP_HUB_SECTIONS.findIndex(
        (s) => s.id === shopSectionRef.current,
      );
      if (idx >= 0) {
        shopHubIndexRef.current = idx;
        setShopHubIndex(idx);
      }
      shopLiveBgPeekRef.current = false;
      setShopLiveBgPeek(false);
      shopSectionRef.current = 'hub';
      setShopSection('hub');
      setShopFeedback(null);
      return;
    }
    setGameState('title');
  }, []);

  const handleShopPreviewEffect = useCallback(
    (entry: ShopEffectCatalogEntry) => {
      setShopPreviewPulseKey((p) => p + 1);
      if (entry.soundEffect) {
        soundManager.previewSoundEffect(entry.soundEffect.id);
      } else if (entry.soundPack) {
        const packSfxMap: Record<SoundPackId, SoundEffectId> = {
          'standard-arcade': 'classic-eat',
          'futuristic-synth': 'digital-blip',
          'tactile-bounce': 'soft-bubble',
          'impact-retro': 'retro-arcade',
        };
        soundManager.previewSoundEffect(
          packSfxMap[entry.soundPack.id] ?? 'classic-eat',
        );
      } else if (entry.visualEffect) {
        soundManager.playMenuMove();
      }
    },
    [],
  );

  const handleShopPreviewItem = useCallback((item: ShopCatalogItem) => {
    soundManager.playMenuMove();
    shopPreviewItemIdRef.current = item.id;
    setShopPreviewItemId(item.id);
  }, []);

  const handleShopBuyItem = useCallback(
    (item: ShopCatalogItem) => {
      const res = purchaseShopItem(
        saveDataRef.current,
        item.category,
        item.id,
      );
      if (!res.ok) {
        soundManager.playCollision();
        setShopFeedback({
          type: 'error',
          text: res.reason ?? 'Purchase failed.',
        });
        return;
      }
      commitSaveData(() => res.save);
      soundManager.playVictory();
      const exclusiveLeg = getExclusiveLegendaryAbility(item.id);
      const unlockedAbilityName =
        item.abilityUnlock === 'infinite-magnet'
          ? 'Infinite Magnet'
          : item.abilityUnlock === 'eternal-shield'
            ? 'Eternal Shield'
            : item.abilityUnlock === 'double-bites'
              ? 'Double Bites'
              : null;
      setShopFeedback({
        type: 'success',
        text: exclusiveLeg
          ? `Purchased ${item.name} (${item.price.toLocaleString()} coins)! Exclusive "${exclusiveLeg.name}" activates automatically when equipped.`
          : unlockedAbilityName
            ? `Purchased ${item.name} (${item.price.toLocaleString()} coins)! Permanently unlocked ${unlockedAbilityName} (toggle anytime in Settings).`
            : `Purchased ${item.name} for ${item.price.toLocaleString()} coins. Click Equip to apply.`,
      });
    },
    [commitSaveData],
  );

  const handleShopEquipItem = useCallback(
    (item: ShopCatalogItem) => {
      const res = equipOwnedCosmetic(
        saveDataRef.current,
        item.category,
        item.id,
      );
      if (!res.ok) {
        setShopFeedback({
          type: 'error',
          text: res.reason ?? 'Item is locked.',
        });
        return;
      }
      commitSaveData(() => res.save);
      soundManager.playMenuSelect();
      if (
        item.category === 'sound-effects' ||
        item.category === 'visual-effects' ||
        item.category === 'sound-packs'
      ) {
        setShopPreviewPulseKey((p) => p + 1);
      }
      setShopFeedback({
        type: 'success',
        text: `Equipped ${item.name}.`,
      });
    },
    [commitSaveData],
  );

  // Rewards Hub Actions
  const handleClaimDailyReward = useCallback(() => {
    const claimedDay = saveDataRef.current.dailyReward.cycleDay;
    const res = claimDailyReward(saveDataRef.current);
    if (!res.ok) {
      soundManager.playMenuMove();
      setRewardsClaimToast(res.reason ?? 'Already claimed today.');
      return;
    }
    commitSaveData(() => res.save);
    soundManager.playVictory();
    setRewardsClaimToast(`Claimed +${res.amountAwarded} Coins (Daily Reward)!`);
    openOrQueueRewardReveal({
      id: `daily-${Date.now()}`,
      category: 'daily',
      title: `Day ${claimedDay} Daily Reward`,
      subtitle: `Check-In Claim #${res.save.dailyReward.totalClaims}`,
      rarityLabel: claimedDay === 7 ? 'Day 7 Milestone' : 'Daily Bonus',
      rewardLabel: `+${res.amountAwarded} Coins`,
      coinsAwarded: res.amountAwarded,
      isMilestone: claimedDay === 7,
      skipOpeningStage: true,
    });
  }, [commitSaveData, openOrQueueRewardReveal]);

  const handleClaimAchievementReward = useCallback(
    (id: AchievementId) => {
      const def = ACHIEVEMENTS_CATALOG.find((a) => a.id === id);
      const res = claimAchievementReward(saveDataRef.current, id);
      if (!res.ok) {
        soundManager.playMenuMove();
        return;
      }
      commitSaveData(() => res.save);
      soundManager.playVictory();
      setRewardsClaimToast(
        `Claimed +${res.amountAwarded} Coins (${res.transaction?.label ?? 'Achievement'})!`,
      );
      openOrQueueRewardReveal({
        id: `ach-${id}-${Date.now()}`,
        category: 'achievement',
        title: def?.name ?? 'Achievement Unlocked',
        subtitle: def?.description ?? 'Milestone Completed',
        rarityLabel: 'Achievement',
        rewardLabel: `+${res.amountAwarded} Coins`,
        coinsAwarded: res.amountAwarded,
        skipOpeningStage: true,
      });
    },
    [commitSaveData, openOrQueueRewardReveal],
  );

  const handleSpinWheelComplete = useCallback(
    (segmentId: string) => {
      const res = performSpinWheelReward(saveDataRef.current, segmentId);
      setSpinWheelResult(res);
      if (!res.ok) {
        soundManager.playCollision();
        setRewardsClaimToast(res.reason ?? 'Spin failed.');
        return;
      }
      commitSaveData(() => res.save);
      soundManager.playVictory();
      const summary =
        res.unlockedCategory === 'coins'
          ? res.alreadyOwnedFallback
            ? `${res.unlockedItemName}`
            : `Won +${res.coinsAwarded} Coins!`
          : `Unlocked ${res.unlockedItemName ?? res.segment?.label ?? 'Reward'}!`;
      setRewardsClaimToast(`Daily Spin: ${summary}`);
      openOrQueueRewardReveal({
        id: `spin-${Date.now()}`,
        category: 'spin',
        title: 'Daily Spin Reward',
        subtitle: res.segment?.label ?? 'Prize Wheel',
        rarityLabel: res.alreadyOwnedFallback ? 'Bonus Coins' : 'Wheel Prize',
        rewardLabel:
          res.unlockedCategory === 'coins'
            ? `+${res.coinsAwarded} Coins`
            : res.unlockedItemName ?? res.segment?.label ?? 'Reward',
        coinsAwarded: res.coinsAwarded > 0 ? res.coinsAwarded : undefined,
        skipOpeningStage: true,
      });
    },
    [commitSaveData, openOrQueueRewardReveal],
  );

  const handleOpenMysteryBox = useCallback(
    (boxId: string): MysteryBoxOpenResult => {
      const targetBox = (saveDataRef.current.mysteryBoxes ?? []).find(
        (b) => b.id === boxId,
      );
      const res = openMysteryBox(saveDataRef.current, boxId);
      if (res.ok) {
        commitSaveData(() => res.save);
        soundManager.playVictory();
        if (res.reward) {
          setRewardsClaimToast(`Mystery Box Opened: ${res.reward.label}!`);
          const tier = targetBox?.tier ?? 'normal';
          openOrQueueRewardReveal({
            id: `mbox-${boxId}-${Date.now()}`,
            category: 'mystery-box',
            entityKind: 'mystery-box',
            tier,
            title: `${tier.toUpperCase()} Mystery Box`,
            subtitle: 'Mystery Box Reward',
            rarityLabel: `${tier.toUpperCase()} TIER`,
            rewardLabel: res.reward.label,
            coinsAwarded:
              res.reward.coinsAwarded > 0 ? res.reward.coinsAwarded : undefined,
            skipOpeningStage: false,
          });
        }
      } else {
        soundManager.playCollision();
      }
      return res;
    },
    [commitSaveData, openOrQueueRewardReveal],
  );

  const handleEquipOwnedCosmetic = useCallback(
    (category: ShopCategory, itemId: string) => {
      const res = equipOwnedCosmetic(saveDataRef.current, category, itemId);
      if (res.ok) {
        commitSaveData(() => res.save);
        soundManager.playMenuSelect();
      } else {
        soundManager.playCollision();
      }
    },
    [commitSaveData],
  );

  // Level Config Actions
  const handleUpdateLevelConfig = useCallback(
    (levelNumber: number, patch: Partial<LevelConfig>) => {
      soundManager.playMenuMove();
      commitSaveData((prev) =>
        updateLevelConfiguration(prev, levelNumber, patch),
      );
    },
    [commitSaveData],
  );

  const handleRandomizeLevelConfig = useCallback(
    (levelNumber: number) => {
      soundManager.playMenuSelect();
      commitSaveData((prev) => {
        const cur = prev.levels[levelNumber];
        if (!cur || !cur.unlocked) return prev;
        const randomized = randomizeLevelConfig(
          cur.config,
          prev.ownedSkins,
          prev.ownedBackgrounds,
          prev.ownedMusic,
        );
        return updateLevelConfiguration(prev, levelNumber, randomized);
      });
    },
    [commitSaveData],
  );

  const openCustomizations = useCallback(
    (
      category: CustomizationCategory = 'skins',
      origin: 'title' | 'settings' = 'title',
    ) => {
      customizationReturnStateRef.current = origin;
      const selectedCat = getSkinCategory(settingsRef.current.selectedSkinId);
      const catSkins = getSkinsByCategory(selectedCat);
      const skinIdx = catSkins.findIndex(
        (s) => s.id === settingsRef.current.selectedSkinId,
      );
      const safeSkinIdx = skinIdx >= 0 ? skinIdx : 0;
      skinCategoryRef.current = selectedCat;
      setSkinCategory(selectedCat);
      skinCarouselIndexRef.current = safeSkinIdx;
      setSkinCarouselIndex(safeSkinIdx);

      const bgIdx = BACKGROUND_THEMES.findIndex(
        (b) => b.id === settingsRef.current.selectedBackgroundId,
      );
      const safeBgIdx = bgIdx >= 0 ? bgIdx : 0;
      bgCarouselIndexRef.current = safeBgIdx;
      setBgCarouselIndex(safeBgIdx);

      setCustomNoticeMessage(null);
      setLiveBgPeek(false);
      customizationScreenModeRef.current = 'hub';
      setCustomizationScreenMode('hub');
      customizationHubIndexRef.current = 0;
      setCustomizationHubIndex(0);
      customSubFocusRowRef.current = 0;
      setCustomSubFocusRow(0);
      customSubFocusColRef.current = 0;
      setCustomSubFocusCol(0);
      customizationCategoryRef.current = category;
      setCustomizationCategory(category);
      setGameState('customizations');
    },
    [],
  );

  const openCustomizationCategory = useCallback((cat: CustomizationCategory) => {
    soundManager.playMenuSelect();
    if (cat !== 'music' && soundManager.getPreviewTrackId() !== null) {
      soundManager.stopPreviewTrack();
      setPreviewingTrackId(null);
    }
    if (cat !== 'effects') {
      soundManager.stopSfxPreview();
    }
    setCustomNoticeMessage(null);
    setLiveBgPeek(false);
    const hubIdx = CUSTOMIZATION_HUB_ITEMS.findIndex((item) => item.id === cat);
    if (hubIdx >= 0) {
      customizationHubIndexRef.current = hubIdx;
      setCustomizationHubIndex(hubIdx);
    }
    if (cat === 'skins') {
      const selectedCat = getSkinCategory(settingsRef.current.selectedSkinId);
      const catSkins = getSkinsByCategory(selectedCat);
      const skinIdx = catSkins.findIndex(
        (s) => s.id === settingsRef.current.selectedSkinId,
      );
      const safeSkinIdx = skinIdx >= 0 ? skinIdx : 0;
      skinCategoryRef.current = selectedCat;
      setSkinCategory(selectedCat);
      skinCarouselIndexRef.current = safeSkinIdx;
      setSkinCarouselIndex(safeSkinIdx);
    }
    const defaultCol = getDefaultColForRow(cat, 0);
    customizationCategoryRef.current = cat;
    setCustomizationCategory(cat);
    customizationScreenModeRef.current = 'subpage';
    setCustomizationScreenMode('subpage');
    customSubFocusRowRef.current = 0;
    setCustomSubFocusRow(0);
    customSubFocusColRef.current = defaultCol;
    setCustomSubFocusCol(defaultCol);
  }, []);

  const backToCustomizationHub = useCallback(() => {
    soundManager.playMenuSelect();
    soundManager.stopPreviewTrack();
    soundManager.stopSfxPreview();
    setPreviewingTrackId(null);
    setCustomNoticeMessage(null);
    setLiveBgPeek(false);
    customizationScreenModeRef.current = 'hub';
    setCustomizationScreenMode('hub');
    const hubIdx = CUSTOMIZATION_HUB_ITEMS.findIndex(
      (item) => item.id === customizationCategoryRef.current,
    );
    const resolvedIdx = hubIdx >= 0 ? hubIdx : 0;
    customizationHubIndexRef.current = resolvedIdx;
    setCustomizationHubIndex(resolvedIdx);
  }, []);

  const exitCustomizations = useCallback(() => {
    soundManager.playMenuSelect();
    soundManager.stopPreviewTrack();
    soundManager.stopSfxPreview();
    setPreviewingTrackId(null);
    setCustomNoticeMessage(null);
    setLiveBgPeek(false);
    customizationScreenModeRef.current = 'hub';
    setCustomizationScreenMode('hub');
    setGameState(customizationReturnStateRef.current);
  }, []);

  const handleSubFocusChange = useCallback((row: number, col?: 0 | 1) => {
    customSubFocusRowRef.current = row;
    setCustomSubFocusRow(row);
    const nextCol =
      col ?? getDefaultColForRow(customizationCategoryRef.current, row);
    customSubFocusColRef.current = nextCol;
    setCustomSubFocusCol(nextCol);
  }, []);

  const handleSelectSkinCategory = useCallback((cat: SkinCategoryId) => {
    if (cat !== skinCategoryRef.current) {
      soundManager.playMenuMove();
    }
    skinCategoryRef.current = cat;
    setSkinCategory(cat);
    const catSkins = getSkinsByCategory(cat);
    const equippedIdx = catSkins.findIndex(
      (s) => s.id === settingsRef.current.selectedSkinId,
    );
    const nextIdx = equippedIdx >= 0 ? equippedIdx : 0;
    skinCarouselIndexRef.current = nextIdx;
    setSkinCarouselIndex(nextIdx);
    setCustomNoticeMessage(null);
  }, []);

  const setCarouselIndexWithSound = useCallback((idx: number) => {
    const catSkins = getSkinsByCategory(skinCategoryRef.current);
    const total = Math.max(1, catSkins.length);
    const next = ((idx % total) + total) % total;
    if (next !== skinCarouselIndexRef.current) {
      soundManager.playMenuMove();
    }
    skinCarouselIndexRef.current = next;
    setSkinCarouselIndex(next);
  }, []);

  const stepSkinCarousel = useCallback((delta: number) => {
    const catSkins = getSkinsByCategory(skinCategoryRef.current);
    const total = Math.max(1, catSkins.length);
    const next =
      (((skinCarouselIndexRef.current + delta) % total) + total) % total;
    soundManager.playMenuMove();
    skinCarouselIndexRef.current = next;
    setSkinCarouselIndex(next);
  }, []);

  const setBgCarouselIndexWithSound = useCallback((idx: number) => {
    const total = BACKGROUND_THEMES.length;
    const next = ((idx % total) + total) % total;
    if (next !== bgCarouselIndexRef.current) {
      soundManager.playMenuMove();
    }
    bgCarouselIndexRef.current = next;
    setBgCarouselIndex(next);
  }, []);

  const stepBgCarousel = useCallback((delta: number) => {
    const total = BACKGROUND_THEMES.length;
    const next =
      (((bgCarouselIndexRef.current + delta) % total) + total) % total;
    soundManager.playMenuMove();
    bgCarouselIndexRef.current = next;
    setBgCarouselIndex(next);
  }, []);

  const handleToggleTrackPreview = useCallback((trackId: MusicTrackId) => {
    if (soundManager.getPreviewTrackId() === trackId) {
      soundManager.stopPreviewTrack();
      setPreviewingTrackId(null);
    } else {
      soundManager.startPreviewTrack(trackId);
      setPreviewingTrackId(trackId);
    }
  }, []);

  const handlePreviewSfx = useCallback((key: keyof SfxToggles) => {
    switch (key) {
      case 'eat':
        soundManager.playEat(true);
        break;
      case 'collision':
        soundManager.playCollision(true);
        break;
      case 'gameover':
        soundManager.playGameOver(true);
        break;
      case 'click':
        soundManager.playMenuSelect(true);
        break;
      case 'start':
        soundManager.playStart(true);
        break;
      case 'score':
        soundManager.playAchievement(true);
        break;
    }
  }, []);

  const handleUpdateLimitedConfig = useCallback(
    (patch: Partial<LimitedTimeConfig>) => {
      setLimitedConfig((prev) => {
        const next = { ...prev, ...patch };
        limitedConfigRef.current = next;
        return next;
      });
    },
    [],
  );

  const handleUpdateOpenWorldConfig = useCallback(
    (patch: Partial<OpenWorldConfig>) => {
      setOpenWorldConfig((prev) => {
        const next = { ...prev, ...patch };
        openWorldConfigRef.current = next;
        return next;
      });
    },
    [],
  );

  const handleUpdateSnake3DConfig = useCallback(
    (patch: Partial<Snake3DConfig>) => {
      setSnake3dConfig((prev) => {
        const next = { ...prev, ...patch };
        snake3dConfigRef.current = next;
        return next;
      });
    },
    [],
  );

  const handleModeSetupFocusChange = useCallback(
    (row: number, actionCol?: 0 | 1) => {
      modeSetupFocusRowRef.current = row;
      setModeSetupFocusRow(row);
      if (actionCol !== undefined) {
        modeSetupActionColRef.current = actionCol;
        setModeSetupActionCol(actionCol);
      }
    },
    [],
  );

  const activateMainMenuOption = useCallback(
    (id: MenuOption['id']) => {
      soundManager.playMenuSelect();
      switch (id) {
        case 'play':
          requestStartSinglePlayer();
          break;
        case 'playzone':
          playzoneFocusRef.current = 0;
          setPlayzoneFocusIndex(0);
          setGameState('playzone');
          break;
        case 'wallet':
          walletSectionRef.current = 'skins';
          setWalletSection('skins');
          walletFocusZoneRef.current = 'content';
          setWalletFocusZone('content');
          walletSkinFilterRef.current = 'all';
          setWalletSkinFilter('all');
          walletSkinIndexRef.current = 0;
          setWalletSkinIndex(0);
          walletBgIndexRef.current = 0;
          setWalletBgIndex(0);
          walletEffectRowRef.current = 0;
          setWalletEffectRow(0);
          walletEffectColRef.current = 0;
          setWalletEffectCol(0);
          walletMusicRowRef.current = WALLET_MUSIC_TRACKS_START_ROW;
          setWalletMusicRow(WALLET_MUSIC_TRACKS_START_ROW);
          walletMusicColRef.current = 1;
          setWalletMusicCol(1);
          walletMoneySectionRef.current = 0;
          setWalletMoneySection(0);
          walletFooterColRef.current = 0;
          setWalletFooterCol(0);
          setWalletToast(null);
          setGameState('wallet');
          break;
        case 'rewards':
          rewardsSubViewRef.current = 'hub';
          setRewardsSubView('hub');
          setRewardsClaimToast(null);
          setSpinWheelResult(null);
          rewardsFocusRowRef.current = 0;
          setRewardsFocusRow(0);
          setGameState('rewards');
          break;
        case 'shop': {
          shopSectionRef.current = 'hub';
          setShopSection('hub');
          shopHubIndexRef.current = 0;
          setShopHubIndex(0);
          shopLiveBgPeekRef.current = false;
          setShopLiveBgPeek(false);
          setShopFeedback(null);
          setGameState('shop');
          break;
        }
        case 'profile':
          setProfileFocusRow(0);
          setGameState('profile');
          break;
        case 'settings':
          settingsFocusRowRef.current = 0;
          setSettingsFocusRow(0);
          setGameState('settings');
          break;
        case 'fullscreen':
          void toggleFullscreen();
          break;
      }
    },
    [requestStartSinglePlayer, toggleFullscreen],
  );

  const activatePlayzoneOption = useCallback((id: PlayzoneOptionId) => {
    soundManager.playMenuSelect();
    const save = saveDataRef.current;
    const ownedEffectIds = new Set(
      buildOwnedEffectOptions(save.ownedVisualEffects).map((o) => o.id),
    );
    switch (id) {
      case 'multiplayer':
        setMultiplayerSelectedIndex(0);
        setGameState('multiplayer');
        break;
      case 'botsetup':
        playzoneOriginRef.current = 'playzone';
        setBotSetupFocusRow(0);
        setGameState('botsetup');
        break;
      case 'openworld': {
        setOpenWorldConfig((prev) => {
          const next: OpenWorldConfig = {
            ...prev,
            skinId: save.ownedSkins.includes(prev.skinId)
              ? prev.skinId
              : (save.ownedSkins[0] ?? 'acid-arcade'),
            backgroundId: save.ownedBackgrounds.includes(prev.backgroundId)
              ? prev.backgroundId
              : (save.ownedBackgrounds[0] ?? 'dotted-dark'),
            effectId: ownedEffectIds.has(prev.effectId) ? prev.effectId : 'auto',
            musicTrackId: save.ownedMusic.includes(prev.musicTrackId)
              ? prev.musicTrackId
              : (save.ownedMusic[0] ?? 'arcade-retro'),
          };
          openWorldConfigRef.current = next;
          return next;
        });
        const owLayout = getModeSetupRowLayout('openworld');
        modeSetupFocusRowRef.current = owLayout.actionsRow;
        setModeSetupFocusRow(owLayout.actionsRow);
        modeSetupActionColRef.current = 1;
        setModeSetupActionCol(1);
        setGameState('openworld_setup');
        break;
      }
      case 'limited': {
        setLimitedConfig((prev) => {
          const next: LimitedTimeConfig = {
            ...prev,
            skinId: save.ownedSkins.includes(prev.skinId)
              ? prev.skinId
              : (save.ownedSkins[0] ?? 'acid-arcade'),
            backgroundId: save.ownedBackgrounds.includes(prev.backgroundId)
              ? prev.backgroundId
              : (save.ownedBackgrounds[0] ?? 'dotted-dark'),
            effectId: ownedEffectIds.has(prev.effectId) ? prev.effectId : 'auto',
            musicTrackId: save.ownedMusic.includes(prev.musicTrackId)
              ? prev.musicTrackId
              : (save.ownedMusic[0] ?? 'arcade-retro'),
          };
          limitedConfigRef.current = next;
          return next;
        });
        const limLayout = getModeSetupRowLayout('limited');
        modeSetupFocusRowRef.current = limLayout.actionsRow;
        setModeSetupFocusRow(limLayout.actionsRow);
        modeSetupActionColRef.current = 1;
        setModeSetupActionCol(1);
        setGameState('limitedtime_setup');
        break;
      }
      case '3d': {
        setSnake3dConfig((prev) => {
          const next: Snake3DConfig = {
            ...prev,
            skinId: save.ownedSkins.includes(prev.skinId)
              ? prev.skinId
              : (save.ownedSkins[0] ?? 'acid-arcade'),
            backgroundId: save.ownedBackgrounds.includes(prev.backgroundId)
              ? prev.backgroundId
              : (save.ownedBackgrounds[0] ?? 'dotted-dark'),
            effectId: ownedEffectIds.has(prev.effectId) ? prev.effectId : 'auto',
            musicTrackId: save.ownedMusic.includes(prev.musicTrackId)
              ? prev.musicTrackId
              : (save.ownedMusic[0] ?? 'arcade-retro'),
          };
          snake3dConfigRef.current = next;
          return next;
        });
        const d3Layout = getModeSetupRowLayout('3d');
        modeSetupFocusRowRef.current = d3Layout.actionsRow;
        setModeSetupFocusRow(d3Layout.actionsRow);
        modeSetupActionColRef.current = 1;
        setModeSetupActionCol(1);
        setGameState('snake3d_setup');
        break;
      }
      case 'back':
        setGameState('title');
        break;
    }
  }, []);

  const handleCreateP2PRoom = useCallback(
    (params: {
      username: string;
      roomName: string;
      password: string;
      maxPlayers: number;
      roundSeconds: number;
    }) => {
      if (
        p2pRoleRef.current === 'host' &&
        hostSessionRef.current &&
        p2pConnectionStatusRef.current === 'connecting'
      ) {
        return;
      }
      soundManager.playMenuSelect();
      teardownP2PSession(null, true);
      setP2pErrorMessage(null);
      p2pConnectionStatusRef.current = 'connecting';
      setP2pConnectionStatus('connecting');
      setP2pStatusMessage('Connecting to PeerJS signaling...');

      const session = new P2PHostSession({
        roomName: params.roomName,
        username: params.username,
        skinId: settingsRef.current.selectedSkinId,
        password: params.password,
        maxPlayers: params.maxPlayers,
        roundSeconds: params.roundSeconds,
        callbacks: {
          onStatusChange: (status, note) => {
            p2pConnectionStatusRef.current = status;
            setP2pConnectionStatus(status);
            setP2pStatusMessage(note);
          },
          onRoomReady: (lobby) => {
            p2pLobbyRef.current = lobby;
            setP2pLobby(lobby);
            setP2pErrorMessage(null);
          },
          onLobbyChange: (lobby) => {
            p2pLobbyRef.current = lobby;
            setP2pLobby(lobby);
          },
          onPlayerJoined: (playerId, playerName, skinId) => {
            soundManager.playMenuMove();
            if (
              p2pHostGameRef.current &&
              p2pHostGameRef.current.status === 'playing'
            ) {
              const nextGame = addLateJoinPlayerToP2PGame(
                p2pHostGameRef.current,
                {
                  id: playerId,
                  name: playerName,
                  skinId,
                  isHost: false,
                  connected: true,
                  joinedAt: Date.now(),
                  pingMs: null,
                },
              );
              p2pHostGameRef.current = nextGame;
              const snap = toP2PGameSnapshot(nextGame, []);
              p2pLatestSnapshotRef.current = snap;
              p2pLastSnapshotAtRef.current = performance.now();
              setP2pHudSnapshot(snap);
              hostSessionRef.current?.broadcastGameSnapshot(snap);
            }
          },
          onPlayerLeft: (playerId) => {
            if (p2pHostGameRef.current) {
              const nextGame = disconnectP2PPlayer(
                p2pHostGameRef.current,
                playerId,
              );
              p2pHostGameRef.current = nextGame;
              const snap = toP2PGameSnapshot(nextGame, []);
              p2pLatestSnapshotRef.current = snap;
              setP2pHudSnapshot(snap);
              hostSessionRef.current?.broadcastGameSnapshot(snap);
            }
          },
          onPlayerInput: (playerId, direction, seq) => {
            if (p2pHostGameRef.current) {
              p2pHostGameRef.current = enqueueP2PPlayerDirection(
                p2pHostGameRef.current,
                playerId,
                direction,
                seq,
              );
            }
          },
          onError: (message) => {
            setP2pErrorMessage(message);
          },
        },
      });

      hostSessionRef.current = session;
      p2pRoleRef.current = 'host';
      setP2pRole('host');
      p2pLocalPlayerIdRef.current = session.hostId;
      setP2pLocalPlayerId(session.hostId);
      // Do NOT expose lobby/room code until PeerJS 'open' confirms registration on signaling.
      p2pLobbyRef.current = null;
      setP2pLobby(null);
      session.start();
    },
    [teardownP2PSession],
  );

  const handleJoinP2PRoom = useCallback(
    (params: { username: string; roomCode: string; password: string }) => {
      if (
        p2pRoleRef.current === 'guest' &&
        guestSessionRef.current &&
        p2pConnectionStatusRef.current === 'connecting'
      ) {
        return;
      }
      soundManager.playMenuSelect();
      p2pLastJoinAttemptRef.current = { ...params };
      teardownP2PSession(null, true);
      setP2pErrorMessage(null);
      p2pConnectionStatusRef.current = 'connecting';
      setP2pConnectionStatus('connecting');
      setP2pStatusMessage('Establishing WebRTC connection...');

      const session = new P2PGuestSession({
        roomCode: params.roomCode,
        username: params.username,
        skinId: settingsRef.current.selectedSkinId,
        password: params.password,
        callbacks: {
          onStatusChange: (status, note) => {
            p2pConnectionStatusRef.current = status;
            setP2pConnectionStatus(status);
            setP2pStatusMessage(note);
          },
          onJoinSuccess: (playerId, lobby, initialGame) => {
            soundManager.playVictory();
            p2pRoleRef.current = 'guest';
            setP2pRole('guest');
            p2pLocalPlayerIdRef.current = playerId;
            setP2pLocalPlayerId(playerId);
            p2pLobbyRef.current = lobby;
            setP2pLobby(lobby);
            setP2pErrorMessage(null);
            if (initialGame) {
              launchP2PArenaUI(initialGame);
            }
          },
          onJoinError: (_reason, message) => {
            soundManager.playCollision();
            p2pRoleRef.current = 'none';
            setP2pRole('none');
            guestSessionRef.current = null;
            setP2pErrorMessage(message);
          },
          onLobbyChange: (lobby) => {
            p2pLobbyRef.current = lobby;
            setP2pLobby(lobby);
          },
          onGameState: (game) => {
            if (
              !shouldApplyP2PStateUpdate(
                p2pAppliedTickRef.current,
                p2pAppliedSeqRef.current,
                game.tick,
                game.seq,
              )
            ) {
              return;
            }
            p2pAppliedTickRef.current = game.tick;
            p2pAppliedSeqRef.current = game.seq;
            const prevStatus = p2pLatestSnapshotRef.current?.status;
            const nowMs = performance.now();
            p2pLatestSnapshotRef.current = game;
            p2pLastSnapshotAtRef.current = nowMs;
            p2pInterpolatorRef.current.pushSnapshot(game, nowMs);

            if (game.events.length > 0) {
              playP2PRoundEvents(game.events);
            }

            if (
              gameModeRef.current !== 'p2p' ||
              (game.status === 'playing' && prevStatus === 'ended')
            ) {
              launchP2PArenaUI(game);
              return;
            }

            if (game.status === 'ended' && prevStatus !== 'ended') {
              soundManager.playVictory();
              p2pLastHudSyncAtRef.current = nowMs;
              setP2pHudSnapshot(game);
              gameStateRef.current = 'gameover';
              syncCursorVisibility();
              setGameState('gameover');
            } else if (
              game.events.length > 0 ||
              nowMs - p2pLastHudSyncAtRef.current >= 140
            ) {
              p2pLastHudSyncAtRef.current = nowMs;
              setP2pHudSnapshot(game);
            }
          },
          onReturnToLobby: (lobby) => {
            soundManager.playMenuSelect();
            p2pHostGameRef.current = null;
            p2pLatestSnapshotRef.current = null;
            p2pInterpolatorRef.current.reset();
            p2pHostRenderBufRef.current = null;
            p2pHostRenderSeqRef.current = -1;
            p2pAppliedSeqRef.current = 0;
            p2pAppliedTickRef.current = 0;
            setP2pHudSnapshot(null);
            p2pLobbyRef.current = lobby;
            setP2pLobby(lobby);
            gameModeRef.current = 'single';
            setGameMode('single');
            gameStateRef.current = 'room';
            syncCursorVisibility();
            setGameState('room');
          },
          onHostDisconnected: (reason) => {
            soundManager.playCollision();
            teardownP2PSession(reason || 'Host disconnected from the room.');
            gameModeRef.current = 'single';
            setGameMode('single');
            multiplayerSelectedRef.current = 0;
            setMultiplayerSelectedIndex(0);
            gameStateRef.current = 'multiplayer';
            syncCursorVisibility();
            setGameState('multiplayer');
          },
          onKicked: (reason) => {
            soundManager.playCollision();
            teardownP2PSession(reason || 'You were kicked from the room.');
            gameModeRef.current = 'single';
            setGameMode('single');
            multiplayerSelectedRef.current = 0;
            setMultiplayerSelectedIndex(0);
            gameStateRef.current = 'multiplayer';
            syncCursorVisibility();
            setGameState('multiplayer');
          },
          onPingUpdate: (ping) => {
            setP2pPingMs(ping);
          },
        },
      });

      guestSessionRef.current = session;
      p2pRoleRef.current = 'guest';
      setP2pRole('guest');
      session.connect();
    },
    [launchP2PArenaUI, playP2PRoundEvents, syncCursorVisibility, teardownP2PSession],
  );

  const handleRetryP2PJoin = useCallback(() => {
    if (p2pLastJoinAttemptRef.current) {
      handleJoinP2PRoom(p2pLastJoinAttemptRef.current);
    }
  }, [handleJoinP2PRoom]);

  const handleStartP2PGame = useCallback(() => {
    if (p2pRoleRef.current !== 'host' || !hostSessionRef.current) return;
    const lobby = hostSessionRef.current.getRoomSnapshot();
    if (lobby.players.length < 1) return;
    soundManager.playMenuSelect();
    const nextRoundSeq =
      Math.max(
        p2pHostGameRef.current?.seq ?? 0,
        p2pLatestSnapshotRef.current?.seq ?? 0,
        p2pAppliedSeqRef.current,
      ) + 1;
    const initialGame = createInitialP2PGameState(lobby.players, {
      cols: P2P_ARENA_COLS,
      rows: P2P_ARENA_ROWS,
      roundSeconds: lobby.room.roundSeconds,
      initialSeq: nextRoundSeq,
    });
    p2pHostGameRef.current = initialGame;
    const snap = toP2PGameSnapshot(initialGame, []);
    p2pLastBroadcastAtRef.current = performance.now();
    hostSessionRef.current.setPhaseAndBroadcastGame(snap);
    launchP2PArenaUI(snap);
  }, [launchP2PArenaUI]);

  const handleRenameP2PRoom = useCallback((nextName: string) => {
    soundManager.playMenuSelect();
    hostSessionRef.current?.renameRoom(nextName);
  }, []);

  const handleKickP2PPlayer = useCallback((playerId: string) => {
    soundManager.playMenuSelect();
    hostSessionRef.current?.kickPlayer(playerId);
  }, []);

  const handleEndP2PMatch = useCallback(() => {
    if (
      p2pRoleRef.current !== 'host' ||
      !hostSessionRef.current ||
      !p2pHostGameRef.current
    ) {
      return;
    }
    soundManager.playVictory();
    const endedGame = endP2PGameState(p2pHostGameRef.current);
    p2pHostGameRef.current = endedGame;
    const snap = toP2PGameSnapshot(endedGame, []);
    p2pLatestSnapshotRef.current = snap;
    p2pLastBroadcastAtRef.current = performance.now();
    p2pLastHudSyncAtRef.current = performance.now();
    setP2pHudSnapshot(snap);
    hostSessionRef.current.broadcastGameSnapshot(snap);
    gameStateRef.current = 'gameover';
    syncCursorVisibility();
    setGameState('gameover');
  }, [syncCursorVisibility]);

  const handleReturnP2PToLobby = useCallback(() => {
    if (p2pRoleRef.current !== 'host' || !hostSessionRef.current) return;
    soundManager.playMenuSelect();
    p2pHostGameRef.current = null;
    p2pLatestSnapshotRef.current = null;
    p2pInterpolatorRef.current.reset();
    p2pHostRenderBufRef.current = null;
    p2pHostRenderSeqRef.current = -1;
    p2pAppliedSeqRef.current = 0;
    p2pAppliedTickRef.current = 0;
    setP2pHudSnapshot(null);
    hostSessionRef.current.returnToLobby();
    gameModeRef.current = 'single';
    setGameMode('single');
    gameStateRef.current = 'room';
    syncCursorVisibility();
    setGameState('room');
  }, [syncCursorVisibility]);

  const handleCloseOrLeaveP2PRoom = useCallback(() => {
    soundManager.playMenuSelect();
    const wasHost = p2pRoleRef.current === 'host';
    teardownP2PSession(
      wasHost ? 'Room closed.' : 'You left the multiplayer room.',
    );
    gameModeRef.current = 'single';
    setGameMode('single');
    multiplayerSelectedRef.current = 0;
    setMultiplayerSelectedIndex(0);
    gameStateRef.current = 'multiplayer';
    syncCursorVisibility();
    setGameState('multiplayer');
  }, [syncCursorVisibility, teardownP2PSession]);

  const activateMultiplayerOption = useCallback(
    (id: MultiplayerOption['id']) => {
      soundManager.playMenuSelect();
      switch (id) {
        case 'create':
          setP2pNoticeMessage(null);
          setP2pErrorMessage(null);
          setP2pEntryTab('create');
          roomFocusIndexRef.current = 0;
          setRoomFocusIndex(0);
          setGameState('room');
          break;
        case 'join':
          setP2pNoticeMessage(null);
          setP2pErrorMessage(null);
          setP2pEntryTab('join');
          roomFocusIndexRef.current = 0;
          setRoomFocusIndex(0);
          setGameState('room');
          break;
        case 'back':
          setP2pNoticeMessage(null);
          setGameState('playzone');
          break;
      }
    },
    [],
  );

  // Canvas resize & high-DPI scaling
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(320, Math.floor(rect.width));
      const height = Math.max(320, Math.floor(rect.height));
      viewportRef.current = { width, height };

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const activeCols =
        gameModeRef.current === 'limited'
          ? (limitedMatchRef.current?.snake.cols ?? null)
          : gameModeRef.current === 'single'
            ? (snakeStateRef.current?.cols ?? null)
            : gameModeRef.current === 'p2p'
              ? (p2pLatestSnapshotRef.current?.cols ?? P2P_ARENA_COLS)
              : gameModeRef.current === 'bots' || gameModeRef.current === 'level'
                ? (botMatchRef.current?.cols ?? null)
                : null;
      const activeRows =
        gameModeRef.current === 'limited'
          ? (limitedMatchRef.current?.snake.rows ?? null)
          : gameModeRef.current === 'single'
            ? (snakeStateRef.current?.rows ?? null)
            : gameModeRef.current === 'p2p'
              ? (p2pLatestSnapshotRef.current?.rows ?? P2P_ARENA_ROWS)
              : gameModeRef.current === 'bots' || gameModeRef.current === 'level'
                ? (botMatchRef.current?.rows ?? null)
                : null;

      if (
        activeCols &&
        activeRows &&
        (gameStateRef.current === 'playing' ||
          gameStateRef.current === 'paused' ||
          gameStateRef.current === 'dying' ||
          gameStateRef.current === 'gameover' ||
          gameStateRef.current === 'levelvictory')
      ) {
        gridRef.current = fitGridToViewport(
          activeCols,
          activeRows,
          width,
          height,
        );
      } else {
        gridRef.current = fitGridToViewport(
          FIXED_GRID_COLS,
          FIXED_GRID_ROWS,
          width,
          height,
        );
      }

      if (bgSnakesRef.current.length === 0) {
        bgSnakesRef.current = createBackgroundSnakes(width, height);
      }
      lastFrozenDrawKeyRef.current = '';
      ensureRafRef.current();
    };

    const handleOrientationResize = () => {
      resize();
      window.setTimeout(resize, 110);
    };

    triggerCanvasResizeRef.current = resize;
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', handleOrientationResize);

    return () => {
      triggerCanvasResizeRef.current = () => {};
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('orientationchange', handleOrientationResize);
    };
  }, []);

  // Decoupled Host Authoritative Simulation (25 TPS) & Independent Network Broadcast Loop (10-20 Hz adaptive)
  useEffect(() => {
    if (
      gameMode !== 'p2p' ||
      p2pRole !== 'host' ||
      (gameState !== 'playing' && gameState !== 'paused')
    ) {
      return;
    }

    let cancelled = false;
    let lastSimWallMs = performance.now();
    let simAccumulatorMs = 0;
    let netTimerId = 0;
    p2pLastSimTickAtRef.current = lastSimWallMs;

    const simIntervalId = window.setInterval(() => {
      if (cancelled) return;
      const hostGame = p2pHostGameRef.current;
      if (!hostGame || hostGame.status !== 'playing') return;

      const now = performance.now();
      const rawDt = Math.max(0, Math.min(200, now - lastSimWallMs));
      lastSimWallMs = now;
      simAccumulatorMs = Math.min(200, simAccumulatorMs + rawDt);

      let working = hostGame;
      let anyEnded = false;
      while (simAccumulatorMs >= P2P_FIXED_SIM_TICK_MS) {
        simAccumulatorMs -= P2P_FIXED_SIM_TICK_MS;
        p2pLastSimTickAtRef.current = now;
        const stepRes = advanceP2PGameState(
          working,
          P2P_FIXED_SIM_TICK_MS,
          Math.random,
        );
        working = stepRes.state;
        if (stepRes.events.length > 0) {
          playP2PRoundEvents(stepRes.events);
          p2pPendingEventsRef.current.push(...stepRes.events);
        }
        if (working.status === 'ended') {
          anyEnded = true;
          break;
        }
      }

      p2pHostGameRef.current = working;

      if (anyEnded) {
        const flushedEvents = p2pPendingEventsRef.current.splice(0);
        const endSnap = toP2PGameSnapshot(working, flushedEvents);
        p2pLatestSnapshotRef.current = endSnap;
        p2pLastBroadcastAtRef.current = now;
        p2pLastHudSyncAtRef.current = now;
        hostSessionRef.current?.broadcastGameSnapshot(endSnap, true);
        soundManager.playVictory();
        setP2pHudSnapshot(endSnap);
        gameStateRef.current = 'gameover';
        syncCursorVisibility();
        setGameState('gameover');
      }
    }, P2P_FIXED_SIM_TICK_MS);

    const scheduleNetworkBroadcast = () => {
      if (cancelled) return;
      const metrics = hostSessionRef.current?.getNetworkMetrics() ?? {
        playerCount: 2,
        maxBufferedBytes: 0,
      };
      const delayMs = computeAdaptiveBroadcastIntervalMs(
        metrics.playerCount,
        metrics.maxBufferedBytes,
      );
      netTimerId = window.setTimeout(() => {
        if (cancelled) return;
        const now = performance.now();
        const hostGame = p2pHostGameRef.current;
        if (hostGame && hostGame.status === 'playing') {
          const flushedEvents = p2pPendingEventsRef.current.splice(0);
          const snap = toP2PGameSnapshot(hostGame, flushedEvents);
          p2pLatestSnapshotRef.current = snap;
          p2pLastSnapshotAtRef.current = now;
          p2pLastBroadcastAtRef.current = now;
          hostSessionRef.current?.broadcastGameSnapshot(snap);

          if (
            flushedEvents.length > 0 ||
            now - p2pLastHudSyncAtRef.current >= 140
          ) {
            p2pLastHudSyncAtRef.current = now;
            setP2pHudSnapshot(snap);
          }
        }
        scheduleNetworkBroadcast();
      }, delayMs);
    };

    scheduleNetworkBroadcast();

    return () => {
      cancelled = true;
      window.clearInterval(simIntervalId);
      if (netTimerId) {
        window.clearTimeout(netTimerId);
      }
    };
  }, [gameMode, gameState, p2pRole, playP2PRoundEvents, syncCursorVisibility]);

  // Main 60 FPS requestAnimationFrame loop (mounted once, pauses when arena is frozen)
  useEffect(() => {
    let rafId = 0;
    let modalTimerId = 0;
    let lastTime = performance.now();
    let lastModalCanvasDrawMs = 0;
    const isSoftwareRenderer = detectSoftwareWebGL();
    let lastOpenWorldPaintMs = 0;

    const frame = (now: number) => {
      rafId = 0;
      const rawDtSec = (now - lastTime) / 1000;
      lastTime = now;
      const dtSec = Math.min(Math.max(rawDtSec, 0), 0.05);
      const dtMs = dtSec * 1000;

      const state = gameStateRef.current;
      const mode = gameModeRef.current;
      const { width, height } = viewportRef.current;
      const currentSettings = settingsRef.current;
      const levelCfg =
        mode === 'level' ? activeLevelConfigRef.current : null;
      const effectiveSkinId =
        mode === 'level' && levelCfg
          ? levelCfg.playerSkinId
          : mode === 'limited'
            ? limitedConfigRef.current.skinId
            : mode === 'openworld'
              ? openWorldConfigRef.current.skinId
              : mode === '3d'
                ? snake3dConfigRef.current.skinId
                : currentSettings.selectedSkinId;
      const activeSkin = getSkinById(effectiveSkinId);
      const effectiveSpeedPreset: SpeedPreset = levelCfg
        ? levelSpeedToPresets(levelCfg.gameSpeed).speedPreset
        : currentSettings.speedPreset;

      // 1. Update decorative background snakes only in menu states (hidden during live Background Peek)
      const inMenuState =
        state === 'title' ||
        state === 'playzone' ||
        state === 'multiplayer' ||
        state === 'room' ||
        state === 'botsetup' ||
        state === 'limitedtime_setup' ||
        state === 'openworld_setup' ||
        state === 'snake3d_setup' ||
        state === 'levels' ||
        state === 'levelconfig' ||
        state === 'wallet' ||
        state === 'rewards' ||
        (state === 'shop' && !shopLiveBgPeekRef.current) ||
        state === 'profile' ||
        (state === 'customizations' && !liveBgPeekRef.current) ||
        state === 'skins' ||
        state === 'settings';
      const targetBgOpacity =
        inMenuState && currentSettings.backgroundSnakesEnabled ? 1 : 0;

      if (bgOpacityRef.current < targetBgOpacity) {
        bgOpacityRef.current = Math.min(
          targetBgOpacity,
          bgOpacityRef.current + dtSec * 3.5,
        );
      } else if (bgOpacityRef.current > targetBgOpacity) {
        bgOpacityRef.current = Math.max(
          targetBgOpacity,
          bgOpacityRef.current - dtSec * 4.5,
        );
      }

      if (
        bgOpacityRef.current > 0.01 &&
        currentSettings.backgroundSnakesEnabled
      ) {
        stepBackgroundSnakes(bgSnakesRef.current, dtSec, width, height);
      }

      // Advance dying transition animation before showing result card / level victory
      if (state === 'dying') {
        stepParticlePool(particlePoolRef.current, dtSec);
        if (deathAgeRef.current !== null) {
          deathAgeRef.current += dtSec;
          const targetDeathDur = currentSettings.vfx.deathAnimation
            ? DEATH_ANIMATION_DURATION_SEC
            : 0.1;
          if (deathAgeRef.current >= targetDeathDur) {
            if (pendingOutcomeRef.current === 'lost') {
              soundManager.playGameOver();
            }
            const nextResultState = pendingNextStateRef.current;
            gameStateRef.current = nextResultState;
            syncCursorVisibility();
            setGameState(nextResultState);
          }
        }
      }

      // Advance fading dead bot timers smoothly
      if (
        (mode === 'bots' || mode === 'level') &&
        (state === 'playing' || state === 'dying') &&
        deadBotFadeRef.current.size > 0
      ) {
        for (const [botId, age] of deadBotFadeRef.current.entries()) {
          const nextAge = age + dtSec;
          if (nextAge >= 0.9) {
            deadBotFadeRef.current.delete(botId);
          } else {
            deadBotFadeRef.current.set(botId, nextAge);
          }
        }
      }

      // 2. Update active gameplay ONLY when state === 'playing'
      let tickProgress = 1;
      let botTickProgress = 1;

      // Exclusive Power Snake Abilities ONLY activate when the matching power snake is equipped and enabled in Settings
      const abilitiesAllowedInMode =
        mode === 'single' ||
        mode === 'bots' ||
        mode === 'level' ||
        mode === 'limited' ||
        mode === 'openworld';
      const playerAbilities: ActivePlayerAbilities =
        resolveEquippedSnakeAbilities({
          selectedSkinId: effectiveSkinId,
          ownedSkins: saveDataRef.current.ownedSkins,
          settings: currentSettings,
          abilitiesAllowedInMode,
        });

      const isRewardRevealBlocking = cinematicRewardModalRef.current !== null;

      if (mode === 'single') {
        const snake = snakeStateRef.current;

        if (
          state === 'playing' &&
          !isRewardRevealBlocking &&
          snake &&
          snake.alive
        ) {
          // Advance power-ups, magnet pull, and wild rat timers continuously
          const fxRes = stepSinglePlayerEffects(
            snakeStateRef.current!,
            dtMs,
            Math.random,
            playerAbilities,
          );
          snakeStateRef.current = fxRes.state;

          if (fxRes.ratSpawned) {
            soundManager.playRatSpawn();
          }
          if (fxRes.magnetAteFoodPoint) {
            soundManager.playEat();
            recordPlayerFoodEatenForRun(
              fxRes.magnetAteFoodCount > 0 ? fxRes.magnetAteFoodCount : 1,
            );
            awardInMatchGameplayCoins(5);
            eatEffectAgeRef.current = 0;
            if (currentSettings.vfx.eatParticles) {
              const burstCount = Math.max(
                6,
                Math.round(14 * (0.4 + currentSettings.vfx.intensity * 0.6)),
              );
              if (playerAbilities.tripleFruit) {
                spawnTripleFruitBurst(
                  particlePoolRef.current,
                  fxRes.magnetAteFoodPoint.x,
                  fxRes.magnetAteFoodPoint.y,
                  burstCount + 8,
                  Math.random,
                  fxRes.magnetAteFoodKind ?? undefined,
                );
              } else {
                spawnEatBurst(
                  particlePoolRef.current,
                  fxRes.magnetAteFoodPoint.x,
                  fxRes.magnetAteFoodPoint.y,
                  burstCount,
                  Math.random,
                  undefined,
                  fxRes.magnetAteFoodKind ?? undefined,
                  currentSettings.vfx.eatParticleStyle &&
                    currentSettings.vfx.eatParticleStyle !== 'auto'
                    ? currentSettings.vfx.eatParticleStyle
                    : undefined,
                );
              }
            }
          }
          if (fxRes.caughtRatPoint) {
            soundManager.playRatCatch();
            awardInMatchGameplayCoins(25);
            if (currentSettings.vfx.eatParticles) {
              spawnEatBurst(
                particlePoolRef.current,
                fxRes.caughtRatPoint.x,
                fxRes.caughtRatPoint.y,
                Math.max(
                  10,
                  Math.round(22 * (0.4 + currentSettings.vfx.intensity * 0.6)),
                ),
                Math.random,
                '#FFFFFF',
              );
            }
          }
          if (fxRes.hudScoreChanged) {
            const latestScore = snakeStateRef.current.score;
            soundManager.setScoreIntensity(latestScore);
            setScore(latestScore);
            const beatBest = latestScore > highScoreRef.current;
            if (beatBest) {
              highScoreRef.current = latestScore;
              setDisplayHighScore(latestScore);
              if (now - lastLiveFlushMsRef.current >= 5000) {
                lastLiveFlushMsRef.current = now;
                commitSaveData((prev) => ({
                  ...prev,
                  highScore: Math.max(prev.highScore, latestScore),
                }));
              }
            }
            if (latestScore > 0 && (latestScore % 5 === 0 || beatBest || fxRes.caughtRatPoint)) {
              soundManager.playAchievement();
            }
          }

          const intervalMs = getEffectiveIntervalMs(
            getTickIntervalMs(
              snakeStateRef.current.score,
              effectiveSpeedPreset,
            ),
            snakeStateRef.current,
          );
          tickAccumulatorRef.current += dtMs;

          if (eatEffectAgeRef.current !== null) {
            eatEffectAgeRef.current += dtSec;
            if (eatEffectAgeRef.current > 0.4) {
              eatEffectAgeRef.current = null;
            }
          }

          stepParticlePool(particlePoolRef.current, dtSec);

          let steps = 0;
          while (tickAccumulatorRef.current >= intervalMs && steps < 2) {
            tickAccumulatorRef.current -= intervalMs;
            steps++;

            const tickRes = stepSnakeWithEvents(
              snakeStateRef.current!,
              Math.random,
              playerAbilities,
            );
            const nextSnake = tickRes.state;
            snakeStateRef.current = nextSnake;

            if (tickRes.eternalShieldTriggered) {
              soundManager.playShieldPickup();
              if (currentSettings.vfx.eatParticles && nextSnake.segments[0]) {
                spawnEatBurst(
                  particlePoolRef.current,
                  nextSnake.segments[0].x,
                  nextSnake.segments[0].y,
                  18,
                  Math.random,
                  '#38BDF8',
                );
              }
            }

            if (tickRes.collectedPowerUp === 'magnet') {
              soundManager.playMagnetPickup();
              if (currentSettings.vfx.eatParticles && nextSnake.segments[0]) {
                spawnEatBurst(
                  particlePoolRef.current,
                  nextSnake.segments[0].x,
                  nextSnake.segments[0].y,
                  14,
                  Math.random,
                  '#FB7185',
                );
              }
            } else if (tickRes.collectedPowerUp === 'shield') {
              soundManager.playShieldPickup();
              if (currentSettings.vfx.eatParticles && nextSnake.segments[0]) {
                spawnEatBurst(
                  particlePoolRef.current,
                  nextSnake.segments[0].x,
                  nextSnake.segments[0].y,
                  14,
                  Math.random,
                  '#38BDF8',
                );
              }
            } else if (tickRes.collectedPowerUp === 'speed') {
              soundManager.playSpeedPickup();
              if (currentSettings.vfx.eatParticles && nextSnake.segments[0]) {
                spawnEatBurst(
                  particlePoolRef.current,
                  nextSnake.segments[0].x,
                  nextSnake.segments[0].y,
                  14,
                  Math.random,
                  '#FACC15',
                );
              }
            }

            if (tickRes.caughtRat) {
              soundManager.playRatCatch();
              awardInMatchGameplayCoins(25);
              if (currentSettings.vfx.eatParticles && tickRes.caughtRatPoint) {
                spawnEatBurst(
                  particlePoolRef.current,
                  tickRes.caughtRatPoint.x,
                  tickRes.caughtRatPoint.y,
                  Math.max(
                    10,
                    Math.round(22 * (0.4 + currentSettings.vfx.intensity * 0.6)),
                  ),
                  Math.random,
                  '#FFFFFF',
                );
              }
              soundManager.setScoreIntensity(nextSnake.score);
              setScore(nextSnake.score);
              const beatBest = nextSnake.score > highScoreRef.current;
              if (beatBest) {
                highScoreRef.current = nextSnake.score;
                setDisplayHighScore(nextSnake.score);
                if (now - lastLiveFlushMsRef.current >= 5000) {
                  lastLiveFlushMsRef.current = now;
                  commitSaveData((prev) => ({
                    ...prev,
                    highScore: Math.max(prev.highScore, nextSnake.score),
                  }));
                }
              }
            }

            if (nextSnake.justAte) {
              soundManager.playEat();
              recordPlayerFoodEatenForRun(1);
              awardInMatchGameplayCoins(5);
              soundManager.setScoreIntensity(nextSnake.score);
              eatEffectAgeRef.current = 0;
              if (currentSettings.vfx.eatParticles && nextSnake.lastEatPoint) {
                const burstCount = Math.max(
                  6,
                  Math.round(
                    16 * (0.4 + currentSettings.vfx.intensity * 0.6),
                  ),
                );
                if (playerAbilities.tripleFruit) {
                  spawnTripleFruitBurst(
                    particlePoolRef.current,
                    nextSnake.lastEatPoint.x,
                    nextSnake.lastEatPoint.y,
                    burstCount + 8,
                    Math.random,
                    nextSnake.lastEatFoodKind,
                  );
                } else {
                  spawnEatBurst(
                    particlePoolRef.current,
                    nextSnake.lastEatPoint.x,
                    nextSnake.lastEatPoint.y,
                    burstCount,
                    Math.random,
                    undefined,
                    nextSnake.lastEatFoodKind,
                    currentSettings.vfx.eatParticleStyle &&
                      currentSettings.vfx.eatParticleStyle !== 'auto'
                      ? currentSettings.vfx.eatParticleStyle
                      : undefined,
                  );
                }
              }
              setScore(nextSnake.score);

              const beatBest = nextSnake.score > highScoreRef.current;
              if (beatBest) {
                highScoreRef.current = nextSnake.score;
                setDisplayHighScore(nextSnake.score);
                if (now - lastLiveFlushMsRef.current >= 5000) {
                  lastLiveFlushMsRef.current = now;
                  commitSaveData((prev) => ({
                    ...prev,
                    highScore: Math.max(prev.highScore, nextSnake.score),
                  }));
                }
              }
              if (
                nextSnake.score > 0 &&
                (nextSnake.score % 5 === 0 || beatBest)
              ) {
                soundManager.playAchievement();
              }
            }

            if (!nextSnake.alive) {
              soundManager.playCollision();
              soundManager.fadeOutMusic();
              syncPowerUpHud(null);
              deathAgeRef.current = 0;
              pendingOutcomeRef.current = 'lost';
              pendingNextStateRef.current = 'gameover';

              const head = nextSnake.segments[0];
              if (currentSettings.vfx.collisionImpact && head) {
                spawnEatBurst(
                  particlePoolRef.current,
                  head.x,
                  head.y,
                  Math.max(
                    8,
                    Math.round(
                      22 * (0.4 + currentSettings.vfx.intensity * 0.6),
                    ),
                  ),
                  Math.random,
                  activeSkin.accentColor,
                );
              }

              const isNewRecord = nextSnake.score > runStartHighScoreRef.current;
              if (
                nextSnake.score > saveDataRef.current.highScore ||
                highScoreRef.current > saveDataRef.current.highScore
              ) {
                highScoreRef.current = Math.max(
                  highScoreRef.current,
                  nextSnake.score,
                );
                commitSaveData((prev) => ({
                  ...prev,
                  highScore: Math.max(prev.highScore, highScoreRef.current),
                }));
              }

              setRunSummary({
                mode: 'single',
                score: nextSnake.score,
                bestScore: highScoreRef.current,
                isNewRecord,
                length: nextSnake.segments.length,
                skinId: activeSkin.id,
                arenaSnapshot: {
                  cols: nextSnake.cols,
                  rows: nextSnake.rows,
                  snakes: [
                    {
                      segments: nextSnake.segments.map((pt) => ({ ...pt })),
                      direction: nextSnake.direction,
                      skinId: activeSkin.id,
                      alive: false,
                      isPlayer: true,
                      shieldActive: (nextSnake.shieldRemainingMs ?? 0) > 0,
                      infiniteShieldActive: Boolean(playerAbilities.infiniteShield),
                      ratProtectionActive:
                        (nextSnake.ratProtectionRemainingMs ?? 0) > 0,
                    },
                  ],
                  foods:
                    nextSnake.foods && nextSnake.foods.length > 0
                      ? nextSnake.foods.map((f) => ({
                          x: f.x,
                          y: f.y,
                          foodKind: f.foodKind,
                          color: NATURAL_FOOD_COLOR,
                          highlightColor: NATURAL_FOOD_HIGHLIGHT,
                        }))
                      : [
                          {
                            x: nextSnake.food.x,
                            y: nextSnake.food.y,
                            foodKind: nextSnake.foodKind,
                            color: NATURAL_FOOD_COLOR,
                            highlightColor: NATURAL_FOOD_HIGHLIGHT,
                          },
                        ],
                  powerUps: (nextSnake.powerUps ?? []).map((p) => ({
                    kind: p.kind,
                    x: p.x,
                    y: p.y,
                  })),
                  rat: nextSnake.rat
                    ? {
                        x: nextSnake.rat.x,
                        y: nextSnake.rat.y,
                        direction: nextSnake.rat.direction,
                      }
                    : null,
                },
              });
              gameOverSelectedRef.current = 0;
              setGameOverSelectedIndex(0);
              gameStateRef.current = 'dying';
              setGameState('dying');
              break;
            }
          }

          if (snakeStateRef.current?.alive) {
            const curSingle = snakeStateRef.current;
            const remainingCollectibles = stepAndCollectWorldRewardsForMode({
              cols: curSingle.cols,
              rows: curSingle.rows,
              items: curSingle.worldCollectibles,
              occupiedPoints: [
                ...curSingle.segments,
                ...(curSingle.foods ?? [curSingle.food]),
              ],
              playerHead: curSingle.segments[0] ?? null,
              dtMs,
              magnetActive:
                Boolean(playerAbilities.infiniteMagnet) ||
                (curSingle.magnetRemainingMs ?? 0) > 0,
              toroidal: true,
              spawnParticles: currentSettings.vfx.eatParticles,
            });
            if (remainingCollectibles !== curSingle.worldCollectibles) {
              snakeStateRef.current = {
                ...curSingle,
                worldCollectibles: remainingCollectibles,
              };
            }
            syncPowerUpHud(snakeStateRef.current);
            syncAbilityHud(playerAbilities, snakeStateRef.current);
          }
          const latestInterval = getEffectiveIntervalMs(
            getTickIntervalMs(
              snakeStateRef.current?.score ?? 0,
              effectiveSpeedPreset,
            ),
            snakeStateRef.current,
          );
          tickProgress = Math.min(1, tickAccumulatorRef.current / latestInterval);
        } else if (state === 'paused' && snake) {
          const intervalMs = getEffectiveIntervalMs(
            getTickIntervalMs(snake.score, effectiveSpeedPreset),
            snake,
          );
          tickProgress = Math.min(1, tickAccumulatorRef.current / intervalMs);
          syncPowerUpHud(snake);
          syncAbilityHud(playerAbilities, snake);
        }
      } else if (mode === 'limited') {
        const lim = limitedMatchRef.current;
        if (
          state === 'playing' &&
          !isRewardRevealBlocking &&
          lim &&
          lim.status === 'playing'
        ) {
          if (eatEffectAgeRef.current !== null) {
            eatEffectAgeRef.current += dtSec;
            if (eatEffectAgeRef.current > 0.4) {
              eatEffectAgeRef.current = null;
            }
          }
          stepParticlePool(particlePoolRef.current, dtSec);

          const limRes = stepLimitedTimeMatch(
            lim,
            dtMs,
            effectiveSpeedPreset,
            Math.random,
            playerAbilities,
          );
          let nextLim = limRes.state;
          limitedMatchRef.current = nextLim;

          if (limRes.ratSpawned) soundManager.playRatSpawn();
          if (limRes.eternalShieldTriggered) soundManager.playShieldPickup();
          if (limRes.collectedPowerUp === 'magnet') soundManager.playMagnetPickup();
          else if (limRes.collectedPowerUp === 'shield') soundManager.playShieldPickup();
          else if (limRes.collectedPowerUp === 'speed') soundManager.playSpeedPickup();

          if (limRes.caughtRatPoint) {
            soundManager.playRatCatch();
            awardInMatchGameplayCoins(25);
            if (currentSettings.vfx.eatParticles) {
              spawnEatBurst(
                particlePoolRef.current,
                limRes.caughtRatPoint.x,
                limRes.caughtRatPoint.y,
                16,
                Math.random,
                '#FFFFFF',
              );
            }
          }
          if (limRes.ateFoodPoints.length > 0) {
            soundManager.playEat();
            recordPlayerFoodEatenForRun(limRes.ateFoodPoints.length);
            awardInMatchGameplayCoins(5 * limRes.ateFoodPoints.length);
            soundManager.setScoreIntensity(nextLim.snake.score);
            eatEffectAgeRef.current = 0;
            if (currentSettings.vfx.eatParticles) {
              const forcedEffect =
                limitedConfigRef.current.effectId &&
                limitedConfigRef.current.effectId !== 'auto'
                  ? limitedConfigRef.current.effectId
                  : undefined;
              for (const pt of limRes.ateFoodPoints) {
                if (playerAbilities.tripleFruit) {
                  spawnTripleFruitBurst(
                    particlePoolRef.current,
                    pt.x,
                    pt.y,
                    18,
                    Math.random,
                    pt.foodKind,
                  );
                } else {
                  spawnEatBurst(
                    particlePoolRef.current,
                    pt.x,
                    pt.y,
                    12,
                    Math.random,
                    undefined,
                    pt.foodKind,
                    forcedEffect,
                  );
                }
              }
            }
          }

          const displayBucket =
            nextLim.remainingMs < 10_000
              ? Math.floor(nextLim.remainingMs / 100)
              : Math.ceil(nextLim.remainingMs / 1000);
          const stamp = limitedHudStampRef.current;
          if (
            limRes.hudChanged ||
            stamp.score !== nextLim.snake.score ||
            stamp.foodCollected !== nextLim.foodCollected ||
            stamp.displayBucket !== displayBucket
          ) {
            limitedHudStampRef.current = {
              score: nextLim.snake.score,
              foodCollected: nextLim.foodCollected,
              foodGoal: nextLim.foodGoal,
              displayBucket,
            };
            setScore(nextLim.snake.score);
            setLimitedHud({
              score: nextLim.snake.score,
              foodCollected: nextLim.foodCollected,
              foodGoal: nextLim.foodGoal,
              remainingMs: nextLim.remainingMs,
            });
          }

          if (nextLim.status === 'won' || nextLim.status === 'timeout') {
            soundManager.fadeOutMusic();
            if (nextLim.status === 'won') soundManager.playVictory();
            else soundManager.playGameOver();
            syncPowerUpHud(null);
            syncAbilityHud(null, null);
            setRunSummary({
              mode: 'limited',
              score: nextLim.snake.score,
              bestScore: highScoreRef.current,
              isNewRecord: false,
              length: nextLim.snake.segments.length,
              skinId: effectiveSkinId,
              outcome: nextLim.status === 'won' ? 'won' : 'lost',
              foodCollected: nextLim.foodCollected,
              foodGoal: nextLim.foodGoal,
              elapsedMs: nextLim.elapsedMs,
              timeLimitMs: nextLim.timeLimitMs,
              timeoutLost: nextLim.status === 'timeout',
            });
            gameOverSelectedRef.current = 0;
            setGameOverSelectedIndex(0);
            gameStateRef.current = 'gameover';
            syncCursorVisibility();
            setGameState('gameover');
          } else if (nextLim.status === 'died') {
            soundManager.playCollision();
            soundManager.fadeOutMusic();
            syncPowerUpHud(null);
            syncAbilityHud(null, null);
            deathAgeRef.current = 0;
            pendingOutcomeRef.current = 'lost';
            pendingNextStateRef.current = 'gameover';
            const head = nextLim.snake.segments[0];
            if (currentSettings.vfx.collisionImpact && head) {
              spawnEatBurst(
                particlePoolRef.current,
                head.x,
                head.y,
                16,
                Math.random,
                activeSkin.accentColor,
              );
            }
            setRunSummary({
              mode: 'limited',
              score: nextLim.snake.score,
              bestScore: highScoreRef.current,
              isNewRecord: false,
              length: nextLim.snake.segments.length,
              skinId: effectiveSkinId,
              outcome: 'lost',
              foodCollected: nextLim.foodCollected,
              foodGoal: nextLim.foodGoal,
              elapsedMs: nextLim.elapsedMs,
              timeLimitMs: nextLim.timeLimitMs,
              timeoutLost: false,
              arenaSnapshot: {
                cols: nextLim.snake.cols,
                rows: nextLim.snake.rows,
                snakes: [
                  {
                    segments: nextLim.snake.segments.map((pt) => ({ ...pt })),
                    direction: nextLim.snake.direction,
                    skinId: effectiveSkinId,
                    alive: false,
                    isPlayer: true,
                  },
                ],
                foods: (nextLim.snake.foods ?? []).map((f) => ({
                  x: f.x,
                  y: f.y,
                  foodKind: f.foodKind,
                  color: NATURAL_FOOD_COLOR,
                  highlightColor: NATURAL_FOOD_HIGHLIGHT,
                })),
                powerUps: (nextLim.snake.powerUps ?? []).map((p) => ({
                  kind: p.kind,
                  x: p.x,
                  y: p.y,
                })),
                rat: nextLim.snake.rat
                  ? {
                      x: nextLim.snake.rat.x,
                      y: nextLim.snake.rat.y,
                      direction: nextLim.snake.rat.direction,
                    }
                  : null,
              },
            });
            gameOverSelectedRef.current = 0;
            setGameOverSelectedIndex(0);
            gameStateRef.current = 'dying';
            setGameState('dying');
          } else {
            const limSnake = nextLim.snake;
            const remainingCollectibles = stepAndCollectWorldRewardsForMode({
              cols: limSnake.cols,
              rows: limSnake.rows,
              items: limSnake.worldCollectibles,
              occupiedPoints: [
                ...limSnake.segments,
                ...(limSnake.foods ?? [limSnake.food]),
              ],
              playerHead: limSnake.segments[0] ?? null,
              dtMs,
              magnetActive:
                Boolean(playerAbilities.infiniteMagnet) ||
                (limSnake.magnetRemainingMs ?? 0) > 0,
              toroidal: true,
              spawnParticles: currentSettings.vfx.eatParticles,
            });
            if (remainingCollectibles !== limSnake.worldCollectibles) {
              nextLim = {
                ...nextLim,
                snake: {
                  ...limSnake,
                  worldCollectibles: remainingCollectibles,
                },
              };
              limitedMatchRef.current = nextLim;
            }
            syncPowerUpHud(nextLim.snake);
            syncAbilityHud(playerAbilities, nextLim.snake);
          }

          const latestLimInterval = getEffectiveIntervalMs(
            getTickIntervalMs(nextLim.snake.score, effectiveSpeedPreset),
            nextLim.snake,
          );
          tickProgress = Math.min(1, nextLim.tickAccumulatorMs / latestLimInterval);
        } else if (state === 'paused' && lim) {
          const intervalMs = getEffectiveIntervalMs(
            getTickIntervalMs(lim.snake.score, effectiveSpeedPreset),
            lim.snake,
          );
          tickProgress = Math.min(1, lim.tickAccumulatorMs / intervalMs);
          syncPowerUpHud(lim.snake);
          syncAbilityHud(playerAbilities, lim.snake);
        }
      } else if (mode === 'openworld') {
        const ow = openWorldMatchRef.current;
        if (
          state === 'playing' &&
          !isRewardRevealBlocking &&
          ow &&
          ow.status === 'playing'
        ) {
          stepParticlePool(particlePoolRef.current, dtSec);
          const owRes = stepOpenWorldMatch(
            ow,
            dtMs,
            effectiveSpeedPreset,
            Math.random,
            playerAbilities,
          );
          let nextOw = owRes.state;
          openWorldMatchRef.current = nextOw;

          let owPlayerEatCount = 0;
          for (const ev of owRes.eatEvents) {
            if (ev.isPlayer) {
              owPlayerEatCount += 1;
              soundManager.playEat();
              soundManager.setScoreIntensity(nextOw.snakes[0]?.score ?? 0);
              if (currentSettings.vfx.eatParticles) {
                const forcedEffect =
                  openWorldConfigRef.current.effectId &&
                  openWorldConfigRef.current.effectId !== 'auto'
                    ? openWorldConfigRef.current.effectId
                    : undefined;
                spawnEatBurst(
                  particlePoolRef.current,
                  ev.x,
                  ev.y,
                  10,
                  Math.random,
                  undefined,
                  ev.foodKind,
                  forcedEffect,
                );
              }
            }
          }
          if (owPlayerEatCount > 0) {
            recordPlayerFoodEatenForRun(owPlayerEatCount);
            awardInMatchGameplayCoins(5 * owPlayerEatCount);
          }
          for (const pev of owRes.powerUpEvents) {
            if (pev.isPlayer) {
              if (pev.kind === 'magnet') soundManager.playMagnetPickup();
              else if (pev.kind === 'speed') soundManager.playSpeedPickup();
              else soundManager.playShieldPickup();
            }
          }
          if (owRes.ratSpawnedMilestone !== null) {
            soundManager.playRatSpawn();
          }
          if (owRes.ratCaughtEvent) {
            if (owRes.ratCaughtEvent.isPlayer) {
              soundManager.playRatCatch();
              awardInMatchGameplayCoins(25);
            }
            if (currentSettings.vfx.eatParticles) {
              spawnEatBurst(
                particlePoolRef.current,
                owRes.ratCaughtEvent.x,
                owRes.ratCaughtEvent.y,
                16,
                Math.random,
                '#FFFFFF',
              );
            }
          }

          if (
            owRes.hudChanged ||
            nextOw.status !== 'playing' ||
            now - lastOpenWorldHudSyncRef.current >= 250
          ) {
            lastOpenWorldHudSyncRef.current = now;
            setScore(nextOw.snakes[0]?.score ?? 0);
            setOpenWorldHud(buildOpenWorldHudSnapshot(nextOw));
          }

          if (nextOw.status === 'player_won') {
            const prevAchievements = saveDataRef.current.achievements;
            const rewardRes = awardOpenWorldVictory(
              saveDataRef.current,
              nextOw.matchId,
              Date.now(),
            );
            if (rewardRes.ok) {
              commitSaveData(() => rewardRes.save);
              const newlyUnlocked = (
                Object.keys(rewardRes.save.achievements) as AchievementId[]
              ).filter(
                (id) =>
                  rewardRes.save.achievements[id]?.unlocked &&
                  !prevAchievements[id]?.unlocked,
              );
              if (newlyUnlocked.length > 0) {
                showUnlockedAchievementToasts(newlyUnlocked);
              }
            }
            soundManager.fadeOutMusic();
            soundManager.playVictory();
            syncPowerUpHud(null);
            syncAbilityHud(null, null);
            const p = nextOw.snakes[0];
            setRunSummary({
              mode: 'openworld',
              score: p?.score ?? 0,
              bestScore: highScoreRef.current,
              isNewRecord: false,
              length: p?.segments.length ?? 0,
              skinId: effectiveSkinId,
              outcome: 'won',
              botsEliminated: nextOw.botsEliminated,
              totalBots: nextOw.botCount,
              elapsedMs: nextOw.elapsedMs,
              coinsAwarded: rewardRes.amountAwarded || OPEN_WORLD_VICTORY_COINS,
            });
            gameStateRef.current = 'gameover';
            syncCursorVisibility();
            setGameState('gameover');
          } else if (nextOw.status === 'player_lost') {
            soundManager.playCollision();
            soundManager.fadeOutMusic();
            syncPowerUpHud(null);
            syncAbilityHud(null, null);
            deathAgeRef.current = 0;
            pendingOutcomeRef.current = 'lost';
            pendingNextStateRef.current = 'gameover';
            const p = nextOw.snakes[0];
            const pHead = p?.segments[0];
            const playerElim = owRes.eliminations.find(
              (ev) => ev.victimId === 'player',
            );
            const owDeathReason: RunSummary['deathReason'] = playerElim
              ? playerElim.hitBoundary
                ? 'boundary'
                : playerElim.isSelfCollision
                  ? 'self'
                  : 'collision'
              : 'collision';
            if (currentSettings.vfx.collisionImpact && pHead) {
              spawnEatBurst(
                particlePoolRef.current,
                pHead.x,
                pHead.y,
                18,
                Math.random,
                activeSkin.accentColor,
              );
            }
            const viewSpan = 16;
            const originX = pHead
              ? Math.max(0, Math.min(nextOw.cols - viewSpan * 2, pHead.x - viewSpan))
              : 0;
            const originY = pHead
              ? Math.max(0, Math.min(nextOw.rows - viewSpan * 2, pHead.y - viewSpan))
              : 0;
            const snapshotSnakes = nextOw.snakes
              .filter((s) => {
                if (!s.isBot) return true;
                if (!s.alive) return false;
                return s.segments.some(
                  (pt) =>
                    pt.x >= originX &&
                    pt.x < originX + viewSpan * 2 &&
                    pt.y >= originY &&
                    pt.y < originY + viewSpan * 2,
                );
              })
              .slice(0, 6)
              .map((s) => ({
                segments: s.segments.map((pt) => ({
                  x: pt.x - originX,
                  y: pt.y - originY,
                })),
                direction: s.direction,
                skinId: s.isBot ? s.skinId : effectiveSkinId,
                alive: s.alive,
                isPlayer: !s.isBot,
              }));
            setRunSummary({
              mode: 'openworld',
              score: p?.score ?? 0,
              bestScore: highScoreRef.current,
              isNewRecord: false,
              length: p?.segments.length ?? 0,
              skinId: effectiveSkinId,
              outcome: 'lost',
              botsEliminated: nextOw.botsEliminated,
              totalBots: nextOw.botCount,
              elapsedMs: nextOw.elapsedMs,
              deathReason: owDeathReason,
              killerName: playerElim?.killerName ?? null,
              arenaSnapshot: {
                cols: viewSpan * 2,
                rows: viewSpan * 2,
                snakes: snapshotSnakes,
                foods: nextOw.foods
                  .filter(
                    (f) =>
                      f.x >= originX &&
                      f.x < originX + viewSpan * 2 &&
                      f.y >= originY &&
                      f.y < originY + viewSpan * 2,
                  )
                  .slice(0, 24)
                  .map((f) => ({
                    x: f.x - originX,
                    y: f.y - originY,
                    foodKind: f.foodKind,
                    color: NATURAL_FOOD_COLOR,
                    highlightColor: NATURAL_FOOD_HIGHLIGHT,
                  })),
              },
            });
            gameOverSelectedRef.current = 0;
            setGameOverSelectedIndex(0);
            gameStateRef.current = 'dying';
            setGameState('dying');
          } else {
            const owPlayer = nextOw.snakes[0];
            if (owPlayer?.alive) {
              const remainingCollectibles = stepAndCollectWorldRewardsForMode({
                cols: nextOw.cols,
                rows: nextOw.rows,
                items: nextOw.worldCollectibles,
                occupiedPoints: nextOw.snakes
                  .filter((s) => s.alive)
                  .flatMap((s) => s.segments),
                playerHead: owPlayer.segments[0] ?? null,
                dtMs,
                magnetActive:
                  Boolean(playerAbilities.infiniteMagnet) ||
                  (owPlayer.magnetRemainingMs ?? 0) > 0,
                toroidal: false,
                spawnParticles: currentSettings.vfx.eatParticles,
              });
              if (remainingCollectibles !== nextOw.worldCollectibles) {
                nextOw = {
                  ...nextOw,
                  worldCollectibles: remainingCollectibles,
                };
                openWorldMatchRef.current = nextOw;
              }
            }
            syncPowerUpHud(nextOw.snakes[0]);
            syncAbilityHud(playerAbilities, nextOw.snakes[0]);
          }
        } else if (state === 'paused' && ow) {
          syncPowerUpHud(ow.snakes[0]);
          syncAbilityHud(playerAbilities, ow.snakes[0]);
        }
      } else if (mode === '3d') {
        const s3d = snake3dStateRef.current;
        if (
          state === 'playing' &&
          !isRewardRevealBlocking &&
          s3d &&
          s3d.status === 'playing'
        ) {
          const s3Res = stepSnake3DState(s3d, dtMs, Math.random);
          let next3d = s3Res.state;
          if (s3Res.playerAte.length > 0) {
            soundManager.playEat();
            recordPlayerFoodEatenForRun(s3Res.playerAte.length);
            awardInMatchGameplayCoins(5 * s3Res.playerAte.length);
          }
          if (s3Res.playerPickedPowerUp) {
            if (s3Res.playerPickedPowerUp === 'magnet') {
              soundManager.playMagnetPickup();
            } else if (s3Res.playerPickedPowerUp === 'speed') {
              soundManager.playSpeedPickup();
            } else {
              soundManager.playShieldPickup();
            }
          }
          if (s3Res.playerKilledBot) {
            soundManager.playVictory();
            awardInMatchGameplayCoins(10);
          }
          if (s3Res.playerDied) {
            soundManager.playCollision();
          }

          if (
            next3d.status === 'playing' &&
            next3d.introPhase === 'active' &&
            next3d.snakes[0]?.alive
          ) {
            const p3d = next3d.snakes[0];
            const remainingCollectibles = stepAndCollectWorldRewardsForMode({
              cols: next3d.gridSize,
              rows: next3d.gridSize,
              items: next3d.worldCollectibles,
              occupiedPoints: [
                ...next3d.snakes
                  .filter((s) => s.alive)
                  .flatMap((s) => s.segments),
                ...next3d.fruits.map((f) => ({ x: f.x, y: f.z })),
              ],
              playerHead: p3d.segments[0] ?? null,
              dtMs,
              magnetActive: p3d.magnetMs > 0,
              toroidal: false,
              spawnParticles: false,
            });
            if (remainingCollectibles !== next3d.worldCollectibles) {
              next3d = {
                ...next3d,
                worldCollectibles: remainingCollectibles,
              };
            }
          }

          snake3dStateRef.current = next3d;
          if (
            s3Res.hudChanged ||
            next3d.status === 'gameover' ||
            now - lastSnake3dHudSyncRef.current >= 120
          ) {
            lastSnake3dHudSyncRef.current = now;
            setSnake3dHud(next3d);
          }
          if (next3d.status === 'gameover') {
            soundManager.fadeOutMusic();
            deathAgeRef.current = 0;
            pendingOutcomeRef.current = 'lost';
            pendingNextStateRef.current = 'gameover';
            const p = next3d.snakes[0];
            const pHead = p?.segments[0];
            const viewSpan = 16;
            const originX = pHead
              ? Math.max(0, Math.min(next3d.gridSize - viewSpan * 2, pHead.x - viewSpan))
              : 0;
            const originY = pHead
              ? Math.max(0, Math.min(next3d.gridSize - viewSpan * 2, pHead.y - viewSpan))
              : 0;
            const snapshotSnakes = next3d.snakes
              .filter((s) => {
                if (!s.isBot) return true;
                if (!s.alive) return false;
                return s.segments.some(
                  (pt) =>
                    pt.x >= originX &&
                    pt.x < originX + viewSpan * 2 &&
                    pt.y >= originY &&
                    pt.y < originY + viewSpan * 2,
                );
              })
              .slice(0, 6)
              .map((s) => ({
                segments: s.segments.map((pt) => ({
                  x: pt.x - originX,
                  y: pt.y - originY,
                })),
                direction: s.direction,
                skinId: s.skinId ?? effectiveSkinId,
                alive: s.alive,
                isPlayer: !s.isBot,
              }));
            const standings = [...next3d.snakes]
              .sort((a, b) => {
                if (a.alive !== b.alive) return a.alive ? -1 : 1;
                return b.score - a.score;
              })
              .map((entry) => ({
                id: entry.id,
                name: entry.name,
                color: entry.color,
                skinId: entry.skinId ?? effectiveSkinId,
                score: entry.score,
                alive: entry.alive,
                isBot: entry.isBot,
              }));
            setRunSummary({
              mode: '3d',
              score: p?.score ?? 0,
              bestScore: highScoreRef.current,
              isNewRecord: false,
              length: p?.segments.length ?? 0,
              skinId: effectiveSkinId,
              outcome: 'lost',
              kills: next3d.kills,
              elapsedMs: next3d.elapsedMs,
              deathReason: next3d.deathReason ?? null,
              killerName: next3d.killerName ?? null,
              standings,
              arenaSnapshot: {
                cols: viewSpan * 2,
                rows: viewSpan * 2,
                snakes: snapshotSnakes,
                foods: next3d.fruits
                  .filter(
                    (f) =>
                      f.x >= originX &&
                      f.x < originX + viewSpan * 2 &&
                      f.z >= originY &&
                      f.z < originY + viewSpan * 2,
                  )
                  .slice(0, 24)
                  .map((f) => ({
                    x: f.x - originX,
                    y: f.z - originY,
                    color: NATURAL_FOOD_COLOR,
                    highlightColor: NATURAL_FOOD_HIGHLIGHT,
                  })),
              },
            });
            gameOverSelectedRef.current = 0;
            setGameOverSelectedIndex(0);
            gameStateRef.current = 'dying';
            setGameState('dying');
          }
        }
      } else if (mode === 'p2p') {
        if (state === 'playing' || state === 'paused' || state === 'gameover') {
          stepParticlePool(particlePoolRef.current, dtSec);
        }
        // Rendering NEVER triggers simulation ticks or network broadcasts:
        // Host reads authoritative p2pHostGameRef interpolated across 40ms sim ticks;
        // Guest reads buffered P2PInterpolator timeline cleanly.
        if (p2pRoleRef.current === 'host' && p2pHostGameRef.current) {
          const hostGame = p2pHostGameRef.current;
          if (hostGame.status === 'ended') {
            tickProgress = 1;
            botTickProgress = 1;
          } else {
            const subTickElapsed = Math.max(
              0,
              Math.min(P2P_FIXED_SIM_TICK_MS, now - p2pLastSimTickAtRef.current),
            );
            const interval = Math.max(40, hostGame.tickIntervalMs);
            const p = Math.min(
              1,
              Math.max(0, (hostGame.tickAccumulatorMs + subTickElapsed) / interval),
            );
            tickProgress = p;
            botTickProgress = p;
          }
        }
      } else {
        // Bot Match & Level Mode
        const match = botMatchRef.current;
        const botBaseIntervalMs = getTickIntervalMs(0, effectiveSpeedPreset);

        if (
          state === 'playing' &&
          !isRewardRevealBlocking &&
          match &&
          match.status === 'playing'
        ) {
          const prevAliveMap = new Map(match.snakes.map((s) => [s.id, s.alive]));
          const playerScore = match.snakes[0]?.score ?? 0;
          const playerIntervalMs = getTickIntervalMs(
            playerScore,
            effectiveSpeedPreset,
          );
          stepParticlePool(particlePoolRef.current, dtSec);

          const result = advanceBotMatch(
            match,
            dtMs,
            playerIntervalMs,
            botBaseIntervalMs,
            Math.random,
            playerAbilities,
          );
          let nextMatch = result.state;
          botMatchRef.current = nextMatch;

          if (result.eternalShieldTriggered) {
            soundManager.playShieldPickup();
            const pHead = nextMatch.snakes[0]?.segments[0];
            if (currentSettings.vfx.eatParticles && pHead) {
              spawnEatBurst(
                particlePoolRef.current,
                pHead.x,
                pHead.y,
                18,
                Math.random,
                '#38BDF8',
              );
            }
          }

          let botsPlayerDirectEatCount = 0;
          for (const ev of result.eatEvents) {
            if (ev.isPlayer) {
              botsPlayerDirectEatCount += 1;
              soundManager.playEat();
              soundManager.setScoreIntensity(ev.playerScore);
              setScore(ev.playerScore);
            }
            if (currentSettings.vfx.eatParticles) {
              const burstCount = Math.max(
                5,
                Math.round(14 * (0.4 + currentSettings.vfx.intensity * 0.6)),
              );
              if (ev.isPlayer && playerAbilities.tripleFruit) {
                spawnTripleFruitBurst(
                  particlePoolRef.current,
                  ev.x,
                  ev.y,
                  burstCount + 8,
                  Math.random,
                  ev.foodKind,
                );
              } else {
                spawnEatBurst(
                  particlePoolRef.current,
                  ev.x,
                  ev.y,
                  burstCount,
                  Math.random,
                  undefined,
                  ev.foodKind,
                  currentSettings.vfx.eatParticleStyle &&
                    currentSettings.vfx.eatParticleStyle !== 'auto'
                    ? currentSettings.vfx.eatParticleStyle
                    : undefined,
                );
              }
            }
          }

          for (const pev of result.powerUpEvents) {
            if (pev.isPlayer) {
              if (pev.kind === 'magnet') soundManager.playMagnetPickup();
              else if (pev.kind === 'speed') soundManager.playSpeedPickup();
              else soundManager.playShieldPickup();
            }
            if (currentSettings.vfx.eatParticles) {
              spawnEatBurst(
                particlePoolRef.current,
                pev.x,
                pev.y,
                14,
                Math.random,
                pev.kind === 'magnet'
                  ? '#FB7185'
                  : pev.kind === 'speed'
                    ? '#FACC15'
                    : '#38BDF8',
              );
            }
          }

          for (const rev of result.ratEvents) {
            if (rev.type === 'spawned') {
              soundManager.playRatSpawn();
            } else if (rev.type === 'caught') {
              if (rev.isPlayer) {
                soundManager.playRatCatch();
              }
              if (currentSettings.vfx.eatParticles) {
                spawnEatBurst(
                  particlePoolRef.current,
                  rev.x,
                  rev.y,
                  Math.max(
                    10,
                    Math.round(22 * (0.4 + currentSettings.vfx.intensity * 0.6)),
                  ),
                  Math.random,
                  '#FFFFFF',
                );
              }
            }
          }

          for (const s of nextMatch.snakes) {
            const wasAlive = prevAliveMap.get(s.id) ?? false;
            if (wasAlive && !s.alive && s.isBot) {
              deadBotFadeRef.current.set(s.id, 0);
              const bHead = s.segments[0];
              if (currentSettings.vfx.collisionImpact && bHead) {
                spawnEatBurst(
                  particlePoolRef.current,
                  bHead.x,
                  bHead.y,
                  Math.max(
                    6,
                    Math.round(18 * (0.4 + currentSettings.vfx.intensity * 0.6)),
                  ),
                  Math.random,
                  s.highlightColor,
                );
              }
              if (nextMatch.status === 'playing') {
                soundManager.playCollision();
              }
            }
          }

          if (result.hudChanged) {
            const latestPlayerScore = nextMatch.snakes[0]?.score ?? 0;
            if (latestPlayerScore !== playerScore) {
              soundManager.setScoreIntensity(latestPlayerScore);
              setScore(latestPlayerScore);
              if (
                latestPlayerScore - playerScore >= 2 ||
                (latestPlayerScore > 0 && latestPlayerScore % 5 === 0)
              ) {
                soundManager.playAchievement();
              }
            }
            setBotScores(toBotHudScores(nextMatch));
          }

          // Track live multiplayer achievement metrics cleanly (throttled to real events/milestones)
          const prevStats = matchLiveStatsRef.current;
          const playerFoodsDelta = result.eatEvents
            .filter((ev) => ev.isPlayer)
            .reduce((sum, ev) => sum + (ev.foodCountDelta ?? 1), 0);
          const playerRatsDelta = result.ratEvents.filter(
            (rev) => rev.type === 'caught' && rev.isPlayer,
          ).length;
          const playerKillVictimIds = result.eliminations
            .filter((ev) => ev.killerId === 'player' && ev.victimIsBot)
            .map((ev) => ev.victimId);
          const playerDeathEvent = result.eliminations.find(
            (ev) => ev.victimId === 'player',
          );
          const eliminatedByOpponentId =
            playerDeathEvent &&
            !playerDeathEvent.isSelfCollision &&
            !playerDeathEvent.isHeadToHead
              ? playerDeathEvent.killerId
              : null;

          matchRatsCaughtRef.current += playerRatsDelta;
          matchBotsEliminatedRef.current += playerKillVictimIds.length;
          if (botsPlayerDirectEatCount > 0) {
            recordPlayerFoodEatenForRun(botsPlayerDirectEatCount);
          }
          const matchGameplayCoinsDelta =
            playerFoodsDelta * 5 +
            playerRatsDelta * 25 +
            playerKillVictimIds.length * 10;
          if (matchGameplayCoinsDelta > 0) {
            awardInMatchGameplayCoins(matchGameplayCoinsDelta);
          }

          const nextSegs = Math.max(
            prevStats.maxSegments,
            nextMatch.snakes[0]?.segments.length ?? 0,
          );
          const nextScore = Math.max(
            prevStats.score,
            nextMatch.snakes[0]?.score ?? 0,
          );
          const nextFoods = prevStats.foodsEaten + playerFoodsDelta;
          const nextElims = prevStats.eliminations + playerKillVictimIds.length;
          const nextSurvivalMs = prevStats.survivalMs + dtMs;
          matchLiveStatsRef.current = {
            eliminations: nextElims,
            foodsEaten: nextFoods,
            maxSegments: nextSegs,
            survivalMs: nextSurvivalMs,
            score: nextScore,
          };

          const survivalSec = Math.floor(nextSurvivalMs / 1000);
          const crossedSurvivalMilestone =
            survivalSec !== matchLastLiveCheckSecRef.current &&
            (survivalSec === 300 ||
              survivalSec === 600 ||
              survivalSec === 900 ||
              survivalSec === 1200 ||
              survivalSec === 1500);
          if (survivalSec !== matchLastLiveCheckSecRef.current) {
            matchLastLiveCheckSecRef.current = survivalSec;
          }
          const crossedSegMilestone =
            (prevStats.maxSegments < 20 && nextSegs >= 20) ||
            (prevStats.maxSegments < 50 && nextSegs >= 50) ||
            (prevStats.maxSegments < 75 && nextSegs >= 75) ||
            (prevStats.maxSegments < 100 && nextSegs >= 100) ||
            (prevStats.maxSegments < 125 && nextSegs >= 125) ||
            (prevStats.maxSegments < 150 && nextSegs >= 150);
          const crossedScoreMilestone =
            (prevStats.score < 500 && nextScore >= 500) ||
            (prevStats.score < 1000 && nextScore >= 1000) ||
            (prevStats.score < 2500 && nextScore >= 2500) ||
            (prevStats.score < 5000 && nextScore >= 5000);

          const pendingProgress = pendingMatchProgressRef.current;
          pendingProgress.foodsDelta += playerFoodsDelta;
          pendingProgress.ratsCaughtDelta += playerRatsDelta;
          if (playerKillVictimIds.length > 0) {
            pendingProgress.killVictimIds.push(...playerKillVictimIds);
          }

          const shouldCheckLiveMilestones =
            playerRatsDelta > 0 ||
            playerKillVictimIds.length > 0 ||
            eliminatedByOpponentId !== null ||
            crossedSurvivalMilestone ||
            crossedSegMilestone ||
            crossedScoreMilestone ||
            ((pendingProgress.foodsDelta > 0 ||
              pendingProgress.ratsCaughtDelta > 0 ||
              pendingProgress.killVictimIds.length > 0) &&
              now - lastLiveFlushMsRef.current >= 5000);

          if (shouldCheckLiveMilestones) {
            const liveRes = applyLiveMatchProgress(saveDataRef.current, {
              foodsDelta: pendingProgress.foodsDelta,
              ratsCaughtDelta: pendingProgress.ratsCaughtDelta,
              playerEliminatedVictimIds: pendingProgress.killVictimIds,
              eliminatedPlayerByOpponentId: eliminatedByOpponentId,
              liveMatch: matchLiveStatsRef.current,
            });
            pendingMatchProgressRef.current = {
              foodsDelta: 0,
              ratsCaughtDelta: 0,
              killVictimIds: [],
            };
            saveDataRef.current = liveRes.save;
            if (liveRes.newlyUnlockedAchievements.length > 0) {
              showUnlockedAchievementToasts(liveRes.newlyUnlockedAchievements);
              commitSaveData(() => liveRes.save);
              lastLiveFlushMsRef.current = now;
            } else if (now - lastLiveFlushMsRef.current >= 5000) {
              commitSaveData(() => liveRes.save);
              lastLiveFlushMsRef.current = now;
            }
          }

          // Evaluate Level Mode objective progress & enforce objective completion
          if (mode === 'level' && levelCfg && activeLevelNumberRef.current !== null) {
            const anyBotAliveNow = nextMatch.snakes.slice(1).some((b) => b.alive);
            const objProg = evaluateLevelObjectiveProgress({
              levelNumber: activeLevelNumberRef.current,
              botCount: levelCfg.botCount,
              botsEliminated: nextMatch.snakes.slice(1).filter((b) => !b.alive).length,
              foodsEaten: nextMatch.normalFoodsCollected ?? nextFoods,
              score: nextMatch.snakes[0]?.score ?? 0,
              maxLength: nextSegs,
              elapsedMs: nextSurvivalMs,
              ratsCaught: matchRatsCaughtRef.current,
              allBotsEliminated: !anyBotAliveNow,
            });
            syncLevelObjectiveHud({
              title: objProg.objective.title,
              progressLabel: objProg.progressLabel,
              completed: objProg.completed,
            });
            if (
              objProg.completed &&
              nextMatch.status === 'playing' &&
              (nextMatch.snakes[0]?.alive ?? false)
            ) {
              nextMatch = {
                ...nextMatch,
                status: 'player_won',
              };
              botMatchRef.current = nextMatch;
            }
          }

          if (nextMatch.status !== 'playing') {
            const won = nextMatch.status === 'player_won';
            const playerFinalScore = nextMatch.snakes[0]?.score ?? 0;
            const currentLvlNum =
              mode === 'level' ? activeLevelNumberRef.current : null;

            syncPowerUpHud(null);
            syncAbilityHud(null, null);
            pendingOutcomeRef.current = won ? 'won' : 'lost';
            pendingNextStateRef.current =
              mode === 'level' && won ? 'levelvictory' : 'gameover';
            deathAgeRef.current = 0;
            soundManager.fadeOutMusic();

            if (won) {
              soundManager.playVictory();
            } else {
              soundManager.playCollision();
              const pHead = nextMatch.snakes[0]?.segments[0];
              if (currentSettings.vfx.collisionImpact && pHead) {
                spawnEatBurst(
                  particlePoolRef.current,
                  pHead.x,
                  pHead.y,
                  Math.max(
                    8,
                    Math.round(22 * (0.4 + currentSettings.vfx.intensity * 0.6)),
                  ),
                  Math.random,
                  activeSkin.accentColor,
                );
              }
            }

            // Flush any buffered live match stats right before recording final match outcome
            const remainingPending = pendingMatchProgressRef.current;
            if (
              remainingPending.foodsDelta > 0 ||
              remainingPending.ratsCaughtDelta > 0 ||
              remainingPending.killVictimIds.length > 0
            ) {
              const liveFlushRes = applyLiveMatchProgress(saveDataRef.current, {
                foodsDelta: remainingPending.foodsDelta,
                ratsCaughtDelta: remainingPending.ratsCaughtDelta,
                playerEliminatedVictimIds: remainingPending.killVictimIds,
                eliminatedPlayerByOpponentId: null,
                liveMatch: matchLiveStatsRef.current,
              });
              pendingMatchProgressRef.current = {
                foodsDelta: 0,
                ratsCaughtDelta: 0,
                killVictimIds: [],
              };
              saveDataRef.current = liveFlushRes.save;
              if (liveFlushRes.newlyUnlockedAchievements.length > 0) {
                showUnlockedAchievementToasts(
                  liveFlushRes.newlyUnlockedAchievements,
                );
              }
            }

            // Record eligible multiplayer / level outcome via centralized economy engine
            const outcomeResult = recordMatchOutcome(saveDataRef.current, {
              won,
              eligible: true,
              botCount: nextMatch.botCount,
              score: playerFinalScore,
              playerHadZeroCollisions: won && Boolean(nextMatch.snakes[0]?.alive),
              levelNumber: currentLvlNum ?? undefined,
              matchDurationMs: matchLiveStatsRef.current.survivalMs,
              liveMatch: { ...matchLiveStatsRef.current },
              botDifficulty: mode === 'level' ? levelCfg?.botDifficulty : 'easy',
              botSpeed: nextMatch.botSpeed,
              ratsCaughtDelta: 0,
            });
            commitSaveData(() => outcomeResult.save);
            if (outcomeResult.newlyUnlockedAchievements.length > 0) {
              showUnlockedAchievementToasts(
                outcomeResult.newlyUnlockedAchievements,
              );
            }

            const sortedStandings = [...nextMatch.snakes]
              .sort((a, b) => {
                if (a.alive !== b.alive) return a.alive ? -1 : 1;
                return b.score - a.score;
              })
              .map((s) => ({
                id: s.id,
                name: s.name,
                color: s.color,
                skinId: s.skinId,
                score: s.score,
                alive: s.alive,
                isBot: s.isBot,
              }));

            const levelBestScore =
              currentLvlNum !== null
                ? (outcomeResult.save.levels[currentLvlNum]?.bestScore ??
                  playerFinalScore)
                : outcomeResult.save.highScore;

            setRunSummary({
              mode,
              levelNumber: currentLvlNum ?? undefined,
              score: playerFinalScore,
              bestScore: levelBestScore,
              isNewRecord: false,
              length: nextMatch.snakes[0]?.segments.length ?? 0,
              skinId: activeSkin.id,
              outcome: won ? 'won' : 'lost',
              levelRewardResult: outcomeResult.levelRewardResult,
              arenaSnapshot: {
                cols: nextMatch.cols,
                rows: nextMatch.rows,
                snakes: nextMatch.snakes
                  .filter(
                    (s) =>
                      !s.isBot ||
                      s.alive ||
                      deadBotFadeRef.current.has(s.id),
                  )
                  .map((s) => ({
                    segments: s.segments.map((pt) => ({ ...pt })),
                    direction: s.direction,
                    skinId: s.skinId,
                    alive: s.alive,
                    isPlayer: !s.isBot,
                    shieldActive: (s.shieldRemainingMs ?? 0) > 0,
                    infiniteShieldActive:
                      !s.isBot && Boolean(playerAbilities.infiniteShield),
                    ratProtectionActive: (s.ratProtectionRemainingMs ?? 0) > 0,
                  })),
                foods: nextMatch.foods.map((f) => ({
                  x: f.x,
                  y: f.y,
                  foodKind: f.foodKind,
                  color: f.color,
                  highlightColor: f.highlightColor,
                })),
                powerUps: (nextMatch.powerUps ?? []).map((p) => ({
                  kind: p.kind,
                  x: p.x,
                  y: p.y,
                })),
                rat: nextMatch.rat
                  ? {
                      x: nextMatch.rat.x,
                      y: nextMatch.rat.y,
                      direction: nextMatch.rat.direction,
                    }
                  : null,
              },
              standings: sortedStandings,
            });
            gameOverSelectedRef.current = 0;
            levelVictoryFocusIndexRef.current = 0;
            setGameOverSelectedIndex(0);
            setLevelVictoryFocusIndex(0);
            gameStateRef.current = 'dying';
            setGameState('dying');
          } else {
            const pMatch = nextMatch.snakes[0];
            if (pMatch?.alive) {
              const remainingCollectibles = stepAndCollectWorldRewardsForMode({
                cols: nextMatch.cols,
                rows: nextMatch.rows,
                items: nextMatch.worldCollectibles,
                occupiedPoints: [
                  ...nextMatch.snakes
                    .filter((s) => s.alive)
                    .flatMap((s) => s.segments),
                  ...nextMatch.foods,
                ],
                playerHead: pMatch.segments[0] ?? null,
                dtMs,
                magnetActive:
                  Boolean(playerAbilities.infiniteMagnet) ||
                  (pMatch.magnetRemainingMs ?? 0) > 0,
                toroidal: true,
                spawnParticles: currentSettings.vfx.eatParticles,
              });
              if (remainingCollectibles !== nextMatch.worldCollectibles) {
                nextMatch = {
                  ...nextMatch,
                  worldCollectibles: remainingCollectibles,
                };
                botMatchRef.current = nextMatch;
              }
            }
            syncPowerUpHud(nextMatch.snakes[0]);
            syncAbilityHud(playerAbilities, nextMatch.snakes[0]);
          }

          const latestPlayerInterval = getEffectiveIntervalMs(
            getTickIntervalMs(
              nextMatch.snakes[0]?.score ?? 0,
              effectiveSpeedPreset,
            ),
            nextMatch.snakes[0],
          );
          const aliveBot = nextMatch.snakes.slice(1).find((b) => b.alive);
          const latestBotInterval = getEffectiveIntervalMs(
            getBotTickIntervalMs(botBaseIntervalMs, nextMatch.botSpeed),
            aliveBot,
          );
          const playerAcc = nextMatch.snakes[0]?.moveAccumulatorMs ?? 0;
          const botAcc = aliveBot?.moveAccumulatorMs ?? 0;
          tickProgress = Math.min(1, playerAcc / latestPlayerInterval);
          botTickProgress = Math.min(1, botAcc / latestBotInterval);
        } else if (state === 'paused' && match) {
          const playerIntervalMs = getEffectiveIntervalMs(
            getTickIntervalMs(
              match.snakes[0]?.score ?? 0,
              effectiveSpeedPreset,
            ),
            match.snakes[0],
          );
          const aliveBot = match.snakes.slice(1).find((b) => b.alive);
          const botIntervalMs = getEffectiveIntervalMs(
            getBotTickIntervalMs(botBaseIntervalMs, match.botSpeed),
            aliveBot,
          );
          const playerAcc = match.snakes[0]?.moveAccumulatorMs ?? 0;
          const botAcc = aliveBot?.moveAccumulatorMs ?? 0;
          tickProgress = Math.min(1, playerAcc / playerIntervalMs);
          botTickProgress = Math.min(1, botAcc / botIntervalMs);
          syncPowerUpHud(match.snakes[0]);
          syncAbilityHud(playerAbilities, match.snakes[0]);
        }
      }

      // 3. Render Canvas (skip 2D canvas draws while 3D WebGL arena is live)
      const is3dLive =
        mode === '3d' &&
        (state === 'playing' ||
          state === 'paused' ||
          state === 'dying' ||
          state === 'gameover');

      if (is3dLive) {
        if (state === 'playing' || state === 'dying') {
          rafId = requestAnimationFrame(frame);
        }
        return;
      }

      const activeBackgroundId =
        state === 'customizations' &&
        customizationCategoryRef.current === 'backgrounds'
          ? (BACKGROUND_THEMES[bgCarouselIndexRef.current]?.id ??
            currentSettings.selectedBackgroundId)
          : state === 'shop' && shopSectionRef.current === 'backgrounds'
            ? ((shopPreviewItemIdRef.current as BackgroundThemeId | null) ??
              currentSettings.selectedBackgroundId)
            : levelCfg
              ? levelCfg.backgroundId
              : mode === 'limited'
                ? limitedConfigRef.current.backgroundId
                : mode === 'openworld'
                  ? openWorldConfigRef.current.backgroundId
                  : currentSettings.selectedBackgroundId;

      const isFrozenOverlay =
        mode !== 'p2p' &&
        (state === 'paused' ||
          state === 'gameover' ||
          state === 'levelvictory') &&
        bgOpacityRef.current <= 0.01 &&
        !ANIMATED_BACKGROUND_IDS.has(activeBackgroundId);
      const frozenKey = isFrozenOverlay
        ? `${state}:${mode}:${width}x${height}:${effectiveSkinId}:${activeBackgroundId}:${snakeStateRef.current?.score ?? botMatchRef.current?.snakes[0]?.score ?? limitedMatchRef.current?.snake.score ?? openWorldMatchRef.current?.snakes[0]?.score ?? 0}`
        : '';

      const isModalOverlayState =
        state === 'playzone' ||
        state === 'limitedtime_setup' ||
        state === 'openworld_setup' ||
        state === 'snake3d_setup' ||
        state === 'wallet' ||
        state === 'levels' ||
        state === 'levelconfig' ||
        state === 'rewards' ||
        (state === 'shop' && !shopLiveBgPeekRef.current) ||
        state === 'profile' ||
        state === 'settings' ||
        state === 'botsetup' ||
        state === 'room' ||
        state === 'skins' ||
        state === 'multiplayer' ||
        (state === 'customizations' && !liveBgPeekRef.current);

      const modalRedrawKey = `${state}:${width}x${height}:${activeBackgroundId}`;
      const shouldSkipModalRepaint =
        isModalOverlayState &&
        lastFrozenDrawKeyRef.current === modalRedrawKey &&
        now - lastModalCanvasDrawMs < 120;

      if (isFrozenOverlay && lastFrozenDrawKeyRef.current === frozenKey) {
        return;
      }
      if (shouldSkipModalRepaint) {
        scheduleModalNext();
        return;
      }
      lastFrozenDrawKeyRef.current = isModalOverlayState ? modalRedrawKey : frozenKey;
      if (isModalOverlayState) {
        lastModalCanvasDrawMs = now;
      }

      if (mode !== 'openworld' || (state !== 'playing' && state !== 'dying')) {
        lastOpenWorldPaintMs = 0;
      } else if (
        isSoftwareRenderer &&
        lastOpenWorldPaintMs > 0 &&
        now - lastOpenWorldPaintMs < 180
      ) {
        rafId = requestAnimationFrame(frame);
        return;
      }
      if (mode === 'openworld' && (state === 'playing' || state === 'dying')) {
        lastOpenWorldPaintMs = now;
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = canvas.width / width;
          ctx.save();
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const isGameActive =
            state === 'playing' ||
            state === 'paused' ||
            state === 'dying' ||
            state === 'gameover' ||
            state === 'levelvictory';

          if (mode === 'openworld' && isGameActive && openWorldMatchRef.current) {
            drawOpenWorldArena(
              ctx,
              openWorldMatchRef.current,
              openWorldCamRef.current,
              width,
              height,
              state === 'playing' ? dtSec : 0,
              now / 1000,
              effectiveSpeedPreset,
              particlePoolRef.current,
              deathAgeRef.current,
              currentSettings.vfx,
              Boolean(playerAbilities.eternalShield),
              Boolean(playerAbilities.infiniteShield),
              Boolean(playerAbilities.infiniteMagnet),
              activeBackgroundId,
            );
            const mmCanvas = openWorldMinimapCanvasRef.current;
            if (mmCanvas) {
              const owState = openWorldMatchRef.current;
              const mmCssSize = 140;
              const mmDpr = Math.min(window.devicePixelRatio || 1, 2);
              const targetPx = Math.round(mmCssSize * mmDpr);
              if (mmCanvas.width !== targetPx || mmCanvas.height !== targetPx) {
                mmCanvas.width = targetPx;
                mmCanvas.height = targetPx;
              }
              const mmCtx = mmCanvas.getContext('2d');
              if (mmCtx) {
                const baseMs =
                  effectiveSpeedPreset === 'relaxed'
                    ? 155
                    : effectiveSpeedPreset === 'fast'
                      ? 102
                      : 125;
                const radarActors: RadarMinimapActor[] = [];
                for (let i = 0; i < owState.snakes.length; i++) {
                  const s = owState.snakes[i];
                  const head = s.segments[0];
                  if (!head) continue;
                  const intervalMs = getEffectiveIntervalMs(baseMs, s);
                  const pt =
                    currentSettings.vfx.smoothMovement && s.alive
                      ? Math.max(0, Math.min(1, s.moveAccumulatorMs / Math.max(1, intervalMs)))
                      : 1;
                  const prevHead = s.prevSegments[0] ?? head;
                  radarActors.push({
                    id: s.id,
                    x: prevHead.x + (head.x - prevHead.x) * pt,
                    y: prevHead.y + (head.y - prevHead.y) * pt,
                    color: s.color,
                    isPlayer: !s.isBot,
                    alive: s.alive,
                  });
                }
                mmCtx.save();
                mmCtx.setTransform(mmDpr, 0, 0, mmDpr, 0, 0);
                drawCircularRadarMinimap(
                  mmCtx,
                  mmCssSize,
                  mmDpr,
                  owState.cols,
                  owState.rows,
                  radarActors,
                );
                mmCtx.restore();
              }
            }
          } else {
            drawBackgroundTheme(
              ctx,
              width,
              height,
              gridRef.current,
              isGameActive,
              activeBackgroundId,
              now / 1000,
            );

            if (bgOpacityRef.current > 0.01) {
              drawBackgroundSnakes(
                ctx,
                bgSnakesRef.current,
                width,
                height,
                bgOpacityRef.current,
                activeBackgroundId === 'shadow-veil',
              );
            }

            if (isGameActive) {
              if (mode === 'single' && snakeStateRef.current) {
                drawPlayableGame(
                  ctx,
                  snakeStateRef.current,
                  gridRef.current,
                  tickProgress,
                  now / 1000,
                  eatEffectAgeRef.current,
                  particlePoolRef.current,
                  activeSkin,
                  deathAgeRef.current,
                  currentSettings.vfx,
                  Boolean(playerAbilities.eternalShield),
                  Boolean(playerAbilities.infiniteShield),
                  Boolean(playerAbilities.infiniteMagnet),
                  activeBackgroundId,
                );
              } else if (mode === 'limited' && limitedMatchRef.current) {
                drawPlayableGame(
                  ctx,
                  limitedMatchRef.current.snake,
                  gridRef.current,
                  tickProgress,
                  now / 1000,
                  eatEffectAgeRef.current,
                  particlePoolRef.current,
                  activeSkin,
                  deathAgeRef.current,
                  currentSettings.vfx,
                  Boolean(playerAbilities.eternalShield),
                  Boolean(playerAbilities.infiniteShield),
                  Boolean(playerAbilities.infiniteMagnet),
                  activeBackgroundId,
                );
              } else if (mode === 'p2p') {
                let p2pRenderState: BotMatchState | null = null;
                let p2pDrawProgress = tickProgress;

                if (
                  p2pRoleRef.current === 'host' &&
                  p2pHostGameRef.current
                ) {
                  const hg = p2pHostGameRef.current;
                  const localId =
                    p2pLocalPlayerIdRef.current ?? hg.snakes[0]?.id ?? '';
                  if (
                    !p2pHostRenderBufRef.current ||
                    p2pHostRenderSeqRef.current !== hg.seq ||
                    hg.foods.some((f) => f.pulledBySnakeId !== null)
                  ) {
                    const hostSnap = toP2PGameSnapshot(hg, hg.lastEvents);
                    p2pHostRenderBufRef.current = syncP2PRenderBuffer(
                      p2pHostRenderBufRef.current,
                      hostSnap,
                      localId,
                    );
                    p2pHostRenderSeqRef.current = hg.seq;
                  }
                  p2pRenderState = p2pHostRenderBufRef.current;
                } else {
                  const localId =
                    p2pLocalPlayerIdRef.current ??
                    p2pLatestSnapshotRef.current?.snakes[0]?.id ??
                    '';
                  const interpSample = p2pInterpolatorRef.current.sample(
                    now,
                    localId,
                  );
                  if (interpSample) {
                    p2pRenderState = interpSample.renderState;
                    p2pDrawProgress = interpSample.tickProgress;
                  } else if (p2pLatestSnapshotRef.current) {
                    p2pHostRenderBufRef.current = syncP2PRenderBuffer(
                      p2pHostRenderBufRef.current,
                      p2pLatestSnapshotRef.current,
                      localId,
                    );
                    p2pRenderState = p2pHostRenderBufRef.current;
                  }
                }

                if (p2pRenderState) {
                  drawBotMatch(
                    ctx,
                    p2pRenderState,
                    gridRef.current,
                    p2pDrawProgress,
                    now / 1000,
                    particlePoolRef.current,
                    p2pDrawProgress,
                    null,
                    deadBotFadeRef.current,
                    currentSettings.vfx,
                    false,
                    false,
                    false,
                    activeBackgroundId,
                  );
                }
              } else if (
                (mode === 'bots' || mode === 'level') &&
                botMatchRef.current
              ) {
                drawBotMatch(
                  ctx,
                  botMatchRef.current,
                  gridRef.current,
                  tickProgress,
                  now / 1000,
                  particlePoolRef.current,
                  botTickProgress,
                  deathAgeRef.current,
                  deadBotFadeRef.current,
                  currentSettings.vfx,
                  Boolean(playerAbilities.eternalShield),
                  Boolean(playerAbilities.infiniteShield),
                  Boolean(playerAbilities.infiniteMagnet),
                  activeBackgroundId,
                );
              }
            }
          }

          ctx.restore();
        }
      }

      if (isModalOverlayState) {
        scheduleModalNext();
      } else {
        rafId = requestAnimationFrame(frame);
      }
    };

    const scheduleModalNext = () => {
      if (modalTimerId) return;
      modalTimerId = window.setTimeout(() => {
        modalTimerId = 0;
        if (!rafId) {
          rafId = requestAnimationFrame(frame);
        }
      }, 110);
    };

    const scheduleNext = () => {
      if (modalTimerId) {
        window.clearTimeout(modalTimerId);
        modalTimerId = 0;
      }
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    };
    ensureRafRef.current = scheduleNext;
    scheduleNext();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (modalTimerId) window.clearTimeout(modalTimerId);
      ensureRafRef.current = () => {};
    };
  }, [
    awardInMatchGameplayCoins,
    buildOpenWorldHudSnapshot,
    commitSaveData,
    playP2PRoundEvents,
    recordPlayerFoodEatenForRun,
    showUnlockedAchievementToasts,
    stepAndCollectWorldRewardsForMode,
    syncAbilityHud,
    syncCursorVisibility,
    syncLevelObjectiveHud,
    syncPowerUpHud,
  ]);

  // Unified Keyboard Input Handling (strictly isolated per GameState)
  useEffect(() => {
    const mapKeyToDirection = (code: string, key: string): Direction | null => {
      const k = key.toLowerCase();
      if (code === 'ArrowUp' || k === 'w') return 'UP';
      if (code === 'ArrowDown' || k === 's') return 'DOWN';
      if (code === 'ArrowLeft' || k === 'a') return 'LEFT';
      if (code === 'ArrowRight' || k === 'd') return 'RIGHT';
      return null;
    };

    const SCROLLABLE_REPEAT_STATES = new Set<GameState>([
      'wallet',
      'rewards',
      'shop',
      'customizations',
      'skins',
      'settings',
      'limitedtime_setup',
      'openworld_setup',
      'snake3d_setup',
    ]);
    let heldRepeatCode: string | null = null;
    let heldRepeatDelayTimer: number | null = null;
    let heldRepeatInterval: number | null = null;

    const clearHeldRepeat = () => {
      heldRepeatCode = null;
      if (heldRepeatDelayTimer !== null) {
        window.clearTimeout(heldRepeatDelayTimer);
        heldRepeatDelayTimer = null;
      }
      if (heldRepeatInterval !== null) {
        window.clearInterval(heldRepeatInterval);
        heldRepeatInterval = null;
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Cinematic Reward Reveal modal handles its own Enter / Space / Escape keys
      if (cinematicRewardModalRef.current) {
        return;
      }
      // Name Prompt Modal intercepts cleanly when open
      if (pendingLaunchRef.current) {
        if (e.code === 'Escape') {
          e.preventDefault();
          pendingLaunchRef.current = null;
          setPendingLaunch(null);
        }
        return;
      }

      const state = gameStateRef.current;

      // Do not hijack text typing inside text inputs (Room input, Profile name input),
      // except allow Escape to blur or back out and ArrowUp/ArrowDown/Enter/W/S on mode setup number fields to navigate cleanly.
      const isTextInput =
        (e.target instanceof HTMLInputElement && e.target.type !== 'range') ||
        e.target instanceof HTMLTextAreaElement ||
        (state === 'room' && e.target instanceof HTMLSelectElement);

      if (isTextInput) {
        const isNumberSetupInput =
          e.target instanceof HTMLInputElement &&
          e.target.type === 'number' &&
          (state === 'limitedtime_setup' ||
            state === 'openworld_setup' ||
            state === 'snake3d_setup');
        const kLow = e.key.toLowerCase();
        if (e.code === 'Escape') {
          e.preventDefault();
          (e.target as HTMLElement).blur();
          if (state === 'profile') {
            soundManager.playMenuSelect();
            setGameState('title');
          }
          return;
        }
        if (state === 'profile' && e.code === 'Enter') {
          e.preventDefault();
          (e.target as HTMLElement).blur();
          soundManager.playMenuSelect();
          window.dispatchEvent(new CustomEvent('snake-trigger-profile-save'));
          return;
        }
        if (
          e.code === 'ArrowUp' ||
          e.code === 'ArrowDown' ||
          (isNumberSetupInput &&
            (kLow === 'w' || kLow === 's' || e.code === 'Enter'))
        ) {
          e.preventDefault();
          (e.target as HTMLElement).blur();
          if (isNumberSetupInput && e.code === 'Enter') {
            return;
          }
        } else {
          return;
        }
      }

      const keyLower = e.key.toLowerCase();
      const isMenuNavKey =
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        keyLower === 'w' ||
        keyLower === 's' ||
        keyLower === 'a' ||
        keyLower === 'd';

      const isSyntheticHold = Boolean(
        (e as unknown as { __syntheticHold?: boolean }).__syntheticHold,
      );

      if (SCROLLABLE_REPEAT_STATES.has(state) && isMenuNavKey) {
        if (!isSyntheticHold) {
          e.preventDefault();
          if (e.repeat) return;
          if (heldRepeatCode !== e.code) {
            clearHeldRepeat();
            heldRepeatCode = e.code;
            const heldKey = e.key;
            const heldCode = e.code;
            const startedState = state;
            heldRepeatDelayTimer = window.setTimeout(() => {
              heldRepeatInterval = window.setInterval(() => {
                if (
                  gameStateRef.current !== startedState ||
                  !SCROLLABLE_REPEAT_STATES.has(gameStateRef.current)
                ) {
                  clearHeldRepeat();
                  return;
                }
                handleKeyDown({
                  code: heldCode,
                  key: heldKey,
                  repeat: false,
                  preventDefault: () => {},
                  target: document.body,
                  __syntheticHold: true,
                } as unknown as KeyboardEvent);
              }, 95);
            }, 300);
          }
        }
      } else if (!isSyntheticHold) {
        clearHeldRepeat();
      }

      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (e.code === 'Enter' && state !== 'playing') {
        e.preventDefault();
      }

      if (e.code === 'Space') {
        if (e.repeat) return;
        if (state === 'playing' || state === 'paused') {
          togglePause();
          return;
        }
        if (state === 'wallet' || state === 'shop') {
          e.preventDefault();
        } else {
          return;
        }
      }

      if (state === 'dying') {
        return;
      }

      // Gameplay Controls
      if (state === 'playing') {
        if (e.code === 'Escape' || e.key.toLowerCase() === 'p') {
          if (!e.repeat) pauseGame();
          return;
        }
        if (e.repeat) return;
        if (gameModeRef.current === '3d' && snake3dStateRef.current) {
          const mapKeyToHeadRelative = (
            code: string,
            key: string,
          ): HeadRelativeCommand | null => {
            const k = key.toLowerCase();
            if (code === 'ArrowUp' || code === 'KeyW' || k === 'w') {
              return 'FORWARD';
            }
            if (code === 'ArrowLeft' || code === 'KeyA' || k === 'a') {
              return 'TURN_LEFT';
            }
            if (code === 'ArrowRight' || code === 'KeyD' || k === 'd') {
              return 'TURN_RIGHT';
            }
            if (code === 'ArrowDown' || code === 'KeyS' || k === 's') {
              return 'BACKWARD';
            }
            return null;
          };

          const cmd = mapKeyToHeadRelative(e.code, e.key);
          if (cmd) {
            const next = enqueueSnake3DRelativeCommand(
              snake3dStateRef.current,
              cmd,
            );
            if (next !== snake3dStateRef.current) {
              snake3dStateRef.current = next;
              soundManager.playTurn();
            }
          }
          return;
        }

        const dir = mapKeyToDirection(e.code, e.key);
        if (dir) {
          const nowMs = performance.now();
          if (gameModeRef.current === 'single' && snakeStateRef.current) {
            const prevQueueLen = snakeStateRef.current.directionQueue.length;
            const next = enqueueDirection(snakeStateRef.current, dir);
            if (next !== snakeStateRef.current) {
              snakeStateRef.current = next;
              const intervalMs = getEffectiveIntervalMs(
                getTickIntervalMs(next.score, settingsRef.current.speedPreset),
                next,
              );
              if (
                prevQueueLen === 0 &&
                nowMs - lastFastTurnAtRef.current >= intervalMs * 0.85
              ) {
                tickAccumulatorRef.current =
                  tickAccumulatorRef.current >= intervalMs * 0.38
                    ? Math.max(tickAccumulatorRef.current, intervalMs)
                    : Math.max(tickAccumulatorRef.current, intervalMs * 0.65);
                lastFastTurnAtRef.current = nowMs;
              }
              soundManager.playTurn();
            }
          } else if (
            (gameModeRef.current === 'bots' || gameModeRef.current === 'level') &&
            botMatchRef.current
          ) {
            const prevPlayer = botMatchRef.current.snakes[0];
            const prevQueueLen = prevPlayer?.directionQueue.length ?? 0;
            const next = enqueuePlayerBotMatchDirection(
              botMatchRef.current,
              dir,
            );
            if (next !== botMatchRef.current) {
              const lvlCfg =
                gameModeRef.current === 'level'
                  ? activeLevelConfigRef.current
                  : null;
              const effectivePreset = lvlCfg
                ? levelSpeedToPresets(lvlCfg.gameSpeed).speedPreset
                : settingsRef.current.speedPreset;
              const nextPlayer = next.snakes[0];
              if (
                nextPlayer &&
                prevQueueLen === 0
              ) {
                const intervalMs = getEffectiveIntervalMs(
                  getTickIntervalMs(nextPlayer.score, effectivePreset),
                  nextPlayer,
                );
                if (nowMs - lastFastTurnAtRef.current >= intervalMs * 0.85) {
                  nextPlayer.moveAccumulatorMs =
                    nextPlayer.moveAccumulatorMs >= intervalMs * 0.38
                      ? Math.max(nextPlayer.moveAccumulatorMs, intervalMs)
                      : Math.max(nextPlayer.moveAccumulatorMs, intervalMs * 0.65);
                  lastFastTurnAtRef.current = nowMs;
                }
              }
              botMatchRef.current = next;
              soundManager.playTurn();
            }
          } else if (gameModeRef.current === 'limited' && limitedMatchRef.current) {
            const prevQueueLen = limitedMatchRef.current.snake.directionQueue.length;
            const next = enqueueLimitedTimeDirection(limitedMatchRef.current, dir);
            if (next !== limitedMatchRef.current) {
              const intervalMs = getEffectiveIntervalMs(
                getTickIntervalMs(next.snake.score, settingsRef.current.speedPreset),
                next.snake,
              );
              if (
                prevQueueLen === 0 &&
                nowMs - lastFastTurnAtRef.current >= intervalMs * 0.85
              ) {
                next.tickAccumulatorMs =
                  next.tickAccumulatorMs >= intervalMs * 0.38
                    ? Math.max(next.tickAccumulatorMs, intervalMs)
                    : Math.max(next.tickAccumulatorMs, intervalMs * 0.65);
                lastFastTurnAtRef.current = nowMs;
              }
              limitedMatchRef.current = next;
              soundManager.playTurn();
            }
          } else if (
            gameModeRef.current === 'openworld' &&
            openWorldMatchRef.current
          ) {
            const next = enqueueOpenWorldPlayerDirection(
              openWorldMatchRef.current,
              dir,
            );
            if (next !== openWorldMatchRef.current) {
              openWorldMatchRef.current = next;
              soundManager.playTurn();
            }
          } else if (gameModeRef.current === 'p2p') {
            if (
              p2pRoleRef.current === 'host' &&
              p2pHostGameRef.current &&
              p2pLocalPlayerIdRef.current
            ) {
              const next = enqueueP2PPlayerDirection(
                p2pHostGameRef.current,
                p2pLocalPlayerIdRef.current,
                dir,
                ++p2pLocalInputSeqRef.current,
              );
              if (next !== p2pHostGameRef.current) {
                p2pHostGameRef.current = next;
                soundManager.playTurn();
              }
            } else if (
              p2pRoleRef.current === 'guest' &&
              guestSessionRef.current
            ) {
              if (guestSessionRef.current.sendInput(dir)) {
                soundManager.playTurn();
              }
            }
          }
        }
        return;
      }

      // Paused Menu Controls
      if (state === 'paused') {
        if (e.repeat) return;
        if (gameModeRef.current === 'p2p') {
          if (e.code === 'Escape' || e.key.toLowerCase() === 'p') {
            resumeGame();
          }
          return;
        }
        if (e.code === 'Escape' || e.key.toLowerCase() === 'p') {
          resumeGame();
          return;
        }
        const k = e.key.toLowerCase();
        if (e.code === 'ArrowUp' || k === 'w') {
          soundManager.playMenuMove();
          const next = (pauseSelectedRef.current + 2) % 3;
          pauseSelectedRef.current = next;
          setPauseSelectedIndex(next);
        } else if (e.code === 'ArrowDown' || k === 's') {
          soundManager.playMenuMove();
          const next = (pauseSelectedRef.current + 1) % 3;
          pauseSelectedRef.current = next;
          setPauseSelectedIndex(next);
        } else if (e.code === 'Enter') {
          const idx = pauseSelectedRef.current;
          if (idx === 0) resumeGame();
          else if (idx === 1) restartActiveMode();
          else if (gameModeRef.current === 'level') goToLevelSelect();
          else if (
            gameModeRef.current === 'limited' ||
            gameModeRef.current === 'openworld' ||
            gameModeRef.current === '3d'
          ) {
            goToPlayzone();
          } else goToMainMenu();
        }
        return;
      }

      // Game Over Controls
      if (state === 'gameover') {
        if (e.repeat) return;
        if (gameModeRef.current === 'p2p') {
          return;
        }
        const k = e.key.toLowerCase();
        if (
          e.code === 'ArrowUp' ||
          k === 'w' ||
          e.code === 'ArrowDown' ||
          k === 's' ||
          e.code === 'ArrowLeft' ||
          k === 'a' ||
          e.code === 'ArrowRight' ||
          k === 'd'
        ) {
          soundManager.playMenuMove();
          const next = gameOverSelectedRef.current === 0 ? 1 : 0;
          gameOverSelectedRef.current = next;
          setGameOverSelectedIndex(next);
        } else if (e.code === 'Enter') {
          if (gameOverSelectedRef.current === 0) {
            restartActiveMode();
          } else if (gameModeRef.current === 'level') {
            goToLevelSelect();
          } else if (
            gameModeRef.current === 'limited' ||
            gameModeRef.current === 'openworld' ||
            gameModeRef.current === '3d'
          ) {
            goToPlayzone();
          } else {
            goToMainMenu();
          }
        } else if (e.code === 'Escape') {
          if (gameModeRef.current === 'level') {
            goToLevelSelect();
          } else if (
            gameModeRef.current === 'limited' ||
            gameModeRef.current === 'openworld' ||
            gameModeRef.current === '3d'
          ) {
            goToPlayzone();
          } else {
            goToMainMenu();
          }
        }
        return;
      }

      // Level Victory Controls
      if (state === 'levelvictory') {
        if (e.repeat) return;
        const lvl = activeLevelNumberRef.current ?? 1;
        const hasNext = lvl < TOTAL_LEVELS;
        const maxButtons = hasNext ? 3 : 2;
        const k = e.key.toLowerCase();

        if (e.code === 'Escape') {
          goToLevelSelect();
          return;
        }
        if (
          e.code === 'ArrowUp' ||
          k === 'w' ||
          e.code === 'ArrowLeft' ||
          k === 'a'
        ) {
          soundManager.playMenuMove();
          const next =
            (levelVictoryFocusIndexRef.current - 1 + maxButtons) % maxButtons;
          levelVictoryFocusIndexRef.current = next;
          setLevelVictoryFocusIndex(next);
        } else if (
          e.code === 'ArrowDown' ||
          k === 's' ||
          e.code === 'ArrowRight' ||
          k === 'd'
        ) {
          soundManager.playMenuMove();
          const next = (levelVictoryFocusIndexRef.current + 1) % maxButtons;
          levelVictoryFocusIndexRef.current = next;
          setLevelVictoryFocusIndex(next);
        } else if (e.code === 'Enter') {
          const idx = levelVictoryFocusIndexRef.current;
          if (hasNext) {
            if (idx === 0) {
              const nextLvl = Math.min(TOTAL_LEVELS, lvl + 1);
              setActiveConfigLevelNumber(nextLvl);
              requestStartLevel(nextLvl);
            } else if (idx === 1) {
              requestStartLevel(lvl);
            } else {
              goToLevelSelect();
            }
          } else {
            if (idx === 0) requestStartLevel(lvl);
            else goToLevelSelect();
          }
        }
        return;
      }

      // Main Menu Controls
      if (state === 'title') {
        if (e.repeat) return;
        if (e.code === 'Escape') return;
        const k = e.key.toLowerCase();
        const count = MAIN_MENU_OPTIONS.length;
        if (e.code === 'ArrowUp' || k === 'w') {
          soundManager.playMenuMove();
          const next = (menuSelectedRef.current - 1 + count) % count;
          menuSelectedRef.current = next;
          setMenuSelectedIndex(next);
        } else if (e.code === 'ArrowDown' || k === 's') {
          soundManager.playMenuMove();
          const next = (menuSelectedRef.current + 1) % count;
          menuSelectedRef.current = next;
          setMenuSelectedIndex(next);
        } else if (e.code === 'Enter') {
          const option = MAIN_MENU_OPTIONS[menuSelectedRef.current];
          if (option) activateMainMenuOption(option.id);
        }
        return;
      }

      // Playzone Hub Controls (6 mode cards in 2-col grid + Back button at index 6)
      if (state === 'playzone') {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        const cur = playzoneFocusRef.current;
        const backIdx = PLAYZONE_CARDS.length;

        if (e.code === 'Escape') {
          soundManager.playMenuSelect();
          setGameState('title');
          return;
        }
        let next = cur;
        if (e.code === 'ArrowLeft' || k === 'a') {
          if (cur < backIdx && cur % 2 === 1) next = cur - 1;
        } else if (e.code === 'ArrowRight' || k === 'd') {
          if (cur < backIdx && cur % 2 === 0 && cur + 1 < backIdx) next = cur + 1;
        } else if (e.code === 'ArrowUp' || k === 'w') {
          if (cur === backIdx) next = backIdx - 1;
          else if (cur >= 2) next = cur - 2;
        } else if (e.code === 'ArrowDown' || k === 's') {
          if (cur < backIdx) {
            next = cur + 2 < backIdx ? cur + 2 : backIdx;
          }
        } else if (e.code === 'Enter') {
          if (cur === backIdx) {
            activatePlayzoneOption('back');
          } else {
            const card = PLAYZONE_CARDS[cur];
            if (card) activatePlayzoneOption(card.id);
          }
          return;
        }
        if (next !== cur) {
          soundManager.playMenuMove();
          playzoneFocusRef.current = next;
          setPlayzoneFocusIndex(next);
        }
        return;
      }

      if (
        state === 'limitedtime_setup' ||
        state === 'openworld_setup' ||
        state === 'snake3d_setup'
      ) {
        const k = e.key.toLowerCase();
        const isUp = e.code === 'ArrowUp' || k === 'w';
        const isDown = e.code === 'ArrowDown' || k === 's';
        const isLeft = e.code === 'ArrowLeft' || k === 'a';
        const isRight = e.code === 'ArrowRight' || k === 'd';
        const isEnter = e.code === 'Enter';

        if (e.code === 'Escape') {
          if (e.repeat) return;
          soundManager.playMenuSelect();
          soundManager.stopPreviewTrack();
          setPreviewingTrackId(null);
          setGameState('playzone');
          return;
        }
        if (isEnter && e.repeat) return;

        const modeKind =
          state === 'limitedtime_setup'
            ? 'limited'
            : state === 'openworld_setup'
              ? 'openworld'
              : '3d';
        const layout = getModeSetupRowLayout(modeKind);
        const curRow = Math.min(modeSetupFocusRowRef.current, layout.totalRows - 1);

        if (isUp || isDown) {
          const nextRow = stepWrappedRow(
            curRow,
            isDown ? 1 : -1,
            layout.totalRows,
          );
          if (nextRow !== curRow) {
            soundManager.playMenuMove();
          }
          handleModeSetupFocusChange(nextRow);
          return;
        }

        const save = saveDataRef.current;
        const ownedSkins = save.ownedSkins.length > 0 ? save.ownedSkins : ['acid-arcade'];
        const ownedBgs =
          save.ownedBackgrounds.length > 0 ? save.ownedBackgrounds : ['dotted-dark'];
        const ownedEffects = buildOwnedEffectOptions(save.ownedVisualEffects).map(
          (o) => o.id,
        );
        const ownedMusic =
          save.ownedMusic.length > 0 ? save.ownedMusic : ['arcade-retro'];

        const activeCfg =
          modeKind === 'limited'
            ? limitedConfigRef.current
            : modeKind === 'openworld'
              ? openWorldConfigRef.current
              : snake3dConfigRef.current;

        const applySharedPatch = (patch: {
          skinId?: string;
          backgroundId?: BackgroundThemeId;
          effectId?: EatParticleStyleSetting;
          musicTrackId?: MusicTrackId;
          musicEnabled?: boolean;
          sfxEnabled?: boolean;
        }) => {
          if (modeKind === 'limited') handleUpdateLimitedConfig(patch);
          else if (modeKind === 'openworld') handleUpdateOpenWorldConfig(patch);
          else handleUpdateSnake3DConfig(patch);
        };

        if (isLeft || isRight) {
          const delta = isRight ? 1 : -1;
          if (curRow === layout.skinRow) {
            soundManager.playMenuMove();
            applySharedPatch({
              skinId: stepPresetValue(ownedSkins, activeCfg.skinId, delta),
            });
          } else if (curRow === layout.backgroundRow) {
            soundManager.playMenuMove();
            applySharedPatch({
              backgroundId: stepPresetValue(
                ownedBgs,
                activeCfg.backgroundId,
                delta,
              ) as BackgroundThemeId,
            });
          } else if (curRow === layout.effectRow) {
            soundManager.playMenuMove();
            applySharedPatch({
              effectId: stepPresetValue(
                ownedEffects,
                activeCfg.effectId,
                delta,
              ) as EatParticleStyleSetting,
            });
          } else if (curRow === layout.musicTrackRow) {
            soundManager.playMenuMove();
            applySharedPatch({
              musicTrackId: stepPresetValue(
                ownedMusic,
                activeCfg.musicTrackId,
                delta,
              ) as MusicTrackId,
            });
          } else if (curRow === layout.musicToggleRow) {
            soundManager.playMenuMove();
            applySharedPatch({ musicEnabled: !activeCfg.musicEnabled });
          } else if (curRow === layout.sfxToggleRow) {
            soundManager.playMenuMove();
            applySharedPatch({ sfxEnabled: !activeCfg.sfxEnabled });
          } else if (
            modeKind === 'limited' &&
            curRow === layout.timeLimitRow
          ) {
            soundManager.playMenuMove();
            handleUpdateLimitedConfig({
              timeLimitSeconds: stepPresetValue(
                LIMITED_TIME_PRESETS,
                limitedConfigRef.current.timeLimitSeconds,
                delta,
              ),
            });
          } else if (
            modeKind === 'limited' &&
            curRow === layout.foodGoalRow
          ) {
            soundManager.playMenuMove();
            handleUpdateLimitedConfig({
              foodGoal: stepPresetValue(
                LIMITED_FOOD_GOAL_PRESETS,
                limitedConfigRef.current.foodGoal,
                delta,
              ),
            });
          } else if (
            modeKind === 'openworld' &&
            curRow === layout.openWorldBotsRow
          ) {
            soundManager.playMenuMove();
            handleUpdateOpenWorldConfig({
              botCount: stepPresetValue(
                OPEN_WORLD_BOT_PRESETS,
                openWorldConfigRef.current.botCount,
                delta,
              ),
            });
          } else if (
            modeKind === '3d' &&
            curRow === layout.snake3dBotsRow
          ) {
            soundManager.playMenuMove();
            handleUpdateSnake3DConfig({
              botCount: stepPresetValue(
                SNAKE_3D_BOT_PRESETS,
                snake3dConfigRef.current.botCount,
                delta,
              ),
            });
          } else if (
            modeKind === '3d' &&
            curRow === layout.snake3dSpeedRow
          ) {
            soundManager.playMenuMove();
            handleUpdateSnake3DConfig({
              speedPreset: stepPresetValue(
                SNAKE_3D_SPEED_PRESETS,
                snake3dConfigRef.current.speedPreset,
                delta,
              ),
            });
          } else if (curRow === layout.actionsRow) {
            soundManager.playMenuMove();
            handleModeSetupFocusChange(
              curRow,
              modeSetupActionColRef.current === 0 ? 1 : 0,
            );
          }
          return;
        }

        if (isEnter) {
          if (curRow === layout.musicTrackRow) {
            handleToggleTrackPreview(activeCfg.musicTrackId);
          } else if (curRow === layout.musicToggleRow) {
            soundManager.playMenuSelect();
            applySharedPatch({ musicEnabled: !activeCfg.musicEnabled });
          } else if (curRow === layout.sfxToggleRow) {
            soundManager.playMenuSelect();
            applySharedPatch({ sfxEnabled: !activeCfg.sfxEnabled });
          } else if (
            curRow === layout.actionsRow &&
            modeSetupActionColRef.current === 0
          ) {
            soundManager.playMenuSelect();
            soundManager.stopPreviewTrack();
            setPreviewingTrackId(null);
            setGameState('playzone');
          } else {
            soundManager.playMenuSelect();
            if (modeKind === 'limited') requestStartLimitedTime();
            else if (modeKind === 'openworld') requestStartOpenWorld();
            else requestStart3DSnake();
          }
        }
        return;
      }

      // Wallet Controls (5 separate tabs + smooth W/S & Up/Down keyboard navigation)
      if (state === 'wallet') {
        const k = e.key.toLowerCase();
        const isLeft = e.code === 'ArrowLeft' || k === 'a';
        const isRight = e.code === 'ArrowRight' || k === 'd';
        const isUp = e.code === 'ArrowUp' || k === 'w';
        const isDown = e.code === 'ArrowDown' || k === 's';
        const isEnter = e.code === 'Enter';
        const isSpace = e.code === 'Space';
        if (e.repeat) return;

        if (e.code === 'Escape') {
          soundManager.playMenuSelect();
          soundManager.stopPreviewTrack();
          soundManager.stopSfxPreview();
          setPreviewingTrackId(null);
          setGameState('title');
          return;
        }

        const section = walletSectionRef.current;
        const zone = walletFocusZoneRef.current;

        if (zone === 'tabs') {
          if (isLeft) {
            soundManager.playMenuMove();
            const nextSec = stepWalletTab(section, -1);
            walletSectionRef.current = nextSec;
            setWalletSection(nextSec);
          } else if (isRight) {
            soundManager.playMenuMove();
            const nextSec = stepWalletTab(section, 1);
            walletSectionRef.current = nextSec;
            setWalletSection(nextSec);
          } else if (isDown || isEnter) {
            soundManager.playMenuMove();
            walletFocusZoneRef.current = 'content';
            setWalletFocusZone('content');
          }
          return;
        }

        if (zone === 'footer') {
          if (isUp) {
            soundManager.playMenuMove();
            walletFocusZoneRef.current = 'content';
            setWalletFocusZone('content');
          } else if (
            (isLeft || isRight) &&
            (section === 'skins' || section === 'backgrounds')
          ) {
            soundManager.playMenuMove();
            const nextCol: 0 | 1 = walletFooterColRef.current === 0 ? 1 : 0;
            walletFooterColRef.current = nextCol;
            setWalletFooterCol(nextCol);
          } else if (isEnter || isSpace) {
            if (
              (section === 'skins' || section === 'backgrounds') &&
              walletFooterColRef.current === 0
            ) {
              if (section === 'skins') {
                const catalog = getWalletSkinsCatalog(saveDataRef.current);
                const item = catalog[walletSkinIndexRef.current];
                if (item) handleSelectOrPurchaseCosmetic('skins', item.id);
              } else {
                const catalog = getWalletBackgroundsCatalog(saveDataRef.current);
                const item = catalog[walletBgIndexRef.current];
                if (item) handleSelectOrPurchaseCosmetic('backgrounds', item.id);
              }
            } else {
              soundManager.playMenuSelect();
              soundManager.stopPreviewTrack();
              soundManager.stopSfxPreview();
              setPreviewingTrackId(null);
              setGameState('title');
            }
          }
          return;
        }

        // Content zone navigation tailored to the active section
        if (section === 'skins') {
          const catalog = getWalletSkinsCatalog(saveDataRef.current);
          const filtered = filterWalletSkins(catalog, walletSkinFilterRef.current);
          const unlockedIndices = filtered
            .filter(({ entry }) => entry.unlocked)
            .map(({ catalogIdx }) => catalogIdx);
          const lockedIndices = filtered
            .filter(({ entry }) => !entry.unlocked)
            .map(({ catalogIdx }) => catalogIdx);
          if (isLeft || isRight || isUp || isDown) {
            const dir = isLeft ? 'left' : isRight ? 'right' : isUp ? 'up' : 'down';
            const stepped = stepSectionedWalletGrid(
              walletSkinIndexRef.current,
              [unlockedIndices, lockedIndices],
              walletGridColsRef.current,
              dir,
            );
            if (
              stepped.zone !== walletFocusZoneRef.current ||
              stepped.index !== walletSkinIndexRef.current
            ) {
              soundManager.playMenuMove();
            }
            walletSkinIndexRef.current = stepped.index;
            setWalletSkinIndex(stepped.index);
            if (stepped.zone !== 'content') {
              walletFocusZoneRef.current = stepped.zone;
              setWalletFocusZone(stepped.zone);
            }
          } else if (isSpace) {
            soundManager.playMenuMove();
            setWalletPreviewPulseKey((p) => p + 1);
          } else if (isEnter) {
            const entry = catalog[walletSkinIndexRef.current];
            if (entry) handleSelectOrPurchaseCosmetic('skins', entry.id);
          }
          return;
        }

        if (section === 'backgrounds') {
          const catalog = getWalletBackgroundsCatalog(saveDataRef.current);
          const unlockedIndices = catalog
            .map((entry, idx) => (entry.unlocked ? idx : -1))
            .filter((idx) => idx >= 0);
          const lockedIndices = catalog
            .map((entry, idx) => (!entry.unlocked ? idx : -1))
            .filter((idx) => idx >= 0);
          if (isLeft || isRight || isUp || isDown) {
            const dir = isLeft ? 'left' : isRight ? 'right' : isUp ? 'up' : 'down';
            const stepped = stepSectionedWalletGrid(
              walletBgIndexRef.current,
              [unlockedIndices, lockedIndices],
              walletGridColsRef.current,
              dir,
            );
            if (
              stepped.zone !== walletFocusZoneRef.current ||
              stepped.index !== walletBgIndexRef.current
            ) {
              soundManager.playMenuMove();
            }
            walletBgIndexRef.current = stepped.index;
            setWalletBgIndex(stepped.index);
            if (stepped.zone !== 'content') {
              walletFocusZoneRef.current = stepped.zone;
              setWalletFocusZone(stepped.zone);
            }
          } else if (isSpace) {
            soundManager.playMenuMove();
            setWalletPreviewPulseKey((p) => p + 1);
          } else if (isEnter) {
            const entry = catalog[walletBgIndexRef.current];
            if (entry) handleSelectOrPurchaseCosmetic('backgrounds', entry.id);
          }
          return;
        }

        if (section === 'effects') {
          const row = walletEffectRowRef.current;
          const desc = getWalletEffectsRowDescriptor(row);
          if (isUp || isDown) {
            soundManager.playMenuMove();
            const stepped = stepWalletVerticalList(
              row,
              WALLET_EFFECTS_TOTAL_ROWS,
              isUp ? 'up' : 'down',
            );
            walletEffectRowRef.current = stepped.row;
            setWalletEffectRow(stepped.row);
            if (stepped.zone !== 'content') {
              walletFocusZoneRef.current = stepped.zone;
              setWalletFocusZone(stepped.zone);
            }
            return;
          }
          if (!desc) return;

          if (isLeft || isRight) {
            const delta = isRight ? 1 : -1;
            soundManager.playMenuMove();
            if (desc.kind === 'vfx-intensity') {
              handleUpdateSettings({
                vfx: {
                  ...settingsRef.current.vfx,
                  intensity: adjustClampedPercent01(
                    settingsRef.current.vfx.intensity,
                    delta * 0.05,
                  ),
                },
              });
            } else if (desc.kind === 'particle-style') {
              const nextStyle = cycleParticleStyleSetting(
                settingsRef.current.vfx.eatParticleStyle,
                delta,
              );
              handleUpdateSettings({
                vfx: {
                  ...settingsRef.current.vfx,
                  eatParticleStyle: nextStyle,
                },
              });
              setWalletPreviewPulseKey((p) => p + 1);
            } else if (desc.kind === 'sfx-volume') {
              handleUpdateSettings({
                sfxVolume: adjustClampedPercent01(
                  settingsRef.current.sfxVolume,
                  delta * 0.05,
                ),
              });
            } else if (desc.kind === 'vfx-toggle') {
              handleUpdateSettings({
                vfx: {
                  ...settingsRef.current.vfx,
                  [desc.key]: !settingsRef.current.vfx[desc.key],
                },
              });
            } else if (desc.kind === 'sfx-master') {
              handleUpdateSettings({
                soundEnabled: !settingsRef.current.soundEnabled,
              });
            } else if (
              desc.kind === 'sfx-event' ||
              desc.kind === 'sound-effect'
            ) {
              const nextCol: 0 | 1 = walletEffectColRef.current === 0 ? 1 : 0;
              walletEffectColRef.current = nextCol;
              setWalletEffectCol(nextCol);
            }
            return;
          }

          if (isSpace) {
            if (
              desc.kind === 'vfx-intensity' ||
              desc.kind === 'particle-style' ||
              desc.kind === 'vfx-toggle'
            ) {
              soundManager.playMenuMove();
              setWalletPreviewPulseKey((p) => p + 1);
            } else if (desc.kind === 'sfx-master') {
              soundManager.playMenuSelect(true);
            } else if (desc.kind === 'sfx-volume') {
              soundManager.playEat(true);
            } else if (desc.kind === 'sound-pack') {
              const packSfxMap: Record<SoundPackId, SoundEffectId> = {
                'standard-arcade': 'classic-eat',
                'futuristic-synth': 'digital-blip',
                'tactile-bounce': 'soft-bubble',
                'impact-retro': 'retro-arcade',
              };
              soundManager.previewSoundEffect(packSfxMap[desc.packId] ?? 'classic-eat');
            } else if (desc.kind === 'sfx-event') {
              handlePreviewSfx(desc.key);
            } else if (desc.kind === 'sound-effect') {
              soundManager.previewSoundEffect(desc.effectId);
            }
            return;
          }

          if (isEnter) {
            if (desc.kind === 'particle-style') {
              const nextStyle = cycleParticleStyleSetting(
                settingsRef.current.vfx.eatParticleStyle,
                1,
              );
              soundManager.playMenuSelect();
              handleUpdateSettings({
                vfx: {
                  ...settingsRef.current.vfx,
                  eatParticleStyle: nextStyle,
                },
              });
              setWalletPreviewPulseKey((p) => p + 1);
            } else if (desc.kind === 'vfx-toggle') {
              soundManager.playMenuSelect();
              handleUpdateSettings({
                vfx: {
                  ...settingsRef.current.vfx,
                  [desc.key]: !settingsRef.current.vfx[desc.key],
                },
              });
            } else if (desc.kind === 'sfx-master') {
              soundManager.playMenuSelect();
              handleUpdateSettings({
                soundEnabled: !settingsRef.current.soundEnabled,
              });
            } else if (desc.kind === 'sound-pack') {
              handleSelectOrPurchaseCosmetic('sound-packs', desc.packId);
            } else if (desc.kind === 'sfx-event') {
              if (walletEffectColRef.current === 0) {
                handlePreviewSfx(desc.key);
              } else {
                soundManager.playMenuSelect();
                handleUpdateSettings({
                  sfxToggles: {
                    ...settingsRef.current.sfxToggles,
                    [desc.key]: !settingsRef.current.sfxToggles[desc.key],
                  },
                });
              }
            } else if (desc.kind === 'sound-effect') {
              if (walletEffectColRef.current === 0) {
                soundManager.previewSoundEffect(desc.effectId);
              } else {
                handleUpdateSettings({ selectedSoundEffectId: desc.effectId });
                soundManager.previewSoundEffect(desc.effectId);
              }
            }
          }
          return;
        }

        if (section === 'musics') {
          const catalog = getWalletMusicCatalog(saveDataRef.current);
          const row = walletMusicRowRef.current;
          if (isUp || isDown) {
            soundManager.playMenuMove();
            const stepped = stepWalletVerticalList(
              row,
              WALLET_MUSIC_TOTAL_ROWS,
              isUp ? 'up' : 'down',
            );
            walletMusicRowRef.current = stepped.row;
            setWalletMusicRow(stepped.row);
            if (stepped.zone !== 'content') {
              walletFocusZoneRef.current = stepped.zone;
              setWalletFocusZone(stepped.zone);
            }
            return;
          }

          if (isLeft || isRight) {
            const delta = isRight ? 1 : -1;
            soundManager.playMenuMove();
            if (row === WALLET_MUSIC_VOLUME_ROW) {
              handleUpdateSettings({
                musicVolume: adjustClampedPercent01(
                  settingsRef.current.musicVolume,
                  delta * 0.05,
                ),
              });
            } else if (row === WALLET_MUSIC_MASTER_ROW) {
              handleUpdateSettings({
                musicEnabled: !settingsRef.current.musicEnabled,
              });
            } else {
              const nextCol: 0 | 1 = walletMusicColRef.current === 0 ? 1 : 0;
              walletMusicColRef.current = nextCol;
              setWalletMusicCol(nextCol);
            }
            return;
          }

          if (row === WALLET_MUSIC_MASTER_ROW && (isEnter || isSpace)) {
            soundManager.playMenuSelect();
            handleUpdateSettings({
              musicEnabled: !settingsRef.current.musicEnabled,
            });
            return;
          }

          const entry = catalog[row - WALLET_MUSIC_TRACKS_START_ROW];
          if (entry) {
            if (isSpace) {
              handleToggleTrackPreview(entry.id);
            } else if (isEnter) {
              if (walletMusicColRef.current === 0) {
                handleToggleTrackPreview(entry.id);
              } else {
                handleSelectOrPurchaseCosmetic('music', entry.id);
              }
            }
          }
          return;
        }

        if (section === 'money') {
          const secIdx = walletMoneySectionRef.current;
          if (isUp) {
            soundManager.playMenuMove();
            if (secIdx <= 0) {
              walletFocusZoneRef.current = 'tabs';
              setWalletFocusZone('tabs');
            } else {
              const next = secIdx - 1;
              walletMoneySectionRef.current = next;
              setWalletMoneySection(next);
            }
          } else if (isDown) {
            soundManager.playMenuMove();
            if (secIdx >= WALLET_MONEY_SECTION_COUNT - 1) {
              walletFocusZoneRef.current = 'footer';
              setWalletFocusZone('footer');
            } else {
              const next = secIdx + 1;
              walletMoneySectionRef.current = next;
              setWalletMoneySection(next);
            }
          } else if (isLeft) {
            soundManager.playMenuMove();
            const next = Math.max(0, secIdx - 1);
            walletMoneySectionRef.current = next;
            setWalletMoneySection(next);
          } else if (isRight) {
            soundManager.playMenuMove();
            const next = Math.min(WALLET_MONEY_SECTION_COUNT - 1, secIdx + 1);
            walletMoneySectionRef.current = next;
            setWalletMoneySection(next);
          } else if (isEnter || isSpace) {
            soundManager.playMenuSelect();
          }
        }
        return;
      }

      // Rewards Hub Controls (dedicated subviews + smooth W/S & Up/Down scrolling)
      if (state === 'rewards') {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        const sub = rewardsSubViewRef.current;

        if (e.code === 'Escape') {
          soundManager.playMenuSelect();
          if (sub !== 'hub') {
            const returnRow =
              sub === 'daily'
                ? 0
                : sub === 'achievements'
                  ? 1
                  : sub === 'spin'
                    ? 2
                    : 3;
            rewardsSubViewRef.current = 'hub';
            setRewardsSubView('hub');
            rewardsFocusRowRef.current = returnRow;
            setRewardsFocusRow(returnRow);
          } else {
            setGameState('title');
          }
          return;
        }

        const unopenedBoxes = (saveDataRef.current.mysteryBoxes ?? []).filter(
          (b) => !b.opened,
        );
        const totalRows =
          sub === 'hub'
            ? 5
            : sub === 'daily' || sub === 'spin'
              ? 2
              : sub === 'mystery'
                ? unopenedBoxes.length + 1
                : 1 + ACHIEVEMENTS_CATALOG.length;

        const isAch2Col =
          sub === 'achievements' &&
          typeof window !== 'undefined' &&
          window.innerWidth >= 768;

        if (e.code === 'ArrowUp' || k === 'w') {
          const cur = rewardsFocusRowRef.current;
          const next = isAch2Col
            ? cur === ACHIEVEMENTS_CATALOG.length
              ? Math.max(0, ACHIEVEMENTS_CATALOG.length - 2)
              : cur >= 2
                ? cur - 2
                : cur
            : Math.max(0, cur - 1);
          if (next !== cur) soundManager.playMenuMove();
          rewardsFocusRowRef.current = next;
          setRewardsFocusRow(next);
        } else if (e.code === 'ArrowDown' || k === 's') {
          const cur = rewardsFocusRowRef.current;
          const next = isAch2Col
            ? cur === ACHIEVEMENTS_CATALOG.length
              ? cur
              : cur + 2 < ACHIEVEMENTS_CATALOG.length
                ? cur + 2
                : ACHIEVEMENTS_CATALOG.length
            : Math.min(totalRows - 1, cur + 1);
          if (next !== cur) soundManager.playMenuMove();
          rewardsFocusRowRef.current = next;
          setRewardsFocusRow(next);
        } else if (
          isAch2Col &&
          (e.code === 'ArrowLeft' ||
            k === 'a' ||
            e.code === 'ArrowRight' ||
            k === 'd')
        ) {
          const cur = rewardsFocusRowRef.current;
          if (cur < ACHIEVEMENTS_CATALOG.length) {
            const pair = cur ^ 1;
            if (pair < ACHIEVEMENTS_CATALOG.length) {
              soundManager.playMenuMove();
              rewardsFocusRowRef.current = pair;
              setRewardsFocusRow(pair);
            }
          }
        } else if (e.code === 'Enter') {
          const r = rewardsFocusRowRef.current;
          if (sub === 'hub') {
            soundManager.playMenuSelect();
            if (r === 0) {
              rewardsSubViewRef.current = 'daily';
              setRewardsSubView('daily');
              rewardsFocusRowRef.current = 0;
              setRewardsFocusRow(0);
            } else if (r === 1) {
              rewardsSubViewRef.current = 'achievements';
              setRewardsSubView('achievements');
              rewardsFocusRowRef.current = 0;
              setRewardsFocusRow(0);
            } else if (r === 2) {
              rewardsSubViewRef.current = 'spin';
              setRewardsSubView('spin');
              rewardsFocusRowRef.current = 0;
              setRewardsFocusRow(0);
            } else if (r === 3) {
              rewardsSubViewRef.current = 'mystery';
              setRewardsSubView('mystery');
              rewardsFocusRowRef.current = 0;
              setRewardsFocusRow(0);
            } else {
              setGameState('title');
            }
          } else if (sub === 'daily') {
            if (r === 0) {
              handleClaimDailyReward();
            } else {
              soundManager.playMenuSelect();
              rewardsSubViewRef.current = 'hub';
              setRewardsSubView('hub');
              rewardsFocusRowRef.current = 0;
              setRewardsFocusRow(0);
            }
          } else if (sub === 'spin') {
            if (r === 0) {
              window.dispatchEvent(new CustomEvent('snake-trigger-spin-wheel'));
            } else {
              soundManager.playMenuSelect();
              rewardsSubViewRef.current = 'hub';
              setRewardsSubView('hub');
              rewardsFocusRowRef.current = 2;
              setRewardsFocusRow(2);
            }
          } else if (sub === 'mystery') {
            if (r >= 0 && r < unopenedBoxes.length) {
              const targetBox = unopenedBoxes[r];
              if (targetBox) {
                window.dispatchEvent(
                  new CustomEvent('snake-trigger-open-mystery-box', {
                    detail: { boxId: targetBox.id },
                  }),
                );
              }
            } else {
              soundManager.playMenuSelect();
              rewardsSubViewRef.current = 'hub';
              setRewardsSubView('hub');
              rewardsFocusRowRef.current = 3;
              setRewardsFocusRow(3);
            }
          } else {
            // achievements subview
            if (r >= 0 && r < ACHIEVEMENTS_CATALOG.length) {
              const def = ACHIEVEMENTS_CATALOG[r];
              if (def) handleClaimAchievementReward(def.id);
            } else {
              soundManager.playMenuSelect();
              rewardsSubViewRef.current = 'hub';
              setRewardsSubView('hub');
              rewardsFocusRowRef.current = 1;
              setRewardsFocusRow(1);
            }
          }
        }
        return;
      }

      // Shop Controls (Hub + 4 Unified Sections: Snakes | Backgrounds | Musics | Effects)
      if (state === 'shop') {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        const isUp = e.code === 'ArrowUp' || k === 'w';
        const isDown = e.code === 'ArrowDown' || k === 's';
        const isLeft = e.code === 'ArrowLeft' || k === 'a';
        const isRight = e.code === 'ArrowRight' || k === 'd';

        const sec = shopSectionRef.current;

        if (e.code === 'Escape') {
          handleShopBack();
          return;
        }

        // Hub view: 4 category buttons + Back
        if (sec === 'hub') {
          const totalHubRows = SHOP_HUB_SECTIONS.length + 1;
          if (isUp) {
            const next = Math.max(0, shopHubIndexRef.current - 1);
            if (next !== shopHubIndexRef.current) soundManager.playMenuMove();
            shopHubIndexRef.current = next;
            setShopHubIndex(next);
          } else if (isDown) {
            const next = Math.min(totalHubRows - 1, shopHubIndexRef.current + 1);
            if (next !== shopHubIndexRef.current) soundManager.playMenuMove();
            shopHubIndexRef.current = next;
            setShopHubIndex(next);
          } else if (e.code === 'Enter' || e.code === 'Space') {
            const target = SHOP_HUB_SECTIONS[shopHubIndexRef.current];
            if (target) {
              openShopSection(target.id);
            } else {
              handleShopBack();
            }
          }
          return;
        }

        // Resolve active filtered item list & ShopCatalogItem helper for the open sub-section
        type ResolvedShopEntry = {
          id: string;
          shopItem: ShopCatalogItem;
          effectEntry?: ShopEffectCatalogEntry;
        };

        const resolveSectionEntries = (): ResolvedShopEntry[] => {
          if (sec === 'snakes') {
            return getShopSkinsByCategory(shopCategoryRef.current).map((item) => ({
              id: item.id,
              shopItem: item,
            }));
          }
          if (sec === 'backgrounds') {
            return getBackgroundsByShopFilter(shopBgFilterRef.current).flatMap(
              (bg) => {
                const item = getShopItem('backgrounds', bg.id);
                return item ? [{ id: bg.id, shopItem: item }] : [];
              },
            );
          }
          if (sec === 'music') {
            return getMusicByShopFilter(shopMusicFilterRef.current).flatMap(
              (track) => {
                const item = getShopItem('music', track.id);
                return item ? [{ id: track.id, shopItem: item }] : [];
              },
            );
          }
          return getEffectsByShopFilter(shopEffectFilterRef.current).flatMap(
            (effectEntry) => {
              const item = getShopItem(effectEntry.category, effectEntry.id);
              return item
                ? [{ id: effectEntry.id, shopItem: item, effectEntry }]
                : [];
            },
          );
        };

        const entries = resolveSectionEntries();
        const getCurrentEntryIndex = () => {
          if (entries.length === 0) return 0;
          const curId = shopPreviewItemIdRef.current;
          if (curId) {
            const idx = entries.findIndex((it) => it.id === curId);
            if (idx >= 0) return idx;
          }
          return 0;
        };

        // Live Arena Background Peek Bar active
        if (sec === 'backgrounds' && shopLiveBgPeekRef.current) {
          if (isLeft || isRight) {
            if (entries.length > 0) {
              const delta = isRight ? 1 : -1;
              const nextIdx =
                (getCurrentEntryIndex() + delta + entries.length) %
                entries.length;
              const nextEntry = entries[nextIdx];
              if (nextEntry) {
                handleShopPreviewItem(nextEntry.shopItem);
              }
            }
          } else if (e.code === 'Space') {
            soundManager.playMenuSelect();
            shopLiveBgPeekRef.current = false;
            setShopLiveBgPeek(false);
          } else if (e.code === 'Enter') {
            const cur = entries[getCurrentEntryIndex()];
            if (cur) {
              const owned = isCosmeticOwned(
                saveDataRef.current,
                'backgrounds',
                cur.id,
              );
              if (owned) handleShopEquipItem(cur.shopItem);
              else handleShopBuyItem(cur.shopItem);
            }
          }
          return;
        }

        const row = shopFocusRowRef.current;
        const col = shopFocusColRef.current;

        if (isUp) {
          soundManager.playMenuMove();
          const next = stepSubpageRow('skins', row, -1);
          shopFocusRowRef.current = next.row;
          shopFocusColRef.current = next.col;
          setShopFocusRow(next.row);
          setShopFocusCol(next.col);
        } else if (isDown) {
          soundManager.playMenuMove();
          const next = stepSubpageRow('skins', row, 1);
          shopFocusRowRef.current = next.row;
          shopFocusColRef.current = next.col;
          setShopFocusRow(next.row);
          setShopFocusCol(next.col);
        } else if (isLeft || isRight) {
          const delta: -1 | 1 = isRight ? 1 : -1;
          if (row === 0) {
            soundManager.playMenuMove();
            if (sec === 'snakes') {
              const idx = SHOP_SKIN_CATEGORIES.findIndex(
                (c) => c.id === shopCategoryRef.current,
              );
              const nextCat =
                SHOP_SKIN_CATEGORIES[
                  (idx + delta + SHOP_SKIN_CATEGORIES.length) %
                    SHOP_SKIN_CATEGORIES.length
                ];
              if (nextCat) {
                shopCategoryRef.current = nextCat.id;
                setShopCategory(nextCat.id);
                const nextId = resolveDefaultShopItemId('snakes', {
                  skinCategory: nextCat.id,
                });
                shopPreviewItemIdRef.current = nextId;
                setShopPreviewItemId(nextId);
                setShopFeedback(null);
              }
            } else if (sec === 'backgrounds') {
              const bgOrder: readonly ShopBgFilterId[] = [
                'normal',
                'epic',
                'premium',
                'legendary',
              ];
              const idx = Math.max(0, bgOrder.indexOf(shopBgFilterRef.current));
              const nextFilter =
                bgOrder[(idx + delta + bgOrder.length) % bgOrder.length];
              if (nextFilter) {
                shopBgFilterRef.current = nextFilter;
                setShopBgFilter(nextFilter);
                const nextId = resolveDefaultShopItemId('backgrounds', {
                  bgFilter: nextFilter,
                });
                shopPreviewItemIdRef.current = nextId;
                setShopPreviewItemId(nextId);
                setShopFeedback(null);
              }
            } else if (sec === 'music') {
              const musicOrder: readonly ShopMusicFilterId[] = [
                'all',
                'basic',
                'rare',
                'premium',
              ];
              const idx = musicOrder.indexOf(shopMusicFilterRef.current);
              const nextFilter =
                musicOrder[
                  (idx + delta + musicOrder.length) % musicOrder.length
                ];
              if (nextFilter) {
                shopMusicFilterRef.current = nextFilter;
                setShopMusicFilter(nextFilter);
                const nextId = resolveDefaultShopItemId('music', {
                  musicFilter: nextFilter,
                });
                shopPreviewItemIdRef.current = nextId;
                setShopPreviewItemId(nextId);
                setShopFeedback(null);
              }
            } else {
              const effectOrder: readonly ShopEffectFilterId[] = [
                'sound',
                'click',
                'visual',
                'packs',
              ];
              const idx = effectOrder.indexOf(shopEffectFilterRef.current);
              const nextFilter =
                effectOrder[
                  (idx + delta + effectOrder.length) % effectOrder.length
                ];
              if (nextFilter) {
                shopEffectFilterRef.current = nextFilter;
                setShopEffectFilter(nextFilter);
                const nextId = resolveDefaultShopItemId('effects', {
                  effectFilter: nextFilter,
                });
                shopPreviewItemIdRef.current = nextId;
                setShopPreviewItemId(nextId);
                setShopFeedback(null);
              }
            }
          } else if (row === 1) {
            if (entries.length > 0) {
              const curIdx = getCurrentEntryIndex();
              const nextIdx =
                (curIdx + delta + entries.length) % entries.length;
              const nextEntry = entries[nextIdx];
              if (nextEntry) {
                handleShopPreviewItem(nextEntry.shopItem);
              }
            }
          } else {
            const nextCol = stepSubpageCol('skins', row, col, delta);
            if (nextCol !== null) {
              soundManager.playMenuMove();
              shopFocusColRef.current = nextCol;
              setShopFocusCol(nextCol);
            }
          }
        } else if (e.code === 'Space') {
          const cur = entries[getCurrentEntryIndex()];
          if (sec === 'backgrounds') {
            soundManager.playMenuSelect();
            setShopLiveBgPeek((p) => !p);
          } else if (sec === 'music' && cur) {
            handleToggleTrackPreview(cur.id as MusicTrackId);
          } else if (sec === 'effects' && cur?.effectEntry) {
            handleShopPreviewEffect(cur.effectEntry);
          }
        } else if (e.code === 'Enter') {
          if (row === 0) {
            soundManager.playMenuMove();
            shopFocusRowRef.current = 1;
            shopFocusColRef.current = 0;
            setShopFocusRow(1);
            setShopFocusCol(0);
          } else if (row === 2 && col === 1) {
            handleShopBack();
          } else {
            const cur = entries[getCurrentEntryIndex()];
            if (cur) {
              const owned = isCosmeticOwned(
                saveDataRef.current,
                cur.shopItem.category,
                cur.shopItem.id,
              );
              if (owned) handleShopEquipItem(cur.shopItem);
              else handleShopBuyItem(cur.shopItem);
            }
          }
        }
        return;
      }

      // Player Profile Controls (rows 0..2: 0 input, 1 Save, 2 Back)
      if (state === 'profile') {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        if (e.code === 'Escape') {
          soundManager.playMenuSelect();
          setGameState('title');
          return;
        }
        if (e.code === 'ArrowUp' || k === 'w') {
          const next = Math.max(0, profileFocusRowRef.current - 1);
          if (next !== profileFocusRowRef.current) soundManager.playMenuMove();
          profileFocusRowRef.current = next;
          setProfileFocusRow(next);
        } else if (e.code === 'ArrowDown' || k === 's') {
          const next = Math.min(2, profileFocusRowRef.current + 1);
          if (next !== profileFocusRowRef.current) soundManager.playMenuMove();
          profileFocusRowRef.current = next;
          setProfileFocusRow(next);
        } else if (e.code === 'Enter') {
          const row = profileFocusRowRef.current;
          if (row === 0 || row === 1) {
            soundManager.playMenuSelect();
            window.dispatchEvent(new CustomEvent('snake-trigger-profile-save'));
          } else if (row === 2) {
            soundManager.playMenuSelect();
            setGameState('title');
          }
        }
        return;
      }

      // Level Select Controls: Horizontal-only navigation across 50 Sequential Levels
      if (state === 'levels') {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        const cur = levelSelectFocusIndexRef.current;
        const backIdx = TOTAL_LEVELS;

        if (e.code === 'Escape') {
          clearLockedLevelMessage();
          soundManager.playMenuSelect();
          setGameState(
            playzoneOriginRef.current === 'multiplayer'
              ? 'multiplayer'
              : 'playzone',
          );
          return;
        }
        // Disable vertical navigation (Up/Down/W/S) completely in Campaign Map
        if (
          e.code === 'ArrowUp' ||
          k === 'w' ||
          e.code === 'ArrowDown' ||
          k === 's'
        ) {
          e.preventDefault();
          return;
        }
        if (e.code === 'ArrowLeft' || k === 'a') {
          e.preventDefault();
          const next = stepHorizontalCampaignIndex(cur, 'left');
          if (next !== cur) {
            soundManager.playMenuMove();
            levelSelectFocusIndexRef.current = next;
            setLevelSelectFocusIndex(next);
          }
          clearLockedLevelMessage();
        } else if (e.code === 'ArrowRight' || k === 'd') {
          e.preventDefault();
          const next = stepHorizontalCampaignIndex(cur, 'right');
          if (next !== cur) {
            soundManager.playMenuMove();
            levelSelectFocusIndexRef.current = next;
            setLevelSelectFocusIndex(next);
          }
          clearLockedLevelMessage();
        } else if (e.code === 'Enter') {
          if (cur === backIdx) {
            clearLockedLevelMessage();
            soundManager.playMenuSelect();
            setGameState(
              playzoneOriginRef.current === 'multiplayer'
                ? 'multiplayer'
                : 'playzone',
            );
          } else {
            const lvl = cur + 1;
            const entry = saveDataRef.current.levels[lvl];
            if (entry?.unlocked) {
              clearLockedLevelMessage();
              soundManager.playMenuSelect();
              activeConfigLevelNumberRef.current = lvl;
              setActiveConfigLevelNumber(lvl);
              levelConfigFocusRowRef.current = 7;
              levelConfigFocusColRef.current = 0;
              setLevelConfigFocusRow(7);
              setLevelConfigFocusCol(0);
              setGameState('levelconfig');
            } else {
              soundManager.playCollision();
              showLockedLevelMessage(lvl);
            }
          }
        }
        return;
      }

      // Level Config Controls (rows 0..8)
      if (state === 'levelconfig') {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        const lvl = activeConfigLevelNumberRef.current;
        const entry = saveDataRef.current.levels[lvl];
        if (!entry) return;
        const cfg = entry.config;
        const row = levelConfigFocusRowRef.current;
        const col = levelConfigFocusColRef.current;

        if (e.code === 'Escape') {
          soundManager.playMenuSelect();
          setGameState('levels');
          return;
        }
        if (e.code === 'ArrowUp' || k === 'w') {
          const next = Math.max(0, row - 1);
          if (next !== row) soundManager.playMenuMove();
          levelConfigFocusRowRef.current = next;
          setLevelConfigFocusRow(next);
        } else if (e.code === 'ArrowDown' || k === 's') {
          const next = Math.min(8, row + 1);
          if (next !== row) soundManager.playMenuMove();
          levelConfigFocusRowRef.current = next;
          setLevelConfigFocusRow(next);
        } else if (
          e.code === 'ArrowLeft' ||
          k === 'a' ||
          e.code === 'ArrowRight' ||
          k === 'd'
        ) {
          const delta: -1 | 1 =
            e.code === 'ArrowRight' || k === 'd' ? 1 : -1;
          const stepArr = <T,>(arr: readonly T[], val: T): T => {
            const i = arr.indexOf(val);
            const safe = i >= 0 ? i : 0;
            return arr[(safe + delta + arr.length) % arr.length];
          };
          if (row === 0) {
            handleUpdateLevelConfig(lvl, {
              botCount: stepArr([1, 2, 3, 4, 5] as const, cfg.botCount),
            });
          } else if (row === 1) {
            handleUpdateLevelConfig(lvl, {
              botDifficulty: stepArr(
                ['easy', 'normal', 'hard'] as BotDifficulty[],
                cfg.botDifficulty,
              ),
            });
          } else if (row === 2) {
            handleUpdateLevelConfig(lvl, {
              gameSpeed: stepArr(
                ['slow', 'normal', 'fast'] as LevelGameSpeed[],
                cfg.gameSpeed,
              ),
            });
          } else if (row === 3) {
            handleUpdateLevelConfig(lvl, {
              backgroundId: stepArr(
                saveDataRef.current.ownedBackgrounds,
                cfg.backgroundId,
              ),
            });
          } else if (row === 4) {
            handleUpdateLevelConfig(lvl, {
              musicTrackId: stepArr(
                saveDataRef.current.ownedMusic,
                cfg.musicTrackId,
              ),
            });
          } else if (row === 5) {
            handleUpdateLevelConfig(lvl, {
              playerSkinId: stepArr(
                saveDataRef.current.ownedSkins,
                cfg.playerSkinId,
              ),
            });
          } else if (row === 6) {
            handleUpdateLevelConfig(lvl, {
              botSkinMode: cfg.botSkinMode === 'auto' ? 'custom' : 'auto',
            });
          } else if (row === 7) {
            soundManager.playMenuMove();
            const nextCol: 0 | 1 = col === 0 ? 1 : 0;
            levelConfigFocusColRef.current = nextCol;
            setLevelConfigFocusCol(nextCol);
          }
        } else if (e.code === 'Enter') {
          if (row === 8) {
            soundManager.playMenuSelect();
            setGameState('levels');
          } else if (row === 7 && col === 1) {
            handleRandomizeLevelConfig(lvl);
          } else {
            soundManager.playMenuSelect();
            requestStartLevel(lvl);
          }
        }
        return;
      }

      // Customization Hub & Subpage Controls
      if (state === 'customizations' || state === 'skins') {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        const mode =
          state === 'skins' ? 'subpage' : customizationScreenModeRef.current;

        if (mode === 'hub') {
          if (e.code === 'Escape') {
            exitCustomizations();
            return;
          }
          if (e.code === 'ArrowUp' || k === 'w') {
            soundManager.playMenuMove();
            const next = stepHubIndex(customizationHubIndexRef.current, -1);
            customizationHubIndexRef.current = next;
            setCustomizationHubIndex(next);
            return;
          }
          if (e.code === 'ArrowDown' || k === 's') {
            soundManager.playMenuMove();
            const next = stepHubIndex(customizationHubIndexRef.current, 1);
            customizationHubIndexRef.current = next;
            setCustomizationHubIndex(next);
            return;
          }
          if (e.code === 'Enter') {
            const item =
              CUSTOMIZATION_HUB_ITEMS[customizationHubIndexRef.current];
            if (item) {
              if (item.id === 'back') {
                exitCustomizations();
              } else {
                openCustomizationCategory(item.id);
              }
            }
          }
          return;
        }

        if (liveBgPeekRef.current) {
          if (e.code === 'Escape') {
            soundManager.playMenuSelect();
            setLiveBgPeek(false);
            return;
          }
          if (e.code === 'ArrowLeft' || k === 'a') {
            soundManager.playMenuMove();
            setLivePeekFocusIndex((prev) => stepLivePeekFocus(prev, -1));
            return;
          }
          if (e.code === 'ArrowRight' || k === 'd') {
            soundManager.playMenuMove();
            setLivePeekFocusIndex((prev) => stepLivePeekFocus(prev, 1));
            return;
          }
          if (e.code === 'Enter') {
            const idx = livePeekFocusIndexRef.current;
            if (idx === 0) {
              stepBgCarousel(-1);
            } else if (idx === 1) {
              stepBgCarousel(1);
            } else if (idx === 2) {
              const focused = BACKGROUND_THEMES[bgCarouselIndexRef.current];
              if (focused) {
                handleSelectOrPurchaseCosmetic('backgrounds', focused.id);
              }
            } else {
              soundManager.playMenuSelect();
              setLiveBgPeek(false);
            }
          }
          return;
        }

        if (e.code === 'Escape') {
          if (state === 'skins') {
            exitCustomizations();
          } else {
            backToCustomizationHub();
          }
          return;
        }

        const activeCat =
          state === 'skins' ? 'skins' : customizationCategoryRef.current;
        const row = customSubFocusRowRef.current;
        const col = customSubFocusColRef.current;

        if (e.code === 'ArrowUp' || k === 'w') {
          soundManager.playMenuMove();
          const next = stepSubpageRow(activeCat, row, -1);
          customSubFocusRowRef.current = next.row;
          customSubFocusColRef.current = next.col;
          setCustomSubFocusRow(next.row);
          setCustomSubFocusCol(next.col);
          return;
        }

        if (e.code === 'ArrowDown' || k === 's') {
          soundManager.playMenuMove();
          const next = stepSubpageRow(activeCat, row, 1);
          customSubFocusRowRef.current = next.row;
          customSubFocusColRef.current = next.col;
          setCustomSubFocusRow(next.row);
          setCustomSubFocusCol(next.col);
          return;
        }

        const isLeft = e.code === 'ArrowLeft' || k === 'a';
        const isRight = e.code === 'ArrowRight' || k === 'd';

        if (isLeft || isRight) {
          const delta: -1 | 1 = isRight ? 1 : -1;
          const cur = settingsRef.current;

          if (activeCat === 'skins') {
            if (row === 0) {
              const order: readonly SkinCategoryId[] = [
                'normal',
                'epic',
                'premium',
                'legendary',
              ];
              const curIdx = order.indexOf(skinCategoryRef.current);
              const nextCat =
                order[(curIdx + delta + order.length) % order.length];
              if (nextCat) {
                handleSelectSkinCategory(nextCat);
              }
            } else if (row === 1) {
              stepSkinCarousel(delta);
            } else {
              const nextCol = stepSubpageCol('skins', row, col, delta);
              if (nextCol !== null) {
                soundManager.playMenuMove();
                customSubFocusColRef.current = nextCol;
                setCustomSubFocusCol(nextCol);
              }
            }
            return;
          }

          if (activeCat === 'backgrounds') {
            if (row === 0 || row === 1) {
              stepBgCarousel(delta);
            } else {
              const nextCol = stepSubpageCol('backgrounds', row, col, delta);
              if (nextCol !== null) {
                soundManager.playMenuMove();
                customSubFocusColRef.current = nextCol;
                setCustomSubFocusCol(nextCol);
              }
            }
            return;
          }

          if (activeCat === 'music') {
            if (row === 0) {
              soundManager.playMenuMove();
              handleUpdateSettings({ musicEnabled: !cur.musicEnabled });
            } else if (row === 1) {
              soundManager.playMenuMove();
              handleUpdateSettings({
                musicVolume: adjustClampedPercent01(cur.musicVolume, delta * 5),
              });
            } else {
              const nextCol = stepSubpageCol('music', row, col, delta);
              if (nextCol !== null) {
                soundManager.playMenuMove();
                customSubFocusColRef.current = nextCol;
                setCustomSubFocusCol(nextCol);
              }
            }
            return;
          }

          if (activeCat === 'effects') {
            if (row === 0) {
              soundManager.playMenuMove();
              handleUpdateSettings({ soundEnabled: !cur.soundEnabled });
            } else if (row === 1) {
              soundManager.playMenuMove();
              handleUpdateSettings({
                sfxVolume: adjustClampedPercent01(cur.sfxVolume, delta * 5),
              });
            } else if (row >= 2 && row < 2 + SFX_ORDER.length) {
              const nextCol = stepSubpageCol('effects', row, col, delta);
              if (nextCol !== null) {
                soundManager.playMenuMove();
                customSubFocusColRef.current = nextCol;
                setCustomSubFocusCol(nextCol);
              }
            } else if (row === 8) {
              soundManager.playMenuMove();
              handleUpdateSettings({
                vfx: {
                  ...cur.vfx,
                  intensity: adjustClampedPercent01(
                    cur.vfx.intensity,
                    delta * 5,
                  ),
                },
              });
            } else if (row >= 9 && row < 9 + VFX_ORDER.length) {
              const key = VFX_ORDER[row - 9];
              if (key) {
                soundManager.playMenuMove();
                handleUpdateSettings({
                  vfx: { ...cur.vfx, [key]: !cur.vfx[key] },
                });
              }
            } else if (
              row >= EFFECTS_LIBRARY_START_ROW &&
              row < EFFECTS_BACK_ROW
            ) {
              const nextCol = stepSubpageCol('effects', row, col, delta);
              if (nextCol !== null) {
                soundManager.playMenuMove();
                customSubFocusColRef.current = nextCol;
                setCustomSubFocusCol(nextCol);
              }
            }
            return;
          }
          return;
        }

        if (e.code === 'Enter') {
          const cur = settingsRef.current;

          if (activeCat === 'skins') {
            if (row === 0) {
              soundManager.playMenuMove();
              customSubFocusRowRef.current = 1;
              customSubFocusColRef.current = 0;
              setCustomSubFocusRow(1);
              setCustomSubFocusCol(0);
            } else if (row === 2 && col === 1) {
              if (state === 'skins') exitCustomizations();
              else backToCustomizationHub();
            } else {
              const catSkins = getSkinsByCategory(skinCategoryRef.current);
              const focused = catSkins[skinCarouselIndexRef.current];
              if (focused) {
                handleSelectOrPurchaseCosmetic('skins', focused.id);
              }
            }
            return;
          }

          if (activeCat === 'backgrounds') {
            if (row === 0) {
              soundManager.playMenuSelect();
              setLivePeekFocusIndex(2);
              setLiveBgPeek(true);
            } else if (row === 2 && col === 1) {
              backToCustomizationHub();
            } else {
              const focused = BACKGROUND_THEMES[bgCarouselIndexRef.current];
              if (focused) {
                handleSelectOrPurchaseCosmetic('backgrounds', focused.id);
              }
            }
            return;
          }

          if (activeCat === 'music') {
            if (row === 0) {
              soundManager.playMenuSelect();
              handleUpdateSettings({ musicEnabled: !cur.musicEnabled });
            } else if (row === 1) {
              soundManager.playMenuMove();
              handleUpdateSettings({
                musicVolume: adjustClampedPercent01(cur.musicVolume, 5),
              });
            } else if (row >= 2 && row < 2 + MUSIC_TRACKS.length) {
              const track = MUSIC_TRACKS[row - 2];
              if (track) {
                if (col === 0) {
                  handleToggleTrackPreview(track.id);
                } else {
                  handleSelectOrPurchaseCosmetic('music', track.id);
                }
              }
            } else if (row === 2 + MUSIC_TRACKS.length) {
              backToCustomizationHub();
            }
            return;
          }

          if (activeCat === 'effects') {
            if (row === 0) {
              soundManager.playMenuSelect();
              handleUpdateSettings({ soundEnabled: !cur.soundEnabled });
            } else if (row === 1) {
              soundManager.playMenuMove();
              handleUpdateSettings({
                sfxVolume: adjustClampedPercent01(cur.sfxVolume, 5),
              });
            } else if (row >= 2 && row < 2 + SFX_ORDER.length) {
              const key = SFX_ORDER[row - 2];
              if (key) {
                if (col === 0) {
                  handlePreviewSfx(key);
                } else {
                  soundManager.playMenuSelect();
                  handleUpdateSettings({
                    sfxToggles: {
                      ...cur.sfxToggles,
                      [key]: !cur.sfxToggles[key],
                    },
                  });
                }
              }
            } else if (row === 8) {
              soundManager.playMenuMove();
              handleUpdateSettings({
                vfx: {
                  ...cur.vfx,
                  intensity: adjustClampedPercent01(cur.vfx.intensity, 5),
                },
              });
            } else if (row >= 9 && row < 9 + VFX_ORDER.length) {
              const key = VFX_ORDER[row - 9];
              if (key) {
                soundManager.playMenuSelect();
                handleUpdateSettings({
                  vfx: { ...cur.vfx, [key]: !cur.vfx[key] },
                });
              }
            } else if (
              row >= EFFECTS_LIBRARY_START_ROW &&
              row < EFFECTS_BACK_ROW
            ) {
              const fx = SOUND_EFFECTS[row - EFFECTS_LIBRARY_START_ROW];
              if (fx) {
                if (col === 0) {
                  soundManager.previewSoundEffect(fx.id);
                } else {
                  handleUpdateSettings({ selectedSoundEffectId: fx.id });
                  soundManager.previewSoundEffect(fx.id);
                }
              }
            } else if (row === EFFECTS_BACK_ROW) {
              backToCustomizationHub();
            }
          }
        }
        return;
      }

      // Multiplayer Menu Controls
      if (state === 'multiplayer') {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        const count = MULTIPLAYER_OPTIONS.length;
        if (e.code === 'ArrowUp' || k === 'w') {
          soundManager.playMenuMove();
          const next = (multiplayerSelectedRef.current - 1 + count) % count;
          multiplayerSelectedRef.current = next;
          setMultiplayerSelectedIndex(next);
        } else if (e.code === 'ArrowDown' || k === 's') {
          soundManager.playMenuMove();
          const next = (multiplayerSelectedRef.current + 1) % count;
          multiplayerSelectedRef.current = next;
          setMultiplayerSelectedIndex(next);
        } else if (e.code === 'Enter') {
          const option = MULTIPLAYER_OPTIONS[multiplayerSelectedRef.current];
          if (option) activateMultiplayerOption(option.id);
        } else if (e.code === 'Escape') {
          soundManager.playMenuSelect();
          setGameState('playzone');
        }
        return;
      }

      // Multiplayer Room Form & Lobby Controls (defer native keyboard behavior to inputs/selects/buttons)
      if (state === 'room') {
        if (e.repeat) return;
        if (e.code === 'Escape' && !p2pLobbyRef.current) {
          soundManager.playMenuSelect();
          teardownP2PSession(null);
          setGameState('multiplayer');
        }
        return;
      }

      // Bot Setup Controls
      if (state === 'botsetup') {
        const k = e.key.toLowerCase();
        const isVertKey =
          e.code === 'ArrowUp' ||
          k === 'w' ||
          e.code === 'ArrowDown' ||
          k === 's';
        if (e.repeat && !isVertKey) return;
        const botCountChoices: BotMatchCount[] = [1, 2, 3, 5, 10];
        const botSpeedChoices: BotSpeed[] = ['slow', 'medium', 'fast'];

        if (e.code === 'Escape') {
          soundManager.playMenuSelect();
          setGameState('playzone');
        } else if (e.code === 'ArrowUp' || k === 'w') {
          const next = Math.max(0, botSetupFocusRowRef.current - 1);
          if (next !== botSetupFocusRowRef.current) soundManager.playMenuMove();
          botSetupFocusRowRef.current = next;
          setBotSetupFocusRow(next);
        } else if (e.code === 'ArrowDown' || k === 's') {
          const next = Math.min(3, botSetupFocusRowRef.current + 1);
          if (next !== botSetupFocusRowRef.current) soundManager.playMenuMove();
          botSetupFocusRowRef.current = next;
          setBotSetupFocusRow(next);
        } else if (e.code === 'ArrowLeft' || k === 'a') {
          const row = botSetupFocusRowRef.current;
          if (row === 0) {
            soundManager.playMenuMove();
            const idx = Math.max(0, botCountChoices.indexOf(botCountRef.current));
            const nextCount =
              botCountChoices[
                (idx + botCountChoices.length - 1) % botCountChoices.length
              ];
            botCountRef.current = nextCount;
            setBotCount(nextCount);
          } else if (row === 1) {
            soundManager.playMenuMove();
            const idx = botSpeedChoices.indexOf(botSpeedRef.current);
            setBotSpeed(botSpeedChoices[(idx + 2) % 3]);
          }
        } else if (e.code === 'ArrowRight' || k === 'd') {
          const row = botSetupFocusRowRef.current;
          if (row === 0) {
            soundManager.playMenuMove();
            const idx = Math.max(0, botCountChoices.indexOf(botCountRef.current));
            const nextCount = botCountChoices[(idx + 1) % botCountChoices.length];
            botCountRef.current = nextCount;
            setBotCount(nextCount);
          } else if (row === 1) {
            soundManager.playMenuMove();
            const idx = botSpeedChoices.indexOf(botSpeedRef.current);
            setBotSpeed(botSpeedChoices[(idx + 1) % 3]);
          }
        } else if (e.code === 'Enter') {
          soundManager.playMenuSelect();
          if (botSetupFocusRowRef.current === 3) {
            setGameState('playzone');
          } else {
            requestStartBotMatch();
          }
        }
        return;
      }

      // Settings Controls (Dynamic rows: 0..6 base, optional row 7 for equipped power snake ability, then Customizations & Back)
      if (state === 'settings') {
        if (e.repeat) return;
        const k = e.key.toLowerCase();
        const layout = getSettingsRowLayout(
          settingsRef.current.selectedSkinId,
          saveDataRef.current.ownedSkins,
        );
        const totalRows = layout.totalRows;
        const speedOrder: SpeedPreset[] = ['relaxed', 'standard', 'fast'];

        const toggleEquippedAbility = () => {
          const cur = settingsRef.current;
          if (!layout.equippedPowerAbility) return;
          if (layout.equippedPowerAbility.id === 'infinite-magnet') {
            handleUpdateSettings({
              infiniteMagnetEnabled: !cur.infiniteMagnetEnabled,
            });
          } else if (layout.equippedPowerAbility.id === 'infinite-shield') {
            handleUpdateSettings({
              infiniteShieldEnabled: !cur.infiniteShieldEnabled,
            });
          } else if (layout.equippedPowerAbility.id === 'triple-fruit') {
            handleUpdateSettings({
              tripleFruitEnabled: !cur.tripleFruitEnabled,
            });
          }
        };

        if (e.code === 'Escape') {
          soundManager.playMenuSelect();
          setGameState('title');
          return;
        }
        if (e.code === 'ArrowUp' || k === 'w') {
          const currentRow = Math.min(settingsFocusRowRef.current, totalRows - 1);
          const next = Math.max(0, currentRow - 1);
          if (next !== currentRow) soundManager.playMenuMove();
          settingsFocusRowRef.current = next;
          setSettingsFocusRow(next);
          return;
        }
        if (e.code === 'ArrowDown' || k === 's') {
          const currentRow = Math.min(settingsFocusRowRef.current, totalRows - 1);
          const next = Math.min(totalRows - 1, currentRow + 1);
          if (next !== currentRow) soundManager.playMenuMove();
          settingsFocusRowRef.current = next;
          setSettingsFocusRow(next);
          return;
        }

        const isLeft = e.code === 'ArrowLeft' || k === 'a';
        const isRight = e.code === 'ArrowRight' || k === 'd';
        if (isLeft || isRight) {
          const delta = isRight ? 1 : -1;
          const row = settingsFocusRowRef.current;
          const cur = settingsRef.current;

          if (row === 0) {
            soundManager.playMenuMove();
            handleUpdateSettings({ muted: !cur.muted });
          } else if (row === 1) {
            soundManager.playMenuMove();
            handleUpdateSettings({ musicEnabled: !cur.musicEnabled });
          } else if (row === 2) {
            soundManager.playMenuMove();
            const nextVol =
              Math.round(
                Math.min(1, Math.max(0, cur.musicVolume + delta * 0.05)) * 100,
              ) / 100;
            handleUpdateSettings({ musicVolume: nextVol });
          } else if (row === 3) {
            soundManager.playMenuMove();
            handleUpdateSettings({ soundEnabled: !cur.soundEnabled });
          } else if (row === 4) {
            soundManager.playMenuMove();
            const nextVol =
              Math.round(
                Math.min(1, Math.max(0, cur.sfxVolume + delta * 0.05)) * 100,
              ) / 100;
            handleUpdateSettings({ sfxVolume: nextVol });
          } else if (row === 5) {
            soundManager.playMenuMove();
            const idx = speedOrder.indexOf(cur.speedPreset);
            const nextPreset = speedOrder[(idx + (delta > 0 ? 1 : 2)) % 3];
            handleUpdateSettings({ speedPreset: nextPreset });
          } else if (row === 6) {
            soundManager.playMenuMove();
            handleUpdateSettings({
              backgroundSnakesEnabled: !cur.backgroundSnakesEnabled,
            });
          } else if (
            layout.abilityRow !== null &&
            row === layout.abilityRow &&
            layout.equippedPowerAbility
          ) {
            soundManager.playMenuMove();
            toggleEquippedAbility();
          }
          return;
        }

        if (e.code === 'Enter') {
          const row = settingsFocusRowRef.current;
          const cur = settingsRef.current;
          if (row === 0) {
            soundManager.playMenuSelect();
            handleUpdateSettings({ muted: !cur.muted });
          } else if (row === 1) {
            soundManager.playMenuSelect();
            handleUpdateSettings({ musicEnabled: !cur.musicEnabled });
          } else if (row === 3) {
            soundManager.playMenuSelect();
            handleUpdateSettings({ soundEnabled: !cur.soundEnabled });
          } else if (row === 5) {
            soundManager.playMenuSelect();
            const idx = speedOrder.indexOf(cur.speedPreset);
            handleUpdateSettings({ speedPreset: speedOrder[(idx + 1) % 3] });
          } else if (row === 6) {
            soundManager.playMenuSelect();
            handleUpdateSettings({
              backgroundSnakesEnabled: !cur.backgroundSnakesEnabled,
            });
          } else if (
            layout.abilityRow !== null &&
            row === layout.abilityRow &&
            layout.equippedPowerAbility
          ) {
            soundManager.playMenuSelect();
            toggleEquippedAbility();
          } else if (row === layout.customizationsRow) {
            soundManager.playMenuSelect();
            openCustomizations('skins', 'settings');
          } else if (row === layout.backRow) {
            soundManager.playMenuSelect();
            setGameState('title');
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === heldRepeatCode) {
        clearHeldRepeat();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearHeldRepeat);
    return () => {
      clearHeldRepeat();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', clearHeldRepeat);
    };
  }, [
    activateMainMenuOption,
    activateMultiplayerOption,
    activatePlayzoneOption,
    backToCustomizationHub,
    exitCustomizations,
    goToLevelSelect,
    goToMainMenu,
    goToPlayzone,
    handleClaimAchievementReward,
    handleClaimDailyReward,
    handleModeSetupFocusChange,
    handlePreviewSfx,
    handleRandomizeLevelConfig,
    handleSelectOrPurchaseCosmetic,
    handleShopBuyItem,
    handleShopEquipItem,
    handleShopBack,
    handleShopPreviewEffect,
    handleShopPreviewItem,
    handleToggleTrackPreview,
    handleUpdateLevelConfig,
    handleUpdateLimitedConfig,
    handleUpdateOpenWorldConfig,
    handleUpdateSettings,
    handleUpdateSnake3DConfig,
    openCustomizationCategory,
    openCustomizations,
    openShopSection,
    pauseGame,
    requestStart3DSnake,
    requestStartBotMatch,
    requestStartLevel,
    requestStartLimitedTime,
    requestStartOpenWorld,
    resolveDefaultShopItemId,
    restartActiveMode,
    resumeGame,
    stepBgCarousel,
    stepSkinCarousel,
    togglePause,
  ]);

  // Touch swipe controls for mobile/tablet playability (3D Snake is PC-only)
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'playing' || gameModeRef.current === '3d') return;
    const touch = e.touches[0];
    if (touch) {
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (
      gameStateRef.current !== 'playing' ||
      gameModeRef.current === '3d' ||
      !touchStartRef.current
    ) {
      return;
    }
    const touch = e.touches[0];
    if (!touch) return;

    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    const threshold = 22;

    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    const dir: Direction =
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? 'RIGHT'
          : 'LEFT'
        : dy > 0
          ? 'DOWN'
          : 'UP';

    const nowMs = performance.now();
    if (gameModeRef.current === 'single' && snakeStateRef.current) {
      const prevQueueLen = snakeStateRef.current.directionQueue.length;
      const next = enqueueDirection(snakeStateRef.current, dir);
      if (next !== snakeStateRef.current) {
        snakeStateRef.current = next;
        const intervalMs = getEffectiveIntervalMs(
          getTickIntervalMs(next.score, settingsRef.current.speedPreset),
          next,
        );
        if (
          prevQueueLen === 0 &&
          nowMs - lastFastTurnAtRef.current >= intervalMs * 0.85
        ) {
          tickAccumulatorRef.current =
            tickAccumulatorRef.current >= intervalMs * 0.38
              ? Math.max(tickAccumulatorRef.current, intervalMs)
              : Math.max(tickAccumulatorRef.current, intervalMs * 0.65);
          lastFastTurnAtRef.current = nowMs;
        }
        soundManager.playTurn();
      }
    } else if (
      (gameModeRef.current === 'bots' || gameModeRef.current === 'level') &&
      botMatchRef.current
    ) {
      const prevQueueLen = botMatchRef.current.snakes[0]?.directionQueue.length ?? 0;
      const next = enqueuePlayerBotMatchDirection(botMatchRef.current, dir);
      if (next !== botMatchRef.current) {
        const lvlCfg =
          gameModeRef.current === 'level' ? activeLevelConfigRef.current : null;
        const effectivePreset = lvlCfg
          ? levelSpeedToPresets(lvlCfg.gameSpeed).speedPreset
          : settingsRef.current.speedPreset;
        const nextPlayer = next.snakes[0];
        if (nextPlayer && prevQueueLen === 0) {
          const intervalMs = getEffectiveIntervalMs(
            getTickIntervalMs(nextPlayer.score, effectivePreset),
            nextPlayer,
          );
          if (nowMs - lastFastTurnAtRef.current >= intervalMs * 0.85) {
            nextPlayer.moveAccumulatorMs =
              nextPlayer.moveAccumulatorMs >= intervalMs * 0.38
                ? Math.max(nextPlayer.moveAccumulatorMs, intervalMs)
                : Math.max(nextPlayer.moveAccumulatorMs, intervalMs * 0.65);
            lastFastTurnAtRef.current = nowMs;
          }
        }
        botMatchRef.current = next;
        soundManager.playTurn();
      }
    } else if (gameModeRef.current === 'limited' && limitedMatchRef.current) {
      const prevQueueLen = limitedMatchRef.current.snake.directionQueue.length;
      const next = enqueueLimitedTimeDirection(limitedMatchRef.current, dir);
      if (next !== limitedMatchRef.current) {
        const intervalMs = getEffectiveIntervalMs(
          getTickIntervalMs(next.snake.score, settingsRef.current.speedPreset),
          next.snake,
        );
        if (
          prevQueueLen === 0 &&
          nowMs - lastFastTurnAtRef.current >= intervalMs * 0.85
        ) {
          next.tickAccumulatorMs =
            next.tickAccumulatorMs >= intervalMs * 0.38
              ? Math.max(next.tickAccumulatorMs, intervalMs)
              : Math.max(next.tickAccumulatorMs, intervalMs * 0.65);
          lastFastTurnAtRef.current = nowMs;
        }
        limitedMatchRef.current = next;
        soundManager.playTurn();
      }
    } else if (
      gameModeRef.current === 'openworld' &&
      openWorldMatchRef.current
    ) {
      const next = enqueueOpenWorldPlayerDirection(
        openWorldMatchRef.current,
        dir,
      );
      if (next !== openWorldMatchRef.current) {
        openWorldMatchRef.current = next;
        soundManager.playTurn();
      }
    } else if (gameModeRef.current === 'p2p') {
      if (
        p2pRoleRef.current === 'host' &&
        p2pHostGameRef.current &&
        p2pLocalPlayerIdRef.current
      ) {
        const next = enqueueP2PPlayerDirection(
          p2pHostGameRef.current,
          p2pLocalPlayerIdRef.current,
          dir,
          ++p2pLocalInputSeqRef.current,
        );
        if (next !== p2pHostGameRef.current) {
          p2pHostGameRef.current = next;
          soundManager.playTurn();
        }
      } else if (
        p2pRoleRef.current === 'guest' &&
        guestSessionRef.current
      ) {
        if (guestSessionRef.current.sendInput(dir)) {
          soundManager.playTurn();
        }
      }
    }
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const activeSkinIdForHud =
    gameMode === 'level' && activeLevelNumber !== null
      ? (saveData.levels[activeLevelNumber]?.config.playerSkinId ??
        settings.selectedSkinId)
      : gameMode === 'limited'
        ? limitedConfig.skinId
        : gameMode === 'openworld'
          ? openWorldConfig.skinId
          : gameMode === '3d'
            ? snake3dConfig.skinId
            : settings.selectedSkinId;

  const is3dActive =
    gameMode === '3d' &&
    (gameState === 'playing' ||
      gameState === 'paused' ||
      gameState === 'dying' ||
      gameState === 'gameover');

  return (
    <div
      ref={containerRef}
      data-hide-cursor={shouldHideCursor ? 'true' : undefined}
      className="relative h-dvh w-screen overflow-hidden bg-black text-white"
    >
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        className={is3dActive ? 'hidden' : 'block h-full w-full'}
      />

      {is3dActive && (
        <Snake3DCanvas
          simStateRef={snake3dStateRef}
          gameState={gameState}
          backgroundId={snake3dConfig.backgroundId}
          minimapCanvasRef={snake3dMinimapCanvasRef}
        />
      )}

      <MenuScreens
        gameState={gameState}
        highScore={highScore}
        saveData={saveData}
        selectedIndex={menuSelectedIndex}
        multiplayerSelectedIndex={multiplayerSelectedIndex}
        customizationScreenMode={customizationScreenMode}
        customizationHubIndex={customizationHubIndex}
        customizationCategory={customizationCategory}
        customSubFocusRow={customSubFocusRow}
        customSubFocusCol={customSubFocusCol}
        livePeekFocusIndex={livePeekFocusIndex}
        skinCategory={skinCategory}
        skinCarouselIndex={skinCarouselIndex}
        bgCarouselIndex={bgCarouselIndex}
        liveBgPeek={liveBgPeek}
        previewingTrackId={previewingTrackId}
        customNoticeMessage={customNoticeMessage}
        rewardsSubView={rewardsSubView}
        rewardsFocusRow={rewardsFocusRow}
        rewardsClaimToast={rewardsClaimToast}
        spinWheelResult={spinWheelResult}
        shopSection={shopSection}
        shopHubIndex={shopHubIndex}
        shopCategory={shopCategory}
        shopBgFilter={shopBgFilter}
        shopMusicFilter={shopMusicFilter}
        shopEffectFilter={shopEffectFilter}
        shopFocusRow={shopFocusRow}
        shopFocusCol={shopFocusCol}
        shopPreviewItemId={shopPreviewItemId}
        shopPreviewPulseKey={shopPreviewPulseKey}
        shopLiveBgPeek={shopLiveBgPeek}
        shopFeedback={shopFeedback}
        profileFocusRow={profileFocusRow}
        levelSelectFocusIndex={levelSelectFocusIndex}
        lockedLevelMessage={lockedLevelMessage}
        activeConfigLevelNumber={activeConfigLevelNumber}
        levelConfigFocusRow={levelConfigFocusRow}
        levelConfigFocusCol={levelConfigFocusCol}
        levelVictoryFocusIndex={levelVictoryFocusIndex}
        runSummary={runSummary}
        botCount={botCount}
        botSpeed={botSpeed}
        botSetupFocusRow={botSetupFocusRow}
        roomFocusIndex={roomFocusIndex}
        settingsFocusRow={settingsFocusRow}
        isFullscreen={isFullscreen}
        settings={settings}
        roomActionsRef={roomActionsRef}
        onSelectIndex={setMenuSelectedIndex}
        onMultiplayerSelectIndex={setMultiplayerSelectedIndex}
        onCustomizationHubIndexChange={setCustomizationHubIndex}
        onOpenCustomizationCategory={openCustomizationCategory}
        onBackToCustomizationHub={backToCustomizationHub}
        onCustomSubFocusChange={handleSubFocusChange}
        onLivePeekFocusChange={setLivePeekFocusIndex}
        onSelectSkinCategory={handleSelectSkinCategory}
        onSetSkinCarouselIndex={setCarouselIndexWithSound}
        onStepSkinCarousel={stepSkinCarousel}
        onSetBgCarouselIndex={setBgCarouselIndexWithSound}
        onStepBgCarousel={stepBgCarousel}
        onToggleLiveBgPeek={() => {
          soundManager.playMenuSelect();
          setLivePeekFocusIndex(2);
          setLiveBgPeek((prev) => !prev);
        }}
        onToggleTrackPreview={handleToggleTrackPreview}
        onPreviewSfx={handlePreviewSfx}
        onPreviewSoundEffectId={(id) => soundManager.previewSoundEffect(id)}
        onSelectSoundEffectId={(id) => {
          handleUpdateSettings({ selectedSoundEffectId: id });
          soundManager.previewSoundEffect(id);
        }}
        onSelectOrPurchaseCosmetic={handleSelectOrPurchaseCosmetic}
        onRewardsSubViewChange={(view) => {
          soundManager.playMenuSelect();
          rewardsSubViewRef.current = view;
          setRewardsSubView(view);
          rewardsFocusRowRef.current = 0;
          setRewardsFocusRow(0);
          setRewardsClaimToast(null);
        }}
        onRewardsFocusRowChange={(row) => {
          rewardsFocusRowRef.current = row;
          setRewardsFocusRow(row);
        }}
        onClaimDailyReward={handleClaimDailyReward}
        onClaimAchievementReward={handleClaimAchievementReward}
        onSpinWheelComplete={handleSpinWheelComplete}
        onClearSpinWheelResult={() => setSpinWheelResult(null)}
        onShopSelectSection={openShopSection}
        onShopHubIndexChange={(idx) => {
          shopHubIndexRef.current = idx;
          setShopHubIndex(idx);
        }}
        onShopCategoryChange={(cat) => {
          soundManager.playMenuSelect();
          shopCategoryRef.current = cat;
          setShopCategory(cat);
          const nextId = resolveDefaultShopItemId('snakes', {
            skinCategory: cat,
          });
          shopPreviewItemIdRef.current = nextId;
          setShopPreviewItemId(nextId);
          shopFocusRowRef.current = 1;
          setShopFocusRow(1);
          shopFocusColRef.current = 0;
          setShopFocusCol(0);
          setShopFeedback(null);
        }}
        onShopBgFilterChange={(filter) => {
          soundManager.playMenuSelect();
          shopBgFilterRef.current = filter;
          setShopBgFilter(filter);
          const nextId = resolveDefaultShopItemId('backgrounds', {
            bgFilter: filter,
          });
          shopPreviewItemIdRef.current = nextId;
          setShopPreviewItemId(nextId);
          shopFocusRowRef.current = 1;
          setShopFocusRow(1);
          shopFocusColRef.current = 0;
          setShopFocusCol(0);
          setShopFeedback(null);
        }}
        onShopMusicFilterChange={(filter) => {
          soundManager.playMenuSelect();
          shopMusicFilterRef.current = filter;
          setShopMusicFilter(filter);
          const nextId = resolveDefaultShopItemId('music', {
            musicFilter: filter,
          });
          shopPreviewItemIdRef.current = nextId;
          setShopPreviewItemId(nextId);
          shopFocusRowRef.current = 1;
          setShopFocusRow(1);
          shopFocusColRef.current = 0;
          setShopFocusCol(0);
          setShopFeedback(null);
        }}
        onShopEffectFilterChange={(filter) => {
          soundManager.playMenuSelect();
          shopEffectFilterRef.current = filter;
          setShopEffectFilter(filter);
          const nextId = resolveDefaultShopItemId('effects', {
            effectFilter: filter,
          });
          shopPreviewItemIdRef.current = nextId;
          setShopPreviewItemId(nextId);
          shopFocusRowRef.current = 1;
          setShopFocusRow(1);
          shopFocusColRef.current = 0;
          setShopFocusCol(0);
          setShopFeedback(null);
        }}
        onShopFocusChange={(row, col) => {
          shopFocusRowRef.current = row;
          setShopFocusRow(row);
          if (col !== undefined) {
            shopFocusColRef.current = col;
            setShopFocusCol(col);
          }
        }}
        onShopPreviewItem={handleShopPreviewItem}
        onShopPreviewEffect={handleShopPreviewEffect}
        onShopToggleLiveBgPeek={() => {
          soundManager.playMenuSelect();
          setShopLiveBgPeek((prev) => !prev);
        }}
        onShopBuyItem={handleShopBuyItem}
        onShopEquipItem={handleShopEquipItem}
        onShopBack={handleShopBack}
        onProfileFocusRowChange={setProfileFocusRow}
        onSavePlayerName={(trimmedName) => {
          soundManager.playMenuSelect();
          commitSaveData((prev) => ({
            ...prev,
            playerName: trimmedName,
          }));
        }}
        onLevelSelectFocusIndexChange={setLevelSelectFocusIndex}
        onSelectLevelToConfigure={(lvl) => {
          clearLockedLevelMessage();
          soundManager.playMenuSelect();
          activeConfigLevelNumberRef.current = lvl;
          setActiveConfigLevelNumber(lvl);
          levelConfigFocusRowRef.current = 7;
          levelConfigFocusColRef.current = 0;
          setLevelConfigFocusRow(7);
          setLevelConfigFocusCol(0);
          setGameState('levelconfig');
        }}
        onLockedLevelClick={(lvl) => {
          soundManager.playCollision();
          showLockedLevelMessage(lvl);
        }}
        onLevelConfigFocusChange={(row, col) => {
          setLevelConfigFocusRow(row);
          if (col !== undefined) setLevelConfigFocusCol(col);
        }}
        onUpdateLevelConfig={handleUpdateLevelConfig}
        onRandomizeLevelConfig={handleRandomizeLevelConfig}
        onStartConfiguredLevel={(lvl) => {
          soundManager.playMenuSelect();
          requestStartLevel(lvl);
        }}
        onLevelVictoryFocusIndexChange={setLevelVictoryFocusIndex}
        onNextLevel={() => {
          const cur = activeLevelNumberRef.current ?? 1;
          const nextLvl = Math.min(TOTAL_LEVELS, cur + 1);
          soundManager.playMenuSelect();
          setActiveConfigLevelNumber(nextLvl);
          requestStartLevel(nextLvl);
        }}
        onRetryLevel={() => {
          const cur = activeLevelNumberRef.current ?? 1;
          soundManager.playRestart();
          requestStartLevel(cur);
        }}
        onOpenLevelSelect={goToLevelSelect}
        onOpenRewardsMystery={() => {
          soundManager.playMenuSelect();
          rewardsSubViewRef.current = 'mystery';
          setRewardsSubView('mystery');
          rewardsFocusRowRef.current = 0;
          setRewardsFocusRow(0);
          setGameState('rewards');
        }}
        onOpenMysteryBox={handleOpenMysteryBox}
        onEquipOwnedCosmetic={handleEquipOwnedCosmetic}
        onSelectBotCount={setBotCount}
        onSelectBotSpeed={setBotSpeed}
        onBotSetupFocusRow={setBotSetupFocusRow}
        onRoomFocusChange={setRoomFocusIndex}
        onSettingsFocusChange={setSettingsFocusRow}
        onActivateOption={activateMainMenuOption}
        onActivateMultiplayerOption={activateMultiplayerOption}
        onStartBotMatch={() => {
          soundManager.playMenuSelect();
          requestStartBotMatch();
        }}
        onBackToMenu={() => {
          soundManager.playMenuSelect();
          setGameState('title');
        }}
        onBackFromCustomizations={exitCustomizations}
        onBackToMultiplayer={() => {
          soundManager.playMenuSelect();
          teardownP2PSession(null);
          setGameState('multiplayer');
        }}
        onOpenCustomizations={(cat = 'skins') => {
          soundManager.playMenuSelect();
          openCustomizations(cat, 'settings');
        }}
        onHoverSound={() => soundManager.playMenuMove()}
        onUpdateSettings={handleUpdateSettings}
        walletSection={walletSection}
        walletFocusZone={walletFocusZone}
        walletSkinFilter={walletSkinFilter}
        walletSkinIndex={walletSkinIndex}
        walletBgIndex={walletBgIndex}
        walletEffectRow={walletEffectRow}
        walletEffectCol={walletEffectCol}
        walletMusicRow={walletMusicRow}
        walletMusicCol={walletMusicCol}
        walletMoneySection={walletMoneySection}
        walletFooterCol={walletFooterCol}
        walletPreviewPulseKey={walletPreviewPulseKey}
        walletToast={walletToast}
        onWalletSelectSection={(sec) => {
          soundManager.playMenuSelect();
          walletSectionRef.current = sec;
          setWalletSection(sec);
          walletFocusZoneRef.current = 'content';
          setWalletFocusZone('content');
        }}
        onWalletSkinFilterChange={(nextFilter) => {
          soundManager.playMenuSelect();
          walletSkinFilterRef.current = nextFilter;
          setWalletSkinFilter(nextFilter);
          walletFocusZoneRef.current = 'content';
          setWalletFocusZone('content');
        }}
        onWalletGridColsChange={(cols) => {
          walletGridColsRef.current = Math.max(1, cols);
        }}
        onWalletSkinFocusIndexChange={(index) => {
          soundManager.playMenuMove();
          walletFocusZoneRef.current = 'content';
          setWalletFocusZone('content');
          walletSkinIndexRef.current = index;
          setWalletSkinIndex(index);
        }}
        onWalletBgFocusIndexChange={(index) => {
          soundManager.playMenuMove();
          walletFocusZoneRef.current = 'content';
          setWalletFocusZone('content');
          walletBgIndexRef.current = index;
          setWalletBgIndex(index);
        }}
        onWalletEffectFocusChange={(row, col) => {
          walletFocusZoneRef.current = 'content';
          setWalletFocusZone('content');
          walletEffectRowRef.current = row;
          setWalletEffectRow(row);
          if (col !== undefined) {
            walletEffectColRef.current = col;
            setWalletEffectCol(col);
          }
        }}
        onWalletMusicFocusChange={(row, col) => {
          walletFocusZoneRef.current = 'content';
          setWalletFocusZone('content');
          walletMusicRowRef.current = row;
          setWalletMusicRow(row);
          if (col !== undefined) {
            walletMusicColRef.current = col;
            setWalletMusicCol(col);
          }
        }}
        onWalletMoneySectionChange={(secIdx) => {
          soundManager.playMenuMove();
          walletFocusZoneRef.current = 'content';
          setWalletFocusZone('content');
          walletMoneySectionRef.current = secIdx;
          setWalletMoneySection(secIdx);
        }}
        onBackFromLevels={() => {
          soundManager.playMenuSelect();
          setGameState(
            playzoneOriginRef.current === 'multiplayer'
              ? 'multiplayer'
              : 'playzone',
          );
        }}
        onBackFromBotSetup={() => {
          soundManager.playMenuSelect();
          setGameState('playzone');
        }}
        onBackToPlayzone={goToPlayzone}
        playzoneFocusIndex={playzoneFocusIndex}
        onPlayzoneFocusIndexChange={setPlayzoneFocusIndex}
        onActivatePlayzoneOption={activatePlayzoneOption}
        limitedConfig={limitedConfig}
        onUpdateLimitedConfig={handleUpdateLimitedConfig}
        onStartLimitedTime={() => {
          soundManager.playMenuSelect();
          requestStartLimitedTime();
        }}
        openWorldConfig={openWorldConfig}
        onUpdateOpenWorldConfig={handleUpdateOpenWorldConfig}
        onStartOpenWorld={() => {
          soundManager.playMenuSelect();
          requestStartOpenWorld();
        }}
        snake3dConfig={snake3dConfig}
        onUpdateSnake3DConfig={handleUpdateSnake3DConfig}
        onStartSnake3D={() => {
          soundManager.playMenuSelect();
          requestStart3DSnake();
        }}
        modeSetupFocusRow={modeSetupFocusRow}
        modeSetupActionCol={modeSetupActionCol}
        onModeSetupFocusChange={handleModeSetupFocusChange}
        onWalletSpotlightPreview={() => {
          soundManager.playMenuMove();
          setWalletPreviewPulseKey((p) => p + 1);
        }}
        p2pEntryTab={p2pEntryTab}
        p2pRole={p2pRole}
        p2pLocalPlayerId={p2pLocalPlayerId}
        p2pLobby={p2pLobby}
        p2pConnectionStatus={p2pConnectionStatus}
        p2pStatusMessage={p2pStatusMessage}
        p2pErrorMessage={p2pErrorMessage}
        p2pNoticeMessage={p2pNoticeMessage}
        p2pPingMs={p2pPingMs}
        onDismissP2PNotice={() => setP2pNoticeMessage(null)}
        onClearP2PError={() => setP2pErrorMessage(null)}
        onCreateP2PRoom={handleCreateP2PRoom}
        onJoinP2PRoom={handleJoinP2PRoom}
        onRetryP2PJoin={handleRetryP2PJoin}
        onStartP2PGame={handleStartP2PGame}
        onRenameP2PRoom={handleRenameP2PRoom}
        onKickP2PPlayer={handleKickP2PPlayer}
        onCloseP2PRoom={handleCloseOrLeaveP2PRoom}
        onLeaveP2PRoom={handleCloseOrLeaveP2PRoom}
      />

      {gameMode === 'p2p' && (
        <MultiplayerArenaHud
          gameState={gameState}
          role={p2pRole}
          localPlayerId={p2pLocalPlayerId}
          lobby={p2pLobby}
          snapshot={p2pHudSnapshot}
          pingMs={p2pPingMs}
          onResume={resumeGame}
          onEndMatch={handleEndP2PMatch}
          onPlayAgain={handleStartP2PGame}
          onReturnToLobby={handleReturnP2PToLobby}
          onLeaveOrClose={handleCloseOrLeaveP2PRoom}
        />
      )}

      {gameMode === 'limited' && (
        <LimitedTimeHud
          gameState={gameState}
          foodGoal={limitedHud.foodGoal}
          remainingMs={limitedHud.remainingMs}
          activePowerUpHud={powerUpHud}
          magnetBarRef={magnetBarRef}
          shieldBarRef={shieldBarRef}
          speedBarRef={speedBarRef}
          ratBarRef={ratBarRef}
          isFullscreen={isFullscreen}
          runSummary={runSummary}
          gameOverSelectedIndex={gameOverSelectedIndex}
          onGameOverSelectedIndex={(idx) => {
            gameOverSelectedRef.current = idx;
            setGameOverSelectedIndex(idx);
          }}
          onHoverSound={() => soundManager.playMenuMove()}
          onPlayAgain={restartActiveMode}
          onBackToPlayzone={goToPlayzone}
        />
      )}

      {gameMode === 'openworld' && (
        <OpenWorldHud
          gameState={gameState}
          totalBotCount={openWorldHud.totalBotCount}
          totalFoodEatenAllSnakes={openWorldHud.totalFoodEatenAllSnakes}
          nextRatMilestone={openWorldHud.nextRatMilestone}
          ratActive={openWorldHud.ratActive}
          leaderboard={openWorldHud.leaderboard}
          minimapCanvasRef={openWorldMinimapCanvasRef}
          boundaryInfo={openWorldHud.boundaryInfo}
          activePowerUpHud={powerUpHud}
          magnetBarRef={magnetBarRef}
          shieldBarRef={shieldBarRef}
          speedBarRef={speedBarRef}
          isFullscreen={isFullscreen}
          runSummary={runSummary}
          gameOverSelectedIndex={gameOverSelectedIndex}
          onGameOverSelectedIndex={(idx) => {
            gameOverSelectedRef.current = idx;
            setGameOverSelectedIndex(idx);
          }}
          onHoverSound={() => soundManager.playMenuMove()}
          onPlayAgain={restartActiveMode}
          onBackToPlayzone={goToPlayzone}
        />
      )}

      {is3dActive && (
        <Snake3DHud
          gameState={gameState}
          simState={snake3dHud}
          minimapCanvasRef={snake3dMinimapCanvasRef}
          isFullscreen={isFullscreen}
          pauseSelectedIndex={pauseSelectedIndex}
          onPauseSelectedIndex={(idx) => {
            pauseSelectedRef.current = idx;
            setPauseSelectedIndex(idx);
          }}
          onResume={resumeGame}
          onRestart={restartActiveMode}
          onBackToPlayzone={goToPlayzone}
          onHoverSound={() => soundManager.playMenuMove()}
        />
      )}

      <GameOverlays
        gameState={gameState}
        gameMode={gameMode}
        playerName={saveData.playerName}
        activeLevelNumber={activeLevelNumber}
        score={score}
        highScore={highScore}
        botScores={botScores}
        activePowerUpHud={powerUpHud}
        levelObjectiveHud={levelObjectiveHud}
        abilityHud={abilityHud}
        magnetBarRef={magnetBarRef}
        shieldBarRef={shieldBarRef}
        speedBarRef={speedBarRef}
        ratBarRef={ratBarRef}
        isFullscreen={isFullscreen}
        selectedSkinId={activeSkinIdForHud}
        snake3dBackgroundId={snake3dConfig.backgroundId}
        gameOverAnimationEnabled={settings.vfx.gameOverAnimation}
        runSummary={runSummary}
        pauseSelectedIndex={pauseSelectedIndex}
        gameOverSelectedIndex={gameOverSelectedIndex}
        onPauseSelectedIndex={(idx) => {
          pauseSelectedRef.current = idx;
          setPauseSelectedIndex(idx);
        }}
        onGameOverSelectedIndex={(idx) => {
          gameOverSelectedRef.current = idx;
          setGameOverSelectedIndex(idx);
        }}
        onResume={resumeGame}
        onRestart={restartActiveMode}
        onMainMenu={goToMainMenu}
        onBackToPlayzone={goToPlayzone}
        onLevelSelect={goToLevelSelect}
        onHoverSound={() => soundManager.playMenuMove()}
        achievementToast={achievementToast}
      />

      {pendingLaunch && (
        <NamePromptModal
          onConfirmName={handleConfirmPromptName}
          onCancel={() => {
            soundManager.playMenuSelect();
            pendingLaunchRef.current = null;
            setPendingLaunch(null);
          }}
        />
      )}

      {worldMilestoneToast && (
        <div
          data-testid="world-milestone-toast"
          role="status"
          className="pointer-events-none fixed bottom-5 right-5 z-40 rounded-xl border border-amber-400/50 bg-[#090E1C]/95 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-amber-200 shadow-2xl"
        >
          {worldMilestoneToast}
        </div>
      )}

      <CinematicRewardModal
        reward={cinematicRewardModal}
        onCollect={handleCollectRewardModal}
      />
    </div>
  );
}
