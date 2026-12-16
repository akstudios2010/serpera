import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Gamepad2,
  Gift,
  Magnet,
  Maximize2,
  Minimize2,
  Music,
  RefreshCw,
  Shield,
  ShoppingBag,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  Wallet,
} from 'lucide-react';
import { getBackgroundById } from '../game/backgrounds';
import type { CustomizationScreenMode } from '../game/customizationNav';
import {
  getRewardsOverview,
  type MysteryBoxOpenResult,
  type SpinWheelAwardResult,
} from '../game/economy';
import { getModeEffectLabel } from '../game/modeSetupNav';
import { syncContainerScrollToTarget } from '../game/scrollSync';
import {
  getSettingsRowLayout,
  type ShopBgFilterId,
  type ShopCatalogItem,
  type ShopCategory,
  type ShopEffectCatalogEntry,
  type ShopEffectFilterId,
  type ShopMusicFilterId,
  type ShopSectionId,
  type SkinCategoryId,
} from '../game/shopCatalog';
import { getSkinById } from '../game/skins';
import type {
  AchievementId,
  BackgroundThemeId,
  BotMatchCount,
  BotSpeed,
  CustomizationCategory,
  GameSettings,
  GameState,
  LevelConfig,
  LimitedTimeConfig,
  MusicTrackId,
  OpenWorldConfig,
  PlayerSaveDataV2,
  RunSummary,
  SfxToggles,
  Snake3DConfig,
  SoundEffectId,
  SpeedPreset,
} from '../game/types';
import { CoinBadge } from './CoinBadge';
import { CosmeticPreviewBox } from './CosmeticPreviewBox';
import { CustomizationHub } from './CustomizationHub';
import {
  LevelConfigScreen,
  LevelSelectScreen,
  LevelVictoryScreen,
} from './LevelScreens';
import { ModeSettingsScreen } from './ModeSettingsScreen';
import { PlayerProfileScreen } from './PlayerProfileScreen';
import { PlayzoneScreen, type PlayzoneOptionId } from './PlayzoneScreen';
import { RewardsHubScreen, type RewardsSubView } from './RewardsHubScreen';
import { ShopScreen, type ShopFeedbackMessage } from './ShopScreen';
import { WalletScreen } from './WalletScreen';
import type {
  WalletFocusZone,
  WalletSectionId,
  WalletSkinFilter,
} from '../game/walletNav';

export interface MenuOption {
  id:
    | 'play'
    | 'playzone'
    | 'wallet'
    | 'rewards'
    | 'shop'
    | 'profile'
    | 'settings'
    | 'fullscreen';
  label: string;
}

export const MAIN_MENU_OPTIONS: MenuOption[] = [
  { id: 'play', label: 'Play' },
  { id: 'playzone', label: 'Playzone' },
  { id: 'wallet', label: 'Wallet' },
  { id: 'rewards', label: 'Rewards' },
  { id: 'shop', label: 'Shop' },
  { id: 'profile', label: 'Player Profile' },
  { id: 'settings', label: 'Settings' },
  { id: 'fullscreen', label: 'Fullscreen' },
];

export interface MultiplayerOption {
  id: 'room' | 'back';
  label: string;
}

export const MULTIPLAYER_OPTIONS: MultiplayerOption[] = [
  { id: 'room', label: 'Create Room' },
  { id: 'back', label: 'Back' },
];

export interface RoomActionHandle {
  copyCode: () => void;
  regenerateCode: () => void;
  focusInput: () => void;
  submitJoin: () => void;
}

interface MenuScreensProps {
  gameState: GameState;
  highScore: number;
  saveData: PlayerSaveDataV2;
  selectedIndex: number;
  multiplayerSelectedIndex: number;
  customizationScreenMode: CustomizationScreenMode;
  customizationHubIndex: number;
  customizationCategory: CustomizationCategory;
  customSubFocusRow: number;
  customSubFocusCol: 0 | 1;
  livePeekFocusIndex: number;
  skinCategory: SkinCategoryId;
  skinCarouselIndex: number;
  bgCarouselIndex: number;
  liveBgPeek: boolean;
  previewingTrackId: MusicTrackId | null;
  customNoticeMessage: string | null;
  rewardsSubView: RewardsSubView;
  rewardsFocusRow: number;
  rewardsClaimToast: string | null;
  spinWheelResult: SpinWheelAwardResult | null;
  shopSection: ShopSectionId;
  shopHubIndex: number;
  shopCategory: SkinCategoryId;
  shopBgFilter: ShopBgFilterId;
  shopMusicFilter: ShopMusicFilterId;
  shopEffectFilter: ShopEffectFilterId;
  shopFocusRow: number;
  shopFocusCol: 0 | 1;
  shopPreviewItemId: string | null;
  shopPreviewPulseKey: number;
  shopLiveBgPeek: boolean;
  shopFeedback: ShopFeedbackMessage | null;
  profileFocusRow: number;
  levelSelectFocusIndex: number;
  lockedLevelMessage: string | null;
  activeConfigLevelNumber: number;
  levelConfigFocusRow: number;
  levelConfigFocusCol: 0 | 1;
  levelVictoryFocusIndex: number;
  runSummary: RunSummary | null;
  botCount: BotMatchCount;
  botSpeed: BotSpeed;
  botSetupFocusRow: number;
  roomFocusIndex: number;
  settingsFocusRow: number;
  isFullscreen: boolean;
  settings: GameSettings;
  roomActionsRef?: React.MutableRefObject<RoomActionHandle | null>;
  onSelectIndex: (idx: number) => void;
  onMultiplayerSelectIndex: (idx: number) => void;
  onCustomizationHubIndexChange: (idx: number) => void;
  onOpenCustomizationCategory: (cat: CustomizationCategory) => void;
  onBackToCustomizationHub: () => void;
  onCustomSubFocusChange: (row: number, col?: 0 | 1) => void;
  onLivePeekFocusChange: (idx: number) => void;
  onSelectSkinCategory: (cat: SkinCategoryId) => void;
  onSetSkinCarouselIndex: (idx: number) => void;
  onStepSkinCarousel: (delta: number) => void;
  onSetBgCarouselIndex: (idx: number) => void;
  onStepBgCarousel: (delta: number) => void;
  onToggleLiveBgPeek: () => void;
  onToggleTrackPreview: (trackId: MusicTrackId) => void;
  onPreviewSfx: (key: keyof SfxToggles) => void;
  onPreviewSoundEffectId: (id: SoundEffectId) => void;
  onSelectSoundEffectId: (id: SoundEffectId) => void;
  onSelectOrPurchaseCosmetic: (category: ShopCategory, itemId: string) => void;
  onRewardsSubViewChange: (view: RewardsSubView) => void;
  onRewardsFocusRowChange: (row: number) => void;
  onClaimDailyReward: () => void;
  onClaimAchievementReward: (id: AchievementId) => void;
  onSpinWheelComplete: (segmentId: string) => void;
  onClearSpinWheelResult: () => void;
  onShopSelectSection: (section: ShopSectionId) => void;
  onShopHubIndexChange: (index: number) => void;
  onShopCategoryChange: (cat: SkinCategoryId) => void;
  onShopBgFilterChange: (filter: ShopBgFilterId) => void;
  onShopMusicFilterChange: (filter: ShopMusicFilterId) => void;
  onShopEffectFilterChange: (filter: ShopEffectFilterId) => void;
  onShopFocusChange: (row: number, col?: 0 | 1) => void;
  onShopPreviewItem: (item: ShopCatalogItem) => void;
  onShopPreviewEffect: (entry: ShopEffectCatalogEntry) => void;
  onShopToggleLiveBgPeek: () => void;
  onShopBuyItem: (item: ShopCatalogItem) => void;
  onShopEquipItem: (item: ShopCatalogItem) => void;
  onShopBack: () => void;
  onProfileFocusRowChange: (row: number) => void;
  onSavePlayerName: (name: string) => void;
  onLevelSelectFocusIndexChange: (idx: number) => void;
  onSelectLevelToConfigure: (levelNumber: number) => void;
  onLockedLevelClick: (levelNumber: number) => void;
  onLevelConfigFocusChange: (row: number, col?: 0 | 1) => void;
  onUpdateLevelConfig: (levelNumber: number, patch: Partial<LevelConfig>) => void;
  onRandomizeLevelConfig: (levelNumber: number) => void;
  onStartConfiguredLevel: (levelNumber: number) => void;
  onLevelVictoryFocusIndexChange: (idx: number) => void;
  onNextLevel: () => void;
  onRetryLevel: () => void;
  onOpenLevelSelect: () => void;
  onOpenRewardsMystery: () => void;
  onOpenMysteryBox: (boxId: string) => MysteryBoxOpenResult;
  onEquipOwnedCosmetic: (category: ShopCategory, itemId: string) => void;
  onSelectBotCount: (count: BotMatchCount) => void;
  onSelectBotSpeed: (speed: BotSpeed) => void;
  onBotSetupFocusRow: (row: number) => void;
  onRoomFocusChange: (idx: number) => void;
  onSettingsFocusChange: (row: number) => void;
  onActivateOption: (id: MenuOption['id']) => void;
  onActivateMultiplayerOption: (id: MultiplayerOption['id']) => void;
  onStartBotMatch: () => void;
  onBackToMenu: () => void;
  onBackFromCustomizations: () => void;
  onBackToMultiplayer: () => void;
  onBackFromLevels: () => void;
  onBackFromBotSetup: () => void;
  onBackToPlayzone: () => void;
  playzoneFocusIndex: number;
  onPlayzoneFocusIndexChange: (idx: number) => void;
  onActivatePlayzoneOption: (id: PlayzoneOptionId) => void;
  limitedConfig: LimitedTimeConfig;
  onUpdateLimitedConfig: (patch: Partial<LimitedTimeConfig>) => void;
  onStartLimitedTime: () => void;
  openWorldConfig: OpenWorldConfig;
  onUpdateOpenWorldConfig: (patch: Partial<OpenWorldConfig>) => void;
  onStartOpenWorld: () => void;
  snake3dConfig: Snake3DConfig;
  onUpdateSnake3DConfig: (patch: Partial<Snake3DConfig>) => void;
  onStartSnake3D: () => void;
  modeSetupFocusRow: number;
  modeSetupActionCol: 0 | 1;
  onModeSetupFocusChange: (row: number, actionCol?: 0 | 1) => void;
  onOpenCustomizations: (cat?: CustomizationCategory) => void;
  onHoverSound: () => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  walletSection: WalletSectionId;
  walletFocusZone: WalletFocusZone;
  walletSkinFilter: WalletSkinFilter;
  walletSkinIndex: number;
  walletBgIndex: number;
  walletEffectRow: number;
  walletEffectCol: 0 | 1;
  walletMusicRow: number;
  walletMusicCol: 0 | 1;
  walletMoneySection: number;
  walletFooterCol: 0 | 1;
  walletPreviewPulseKey: number;
  walletToast: string | null;
  onWalletSelectSection: (section: WalletSectionId) => void;
  onWalletSkinFilterChange: (filter: WalletSkinFilter) => void;
  onWalletGridColsChange: (cols: number) => void;
  onWalletSkinFocusIndexChange: (index: number) => void;
  onWalletBgFocusIndexChange: (index: number) => void;
  onWalletEffectFocusChange: (row: number, col?: 0 | 1) => void;
  onWalletMusicFocusChange: (row: number, col?: 0 | 1) => void;
  onWalletMoneySectionChange: (sectionIdx: number) => void;
  onWalletSpotlightPreview: () => void;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function MenuScreens({
  gameState,
  highScore,
  saveData,
  selectedIndex,
  multiplayerSelectedIndex,
  customizationScreenMode,
  customizationHubIndex,
  customizationCategory,
  customSubFocusRow,
  customSubFocusCol,
  livePeekFocusIndex,
  skinCategory,
  skinCarouselIndex,
  bgCarouselIndex,
  liveBgPeek,
  previewingTrackId,
  customNoticeMessage,
  rewardsSubView,
  rewardsFocusRow,
  rewardsClaimToast,
  spinWheelResult,
  shopSection,
  shopHubIndex,
  shopCategory,
  shopBgFilter,
  shopMusicFilter,
  shopEffectFilter,
  shopFocusRow,
  shopFocusCol,
  shopPreviewItemId,
  shopPreviewPulseKey,
  shopLiveBgPeek,
  shopFeedback,
  profileFocusRow,
  levelSelectFocusIndex,
  lockedLevelMessage,
  activeConfigLevelNumber,
  levelConfigFocusRow,
  levelConfigFocusCol,
  levelVictoryFocusIndex,
  runSummary,
  botCount,
  botSpeed,
  botSetupFocusRow,
  roomFocusIndex,
  settingsFocusRow,
  isFullscreen,
  settings,
  roomActionsRef,
  onSelectIndex,
  onMultiplayerSelectIndex,
  onCustomizationHubIndexChange,
  onOpenCustomizationCategory,
  onBackToCustomizationHub,
  onCustomSubFocusChange,
  onLivePeekFocusChange,
  onSelectSkinCategory,
  onSetSkinCarouselIndex,
  onStepSkinCarousel,
  onSetBgCarouselIndex,
  onStepBgCarousel,
  onToggleLiveBgPeek,
  onToggleTrackPreview,
  onPreviewSfx,
  onPreviewSoundEffectId,
  onSelectSoundEffectId,
  onSelectOrPurchaseCosmetic,
  onRewardsSubViewChange,
  onRewardsFocusRowChange,
  onClaimDailyReward,
  onClaimAchievementReward,
  onSpinWheelComplete,
  onClearSpinWheelResult,
  onShopSelectSection,
  onShopHubIndexChange,
  onShopCategoryChange,
  onShopBgFilterChange,
  onShopMusicFilterChange,
  onShopEffectFilterChange,
  onShopFocusChange,
  onShopPreviewItem,
  onShopPreviewEffect,
  onShopToggleLiveBgPeek,
  onShopBuyItem,
  onShopEquipItem,
  onShopBack,
  onProfileFocusRowChange,
  onSavePlayerName,
  onLevelSelectFocusIndexChange,
  onSelectLevelToConfigure,
  onLockedLevelClick,
  onLevelConfigFocusChange,
  onUpdateLevelConfig,
  onRandomizeLevelConfig,
  onStartConfiguredLevel,
  onLevelVictoryFocusIndexChange,
  onNextLevel,
  onRetryLevel,
  onOpenLevelSelect,
  onOpenRewardsMystery,
  onOpenMysteryBox,
  onEquipOwnedCosmetic,
  onSelectBotCount,
  onSelectBotSpeed,
  onBotSetupFocusRow,
  onRoomFocusChange,
  onSettingsFocusChange,
  onActivateOption,
  onActivateMultiplayerOption,
  onStartBotMatch,
  onBackToMenu,
  onBackFromCustomizations,
  onBackToMultiplayer,
  onBackFromLevels,
  onBackFromBotSetup,
  onBackToPlayzone,
  playzoneFocusIndex,
  onPlayzoneFocusIndexChange,
  onActivatePlayzoneOption,
  limitedConfig,
  onUpdateLimitedConfig,
  onStartLimitedTime,
  openWorldConfig,
  onUpdateOpenWorldConfig,
  onStartOpenWorld,
  snake3dConfig,
  onUpdateSnake3DConfig,
  onStartSnake3D,
  modeSetupFocusRow,
  modeSetupActionCol,
  onModeSetupFocusChange,
  onOpenCustomizations,
  onHoverSound,
  onUpdateSettings,
  walletSection,
  walletFocusZone,
  walletSkinFilter,
  walletSkinIndex,
  walletBgIndex,
  walletEffectRow,
  walletEffectCol,
  walletMusicRow,
  walletMusicCol,
  walletMoneySection,
  walletFooterCol,
  walletPreviewPulseKey,
  walletToast,
  onWalletSelectSection,
  onWalletSkinFilterChange,
  onWalletGridColsChange,
  onWalletSkinFocusIndexChange,
  onWalletBgFocusIndexChange,
  onWalletEffectFocusChange,
  onWalletMusicFocusChange,
  onWalletMoneySectionChange,
  onWalletSpotlightPreview,
}: MenuScreensProps) {
  const [roomCode, setRoomCode] = useState<string>(() => generateRoomCode());
  const [copiedCode, setCopiedCode] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [roomStatusMessage, setRoomStatusMessage] = useState<string | null>(
    null,
  );
  const joinInputRef = useRef<HTMLInputElement | null>(null);
  const settingsScrollRef = useRef<HTMLDivElement | null>(null);
  const botSetupScrollRef = useRef<HTMLDivElement | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
        copiedTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (gameState !== 'settings') return;
    const container = settingsScrollRef.current;
    if (!container) return;
    if (settingsFocusRow === 0) {
      syncContainerScrollToTarget(container, null, { edge: 'top' });
      return;
    }
    const rowEl = container.querySelector<HTMLElement>(
      `[data-settings-row="${settingsFocusRow}"]`,
    );
    syncContainerScrollToTarget(container, rowEl, { margin: 14 });
  }, [gameState, settingsFocusRow]);

  useEffect(() => {
    if (gameState !== 'botsetup') return;
    const container = botSetupScrollRef.current;
    if (!container) return;
    if (botSetupFocusRow === 0) {
      syncContainerScrollToTarget(container, null, { edge: 'top' });
      return;
    }
    const rowEl = container.querySelector<HTMLElement>(
      `[data-botsetup-row="${botSetupFocusRow}"]`,
    );
    syncContainerScrollToTarget(container, rowEl, { margin: 14 });
  }, [gameState, botSetupFocusRow]);

  const isInGameplayHudState =
    gameState === 'playing' ||
    gameState === 'paused' ||
    gameState === 'dying' ||
    gameState === 'gameover';

  const rewardsOverview = isInGameplayHudState
    ? null
    : getRewardsOverview(saveData);
  const selectedSkin = isInGameplayHudState
    ? null
    : getSkinById(settings.selectedSkinId);

  if (isInGameplayHudState || !rewardsOverview || !selectedSkin) {
    return null;
  }

  if (gameState === 'title') {
    return (
      <main className="fixed inset-0 z-10 flex flex-col items-center justify-center px-4 py-3 pointer-events-none">
        <div
          className="pointer-events-auto flex w-full max-w-sm flex-col items-center rounded-2xl bg-black/80 px-6 py-4 sm:px-7 sm:py-5 border border-white/10"
          role="region"
          aria-label="Main Menu"
        >
          {/* Official SERPERA Game Logo */}
          <div className="flex w-full items-center justify-center py-0.5">
            <img
              src="/assets/aistudio/image_a24bb718.png"
              alt="SERPERA"
              data-testid="serpera-logo"
              draggable={false}
              className="h-auto w-full max-w-[250px] sm:max-w-[285px] object-contain select-none"
            />
          </div>

          <h1 className="sr-only">SERPERA</h1>

          {/* Top Summary Strip: Player Name + High Score + Coin Wallet */}
          <div className="mt-2.5 mb-3 flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs">
            <div className="min-w-0 flex flex-col">
              <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-neutral-500">
                Player
              </span>
              <span
                data-testid="menu-player-name"
                className="truncate font-semibold text-white max-w-[110px]"
              >
                {saveData.playerName || 'Guest'}
              </span>
            </div>

            <div className="flex flex-col items-center">
              <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-neutral-500">
                Best
              </span>
              <span
                data-testid="menu-high-score"
                className="font-mono text-sm font-bold text-white tabular-nums"
              >
                {highScore}
              </span>
            </div>

            <CoinBadge
              balance={saveData.walletBalance}
              size="sm"
              testId="menu-wallet-balance"
            />
          </div>

          <nav
            aria-label="Game Menu"
            className="flex w-full flex-col gap-1.5"
          >
            {MAIN_MENU_OPTIONS.map((option, idx) => {
              const isSelected = selectedIndex === idx;
              const isPlay = option.id === 'play';
              const displayLabel =
                option.id === 'fullscreen'
                  ? isFullscreen
                    ? 'Exit Fullscreen'
                    : 'Fullscreen'
                  : option.label;
              const showRewardsBadge =
                option.id === 'rewards' && rewardsOverview.hasNotification;

              return (
                <button
                  key={option.id}
                  type="button"
                  data-testid={`menu-btn-${option.id}`}
                  data-start={isPlay ? 'true' : undefined}
                  aria-current={isSelected ? 'true' : undefined}
                  onMouseEnter={() => {
                    if (!isFullscreen && selectedIndex !== idx) {
                      onHoverSound();
                      onSelectIndex(idx);
                    }
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onActivateOption(option.id);
                  }}
                  className={`group relative flex h-9 w-full items-center justify-center gap-2 rounded-lg px-4 text-xs sm:text-sm font-semibold tracking-[0.12em] uppercase transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 ${
                    isPlay
                      ? isSelected
                        ? 'bg-blue-500 text-white border border-blue-400 translate-y-[-1px]'
                        : 'bg-blue-600/90 text-white border border-blue-500/60 hover:bg-blue-500'
                      : isSelected
                        ? 'bg-white/14 text-white border border-white/30 translate-y-[-1px]'
                        : 'bg-white/[0.03] text-neutral-300 border border-white/10 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {option.id === 'playzone' && (
                    <Gamepad2 className="h-3.5 w-3.5 text-blue-300" aria-hidden="true" />
                  )}
                  {option.id === 'wallet' && (
                    <Wallet className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  )}
                  {option.id === 'rewards' && (
                    <Gift className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  )}
                  {option.id === 'shop' && (
                    <ShoppingBag className="h-3.5 w-3.5 text-neutral-300" aria-hidden="true" />
                  )}
                  {option.id === 'profile' && (
                    <User className="h-3.5 w-3.5 text-neutral-300" aria-hidden="true" />
                  )}
                  {option.id === 'fullscreen' &&
                    (isFullscreen ? (
                      <Minimize2 className="h-3.5 w-3.5 text-neutral-300" aria-hidden="true" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5 text-neutral-300" aria-hidden="true" />
                    ))}
                  <span>{displayLabel}</span>
                  {showRewardsBadge && (
                    <span
                      data-testid="rewards-notification-badge"
                      className="ml-1 inline-flex items-center gap-1 rounded-full bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-black leading-none"
                      aria-label={`${rewardsOverview.totalClaimableItemsCount} claimable rewards`}
                    >
                      {rewardsOverview.totalClaimableItemsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <p className="mt-3.5 text-center font-mono text-[11px] tracking-[0.08em] text-neutral-500 whitespace-nowrap">
            W/S or ↑/↓ Navigate · Enter Select
          </p>
        </div>
      </main>
    );
  }

  if (gameState === 'wallet') {
    return (
      <WalletScreen
        saveData={saveData}
        activeSection={walletSection}
        focusZone={walletFocusZone}
        skinFilter={walletSkinFilter}
        skinIndex={walletSkinIndex}
        bgIndex={walletBgIndex}
        effectRow={walletEffectRow}
        effectCol={walletEffectCol}
        musicRow={walletMusicRow}
        musicCol={walletMusicCol}
        moneySection={walletMoneySection}
        footerCol={walletFooterCol}
        previewingTrackId={previewingTrackId}
        previewPulseKey={walletPreviewPulseKey}
        toastMessage={walletToast}
        onSelectSection={onWalletSelectSection}
        onSkinFilterChange={onWalletSkinFilterChange}
        onGridColsChange={onWalletGridColsChange}
        onSkinFocusIndexChange={onWalletSkinFocusIndexChange}
        onBgFocusIndexChange={onWalletBgFocusIndexChange}
        onEffectFocusChange={onWalletEffectFocusChange}
        onMusicFocusChange={onWalletMusicFocusChange}
        onMoneySectionChange={onWalletMoneySectionChange}
        onSelectOrPurchaseCosmetic={onSelectOrPurchaseCosmetic}
        onUpdateSettings={onUpdateSettings}
        onToggleTrackPreview={onToggleTrackPreview}
        onPreviewSfxEvent={onPreviewSfx}
        onPreviewSoundEffectId={onPreviewSoundEffectId}
        onSpotlightPreview={onWalletSpotlightPreview}
        onBack={onBackToMenu}
      />
    );
  }

  if (gameState === 'rewards') {
    return (
      <RewardsHubScreen
        saveData={saveData}
        subView={rewardsSubView}
        focusRow={rewardsFocusRow}
        lastClaimToast={rewardsClaimToast}
        spinResult={spinWheelResult}
        isFullscreen={isFullscreen}
        onSubViewChange={onRewardsSubViewChange}
        onFocusRowChange={onRewardsFocusRowChange}
        onClaimDaily={onClaimDailyReward}
        onClaimAchievement={onClaimAchievementReward}
        onSpinComplete={onSpinWheelComplete}
        onClearSpinResult={onClearSpinWheelResult}
        onOpenMysteryBox={onOpenMysteryBox}
        onBack={onBackToMenu}
      />
    );
  }

  if (gameState === 'shop') {
    return (
      <ShopScreen
        saveData={saveData}
        section={shopSection}
        hubIndex={shopHubIndex}
        category={shopCategory}
        bgFilter={shopBgFilter}
        musicFilter={shopMusicFilter}
        effectFilter={shopEffectFilter}
        focusRow={shopFocusRow}
        focusCol={shopFocusCol}
        previewingItemId={shopPreviewItemId}
        previewingTrackId={previewingTrackId}
        previewPulseKey={shopPreviewPulseKey}
        liveBgPeek={shopLiveBgPeek}
        feedback={shopFeedback}
        isFullscreen={isFullscreen}
        onSelectSection={onShopSelectSection}
        onHubIndexChange={onShopHubIndexChange}
        onCategoryChange={onShopCategoryChange}
        onBgFilterChange={onShopBgFilterChange}
        onMusicFilterChange={onShopMusicFilterChange}
        onEffectFilterChange={onShopEffectFilterChange}
        onFocusChange={onShopFocusChange}
        onPreviewItem={onShopPreviewItem}
        onToggleTrackPreview={onToggleTrackPreview}
        onPreviewEffect={onShopPreviewEffect}
        onToggleLiveBgPeek={onShopToggleLiveBgPeek}
        onBuyItem={onShopBuyItem}
        onEquipItem={onShopEquipItem}
        onBack={onShopBack}
      />
    );
  }

  if (gameState === 'profile') {
    return (
      <PlayerProfileScreen
        playerName={saveData.playerName}
        focusRow={profileFocusRow}
        isFullscreen={isFullscreen}
        onFocusRowChange={onProfileFocusRowChange}
        onSaveName={onSavePlayerName}
        onBack={onBackToMenu}
      />
    );
  }

  if (gameState === 'playzone') {
    return (
      <PlayzoneScreen
        focusIndex={playzoneFocusIndex}
        isFullscreen={isFullscreen}
        onFocusIndexChange={onPlayzoneFocusIndexChange}
        onActivateOption={onActivatePlayzoneOption}
        onHoverSound={onHoverSound}
      />
    );
  }

  if (gameState === 'limitedtime_setup') {
    return (
      <ModeSettingsScreen
        mode="limited"
        saveData={saveData}
        config={limitedConfig}
        previewingTrackId={previewingTrackId}
        focusRow={modeSetupFocusRow}
        actionCol={modeSetupActionCol}
        isFullscreen={isFullscreen}
        onFocusChange={onModeSetupFocusChange}
        onUpdateConfig={onUpdateLimitedConfig}
        onToggleTrackPreview={onToggleTrackPreview}
        onStartGame={onStartLimitedTime}
        onBack={onBackToPlayzone}
      />
    );
  }

  if (gameState === 'openworld_setup') {
    return (
      <ModeSettingsScreen
        mode="openworld"
        saveData={saveData}
        config={openWorldConfig}
        previewingTrackId={previewingTrackId}
        focusRow={modeSetupFocusRow}
        actionCol={modeSetupActionCol}
        isFullscreen={isFullscreen}
        onFocusChange={onModeSetupFocusChange}
        onUpdateConfig={onUpdateOpenWorldConfig}
        onToggleTrackPreview={onToggleTrackPreview}
        onStartGame={onStartOpenWorld}
        onBack={onBackToPlayzone}
      />
    );
  }

  if (gameState === 'snake3d_setup') {
    return (
      <ModeSettingsScreen
        mode="3d"
        saveData={saveData}
        config={snake3dConfig}
        previewingTrackId={previewingTrackId}
        focusRow={modeSetupFocusRow}
        actionCol={modeSetupActionCol}
        isFullscreen={isFullscreen}
        onFocusChange={onModeSetupFocusChange}
        onUpdateConfig={onUpdateSnake3DConfig}
        onToggleTrackPreview={onToggleTrackPreview}
        onStartGame={onStartSnake3D}
        onBack={onBackToPlayzone}
      />
    );
  }

  if (gameState === 'levels') {
    return (
      <LevelSelectScreen
        saveData={saveData}
        focusIndex={levelSelectFocusIndex}
        lockedMessage={lockedLevelMessage}
        isFullscreen={isFullscreen}
        onFocusIndexChange={onLevelSelectFocusIndexChange}
        onSelectLevel={onSelectLevelToConfigure}
        onLockedLevelClick={onLockedLevelClick}
        onBack={onBackFromLevels}
      />
    );
  }

  if (gameState === 'levelconfig') {
    return (
      <LevelConfigScreen
        saveData={saveData}
        levelNumber={activeConfigLevelNumber}
        focusRow={levelConfigFocusRow}
        focusCol={levelConfigFocusCol}
        isFullscreen={isFullscreen}
        onFocusChange={onLevelConfigFocusChange}
        onUpdateConfig={(patch) =>
          onUpdateLevelConfig(activeConfigLevelNumber, patch)
        }
        onRandomizeAll={() => onRandomizeLevelConfig(activeConfigLevelNumber)}
        onStartLevel={() => onStartConfiguredLevel(activeConfigLevelNumber)}
        onBack={onOpenLevelSelect}
      />
    );
  }

  if (gameState === 'levelvictory' && runSummary) {
    return (
      <LevelVictoryScreen
        runSummary={runSummary}
        saveData={saveData}
        focusIndex={levelVictoryFocusIndex}
        isFullscreen={isFullscreen}
        onFocusIndexChange={onLevelVictoryFocusIndexChange}
        onNextLevel={onNextLevel}
        onRetryLevel={onRetryLevel}
        onLevelSelect={onOpenLevelSelect}
        onOpenMysteryBox={onOpenMysteryBox}
        onStoreMysteryBox={onOpenRewardsMystery}
      />
    );
  }

  if (gameState === 'customizations' || gameState === 'skins') {
    return (
      <CustomizationHub
        isFullscreen={isFullscreen}
        screenMode={gameState === 'skins' ? 'subpage' : customizationScreenMode}
        hubIndex={customizationHubIndex}
        category={gameState === 'skins' ? 'skins' : customizationCategory}
        subFocusRow={customSubFocusRow}
        subFocusCol={customSubFocusCol}
        livePeekFocusIndex={livePeekFocusIndex}
        settings={settings}
        saveData={saveData}
        noticeMessage={customNoticeMessage}
        skinCategory={skinCategory}
        skinCarouselIndex={skinCarouselIndex}
        bgCarouselIndex={bgCarouselIndex}
        liveBgPeek={liveBgPeek}
        previewingTrackId={previewingTrackId}
        onHubIndexChange={onCustomizationHubIndexChange}
        onOpenCategory={onOpenCustomizationCategory}
        onBackToHub={onBackToCustomizationHub}
        onSubFocusChange={onCustomSubFocusChange}
        onLivePeekFocusChange={onLivePeekFocusChange}
        onSelectSkinCategory={onSelectSkinCategory}
        onSetSkinCarouselIndex={onSetSkinCarouselIndex}
        onStepSkinCarousel={onStepSkinCarousel}
        onSetBgCarouselIndex={onSetBgCarouselIndex}
        onStepBgCarousel={onStepBgCarousel}
        onToggleLiveBgPeek={onToggleLiveBgPeek}
        onToggleTrackPreview={onToggleTrackPreview}
        onPreviewSfx={onPreviewSfx}
        onPreviewSoundEffectId={onPreviewSoundEffectId}
        onSelectSoundEffectId={onSelectSoundEffectId}
        onSelectOrPurchaseCosmetic={onSelectOrPurchaseCosmetic}
        onUpdateSettings={onUpdateSettings}
        onBack={onBackFromCustomizations}
        onHoverSound={onHoverSound}
      />
    );
  }

  if (gameState === 'multiplayer') {
    return (
      <main className="fixed inset-0 z-10 flex items-center justify-center px-5 py-6 pointer-events-none">
        <div
          className="pointer-events-auto w-full max-w-sm rounded-2xl bg-black/85 px-7 py-8 border border-white/12"
          role="dialog"
          aria-modal="true"
          aria-labelledby="multiplayer-heading"
        >
          <img
            src="/assets/aistudio/image_ffaae28a.png"
            alt="SERPERA"
            draggable={false}
            className="mx-auto mb-3 h-14 w-14 aspect-square object-contain rounded-lg select-none"
          />
          <h2
            id="multiplayer-heading"
            className="text-center text-2xl font-bold tracking-[0.18em] uppercase text-white pl-[0.18em]"
          >
            Multiplayer
          </h2>
          <p className="mt-2 text-center text-xs text-neutral-400">
            Compete offline against AI snakes or prepare an online room
          </p>

          <nav
            aria-label="Multiplayer Menu"
            className="mt-6 flex w-full flex-col gap-2.5"
          >
            {MULTIPLAYER_OPTIONS.map((option, idx) => {
              const selected = multiplayerSelectedIndex === idx;
              const isPrimary = option.id === 'room';
              return (
                <button
                  key={option.id}
                  type="button"
                  data-testid={`multiplayer-btn-${option.id}`}
                  aria-current={selected ? 'true' : undefined}
                  onMouseEnter={() => {
                    if (!isFullscreen && multiplayerSelectedIndex !== idx) {
                      onHoverSound();
                      onMultiplayerSelectIndex(idx);
                    }
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onActivateMultiplayerOption(option.id);
                  }}
                  className={`flex h-12 w-full items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold uppercase tracking-[0.12em] transition-all duration-150 cursor-pointer whitespace-nowrap ${
                    isPrimary
                      ? selected
                        ? 'bg-blue-500 text-white border border-blue-400'
                        : 'bg-blue-600/90 text-white border border-blue-500/60 hover:bg-blue-500'
                      : selected
                        ? 'bg-white/12 text-white border border-white/30'
                        : 'bg-white/[0.04] text-neutral-300 border border-white/10 hover:bg-white/[0.09] hover:text-white'
                  }`}
                >
                  <span>{option.label}</span>
                </button>
              );
            })}
          </nav>

          <p className="mt-5 text-center font-mono text-[11px] tracking-[0.08em] text-neutral-500">
            Esc Back to Playzone
          </p>
        </div>
      </main>
    );
  }

  if (gameState === 'room') {
    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(roomCode);
        setCopiedCode(true);
        if (copiedTimerRef.current !== null) {
          window.clearTimeout(copiedTimerRef.current);
        }
        copiedTimerRef.current = window.setTimeout(() => {
          copiedTimerRef.current = null;
          setCopiedCode(false);
        }, 1600);
      } catch {
        setCopiedCode(false);
      }
    };

    const handleRegenerate = () => {
      setRoomCode(generateRoomCode());
      setRoomStatusMessage(
        'Online room hosting is coming soon. No live multiplayer server is connected.',
      );
    };

    const submitJoinCode = () => {
      const cleaned = joinCode.trim().toUpperCase();
      if (cleaned.length < 4) {
        setRoomStatusMessage('Enter a valid room code to join.');
        return;
      }
      setRoomStatusMessage(
        `Unable to reach room "${cleaned}" — online multiplayer server is not connected yet. Try Play with Bot for offline play.`,
      );
    };

    const handleJoinSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      submitJoinCode();
    };

    if (roomActionsRef) {
      roomActionsRef.current = {
        copyCode: () => {
          void handleCopy();
        },
        regenerateCode: handleRegenerate,
        focusInput: () => {
          joinInputRef.current?.focus();
        },
        submitJoin: submitJoinCode,
      };
    }

    return (
      <main className="fixed inset-0 z-10 flex items-center justify-center px-5 py-6 pointer-events-none">
        <div
          className="pointer-events-auto w-full max-w-md rounded-2xl bg-black/88 px-7 py-8 border border-white/12"
          role="dialog"
          aria-modal="true"
          aria-labelledby="room-heading"
        >
          <h2
            id="room-heading"
            className="text-center text-2xl font-bold tracking-[0.16em] uppercase text-white"
          >
            Create Room
          </h2>
          <p className="mt-2 text-center text-xs text-neutral-400">
            Room lobby preview for future online multiplayer
          </p>

          <div className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-400">
              Room Code
            </div>
            <div className="mt-2 flex items-center justify-between gap-3">
              <span
                data-testid="room-code-display"
                className="font-mono text-2xl font-bold tracking-[0.22em] text-blue-400 tabular-nums"
              >
                {roomCode}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Copy Room Code"
                  aria-current={roomFocusIndex === 0 ? 'true' : undefined}
                  onMouseEnter={() => {
                    if (!isFullscreen && roomFocusIndex !== 0) {
                      onHoverSound();
                      onRoomFocusChange(0);
                    }
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRoomFocusChange(0);
                    void handleCopy();
                  }}
                  className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                    roomFocusIndex === 0
                      ? 'border-blue-400 bg-blue-500/20 text-white ring-1 ring-blue-400/70'
                      : 'border-white/12 bg-white/[0.05] text-neutral-200 hover:bg-white/12'
                  }`}
                >
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  aria-label="New Room Code"
                  aria-current={roomFocusIndex === 1 ? 'true' : undefined}
                  onMouseEnter={() => {
                    if (!isFullscreen && roomFocusIndex !== 1) {
                      onHoverSound();
                      onRoomFocusChange(1);
                    }
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRoomFocusChange(1);
                    handleRegenerate();
                  }}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border cursor-pointer transition-colors ${
                    roomFocusIndex === 1
                      ? 'border-blue-400 bg-blue-500/20 text-white ring-1 ring-blue-400/70'
                      : 'border-white/12 bg-white/[0.05] text-neutral-300 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <form onSubmit={handleJoinSubmit} className="mt-5 flex flex-col gap-2">
            <label
              htmlFor="join-room-input"
              className="text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-400"
            >
              Join Room
            </label>
            <div className="flex gap-2">
              <input
                ref={joinInputRef}
                id="join-room-input"
                type="text"
                maxLength={8}
                value={joinCode}
                onMouseEnter={() => {
                  if (!isFullscreen && roomFocusIndex !== 2) {
                    onHoverSound();
                    onRoomFocusChange(2);
                  }
                }}
                onFocus={() => onRoomFocusChange(2)}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Enter code"
                className={`h-10 flex-1 rounded-lg border bg-white/[0.04] px-3.5 font-mono text-sm uppercase tracking-[0.16em] text-white placeholder:text-neutral-600 focus:border-blue-500 focus:outline-none transition-colors ${
                  roomFocusIndex === 2
                    ? 'border-blue-400 ring-1 ring-blue-400/70'
                    : 'border-white/12'
                }`}
              />
              <button
                type="submit"
                aria-current={roomFocusIndex === 3 ? 'true' : undefined}
                onMouseEnter={() => {
                  if (!isFullscreen && roomFocusIndex !== 3) {
                    onHoverSound();
                    onRoomFocusChange(3);
                  }
                }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRoomFocusChange(3);
                }}
                className={`h-10 rounded-lg border px-5 text-xs font-semibold uppercase tracking-[0.12em] text-white cursor-pointer whitespace-nowrap transition-colors ${
                  roomFocusIndex === 3
                    ? 'border-blue-400 bg-blue-500/25 ring-1 ring-blue-400/70'
                    : 'border-white/15 bg-white/[0.08] hover:bg-white/15'
                }`}
              >
                Join
              </button>
            </div>
          </form>

          {/* Lobby Active Player Preview */}
          <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 flex items-center justify-between text-xs">
            <span className="text-neutral-400 uppercase tracking-wider font-mono text-[10px]">
              Host
            </span>
            <span data-testid="room-host-player-name" className="font-semibold text-white">
              {saveData.playerName || 'Player'}
            </span>
          </div>

          <p
            data-testid="room-status-note"
            className="mt-4 text-xs leading-relaxed text-neutral-400"
          >
            {roomStatusMessage ??
              'Online matchmaking is offline until a multiplayer backend is connected. Use Play with Bots from Playzone for immediate arena play.'}
          </p>

          <div className="mt-6 flex gap-2.5">
            <button
              type="button"
              aria-current={roomFocusIndex === 4 ? 'true' : undefined}
              onMouseEnter={() => {
                if (!isFullscreen && roomFocusIndex !== 4) {
                  onHoverSound();
                  onRoomFocusChange(4);
                }
              }}
              onClick={(e) => {
                e.currentTarget.blur();
                onBackToMultiplayer();
              }}
              className={`flex h-11 flex-1 items-center justify-center rounded-lg border text-sm font-semibold uppercase tracking-[0.12em] text-white transition-colors cursor-pointer ${
                roomFocusIndex === 4
                  ? 'border-blue-400 bg-white/18 ring-1 ring-blue-400/70'
                  : 'border-white/15 bg-white/[0.06] hover:bg-white/15'
              }`}
            >
              Back
            </button>
          </div>
          <p className="mt-3 text-center font-mono text-[11px] tracking-[0.06em] text-neutral-500">
            ↑/↓ Navigate · Enter Select · Esc Back
          </p>
        </div>
      </main>
    );
  }

  if (gameState === 'botsetup') {
    const botCounts: BotMatchCount[] = [1, 2, 3, 5, 10];
    const botSpeedOptions: { value: BotSpeed; label: string }[] = [
      { value: 'slow', label: 'Slow' },
      { value: 'medium', label: 'Medium' },
      { value: 'fast', label: 'Fast' },
    ];
    const botAccentSwatches = [
      '#F97316',
      '#EC4899',
      '#06B6D4',
      '#22C55E',
      '#A855F7',
      '#EAB308',
      '#EF4444',
      '#14B8A6',
      '#F43F5E',
      '#8B5CF6',
    ];
    const roster = [
      {
        name: saveData.playerName ? `${saveData.playerName} (You)` : 'You (Player 1)',
        color: selectedSkin.primaryColor,
        rule: selectedSkin.name,
      },
      ...Array.from({ length: botCount }, (_, idx) => ({
        name: `Bot ${idx + 1}`,
        color: botAccentSwatches[idx % botAccentSwatches.length],
        rule: 'Random Skin · Casual AI',
      })),
    ];

    return (
      <main className="fixed inset-0 z-10 flex items-center justify-center px-5 py-6 pointer-events-none">
        <div
          ref={botSetupScrollRef}
          className="pointer-events-auto w-full max-w-md rounded-2xl bg-black/88 px-7 py-7 border border-white/12 max-h-[92dvh] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="botsetup-heading"
        >
          <h2
            id="botsetup-heading"
            className="text-center text-2xl font-bold tracking-[0.16em] uppercase text-white"
          >
            Play with Bot
          </h2>
          <p className="mt-1.5 text-center text-xs text-neutral-400">
            Bots receive unique randomized skins each match · Any snake can eat any food
          </p>

          {/* Opponent Count Selector */}
          <div className="mt-5 flex flex-col gap-2">
            <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-400">
              AI Opponents
            </div>
            <div
              data-botsetup-row="0"
              className={`grid grid-cols-5 gap-1.5 rounded-lg border bg-white/[0.04] p-1 transition-colors ${
                botSetupFocusRow === 0
                  ? 'border-blue-400/70'
                  : 'border-white/10'
              }`}
              role="group"
              aria-label="Bot Count"
              onMouseEnter={() => {
                if (!isFullscreen) onBotSetupFocusRow(0);
              }}
            >
              {botCounts.map((count) => {
                const active = botCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    data-testid={`botsetup-count-${count}`}
                    aria-pressed={active}
                    onClick={() => {
                      onBotSetupFocusRow(0);
                      onSelectBotCount(count);
                    }}
                    className={`h-9 rounded-md text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-neutral-400 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    {count} {count === 1 ? 'Bot' : 'Bots'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bot Speed Selector */}
          <div className="mt-4 flex flex-col gap-2">
            <div className="text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-400">
              Bot Speed
            </div>
            <div
              data-botsetup-row="1"
              className={`grid grid-cols-3 gap-1.5 rounded-lg border bg-white/[0.04] p-1 transition-colors ${
                botSetupFocusRow === 1
                  ? 'border-blue-400/70'
                  : 'border-white/10'
              }`}
              role="group"
              aria-label="Bot Speed"
              onMouseEnter={() => {
                if (!isFullscreen) onBotSetupFocusRow(1);
              }}
            >
              {botSpeedOptions.map((opt) => {
                const active = botSpeed === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      onBotSetupFocusRow(1);
                      onSelectBotSpeed(opt.value);
                    }}
                    className={`h-9 rounded-md text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'text-neutral-400 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Match Lineup */}
          <div className="mt-4 max-h-40 overflow-y-auto divide-y divide-white/10 border-y border-white/10 pr-1">
            {roster.map((entry) => (
              <div
                key={entry.name}
                className="flex items-center justify-between py-2 text-sm"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: entry.color }}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-white">{entry.name}</span>
                </div>
                <span className="font-mono text-xs text-neutral-400">
                  {entry.rule}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              data-start="true"
              data-botsetup-row="2"
              onMouseEnter={() => {
                if (!isFullscreen) onBotSetupFocusRow(2);
              }}
              onClick={onStartBotMatch}
              className={`flex h-11 w-full items-center justify-center rounded-lg border text-sm font-semibold uppercase tracking-[0.12em] text-white transition-colors cursor-pointer ${
                botSetupFocusRow === 2
                  ? 'border-blue-300 bg-blue-500'
                  : 'border-blue-400 bg-blue-600 hover:bg-blue-500'
              }`}
            >
              Start Match
            </button>
            <button
              type="button"
              data-botsetup-row="3"
              onMouseEnter={() => {
                if (!isFullscreen) onBotSetupFocusRow(3);
              }}
              onClick={onBackFromBotSetup}
              className={`flex h-11 w-full items-center justify-center rounded-lg border text-sm font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer ${
                botSetupFocusRow === 3
                  ? 'border-white/35 bg-white/12 text-white'
                  : 'border-white/15 bg-white/[0.05] text-neutral-300 hover:bg-white/12 hover:text-white'
              }`}
            >
              Back
            </button>
          </div>

          <p className="mt-4 text-center font-mono text-[11px] tracking-[0.06em] text-neutral-500">
            ↑/↓ Navigate · ←/→ Change Option · Enter Start
          </p>
        </div>
      </main>
    );
  }

  // How to Play screen was replaced by Rewards Hub on the Main Menu.

  if (gameState === 'settings') {
    const speedOptions: { value: SpeedPreset; label: string }[] = [
      { value: 'relaxed', label: 'Relaxed' },
      { value: 'standard', label: 'Standard' },
      { value: 'fast', label: 'Fast' },
    ];

    const musicPercent = Math.round(settings.musicVolume * 100);
    const sfxPercent = Math.round(settings.sfxVolume * 100);

    const rowFocusClass = (row: number) =>
      settingsFocusRow === row
        ? 'border-blue-400/80 bg-white/[0.06] ring-1 ring-blue-400/60'
        : 'border-white/10 bg-white/[0.02]';

    const hoverRow = (row: number) => {
      if (!isFullscreen && settingsFocusRow !== row) {
        onHoverSound();
        onSettingsFocusChange(row);
      }
    };

    return (
      <main className="fixed inset-0 z-10 flex items-center justify-center px-5 py-4 pointer-events-none">
        <div
          ref={settingsScrollRef}
          className="pointer-events-auto w-full max-w-md rounded-2xl bg-black/88 px-7 py-5 border border-white/12 max-h-[94dvh] overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-heading"
        >
          <h2
            id="settings-heading"
            className="text-center text-2xl font-bold tracking-[0.16em] uppercase text-white"
          >
            Settings
          </h2>

          <div className="mt-4 flex flex-col gap-2.5">
            {/* Row 0: Master Mute Toggle */}
            <div
              data-settings-row="0"
              onMouseEnter={() => hoverRow(0)}
              className={`flex items-center justify-between gap-4 rounded-xl border px-3.5 py-2.5 transition-colors ${rowFocusClass(0)}`}
            >
              <div className="flex items-center gap-3">
                {settings.muted ? (
                  <VolumeX className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4 text-blue-400" aria-hidden="true" />
                )}
                <div>
                  <div className="text-sm font-medium text-white">
                    Master Audio
                  </div>
                  <div className="text-xs text-neutral-400">
                    Mute or unmute all music and sound effects
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={!settings.muted}
                aria-label="Master Audio"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSettingsFocusChange(0);
                  onUpdateSettings({ muted: !settings.muted });
                }}
                className={`min-w-[74px] h-9 rounded-lg border px-3 font-mono text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  !settings.muted
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-white/15 bg-white/[0.04] text-neutral-400 hover:text-white'
                }`}
              >
                {settings.muted ? 'Muted' : 'Active'}
              </button>
            </div>

            {/* Rows 1 & 2: Music Toggle & Volume */}
            <div className="flex flex-col gap-1.5">
              <div
                data-settings-row="1"
                onMouseEnter={() => hoverRow(1)}
                className={`flex items-center justify-between gap-4 rounded-xl border px-3.5 py-2 transition-colors ${rowFocusClass(1)}`}
              >
                <div className="flex items-center gap-2.5">
                  <Music className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-medium text-white">
                      Background Music
                    </div>
                    <div className="text-xs text-neutral-400">
                      Dynamic instrumental arcade soundtrack
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.musicEnabled}
                  aria-label="Background Music"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSettingsFocusChange(1);
                    onUpdateSettings({ musicEnabled: !settings.musicEnabled });
                  }}
                  className={`min-w-[68px] h-9 rounded-lg border px-3 font-mono text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    settings.musicEnabled
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-white/15 bg-white/[0.04] text-neutral-400 hover:text-white'
                  }`}
                >
                  {settings.musicEnabled ? 'On' : 'Off'}
                </button>
              </div>
              <div
                data-settings-row="2"
                onMouseEnter={() => hoverRow(2)}
                className={`flex items-center gap-3 rounded-lg border px-3.5 py-2 transition-colors ${rowFocusClass(2)}`}
              >
                <span className="font-mono text-[11px] uppercase text-neutral-400 w-16">
                  Music Vol
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={musicPercent}
                  disabled={!settings.musicEnabled || settings.muted}
                  aria-label="Music Volume"
                  onMouseUp={(e) => e.currentTarget.blur()}
                  onChange={(e) => {
                    onSettingsFocusChange(2);
                    onUpdateSettings({
                      musicVolume: Number(e.target.value) / 100,
                    });
                  }}
                  className="arcade-slider flex-1 disabled:opacity-40"
                />
                <span className="font-mono text-xs text-neutral-300 tabular-nums w-9 text-right">
                  {musicPercent}%
                </span>
              </div>
            </div>

            {/* Rows 3 & 4: Sound Effects Toggle & Volume */}
            <div className="flex flex-col gap-1.5">
              <div
                data-settings-row="3"
                onMouseEnter={() => hoverRow(3)}
                className={`flex items-center justify-between gap-4 rounded-xl border px-3.5 py-2 transition-colors ${rowFocusClass(3)}`}
              >
                <div className="flex items-center gap-2.5">
                  <Volume2 className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-medium text-white">
                      Sound Effects
                    </div>
                    <div className="text-xs text-neutral-400">
                      Arcade tones for eat, turns, collisions, and menus
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.soundEnabled}
                  aria-label="Sound Effects"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSettingsFocusChange(3);
                    onUpdateSettings({ soundEnabled: !settings.soundEnabled });
                  }}
                  className={`min-w-[68px] h-9 rounded-lg border px-3 font-mono text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    settings.soundEnabled
                      ? 'border-blue-500 bg-blue-600 text-white'
                      : 'border-white/15 bg-white/[0.04] text-neutral-400 hover:text-white'
                  }`}
                >
                  {settings.soundEnabled ? 'On' : 'Off'}
                </button>
              </div>
              <div
                data-settings-row="4"
                onMouseEnter={() => hoverRow(4)}
                className={`flex items-center gap-3 rounded-lg border px-3.5 py-2 transition-colors ${rowFocusClass(4)}`}
              >
                <span className="font-mono text-[11px] uppercase text-neutral-400 w-16">
                  SFX Vol
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={sfxPercent}
                  disabled={!settings.soundEnabled || settings.muted}
                  aria-label="Sound Effects Volume"
                  onMouseUp={(e) => e.currentTarget.blur()}
                  onChange={(e) => {
                    onSettingsFocusChange(4);
                    onUpdateSettings({
                      sfxVolume: Number(e.target.value) / 100,
                    });
                  }}
                  className="arcade-slider flex-1 disabled:opacity-40"
                />
                <span className="font-mono text-xs text-neutral-300 tabular-nums w-9 text-right">
                  {sfxPercent}%
                </span>
              </div>
            </div>

            {/* Row 5: Game Speed */}
            <div
              data-settings-row="5"
              onMouseEnter={() => hoverRow(5)}
              className="flex flex-col gap-1.5 pt-1"
            >
              <div className="text-xs font-medium uppercase tracking-[0.12em] text-neutral-400">
                Game Speed
              </div>
              <div
                className={`grid grid-cols-3 gap-1.5 rounded-lg p-1 border transition-colors ${
                  settingsFocusRow === 5
                    ? 'border-blue-400/80 bg-white/[0.06] ring-1 ring-blue-400/60'
                    : 'border-white/10 bg-white/[0.04]'
                }`}
                role="group"
                aria-label="Game Speed"
              >
                {speedOptions.map((opt) => {
                  const active = settings.speedPreset === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSettingsFocusChange(5);
                        onUpdateSettings({ speedPreset: opt.value });
                      }}
                      className={`h-9 rounded-md text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-blue-600 text-white'
                          : 'text-neutral-400 hover:text-white hover:bg-white/[0.05]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 6: Background Animation Toggle */}
            <div
              data-settings-row="6"
              onMouseEnter={() => hoverRow(6)}
              className={`flex items-center justify-between gap-4 rounded-xl border px-3.5 py-2.5 transition-colors ${rowFocusClass(6)}`}
            >
              <div>
                <div className="text-sm font-medium text-white">
                  Background Snakes
                </div>
                <div className="text-xs text-neutral-400">
                  Roaming colorful snakes behind the main menu
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.backgroundSnakesEnabled}
                aria-label="Background Snakes"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSettingsFocusChange(6);
                  onUpdateSettings({
                    backgroundSnakesEnabled: !settings.backgroundSnakesEnabled,
                  });
                }}
                className={`min-w-[68px] h-9 rounded-lg border px-3 font-mono text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  settings.backgroundSnakesEnabled
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-white/15 bg-white/[0.04] text-neutral-400 hover:text-white'
                }`}
              >
                {settings.backgroundSnakesEnabled ? 'On' : 'Off'}
              </button>
            </div>

            {/* Row 7 (Optional): Exclusive Power Snake Ability (ONLY for the currently equipped power snake) */}
            {(() => {
              const settingsLayout = getSettingsRowLayout(
                settings.selectedSkinId,
                saveData.ownedSkins,
              );
              const equippedAbility = settingsLayout.equippedPowerAbility;
              const abilityRowIdx = settingsLayout.abilityRow;
              const customRowIdx = settingsLayout.customizationsRow;
              const backRowIdx = settingsLayout.backRow;

              const abilityEnabled =
                equippedAbility?.id === 'infinite-magnet'
                  ? settings.infiniteMagnetEnabled
                  : equippedAbility?.id === 'infinite-shield'
                    ? settings.infiniteShieldEnabled
                    : equippedAbility?.id === 'triple-fruit'
                      ? settings.tripleFruitEnabled
                      : false;

              const abilityPatch: Partial<GameSettings> =
                equippedAbility?.id === 'infinite-magnet'
                  ? { infiniteMagnetEnabled: !settings.infiniteMagnetEnabled }
                  : equippedAbility?.id === 'infinite-shield'
                    ? { infiniteShieldEnabled: !settings.infiniteShieldEnabled }
                    : { tripleFruitEnabled: !settings.tripleFruitEnabled };

              return (
                <>
                  {equippedAbility && abilityRowIdx !== null && (
                    <div
                      data-testid="settings-abilities-section"
                      className="flex flex-col gap-2 pt-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.12em] text-amber-300">
                          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                          Abilities
                        </span>
                        <span
                          data-testid="settings-active-legendary-ability"
                          className="inline-flex items-center gap-1 rounded border border-amber-300/60 bg-purple-950/70 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-200"
                        >
                          <Crown
                            className="h-3 w-3 text-amber-300"
                            aria-hidden="true"
                          />
                          {equippedAbility.snakeName}
                        </span>
                      </div>

                      <div
                        data-settings-row={String(abilityRowIdx)}
                        onMouseEnter={() => hoverRow(abilityRowIdx)}
                        className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${rowFocusClass(abilityRowIdx)}`}
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {equippedAbility.id === 'infinite-magnet' ? (
                            <Magnet
                              className="mt-0.5 h-4 w-4 shrink-0 text-rose-400"
                              aria-hidden="true"
                            />
                          ) : equippedAbility.id === 'infinite-shield' ? (
                            <Shield
                              className="mt-0.5 h-4 w-4 shrink-0 text-sky-400"
                              aria-hidden="true"
                            />
                          ) : (
                            <Crown
                              className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-medium text-white">
                                {equippedAbility.name}
                              </span>
                              <span className="rounded border border-amber-400/35 bg-amber-500/12 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-300">
                                Exclusive
                              </span>
                            </div>
                            <div className="text-xs text-neutral-400 leading-snug">
                              {equippedAbility.description}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          data-testid={`ability-toggle-${equippedAbility.id}`}
                          aria-checked={abilityEnabled}
                          aria-label={equippedAbility.name}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSettingsFocusChange(abilityRowIdx);
                            onUpdateSettings(abilityPatch);
                          }}
                          className={`min-w-[68px] h-9 rounded-lg border px-3 font-mono text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            abilityEnabled
                              ? 'border-amber-400 bg-amber-500 text-black'
                              : 'border-white/15 bg-white/[0.04] text-neutral-400 hover:text-white'
                          }`}
                        >
                          {abilityEnabled ? 'On' : 'Off'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Quick Customizations Link with Live Skin + Background + Effects Preview Box */}
                  <div
                    data-settings-row={String(customRowIdx)}
                    onMouseEnter={() => hoverRow(customRowIdx)}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${rowFocusClass(customRowIdx)}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CosmeticPreviewBox
                        skinId={settings.selectedSkinId}
                        backgroundId={settings.selectedBackgroundId}
                        effectStyle={settings.vfx.eatParticleStyle ?? 'auto'}
                        width={116}
                        height={54}
                        testId="settings-customizations-preview-box"
                        className="h-[54px] w-[116px]"
                        ariaLabel={`Active preview: ${selectedSkin.name}, ${getBackgroundById(settings.selectedBackgroundId).name}, ${getModeEffectLabel(settings.vfx.eatParticleStyle)}`}
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-white">
                          Customizations
                        </div>
                        <div className="truncate text-xs text-neutral-400">
                          {selectedSkin.name} ·{' '}
                          {getBackgroundById(settings.selectedBackgroundId).name} ·{' '}
                          {getModeEffectLabel(settings.vfx.eatParticleStyle)}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="settings-customizations-open-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSettingsFocusChange(customRowIdx);
                        onOpenCustomizations('skins');
                      }}
                      className={`h-9 rounded-lg border px-3.5 text-xs font-semibold uppercase tracking-wider text-white cursor-pointer whitespace-nowrap transition-colors shrink-0 ${
                        settingsFocusRow === customRowIdx
                          ? 'border-blue-400 bg-blue-500/25'
                          : 'border-white/15 bg-white/[0.06] hover:bg-white/14'
                      }`}
                    >
                      Open
                    </button>
                  </div>

                  {/* Back Button */}
                  <button
                    type="button"
                    data-testid="settings-back-btn"
                    data-settings-row={String(backRowIdx)}
                    onMouseEnter={() => hoverRow(backRowIdx)}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onBackToMenu();
                    }}
                    className={`mt-2 flex h-11 w-full items-center justify-center rounded-lg border text-sm font-semibold uppercase tracking-[0.12em] text-white transition-colors duration-150 cursor-pointer ${
                      settingsFocusRow === backRowIdx
                        ? 'border-blue-400 bg-white/18 ring-1 ring-blue-400/70'
                        : 'border-white/15 bg-white/[0.06] hover:bg-white/15'
                    }`}
                  >
                    Back
                  </button>
                </>
              );
            })()}
          </div>

          <p className="mt-3 text-center font-mono text-[11px] tracking-[0.06em] text-neutral-500">
            ↑/↓ Navigate · ←/→ Adjust · Enter Select · Esc Back
          </p>
        </div>
      </main>
    );
  }

  return null;
}
