import { useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Eye,
  EyeOff,
  Image,
  Lock,
  Magnet,
  Music,
  Palette,
  Pause,
  Play,
  Shield,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BACKGROUND_THEMES,
  getBackgroundById,
} from '../game/backgrounds';
import {
  CUSTOMIZATION_HUB_ITEMS,
  EFFECTS_BACK_ROW,
  EFFECTS_LIBRARY_START_ROW,
  SFX_ORDER,
  VFX_ORDER,
  type CustomizationScreenMode,
} from '../game/customizationNav';
import { isCosmeticOwned } from '../game/economy';
import { syncContainerScrollToTarget } from '../game/scrollSync';
import { getMusicTrackById, MUSIC_TRACKS } from '../game/musicTracks';
import { drawBackgroundPreview, drawSkinPreview } from '../game/renderer';
import {
  getBackgroundPricing,
  getExclusiveLegendaryAbility,
  getMusicPricing,
  getSkinCategory,
  getSkinPricing,
  getSkinRarityLabel,
  getSkinsByCategory,
  isLegendarySkin,
  isPremiumSkin,
  type ShopCategory,
  type SkinCategoryId,
} from '../game/shopCatalog';
import { getSkinById, type SnakeSkin } from '../game/skins';
import { SOUND_EFFECTS } from '../game/soundEffects';
import type {
  BackgroundThemeId,
  CustomizationCategory,
  GameSettings,
  MusicTrackId,
  PlayerSaveDataV2,
  SfxToggles,
  SoundEffectId,
  VisualEffectsSettings,
} from '../game/types';
import { CoinBadge, SnakeCoinIcon } from './CoinBadge';

interface SkinPreviewCanvasProps {
  skin: SnakeSkin;
  width?: number;
  height?: number;
  animate?: boolean;
  className?: string;
}

export function SkinPreviewCanvas({
  skin,
  width = 160,
  height = 64,
  animate = false,
  className = '',
}: SkinPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderFrame = (timeSec: number) => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawSkinPreview(ctx, width, height, skin, timeSec, false, false);
      ctx.restore();
    };

    if (!animate) {
      renderFrame(0);
      return;
    }

    let rafId = 0;
    const startMs = performance.now();
    const tick = (now: number) => {
      renderFrame((now - startMs) / 1000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [skin, width, height, animate]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={className}
      aria-hidden="true"
    />
  );
}

interface BackgroundPreviewCanvasProps {
  themeId: BackgroundThemeId;
  skin: SnakeSkin;
  width?: number;
  height?: number;
  animate?: boolean;
  className?: string;
}

export function BackgroundPreviewCanvas({
  themeId,
  skin,
  width = 180,
  height = 70,
  animate = false,
  className = '',
}: BackgroundPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderFrame = (timeSec: number) => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBackgroundPreview(ctx, width, height, themeId, skin, timeSec);
      ctx.restore();
    };

    if (!animate) {
      renderFrame(0);
      return;
    }

    let rafId = 0;
    const startMs = performance.now();
    const tick = (now: number) => {
      renderFrame((now - startMs) / 1000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [themeId, skin, width, height, animate]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={className}
      aria-hidden="true"
    />
  );
}

const CATEGORIES: {
  id: CustomizationCategory;
  label: string;
  icon: typeof Palette;
}[] = [
  { id: 'skins', label: 'Skins', icon: Palette },
  { id: 'backgrounds', label: 'Backgrounds', icon: Image },
  { id: 'music', label: 'Music', icon: Music },
  { id: 'effects', label: 'Effects', icon: Sliders },
];

const SFX_CONTROL_MAP: Record<
  keyof SfxToggles,
  { label: string; desc: string }
> = {
  eat: { label: 'Eating Food', desc: 'Crisp chime on food pickup' },
  collision: { label: 'Snake Collision', desc: 'Impact tone when colliding' },
  gameover: { label: 'Game Over', desc: 'End-of-run stinger cue' },
  click: { label: 'Button Clicks', desc: 'Menu hover, select & turns' },
  start: { label: 'Countdown / Start', desc: 'Chime when launching a match' },
  score: { label: 'Score & Milestones', desc: 'Bonus cue on milestones & kills' },
};

const SFX_CONTROL_LIST = SFX_ORDER.map((key) => ({
  key,
  ...SFX_CONTROL_MAP[key],
}));

const VFX_CONTROL_MAP: Record<
  Exclude<keyof VisualEffectsSettings, 'intensity' | 'eatParticleStyle'>,
  { label: string; desc: string }
> = {
  collisionImpact: {
    label: 'Collision Impact Effect',
    desc: 'Shockwave ring at point of impact',
  },
  screenShake: {
    label: 'Screen Shake on Collision',
    desc: 'Subtle camera tremor on crash',
  },
  deathAnimation: {
    label: 'Death Animation Effects',
    desc: 'Cinematic zoom-out & X-eyes transition',
  },
  foodGlow: {
    label: 'Food Glow',
    desc: 'Soft radial aura around food dots',
  },
  snakeTrail: {
    label: 'Snake Trail',
    desc: 'Subtle motion wake behind moving snakes',
  },
  eatParticles: {
    label: 'Eat Food Particles',
    desc: 'Radial spark burst on pickup',
  },
  gameOverAnimation: {
    label: 'Game Over Animation',
    desc: 'Card spring entrance transition',
  },
  smoothMovement: {
    label: 'Smooth Movement Effects',
    desc: 'Sub-grid 60 FPS snake interpolation',
  },
};

const VFX_CONTROL_LIST = VFX_ORDER.map((key) => ({
  key,
  ...VFX_CONTROL_MAP[key],
}));

export const SKIN_CATEGORY_META: Record<
  SkinCategoryId,
  {
    label: string;
    rangeLabel: string;
    tabActiveClass: string;
    tabIdleClass: string;
    stageBorderClass: string;
    cardSelectedClass: string;
    trackFocusClass: string;
    dotActiveClass: string;
    rarityBadgeClass: string;
  }
> = {
  normal: {
    label: 'NORMAL',
    rangeLabel: '0–999 Coins',
    tabActiveClass:
      'border-cyan-400 bg-gradient-to-b from-cyan-500/28 to-blue-600/24 text-cyan-50 ring-2 ring-cyan-400/80 shadow-[0_0_18px_rgba(34,211,238,0.22)]',
    tabIdleClass:
      'border-cyan-500/25 bg-cyan-950/25 text-cyan-200/75 hover:border-cyan-400/55 hover:text-cyan-100',
    stageBorderClass:
      'border-cyan-400/45 shadow-[0_0_24px_rgba(34,211,238,0.12)]',
    cardSelectedClass:
      'border-cyan-400 bg-cyan-500/20 ring-2 ring-cyan-400/80 shadow-[0_0_16px_rgba(34,211,238,0.28)]',
    trackFocusClass: 'border-cyan-400/70 bg-cyan-500/[0.04] ring-1 ring-cyan-400/45',
    dotActiveClass: 'bg-cyan-400',
    rarityBadgeClass: 'border-cyan-400/45 bg-cyan-500/18 text-cyan-200',
  },
  epic: {
    label: 'EPIC',
    rangeLabel: '1,000–1,999 Coins',
    tabActiveClass:
      'border-purple-400 bg-gradient-to-b from-purple-500/32 to-fuchsia-700/24 text-purple-50 ring-2 ring-purple-400/80 shadow-[0_0_18px_rgba(168,85,247,0.26)]',
    tabIdleClass:
      'border-purple-500/25 bg-purple-950/25 text-purple-200/75 hover:border-purple-400/55 hover:text-purple-100',
    stageBorderClass:
      'border-purple-400/50 shadow-[0_0_26px_rgba(168,85,247,0.16)]',
    cardSelectedClass:
      'border-purple-400 bg-purple-500/20 ring-2 ring-purple-400/80 shadow-[0_0_16px_rgba(168,85,247,0.3)]',
    trackFocusClass:
      'border-purple-400/70 bg-purple-500/[0.05] ring-1 ring-purple-400/45',
    dotActiveClass: 'bg-purple-400',
    rarityBadgeClass: 'border-purple-400/50 bg-purple-500/22 text-purple-200',
  },
  premium: {
    label: 'PREMIUM',
    rangeLabel: '2,000 Coins',
    tabActiveClass:
      'border-amber-400 bg-gradient-to-b from-amber-500/34 to-yellow-600/22 text-amber-50 ring-2 ring-amber-400/85 shadow-[0_0_20px_rgba(251,191,36,0.28)]',
    tabIdleClass:
      'border-amber-500/25 bg-amber-950/25 text-amber-200/75 hover:border-amber-400/55 hover:text-amber-100',
    stageBorderClass:
      'border-amber-400/55 shadow-[0_0_28px_rgba(251,191,36,0.18)]',
    cardSelectedClass:
      'border-amber-400 bg-amber-500/22 ring-2 ring-amber-400/85 shadow-[0_0_18px_rgba(251,191,36,0.32)]',
    trackFocusClass:
      'border-amber-400/70 bg-amber-500/[0.05] ring-1 ring-amber-400/45',
    dotActiveClass: 'bg-amber-400',
    rarityBadgeClass:
      'border-amber-300/65 bg-gradient-to-r from-amber-500/30 to-yellow-500/22 text-amber-200',
  },
  legendary: {
    label: 'LEGENDARY',
    rangeLabel: 'Free · 3k–5k Coins',
    tabActiveClass:
      'border-amber-300 bg-gradient-to-b from-amber-500/36 via-purple-700/42 to-amber-600/26 text-amber-50 ring-2 ring-amber-300/90 shadow-[0_0_24px_rgba(245,158,11,0.34)]',
    tabIdleClass:
      'border-purple-400/35 bg-gradient-to-b from-purple-950/55 to-amber-950/30 text-amber-200/80 hover:border-amber-300/70 hover:text-amber-50',
    stageBorderClass:
      'border-amber-300/70 shadow-[0_0_32px_rgba(168,85,247,0.28)]',
    cardSelectedClass:
      'border-amber-300 bg-gradient-to-b from-amber-500/24 via-purple-700/32 to-purple-950/55 ring-2 ring-amber-300/90 shadow-[0_0_20px_rgba(245,158,11,0.34)]',
    trackFocusClass:
      'border-amber-300/75 bg-purple-950/30 ring-1 ring-amber-300/50',
    dotActiveClass: 'bg-amber-300',
    rarityBadgeClass:
      'border-amber-300/80 bg-gradient-to-r from-amber-500/35 via-purple-600/45 to-amber-500/30 text-amber-100',
  },
};

export const SKIN_CATEGORY_ORDER: readonly SkinCategoryId[] = [
  'normal',
  'epic',
  'premium',
  'legendary',
];

export interface SkinCatalogBrowserProps {
  skinCategory: SkinCategoryId;
  skinCarouselIndex: number;
  focusRow: number;
  focusCol: 0 | 1;
  isFullscreen: boolean;
  saveData: PlayerSaveDataV2;
  actionLabelMode?: 'unlock' | 'buy';
  testIdPrefix?: 'skin' | 'shop';
  onFocusChange: (row: number, col?: 0 | 1) => void;
  onSelectCategory: (cat: SkinCategoryId) => void;
  onSetCarouselIndex: (idx: number) => void;
  onStepCarousel: (delta: number) => void;
  onPrimaryAction: (skin: SnakeSkin) => void;
  onBack: () => void;
}

export function SkinCatalogBrowser({
  skinCategory,
  skinCarouselIndex,
  focusRow,
  focusCol,
  isFullscreen,
  saveData,
  actionLabelMode = 'unlock',
  testIdPrefix = 'skin',
  onFocusChange,
  onSelectCategory,
  onSetCarouselIndex,
  onStepCarousel,
  onPrimaryAction,
  onBack,
}: SkinCatalogBrowserProps) {
  const lastWheelAtRef = useRef<number>(0);
  const selectedSkin = getSkinById(saveData.settings.selectedSkinId);
  const categorySkins = getSkinsByCategory(skinCategory);
  const totalSkins = Math.max(1, categorySkins.length);
  const safeSkinIdx = ((skinCarouselIndex % totalSkins) + totalSkins) % totalSkins;
  const focusedSkin = categorySkins[safeSkinIdx] ?? selectedSkin;
  const isSkinEquipped = focusedSkin.id === selectedSkin.id;
  const isFocusedSkinOwned = isCosmeticOwned(saveData, 'skins', focusedSkin.id);
  const focusedSkinPricing = getSkinPricing(focusedSkin.id);
  const focusedSkinCatId = getSkinCategory(focusedSkin.id);
  const focusedSkinCatMeta = SKIN_CATEGORY_META[focusedSkinCatId];
  const focusedExclusiveLegAbility = getExclusiveLegendaryAbility(focusedSkin.id);
  const focusedSkinRarity = getSkinRarityLabel(focusedSkin.id);
  const visibleSkinOffsets =
    totalSkins === 1
      ? [0]
      : totalSkins === 2
        ? [0, 1]
        : totalSkins < 9
          ? Array.from(
              { length: totalSkins },
              (_, i) => i - Math.floor((totalSkins - 1) / 2),
            )
          : [-4, -3, -2, -1, 0, 1, 2, 3, 4];

  const hoverSubFocus = (row: number, col?: 0 | 1) => {
    if (!isFullscreen) onFocusChange(row, col);
  };

  const focusBtnClass = (active: boolean) =>
    active ? 'ring-2 ring-blue-400 border-blue-300' : '';

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const primaryDelta =
      Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(primaryDelta) < 4) return;
    const now = performance.now();
    if (now - lastWheelAtRef.current < 95) return;
    lastWheelAtRef.current = now;
    onStepCarousel(primaryDelta > 0 ? 1 : -1);
  };

  const unownedLabel =
    focusedSkinPricing.price === 0
      ? 'Claim Free'
      : actionLabelMode === 'buy'
        ? `Buy · ${focusedSkinPricing.price.toLocaleString()}`
        : `Unlock ${focusedSkinPricing.price.toLocaleString()}`;

  return (
    <div className="flex flex-col items-center">
      {/* Category Tabs: NORMAL | EPIC | PREMIUM | LEGENDARY (Row 0) */}
      <div
        role="tablist"
        aria-label="Snake Skin Categories"
        data-kb-focused={focusRow === 0 ? 'true' : undefined}
        onMouseEnter={() => hoverSubFocus(0, 0)}
        className={`mb-2.5 grid w-full max-w-3xl grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border p-1.5 transition-colors ${
          focusRow === 0
            ? 'border-white/35 bg-white/[0.06] ring-1 ring-white/25'
            : 'border-white/10 bg-black/50'
        }`}
      >
        {SKIN_CATEGORY_ORDER.map((catId) => {
          const meta = SKIN_CATEGORY_META[catId];
          const active = skinCategory === catId;
          const catCount = getSkinsByCategory(catId).length;
          return (
            <button
              key={catId}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={
                testIdPrefix === 'shop'
                  ? `shop-tab-${catId}`
                  : `skin-category-tab-${catId}`
              }
              onClick={(e) => {
                e.currentTarget.blur();
                onFocusChange(0, 0);
                onSelectCategory(catId);
              }}
              className={`flex flex-col items-center justify-center rounded-lg border px-2 py-2 text-center transition-all duration-150 cursor-pointer ${
                active ? meta.tabActiveClass : meta.tabIdleClass
              }`}
            >
              <div className="flex items-center gap-1.5">
                {catId === 'premium' && (
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                {catId === 'legendary' && (
                  <Crown
                    className="h-3.5 w-3.5 shrink-0 text-amber-300"
                    aria-hidden="true"
                  />
                )}
                <span className="text-xs sm:text-sm font-black tracking-[0.12em] uppercase">
                  {meta.label}
                </span>
                <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] font-bold opacity-85">
                  {catCount}
                </span>
              </div>
              <span className="mt-0.5 font-mono text-[10px] opacity-80 truncate max-w-full">
                {meta.rangeLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Large Selected Snake Preview Stage */}
      <div
        data-testid={
          testIdPrefix === 'shop'
            ? 'shop-selected-preview'
            : 'skin-selected-preview'
        }
        data-skin-category={focusedSkinCatId}
        className={`w-full max-w-2xl overflow-hidden rounded-xl border bg-[#05070B] transition-all duration-200 ${focusedSkinCatMeta.stageBorderClass}`}
      >
        <SkinPreviewCanvas
          skin={focusedSkin}
          width={620}
          height={144}
          animate={true}
          className="block h-[106px] sm:h-[124px] w-full object-cover"
        />

        <div className="border-t border-white/10 bg-black/65 px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                data-testid={
                  testIdPrefix === 'shop'
                    ? 'shop-showcase-name'
                    : 'carousel-skin-name'
                }
                className="text-base sm:text-lg font-extrabold tracking-wide text-white truncate"
              >
                {focusedSkin.name}
              </span>
              <span
                data-testid="skin-rarity-badge"
                className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${focusedSkinCatMeta.rarityBadgeClass}`}
              >
                {focusedSkinRarity}
              </span>
              <span className="font-mono text-xs text-neutral-400 whitespace-nowrap">
                {focusedSkin.styleTag}
              </span>
            </div>

            <div className="flex items-center gap-2.5 text-xs shrink-0">
              <div className="flex items-center gap-1" aria-hidden="true">
                <span
                  className="h-3 w-3 rounded-sm border border-white/25"
                  style={{ backgroundColor: focusedSkin.primaryColor }}
                />
                <span
                  className="h-3 w-3 rounded-sm border border-white/25"
                  style={{ backgroundColor: focusedSkin.secondaryColor }}
                />
              </div>

              {isSkinEquipped ? (
                <span
                  data-testid="selected-skin-status"
                  className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300"
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  Equipped
                </span>
              ) : isFocusedSkinOwned ? (
                <span
                  data-testid="selected-skin-status"
                  className="rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-200"
                >
                  {focusedSkinPricing.price === 0 && focusedSkinCatId === 'legendary'
                    ? 'Free · Owned'
                    : 'Owned'}
                </span>
              ) : focusedSkinPricing.price === 0 ? (
                <span
                  data-testid="selected-skin-status"
                  className="rounded border border-emerald-400/45 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300"
                >
                  Free
                </span>
              ) : (
                <span
                  data-testid="selected-skin-status"
                  className="inline-flex items-center gap-1 rounded border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300 tabular-nums"
                >
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <SnakeCoinIcon className="h-3.5 w-3.5" />
                  <span>{focusedSkinPricing.price.toLocaleString()}</span>
                </span>
              )}

              <span className="font-mono text-[11px] text-neutral-400 tabular-nums">
                {safeSkinIdx + 1} / {totalSkins}
              </span>
            </div>
          </div>

          {/* Exclusive Ability Popup (ONLY shown when the selected snake actually has an exclusive ability) */}
          {focusedExclusiveLegAbility && (
            <div
              data-testid="skin-legendary-abilities"
              className="mt-2.5 flex flex-col gap-2 border-t border-amber-300/30 pt-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-amber-300">
                  <Crown className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  Exclusive Active Ability: {focusedExclusiveLegAbility.name}
                </span>
                <span className="font-mono text-[10px] text-purple-200/90">
                  Auto-active when equipped · No cooldown
                </span>
              </div>
              {(() => {
                const ab = focusedExclusiveLegAbility;
                const AbilityIcon =
                  ab.id === 'infinite-magnet'
                    ? Magnet
                    : ab.id === 'infinite-shield'
                      ? Shield
                      : Crown;
                return (
                  <div
                    data-testid={`skin-legendary-ability-${ab.id}`}
                    data-active-for-snake="true"
                    className="flex flex-col justify-between gap-1 rounded-xl border-2 border-amber-300 bg-gradient-to-br from-amber-500/30 via-purple-700/45 to-purple-950/80 px-3 py-2 text-left text-amber-50 ring-1 ring-amber-300/70 shadow-[0_0_16px_rgba(245,158,11,0.34)]"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-300/60 bg-gradient-to-br from-amber-400/25 to-purple-600/40 text-amber-200">
                        <AbilityIcon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-black uppercase text-amber-100">
                            {ab.name}
                          </span>
                          <span className="shrink-0 rounded border border-amber-300/65 bg-purple-900/75 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-200">
                            Legendary
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-purple-100/90">
                          {ab.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-1.5 border-t border-amber-300/20 pt-1.5 font-mono text-[10px] font-bold text-amber-300">
                      <span className="text-amber-200/90">{ab.snakeName}</span>
                      {ab.price === 0 ? (
                        <span className="shrink-0 inline-flex items-center gap-1 rounded border border-emerald-300/45 bg-emerald-500/15 px-1.5 py-0.5 text-emerald-200 uppercase">
                          Free · No Coins Required
                        </span>
                      ) : (
                        <span className="shrink-0 inline-flex items-center gap-0.5 rounded border border-amber-300/40 bg-black/40 px-1.5 py-0.5">
                          <SnakeCoinIcon className="h-2.5 w-2.5" />
                          {ab.price.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      {/* Sliding Carousel (Row 1) */}
      <div
        data-testid={
          testIdPrefix === 'shop' ? 'shop-carousel-track' : 'skin-carousel-track'
        }
        data-kb-focused={focusRow === 1 ? 'true' : undefined}
        onMouseEnter={() => hoverSubFocus(1, 0)}
        onWheel={handleWheel}
        className={`relative mt-2.5 flex h-[150px] sm:h-[166px] w-full items-center justify-center rounded-xl border select-none transition-colors ${
          focusRow === 1 ? focusedSkinCatMeta.trackFocusClass : 'border-transparent'
        }`}
      >
        <button
          type="button"
          aria-label="Previous Skin"
          onClick={(e) => {
            e.currentTarget.blur();
            onFocusChange(1, 0);
            onStepCarousel(-1);
          }}
          className="absolute left-0 sm:left-1 z-30 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-white/20 bg-black/85 text-neutral-200 transition-colors hover:border-white/40 hover:bg-white/15 hover:text-white cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="skin-carousel-mask relative h-full w-full overflow-hidden">
          {visibleSkinOffsets.map((offset) => {
            const targetIdx =
              (((safeSkinIdx + offset) % totalSkins) + totalSkins) % totalSkins;
            const skin = categorySkins[targetIdx];
            if (!skin) return null;
            const isCenter = offset === 0;
            const isEquipped = skin.id === selectedSkin.id;
            const isOwned = isCosmeticOwned(saveData, 'skins', skin.id);
            const skinPrice = getSkinPricing(skin.id).price;
            const isPremCard = isPremiumSkin(skin.id);
            const isLegCard = isLegendarySkin(skin.id);
            const exclusiveLeg = getExclusiveLegendaryAbility(skin.id);
            const cardCatMeta = SKIN_CATEGORY_META[getSkinCategory(skin.id)];

            return (
              <button
                key={skin.id}
                type="button"
                data-skin-id={skin.id}
                data-testid={
                  testIdPrefix === 'shop' ? `shop-item-${skin.id}` : undefined
                }
                data-owned={ownedAttr(isOwned)}
                data-equipped={ownedAttr(isEquipped)}
                data-carousel-offset={offset}
                aria-label={`${skin.name}${isEquipped ? ' (Equipped)' : ''}`}
                aria-current={isCenter ? 'true' : undefined}
                tabIndex={isCenter ? 0 : -1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFocusChange(1, 0);
                  if (isCenter) {
                    onPrimaryAction(skin);
                  } else {
                    onSetCarouselIndex(targetIdx);
                  }
                }}
                className={`skin-carousel-card skin-carousel-slot-${offset} flex w-[138px] sm:w-[158px] flex-col overflow-hidden rounded-xl border p-2 text-left cursor-pointer ${
                  isCenter
                    ? cardCatMeta.cardSelectedClass
                    : 'border-white/12 bg-white/[0.04] hover:border-white/30 hover:bg-white/[0.09]'
                }`}
              >
                <div className="relative w-full overflow-hidden rounded-lg border border-white/10 bg-[#05070B]">
                  <SkinPreviewCanvas
                    skin={skin}
                    width={176}
                    height={68}
                    className="block h-[50px] sm:h-[64px] w-full object-cover"
                  />
                  {isLegCard ? (
                    <span
                      data-testid={`skin-card-legendary-${skin.id}`}
                      className="absolute top-1 left-1 inline-flex items-center gap-0.5 rounded bg-gradient-to-r from-amber-400 via-amber-300 to-purple-500 px-1.5 py-0.5 font-mono text-[8px] font-black uppercase tracking-wider text-[#120422] shadow"
                    >
                      <Crown className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      LEGENDARY
                    </span>
                  ) : isPremCard ? (
                    <span
                      data-testid={`skin-card-premium-${skin.id}`}
                      className="absolute top-1 left-1 rounded bg-gradient-to-r from-amber-400 to-yellow-300 px-1.5 py-0.5 font-mono text-[8px] font-black uppercase tracking-wider text-black shadow"
                    >
                      PREMIUM
                    </span>
                  ) : null}
                  {exclusiveLeg && (
                    <span
                      data-testid={`skin-card-ability-${skin.id}`}
                      className="absolute bottom-1 left-1 inline-flex items-center gap-0.5 rounded border border-amber-300/70 bg-[#140529]/90 px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wider text-amber-200 shadow"
                    >
                      {exclusiveLeg.id === 'infinite-magnet' ? (
                        <Magnet
                          className="h-2.5 w-2.5 text-rose-300"
                          aria-hidden="true"
                        />
                      ) : exclusiveLeg.id === 'infinite-shield' ? (
                        <Shield
                          className="h-2.5 w-2.5 text-cyan-300"
                          aria-hidden="true"
                        />
                      ) : (
                        <Crown
                          className="h-2.5 w-2.5 text-emerald-300"
                          aria-hidden="true"
                        />
                      )}
                      <span>{exclusiveLeg.shortLabel}</span>
                    </span>
                  )}
                  {isEquipped ? (
                    <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 rounded bg-emerald-500 px-1.5 py-0.5 font-mono text-[8px] font-black uppercase text-black shadow">
                      <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                      Equipped
                    </span>
                  ) : !isOwned && skinPrice > 0 ? (
                    <span className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/80 text-amber-300 border border-amber-400/35">
                      <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                    </span>
                  ) : null}
                </div>

                <div className="mt-1.5 flex items-center justify-between gap-1 px-0.5">
                  <span
                    className={`truncate text-xs font-bold ${
                      isCenter ? 'text-white' : 'text-neutral-300'
                    }`}
                  >
                    {skin.name}
                  </span>
                  <span
                    className="h-2 w-2 rounded-full shrink-0 border border-white/25"
                    style={{ backgroundColor: skin.primaryColor }}
                    aria-hidden="true"
                  />
                </div>

                <div className="mt-0.5 flex items-center justify-between px-0.5 font-mono text-[10px]">
                  {isEquipped ? (
                    <span className="font-bold text-emerald-300 uppercase">
                      Equipped
                    </span>
                  ) : isOwned ? (
                    <span className="font-semibold text-cyan-300 uppercase">
                      {skinPrice === 0 ? 'Free' : 'Owned'}
                    </span>
                  ) : skinPrice === 0 ? (
                    <span className="font-bold text-emerald-300 uppercase">
                      Free
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-bold text-amber-300 tabular-nums">
                      <SnakeCoinIcon className="h-3 w-3" />
                      <span>{skinPrice.toLocaleString()}</span>
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Next Skin"
          onClick={(e) => {
            e.currentTarget.blur();
            onFocusChange(1, 0);
            onStepCarousel(1);
          }}
          className="absolute right-0 sm:right-1 z-30 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-white/20 bg-black/85 text-neutral-200 transition-colors hover:border-white/40 hover:bg-white/15 hover:text-white cursor-pointer"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {/* Pagination Indicators */}
      <div
        data-testid="skin-pagination-dots"
        className="mt-2 flex max-w-full flex-wrap items-center justify-center gap-1 px-2"
        role="tablist"
        aria-label="Skin pagination"
      >
        {categorySkins.map((skin, idx) => {
          const active = idx === safeSkinIdx;
          const compact = categorySkins.length > 24;
          return (
            <button
              key={skin.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`Skin ${idx + 1}: ${skin.name}`}
              onClick={() => onSetCarouselIndex(idx)}
              className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                active
                  ? `${compact ? 'w-3.5' : 'w-5'} ${focusedSkinCatMeta.dotActiveClass}`
                  : skin.id === selectedSkin.id
                    ? `${compact ? 'w-1' : 'w-2'} bg-emerald-400/75 hover:bg-emerald-400`
                    : `${compact ? 'w-1' : 'w-1.5'} bg-white/22 hover:bg-white/45`
              }`}
            />
          );
        })}
      </div>

      {/* Buy/Equip + Back Footer (Row 2: col 0 = Buy/Equip/Unlock, col 1 = Back) */}
      <div className="mt-2.5 flex w-full max-w-sm items-center gap-3">
        <button
          type="button"
          data-testid={
            testIdPrefix === 'shop' ? 'shop-action-button' : 'skin-select-button'
          }
          data-kb-focused={focusRow === 2 && focusCol === 0 ? 'true' : undefined}
          onMouseEnter={() => hoverSubFocus(2, 0)}
          onClick={(e) => {
            e.currentTarget.blur();
            onFocusChange(2, 0);
            onPrimaryAction(focusedSkin);
          }}
          className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border text-xs sm:text-sm font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap ${
            !isFocusedSkinOwned
              ? focusedSkinPricing.price === 0
                ? 'border-emerald-400 bg-emerald-500 text-black hover:bg-emerald-400'
                : 'border-amber-400 bg-amber-500 text-black hover:bg-amber-400'
              : isSkinEquipped
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                : 'border-blue-400 bg-blue-600 text-white hover:bg-blue-500'
          } ${focusBtnClass(focusRow === 2 && focusCol === 0)}`}
        >
          {isSkinEquipped && <Check className="h-4 w-4" aria-hidden="true" />}
          {!isFocusedSkinOwned && focusedSkinPricing.price > 0 && (
            <SnakeCoinIcon className="h-4 w-4 shrink-0" />
          )}
          <span>
            {isSkinEquipped
              ? 'Equipped'
              : isFocusedSkinOwned
                ? 'Equip'
                : unownedLabel}
          </span>
        </button>
        <button
          type="button"
          data-testid={
            testIdPrefix === 'shop' ? 'shop-back-button' : 'skin-back-button'
          }
          data-kb-focused={focusRow === 2 && focusCol === 1 ? 'true' : undefined}
          onMouseEnter={() => hoverSubFocus(2, 1)}
          onClick={(e) => {
            e.currentTarget.blur();
            onBack();
          }}
          className={`flex h-10 flex-1 items-center justify-center rounded-lg border border-white/15 bg-white/[0.07] text-xs sm:text-sm font-bold uppercase tracking-[0.12em] text-white transition-colors hover:bg-white/15 cursor-pointer whitespace-nowrap ${focusBtnClass(
            focusRow === 2 && focusCol === 1,
          )}`}
        >
          Back
        </button>
      </div>
    </div>
  );
}

function ownedAttr(val: boolean): 'true' | 'false' {
  return val ? 'true' : 'false';
}

interface CustomizationHubProps {
  isFullscreen: boolean;
  screenMode: CustomizationScreenMode;
  hubIndex: number;
  category: CustomizationCategory;
  subFocusRow: number;
  subFocusCol: 0 | 1;
  livePeekFocusIndex: number;
  settings: GameSettings;
  saveData: PlayerSaveDataV2;
  noticeMessage: string | null;
  skinCategory: SkinCategoryId;
  skinCarouselIndex: number;
  bgCarouselIndex: number;
  liveBgPeek: boolean;
  previewingTrackId: MusicTrackId | null;
  onHubIndexChange: (idx: number) => void;
  onOpenCategory: (cat: CustomizationCategory) => void;
  onBackToHub: () => void;
  onSubFocusChange: (row: number, col?: 0 | 1) => void;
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
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onBack: () => void;
  onHoverSound: () => void;
}

export function CustomizationHub({
  isFullscreen,
  screenMode,
  hubIndex,
  category,
  subFocusRow,
  subFocusCol,
  livePeekFocusIndex,
  settings,
  saveData,
  noticeMessage,
  skinCategory,
  skinCarouselIndex,
  bgCarouselIndex,
  liveBgPeek,
  previewingTrackId,
  onHubIndexChange,
  onOpenCategory,
  onBackToHub,
  onSubFocusChange,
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
  onUpdateSettings,
  onBack,
  onHoverSound,
}: CustomizationHubProps) {
  const lastWheelAtRef = useRef<number>(0);
  const subpageBodyRef = useRef<HTMLDivElement | null>(null);
  const hoverSubFocus = (row: number, col?: 0 | 1) => {
    if (!isFullscreen) onSubFocusChange(row, col);
  };
  const hoverLivePeek = (idx: number) => {
    if (!isFullscreen) onLivePeekFocusChange(idx);
  };

  const selectedSkin = getSkinById(settings.selectedSkinId);
  const selectedBackground = getBackgroundById(settings.selectedBackgroundId);
  const selectedTrack = getMusicTrackById(settings.selectedMusicTrackId);

  const categorySkins = getSkinsByCategory(skinCategory);
  const totalSkins = Math.max(1, categorySkins.length);
  const safeSkinIdx = ((skinCarouselIndex % totalSkins) + totalSkins) % totalSkins;
  const focusedSkin = categorySkins[safeSkinIdx] ?? selectedSkin;
  const isSkinEquipped = focusedSkin.id === selectedSkin.id;
  const isFocusedSkinOwned = isCosmeticOwned(saveData, 'skins', focusedSkin.id);
  const focusedSkinPricing = getSkinPricing(focusedSkin.id);
  const focusedSkinCatId = getSkinCategory(focusedSkin.id);
  const focusedSkinCatMeta = SKIN_CATEGORY_META[focusedSkinCatId];
  const focusedExclusiveLegAbility = getExclusiveLegendaryAbility(focusedSkin.id);
  const focusedSkinRarity = getSkinRarityLabel(focusedSkin.id);

  const totalBgs = BACKGROUND_THEMES.length;
  const safeBgIdx = ((bgCarouselIndex % totalBgs) + totalBgs) % totalBgs;
  const focusedBg = BACKGROUND_THEMES[safeBgIdx];
  const isBgEquipped = focusedBg.id === selectedBackground.id;
  const isFocusedBgOwned = isCosmeticOwned(saveData, 'backgrounds', focusedBg.id);
  const focusedBgPricing = getBackgroundPricing(focusedBg.id);

  const visibleSkinOffsets = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const visibleBgOffsets = [-3, -2, -1, 0, 1, 2, 3];

  // Auto-scroll focused keyboard control into view inside subpages
  useEffect(() => {
    if (screenMode !== 'subpage' || liveBgPeek) return;
    const container = subpageBodyRef.current;
    if (!container) return;
    if (subFocusRow === 0) {
      syncContainerScrollToTarget(container, null, { edge: 'top' });
      return;
    }
    const target = container.querySelector<HTMLElement>('[data-kb-focused="true"]');
    syncContainerScrollToTarget(container, target, { margin: 14 });
  }, [screenMode, category, subFocusRow, subFocusCol, liveBgPeek]);

  const handleWheel =
    (stepFn: (delta: number) => void) =>
    (e: React.WheelEvent<HTMLDivElement>) => {
      const primaryDelta =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(primaryDelta) < 4) return;
      const now = performance.now();
      if (now - lastWheelAtRef.current < 95) return;
      lastWheelAtRef.current = now;
      stepFn(primaryDelta > 0 ? 1 : -1);
    };

  // LEVEL 1: Customizations Category Menu (5 vertical buttons: SKINS, BACKGROUNDS, MUSIC, EFFECTS, BACK)
  if (screenMode === 'hub') {
    const getSubtitle = (id: (typeof CUSTOMIZATION_HUB_ITEMS)[number]['id']) => {
      switch (id) {
        case 'skins':
          return selectedSkin.name;
        case 'backgrounds':
          return selectedBackground.name;
        case 'music':
          return settings.musicEnabled ? selectedTrack.name : 'Music Off';
        case 'effects':
          return `${settings.soundEnabled ? 'SFX On' : 'SFX Off'} · ${Math.round(settings.vfx.intensity * 100)}% VFX`;
        case 'back':
          return 'Return to previous menu';
      }
    };

    const getCategoryIcon = (
      id: (typeof CUSTOMIZATION_HUB_ITEMS)[number]['id'],
    ) => {
      switch (id) {
        case 'skins':
          return Palette;
        case 'backgrounds':
          return Image;
        case 'music':
          return Music;
        case 'effects':
          return Sliders;
        case 'back':
          return ArrowLeft;
      }
    };

    return (
      <main className="fixed inset-0 z-10 flex items-center justify-center px-5 py-6 pointer-events-none">
        <div
          data-testid="customization-category-screen"
          className="pointer-events-auto w-full max-w-sm rounded-2xl border border-white/12 bg-black/86 px-7 py-7 shadow-xl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="customizations-hub-heading"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="customizations-hub-heading"
              className="text-xl font-bold tracking-[0.16em] uppercase text-white"
            >
              Customizations
            </h2>
            <CoinBadge
              balance={saveData.walletBalance}
              size="sm"
              testId="customizations-wallet-balance"
            />
          </div>
          <p className="mt-1.5 text-xs text-neutral-400">
            Choose a category to preview or equip unlocked visuals & audio
          </p>

          <nav
            aria-label="Customization Categories"
            className="mt-6 flex w-full flex-col gap-2.5"
          >
            {CUSTOMIZATION_HUB_ITEMS.map((item, idx) => {
              const Icon = getCategoryIcon(item.id);
              const isFocused = hubIndex === idx;
              const isBack = item.id === 'back';

              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`hub-btn-${item.id}`}
                  data-kb-focused={isFocused ? 'true' : undefined}
                  aria-current={isFocused ? 'true' : undefined}
                  onMouseEnter={() => {
                    if (!isFullscreen && hubIndex !== idx) {
                      onHoverSound();
                      onHubIndexChange(idx);
                    }
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (item.id === 'back') {
                      onBack();
                    } else {
                      onOpenCategory(item.id);
                    }
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-all duration-150 cursor-pointer ${
                    isFocused
                      ? isBack
                        ? 'border-blue-400 bg-white/15 text-white ring-2 ring-blue-400/75 translate-y-[-1px]'
                        : 'border-blue-400 bg-blue-500/22 text-white ring-2 ring-blue-400/75 translate-y-[-1px]'
                      : 'border-white/12 bg-white/[0.04] text-neutral-200 hover:border-white/25 hover:bg-white/[0.09] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border shrink-0 ${
                        isFocused
                          ? 'border-blue-400/70 bg-blue-500/25 text-white'
                          : 'border-white/10 bg-white/[0.05] text-neutral-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold uppercase tracking-[0.14em] text-white">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-neutral-400 truncate">
                        {getSubtitle(item.id)}
                      </div>
                    </div>
                  </div>
                  {!isBack && (
                    <ChevronRight
                      className={`h-4 w-4 shrink-0 ${
                        isFocused ? 'text-blue-300' : 'text-neutral-500'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <p className="mt-5 text-center font-mono text-[11px] tracking-[0.08em] text-neutral-500">
            ↑/↓ Navigate · Enter Open · Esc Back
          </p>
        </div>
      </main>
    );
  }

  // Full-canvas live background peek mode
  if (category === 'backgrounds' && liveBgPeek) {
    return (
      <main className="fixed inset-x-0 bottom-5 z-20 flex justify-center px-4 pointer-events-none">
        <div
          data-testid="live-bg-peek-bar"
          className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/18 bg-[#070A12]/90 px-4 py-3 shadow-xl max-w-2xl w-full"
          role="region"
          aria-label="Live Background Preview Controls"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="h-3.5 w-3.5 rounded-sm border border-white/25 shrink-0"
              style={{ backgroundColor: focusedBg.accentColor }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white truncate">
                {focusedBg.name}
              </div>
              <div className="font-mono text-[11px] text-neutral-400 truncate">
                {focusedBg.styleTag} · ←/→ Browse · Enter Activate · Esc Return
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onMouseEnter={() => hoverLivePeek(0)}
              onClick={(e) => {
                e.currentTarget.blur();
                onLivePeekFocusChange(0);
                onStepBgCarousel(-1);
              }}
              aria-label="Previous Background"
              data-kb-focused={livePeekFocusIndex === 0 ? 'true' : undefined}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border text-neutral-200 hover:bg-white/15 cursor-pointer ${
                livePeekFocusIndex === 0
                  ? 'border-blue-400 bg-blue-500/25 ring-2 ring-blue-400 text-white'
                  : 'border-white/15 bg-white/[0.06]'
              }`}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onMouseEnter={() => hoverLivePeek(1)}
              onClick={(e) => {
                e.currentTarget.blur();
                onLivePeekFocusChange(1);
                onStepBgCarousel(1);
              }}
              aria-label="Next Background"
              data-kb-focused={livePeekFocusIndex === 1 ? 'true' : undefined}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border text-neutral-200 hover:bg-white/15 cursor-pointer ${
                livePeekFocusIndex === 1
                  ? 'border-blue-400 bg-blue-500/25 ring-2 ring-blue-400 text-white'
                  : 'border-white/15 bg-white/[0.06]'
              }`}
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onMouseEnter={() => hoverLivePeek(2)}
              onClick={(e) => {
                e.currentTarget.blur();
                onLivePeekFocusChange(2);
                onSelectOrPurchaseCosmetic('backgrounds', focusedBg.id);
              }}
              data-kb-focused={livePeekFocusIndex === 2 ? 'true' : undefined}
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold uppercase tracking-wider text-white cursor-pointer whitespace-nowrap ${
                !isFocusedBgOwned
                  ? 'border-amber-400 bg-amber-500 text-black hover:bg-amber-400'
                  : livePeekFocusIndex === 2
                    ? 'border-blue-300 bg-blue-600 ring-2 ring-blue-300'
                    : 'border-blue-400 bg-blue-600/85 hover:bg-blue-500'
              }`}
            >
              {isBgEquipped && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>
                {isBgEquipped
                  ? 'Selected'
                  : isFocusedBgOwned
                    ? 'Select'
                    : `Unlock ${focusedBgPricing.price}`}
              </span>
            </button>
            <button
              type="button"
              onMouseEnter={() => hoverLivePeek(3)}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleLiveBgPeek();
              }}
              data-kb-focused={livePeekFocusIndex === 3 ? 'true' : undefined}
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold uppercase tracking-wider text-white hover:bg-white/15 cursor-pointer whitespace-nowrap ${
                livePeekFocusIndex === 3
                  ? 'border-blue-400 bg-white/20 ring-2 ring-blue-400'
                  : 'border-white/15 bg-white/[0.08]'
              }`}
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Return</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  const musicPercent = Math.round(settings.musicVolume * 100);
  const sfxPercent = Math.round(settings.sfxVolume * 100);
  const vfxPercent = Math.round(settings.vfx.intensity * 100);
  const vfxIntensityLabel =
    vfxPercent === 0
      ? 'Off'
      : vfxPercent < 40
        ? 'Low'
        : vfxPercent < 75
          ? 'Medium'
          : 'High';

  const activeCategoryLabel =
    CATEGORIES.find((c) => c.id === category)?.label ?? 'Customizations';

  const focusBtnClass = (active: boolean) =>
    active ? 'ring-2 ring-blue-400 border-blue-300' : '';

  return (
    <main className="fixed inset-0 z-10 flex items-center justify-center px-3 sm:px-6 py-4 pointer-events-none">
      <div
        data-testid="customization-hub-dialog"
        data-category={category}
        className="pointer-events-auto flex w-full max-w-5xl flex-col rounded-2xl border border-white/15 bg-[#070A12]/90 px-4 sm:px-7 py-4 sm:py-5 shadow-xl max-h-[94dvh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="customizations-heading"
      >
        {/* Top Bar: Back to Category Screen + Title + Wallet */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <button
            type="button"
            data-testid="customization-back-button"
            onClick={(e) => {
              e.currentTarget.blur();
              onBackToHub();
            }}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-200 transition-colors hover:bg-white/14 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Categories</span>
          </button>

          <h2
            id="customizations-heading"
            className="text-base sm:text-xl font-bold tracking-[0.18em] uppercase text-white pl-[0.18em]"
          >
            {activeCategoryLabel}
          </h2>

          <CoinBadge
            balance={saveData.walletBalance}
            size="sm"
            testId="customizations-sub-wallet"
          />
        </div>

        {/* Optional Notice / Insufficient Funds Banner */}
        {noticeMessage && (
          <div
            data-testid="customizations-notice"
            role="status"
            className="mt-3 rounded-xl border border-amber-400/40 bg-amber-500/12 px-4 py-2 text-xs font-semibold text-amber-200"
          >
            {noticeMessage}
          </div>
        )}

        {/* Category Content Body */}
        <div ref={subpageBodyRef} className="mt-4 flex-1 overflow-y-auto pr-0.5">
          {/* 1. SKINS SUBPAGE (row 0 = Category Tabs, row 1 = Carousel, row 2 = Equip/Back) */}
          {category === 'skins' && (
            <SkinCatalogBrowser
              skinCategory={skinCategory}
              skinCarouselIndex={skinCarouselIndex}
              focusRow={subFocusRow}
              focusCol={subFocusCol}
              isFullscreen={isFullscreen}
              saveData={saveData}
              actionLabelMode="unlock"
              testIdPrefix="skin"
              onFocusChange={onSubFocusChange}
              onSelectCategory={onSelectSkinCategory}
              onSetCarouselIndex={onSetSkinCarouselIndex}
              onStepCarousel={onStepSkinCarousel}
              onPrimaryAction={(skin) =>
                onSelectOrPurchaseCosmetic('skins', skin.id)
              }
              onBack={onBackToHub}
            />
          )}

          {/* 2. BACKGROUNDS SUBPAGE (row 0 = Live Preview, row 1 = Carousel, row 2 = Select/Back) */}
          {category === 'backgrounds' && (
            <div className="flex flex-col items-center">
              {/* Large Live Preview Stage */}
              <div className="w-full max-w-xl overflow-hidden rounded-xl border border-white/15 bg-black">
                <BackgroundPreviewCanvas
                  themeId={focusedBg.id}
                  skin={selectedSkin}
                  width={560}
                  height={148}
                  animate={true}
                  className="block h-[118px] sm:h-[146px] w-full object-cover"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-black/65 px-4 py-2">
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2.5">
                      <span
                        data-testid="carousel-bg-name"
                        className="text-base sm:text-lg font-bold tracking-wide text-white truncate"
                      >
                        {focusedBg.name}
                      </span>
                      <span className="font-mono text-xs text-neutral-400 whitespace-nowrap">
                        {focusedBg.styleTag}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-400 truncate">
                      {focusedBg.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    data-testid="bg-live-preview-button"
                    data-kb-focused={subFocusRow === 0 ? 'true' : undefined}
                    onMouseEnter={() => hoverSubFocus(0, 0)}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSubFocusChange(0, 0);
                      onToggleLiveBgPeek();
                    }}
                    className={`flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-semibold uppercase tracking-wider text-white hover:bg-white/16 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      subFocusRow === 0
                        ? 'border-blue-400 bg-blue-500/25 ring-2 ring-blue-400'
                        : 'border-white/18 bg-white/[0.08]'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                    <span>Live Preview</span>
                  </button>
                </div>
              </div>

              {/* Background Carousel (Row 1) */}
              <div
                data-testid="bg-carousel-track"
                data-kb-focused={subFocusRow === 1 ? 'true' : undefined}
                onMouseEnter={() => hoverSubFocus(1, 0)}
                onWheel={handleWheel(onStepBgCarousel)}
                className={`relative mt-3 flex h-[138px] sm:h-[158px] w-full items-center justify-center rounded-xl border select-none transition-colors ${
                  subFocusRow === 1
                    ? 'border-blue-400/75 bg-blue-500/[0.04] ring-1 ring-blue-400/50'
                    : 'border-transparent'
                }`}
              >
                <button
                  type="button"
                  aria-label="Previous Background"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSubFocusChange(1, 0);
                    onStepBgCarousel(-1);
                  }}
                  className="absolute left-0 sm:left-1 z-30 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-white/20 bg-black/85 text-neutral-200 transition-colors hover:border-white/40 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>

                <div className="skin-carousel-mask relative h-full w-full overflow-hidden">
                  {visibleBgOffsets.map((offset) => {
                    const targetIdx =
                      (((safeBgIdx + offset) % totalBgs) + totalBgs) % totalBgs;
                    const bg = BACKGROUND_THEMES[targetIdx];
                    const isCenter = offset === 0;
                    const isEquipped = bg.id === selectedBackground.id;

                    return (
                      <button
                        key={bg.id}
                        type="button"
                        data-bg-id={bg.id}
                        data-carousel-offset={offset}
                        aria-label={`${bg.name}${isEquipped ? ' (Equipped)' : ''}`}
                        aria-current={isCenter ? 'true' : undefined}
                        tabIndex={isCenter ? 0 : -1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSubFocusChange(1, 0);
                          if (isCenter) {
                            onSelectOrPurchaseCosmetic('backgrounds', bg.id);
                          } else {
                            onSetBgCarouselIndex(targetIdx);
                          }
                        }}
                        className={`skin-carousel-card skin-carousel-slot-${offset} flex w-[132px] sm:w-[152px] flex-col overflow-hidden rounded-xl border p-2 text-left cursor-pointer ${
                          isCenter
                            ? 'border-blue-400 bg-blue-500/18 ring-2 ring-blue-400/75'
                            : 'border-white/12 bg-white/[0.04] hover:border-white/30 hover:bg-white/[0.09]'
                        }`}
                      >
                        <div className="relative w-full overflow-hidden rounded-lg border border-white/10 bg-black">
                          <BackgroundPreviewCanvas
                            themeId={bg.id}
                            skin={selectedSkin}
                            width={176}
                            height={68}
                            className="block h-[50px] sm:h-[64px] w-full object-cover"
                          />
                          {isEquipped ? (
                            <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-blue-500 text-white">
                              <Check className="h-2.5 w-2.5" aria-hidden="true" />
                            </span>
                          ) : !isCosmeticOwned(saveData, 'backgrounds', bg.id) ? (
                            <span className="absolute top-1.5 right-1.5 flex items-center gap-0.5 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-300 border border-amber-400/30">
                              <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                              {getBackgroundPricing(bg.id).price}
                            </span>
                          ) : null}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between gap-1.5 px-0.5">
                          <span
                            className={`truncate text-xs font-semibold ${
                              isCenter ? 'text-white' : 'text-neutral-300'
                            }`}
                          >
                            {bg.name}
                          </span>
                          <span
                            className="h-2 w-2 rounded-full shrink-0 border border-white/25"
                            style={{ backgroundColor: bg.accentColor }}
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  aria-label="Next Background"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSubFocusChange(1, 0);
                    onStepBgCarousel(1);
                  }}
                  className="absolute right-0 sm:right-1 z-30 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-white/20 bg-black/85 text-neutral-200 transition-colors hover:border-white/40 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {/* Pagination Indicators */}
              <div
                data-testid="bg-pagination-dots"
                className="mt-2 flex items-center justify-center gap-1.5 px-2"
                role="tablist"
                aria-label="Background pagination"
              >
                {BACKGROUND_THEMES.map((bg, idx) => {
                  const active = idx === safeBgIdx;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Background ${idx + 1}: ${bg.name}`}
                      onClick={() => onSetBgCarouselIndex(idx)}
                      className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                        active
                          ? 'w-5 bg-blue-500'
                          : bg.id === selectedBackground.id
                            ? 'w-1.5 bg-blue-400/60 hover:bg-blue-400'
                            : 'w-1.5 bg-white/22 hover:bg-white/45'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Select + Back Footer (Row 2: col 0 = Select/Buy, col 1 = Back) */}
              <div className="mt-3.5 flex w-full max-w-sm items-center gap-3">
                <button
                  type="button"
                  data-testid="bg-select-button"
                  data-kb-focused={
                    subFocusRow === 2 && subFocusCol === 0 ? 'true' : undefined
                  }
                  onMouseEnter={() => hoverSubFocus(2, 0)}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSubFocusChange(2, 0);
                    onSelectOrPurchaseCosmetic('backgrounds', focusedBg.id);
                  }}
                  className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap ${
                    !isFocusedBgOwned
                      ? 'border-amber-400 bg-amber-500 text-black hover:bg-amber-400'
                      : isBgEquipped
                        ? 'border-blue-400 bg-blue-500/20 text-blue-200 hover:bg-blue-500/30'
                        : 'border-blue-400 bg-blue-600 text-white hover:bg-blue-500'
                  } ${focusBtnClass(subFocusRow === 2 && subFocusCol === 0)}`}
                >
                  {isBgEquipped && (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  )}
                  {!isFocusedBgOwned && (
                    <SnakeCoinIcon className="h-4 w-4 shrink-0" />
                  )}
                  <span>
                    {isBgEquipped
                      ? 'Selected'
                      : isFocusedBgOwned
                        ? 'Select'
                        : `Unlock ${focusedBgPricing.price}`}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="bg-back-button"
                  data-kb-focused={
                    subFocusRow === 2 && subFocusCol === 1 ? 'true' : undefined
                  }
                  onMouseEnter={() => hoverSubFocus(2, 1)}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onBackToHub();
                  }}
                  className={`flex h-10 flex-1 items-center justify-center rounded-lg border border-white/15 bg-white/[0.07] text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-white transition-colors hover:bg-white/15 cursor-pointer whitespace-nowrap ${focusBtnClass(
                    subFocusRow === 2 && subFocusCol === 1,
                  )}`}
                >
                  Back
                </button>
              </div>
            </div>
          )}

          {/* 3. MUSIC SUBPAGE (row 0 = Master On/Off, row 1 = Volume, rows 2..31 = 30 tracks, row 32 = Back) */}
          {category === 'music' && (() => {
            const musicBackRow = 2 + MUSIC_TRACKS.length;
            return (
            <div className="flex flex-col gap-3">
              {/* Row 0 & Row 1: Music Master Controls */}
              <div className="flex flex-col gap-2 rounded-xl border border-white/12 bg-white/[0.04] p-3.5">
                <div
                  data-kb-focused={subFocusRow === 0 ? 'true' : undefined}
                  onMouseEnter={() => hoverSubFocus(0, 0)}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2 transition-colors ${
                    subFocusRow === 0
                      ? 'border-blue-400 bg-blue-500/12 ring-1 ring-blue-400/70'
                      : 'border-white/10 bg-black/25'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Music className="h-4 w-4 text-blue-400 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="text-sm font-semibold text-white">
                        Gameplay Music
                      </div>
                      <div className="text-xs text-neutral-400">
                        Enable or disable arcade background music
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.musicEnabled}
                    aria-label="Music Enabled"
                    data-testid="music-toggle-button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSubFocusChange(0, 0);
                      onUpdateSettings({ musicEnabled: !settings.musicEnabled });
                    }}
                    className={`min-w-[74px] h-9 rounded-lg border px-3 font-mono text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                      settings.musicEnabled
                        ? 'border-blue-500 bg-blue-600 text-white'
                        : 'border-white/15 bg-white/[0.05] text-neutral-400 hover:text-white'
                    } ${focusBtnClass(subFocusRow === 0)}`}
                  >
                    {settings.musicEnabled ? 'On' : 'Off'}
                  </button>
                </div>

                {/* Row 1: Volume Slider */}
                <div
                  data-kb-focused={subFocusRow === 1 ? 'true' : undefined}
                  onMouseEnter={() => hoverSubFocus(1, 0)}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2 transition-colors ${
                    subFocusRow === 1
                      ? 'border-blue-400 bg-blue-500/12 ring-1 ring-blue-400/70'
                      : 'border-white/10 bg-black/25'
                  }`}
                >
                  <span className="font-mono text-[11px] uppercase text-neutral-400 w-24 shrink-0">
                    Music Volume
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={musicPercent}
                    disabled={!settings.musicEnabled || settings.muted}
                    aria-label="Music Volume"
                    onChange={(e) => {
                      onSubFocusChange(1, 0);
                      onUpdateSettings({
                        musicVolume: Number(e.target.value) / 100,
                      });
                    }}
                    className="arcade-slider flex-1 disabled:opacity-40"
                  />
                  <span className="font-mono text-xs text-neutral-200 tabular-nums w-9 text-right">
                    {musicPercent}%
                  </span>
                </div>
              </div>

              {/* Rows 2..11: 10 Track Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {MUSIC_TRACKS.map((track, idx) => {
                  const rowIdx = 2 + idx;
                  const isRowFocused = subFocusRow === rowIdx;
                  const isSelected = settings.selectedMusicTrackId === track.id;
                  const isOwned = isCosmeticOwned(saveData, 'music', track.id);
                  const trackPrice = getMusicPricing(track.id).price;
                  const isPreviewing = previewingTrackId === track.id;

                  return (
                    <div
                      key={track.id}
                      data-testid={`music-track-${track.id}`}
                      onMouseEnter={() => hoverSubFocus(rowIdx, subFocusCol)}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                        isRowFocused
                          ? 'border-blue-400 bg-blue-500/16 ring-1 ring-blue-400/70'
                          : isSelected
                            ? 'border-blue-400/60 bg-blue-500/10'
                            : 'border-white/10 bg-white/[0.03] hover:border-white/22 hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="font-mono text-[11px] text-neutral-500 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}.
                          </span>
                          <span className="truncate text-sm font-semibold text-white">
                            {track.name}
                          </span>
                        </div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-neutral-400">
                          <span>{track.genre}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {track.bpm} BPM
                          </span>
                          {isPreviewing && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-blue-400 font-medium">
                                Previewing
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={
                            isPreviewing
                              ? `Stop Preview ${track.name}`
                              : `Preview ${track.name}`
                          }
                          data-testid={`preview-track-${track.id}`}
                          data-kb-focused={
                            isRowFocused && subFocusCol === 0 ? 'true' : undefined
                          }
                          onMouseEnter={() => hoverSubFocus(rowIdx, 0)}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSubFocusChange(rowIdx, 0);
                            onToggleTrackPreview(track.id);
                          }}
                          className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                            isPreviewing
                              ? 'border-blue-400 bg-blue-500/25 text-white'
                              : 'border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/15 hover:text-white'
                          } ${focusBtnClass(isRowFocused && subFocusCol === 0)}`}
                        >
                          {isPreviewing ? (
                            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid={`select-track-${track.id}`}
                          data-kb-focused={
                            isRowFocused && subFocusCol === 1 ? 'true' : undefined
                          }
                          onMouseEnter={() => hoverSubFocus(rowIdx, 1)}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onSubFocusChange(rowIdx, 1);
                            onSelectOrPurchaseCosmetic('music', track.id);
                          }}
                          className={`flex h-9 min-w-[88px] items-center justify-center gap-1 rounded-lg border px-2.5 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                            !isOwned
                              ? 'border-amber-400 bg-amber-500 text-black hover:bg-amber-400'
                              : isSelected
                                ? 'border-blue-400 bg-blue-600 text-white'
                                : 'border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/15 hover:text-white'
                          } ${focusBtnClass(isRowFocused && subFocusCol === 1)}`}
                        >
                          {isSelected && (
                            <Check className="h-3 w-3" aria-hidden="true" />
                          )}
                          {!isOwned && (
                            <SnakeCoinIcon className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>
                            {isSelected
                              ? 'Selected'
                              : isOwned
                                ? 'Select'
                                : String(trackPrice)}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Explicit Back Button (row = 2 + MUSIC_TRACKS.length) */}
              <div className="mt-1 flex justify-center">
                <button
                  type="button"
                  data-testid="music-back-button"
                  data-kb-focused={subFocusRow === musicBackRow ? 'true' : undefined}
                  onMouseEnter={() => hoverSubFocus(musicBackRow, 0)}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onBackToHub();
                  }}
                  className={`flex h-10 w-full max-w-xs items-center justify-center rounded-lg border text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-white transition-colors cursor-pointer ${
                    subFocusRow === musicBackRow
                      ? 'border-blue-400 bg-white/18 ring-2 ring-blue-400'
                      : 'border-white/15 bg-white/[0.07] hover:bg-white/15'
                  }`}
                >
                  Back
                </button>
              </div>
            </div>
            );
          })()}

          {/* 4. EFFECTS SUBPAGE (rows 0..17) */}
          {category === 'effects' && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Sound Effects Column (Rows 0..7) */}
                <section
                  aria-labelledby="sfx-section-heading"
                  className="flex flex-col gap-2.5 rounded-xl border border-white/12 bg-white/[0.03] p-4"
                >
                  {/* Row 0: Master SFX Toggle */}
                  <div
                    data-kb-focused={subFocusRow === 0 ? 'true' : undefined}
                    onMouseEnter={() => hoverSubFocus(0, 0)}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 transition-colors ${
                      subFocusRow === 0
                        ? 'border-blue-400 bg-blue-500/12 ring-1 ring-blue-400/70'
                        : 'border-white/10 bg-black/30'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {settings.soundEnabled && !settings.muted ? (
                        <Volume2 className="h-4 w-4 text-blue-400" aria-hidden="true" />
                      ) : (
                        <VolumeX className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                      )}
                      <h3
                        id="sfx-section-heading"
                        className="text-sm font-bold uppercase tracking-[0.12em] text-white"
                      >
                        Sound Effects
                      </h3>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.soundEnabled}
                      aria-label="Sound Effects Enabled"
                      data-testid="effects-sfx-master-toggle"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSubFocusChange(0, 0);
                        onUpdateSettings({ soundEnabled: !settings.soundEnabled });
                      }}
                      className={`min-w-[68px] h-8 rounded-lg border px-2.5 font-mono text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                        settings.soundEnabled
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-white/15 bg-white/[0.04] text-neutral-400 hover:text-white'
                      } ${focusBtnClass(subFocusRow === 0)}`}
                    >
                      {settings.soundEnabled ? 'On' : 'Off'}
                    </button>
                  </div>

                  {/* Row 1: SFX Volume Slider */}
                  <div
                    data-kb-focused={subFocusRow === 1 ? 'true' : undefined}
                    onMouseEnter={() => hoverSubFocus(1, 0)}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2 transition-colors ${
                      subFocusRow === 1
                        ? 'border-blue-400 bg-blue-500/12 ring-1 ring-blue-400/70'
                        : 'border-white/10 bg-black/30'
                    }`}
                  >
                    <span className="font-mono text-[11px] uppercase text-neutral-400 w-20 shrink-0">
                      SFX Volume
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={sfxPercent}
                      disabled={!settings.soundEnabled || settings.muted}
                      aria-label="SFX Effects Volume"
                      onChange={(e) => {
                        onSubFocusChange(1, 0);
                        onUpdateSettings({
                          sfxVolume: Number(e.target.value) / 100,
                        });
                      }}
                      className="arcade-slider flex-1 disabled:opacity-40"
                    />
                    <span className="font-mono text-xs text-neutral-200 tabular-nums w-9 text-right">
                      {sfxPercent}%
                    </span>
                  </div>

                  {/* Rows 2..7: 6 Individual SFX Controls */}
                  <div className="flex flex-col gap-1.5">
                    {SFX_CONTROL_LIST.map((item, idx) => {
                      const rowIdx = 2 + idx;
                      const isRowFocused = subFocusRow === rowIdx;
                      const enabled = settings.sfxToggles[item.key];
                      return (
                        <div
                          key={item.key}
                          onMouseEnter={() => hoverSubFocus(rowIdx, subFocusCol)}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 transition-colors ${
                            isRowFocused
                              ? 'border-blue-400 bg-blue-500/14 ring-1 ring-blue-400/70'
                              : 'border-white/10 bg-black/25'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {item.label}
                            </div>
                            <div className="text-[11px] text-neutral-400 truncate">
                              {item.desc}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              aria-label={`Preview ${item.label}`}
                              data-testid={`preview-sfx-${item.key}`}
                              data-kb-focused={
                                isRowFocused && subFocusCol === 0 ? 'true' : undefined
                              }
                              onMouseEnter={() => hoverSubFocus(rowIdx, 0)}
                              onClick={(e) => {
                                e.currentTarget.blur();
                                onSubFocusChange(rowIdx, 0);
                                onPreviewSfx(item.key);
                              }}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/15 hover:text-white cursor-pointer ${focusBtnClass(
                                isRowFocused && subFocusCol === 0,
                              )}`}
                            >
                              <Play className="h-3 w-3" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              role="switch"
                              aria-checked={enabled}
                              aria-label={item.label}
                              data-testid={`toggle-sfx-${item.key}`}
                              data-kb-focused={
                                isRowFocused && subFocusCol === 1 ? 'true' : undefined
                              }
                              onMouseEnter={() => hoverSubFocus(rowIdx, 1)}
                              onClick={(e) => {
                                e.currentTarget.blur();
                                onSubFocusChange(rowIdx, 1);
                                onUpdateSettings({
                                  sfxToggles: {
                                    ...settings.sfxToggles,
                                    [item.key]: !enabled,
                                  },
                                });
                              }}
                              className={`min-w-[54px] h-8 rounded-lg border px-2 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                                enabled
                                  ? 'border-blue-500 bg-blue-600 text-white'
                                  : 'border-white/15 bg-white/[0.04] text-neutral-400 hover:text-white'
                              } ${focusBtnClass(isRowFocused && subFocusCol === 1)}`}
                            >
                              {enabled ? 'On' : 'Off'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Visual Effects Column (Rows 8..16) */}
                <section
                  aria-labelledby="vfx-section-heading"
                  className="flex flex-col gap-2.5 rounded-xl border border-white/12 bg-white/[0.03] p-4"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Sliders className="h-4 w-4 text-blue-400" aria-hidden="true" />
                      <h3
                        id="vfx-section-heading"
                        className="text-sm font-bold uppercase tracking-[0.12em] text-white"
                      >
                        Visual Effects
                      </h3>
                    </div>
                    <span className="font-mono text-xs text-blue-400 uppercase tracking-wider">
                      {vfxIntensityLabel} · {vfxPercent}%
                    </span>
                  </div>

                  {/* Row 8: VFX Intensity Slider */}
                  <div
                    data-kb-focused={subFocusRow === 8 ? 'true' : undefined}
                    onMouseEnter={() => hoverSubFocus(8, 0)}
                    className={`flex items-center gap-3 rounded-lg border px-3 py-2 transition-colors ${
                      subFocusRow === 8
                        ? 'border-blue-400 bg-blue-500/12 ring-1 ring-blue-400/70'
                        : 'border-white/10 bg-black/30'
                    }`}
                  >
                    <span className="font-mono text-[11px] uppercase text-neutral-400 w-20 shrink-0">
                      Intensity
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={vfxPercent}
                      aria-label="Visual Effects Intensity"
                      data-testid="vfx-intensity-slider"
                      onChange={(e) => {
                        onSubFocusChange(8, 0);
                        onUpdateSettings({
                          vfx: {
                            ...settings.vfx,
                            intensity: Number(e.target.value) / 100,
                          },
                        });
                      }}
                      className="arcade-slider flex-1"
                    />
                    <span className="font-mono text-xs text-neutral-200 tabular-nums w-9 text-right">
                      {vfxPercent}%
                    </span>
                  </div>

                  {/* Rows 9..16: 8 Visual Effect Toggles */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                    {VFX_CONTROL_LIST.map((item, idx) => {
                      const rowIdx = 9 + idx;
                      const isRowFocused = subFocusRow === rowIdx;
                      const enabled = settings.vfx[item.key];
                      return (
                        <div
                          key={item.key}
                          onMouseEnter={() => hoverSubFocus(rowIdx, 0)}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-1.5 transition-colors ${
                            isRowFocused
                              ? 'border-blue-400 bg-blue-500/14 ring-1 ring-blue-400/70'
                              : 'border-white/10 bg-black/25'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-white truncate">
                              {item.label}
                            </div>
                            <div className="text-[11px] text-neutral-400 truncate">
                              {item.desc}
                            </div>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={enabled}
                            aria-label={item.label}
                            data-testid={`toggle-vfx-${item.key}`}
                            data-kb-focused={isRowFocused ? 'true' : undefined}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onSubFocusChange(rowIdx, 0);
                              onUpdateSettings({
                                vfx: {
                                  ...settings.vfx,
                                  [item.key]: !enabled,
                                },
                              });
                            }}
                            className={`min-w-[54px] h-8 rounded-lg border px-2 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              enabled
                                ? 'border-blue-500 bg-blue-600 text-white'
                                : 'border-white/15 bg-white/[0.04] text-neutral-400 hover:text-white'
                            } ${focusBtnClass(isRowFocused)}`}
                          >
                            {enabled ? 'On' : 'Off'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* 20 Distinct Sound Effects Library (Rows 17..36) */}
              <section
                aria-labelledby="sfx-library-heading"
                className="flex flex-col gap-2.5 rounded-xl border border-white/12 bg-white/[0.03] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-blue-400" aria-hidden="true" />
                    <h3
                      id="sfx-library-heading"
                      className="text-sm font-bold uppercase tracking-[0.12em] text-white"
                    >
                      20 Sound Effects Library
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] text-blue-300">
                    Active Effect: {SOUND_EFFECTS.find((e) => e.id === settings.selectedSoundEffectId)?.name ?? 'Classic Pickup'}
                  </span>
                </div>

                <div
                  data-testid="sound-effects-library"
                  className="grid grid-cols-1 md:grid-cols-2 gap-2"
                >
                  {SOUND_EFFECTS.map((effect, idx) => {
                    const rowIdx = EFFECTS_LIBRARY_START_ROW + idx;
                    const isRowFocused = subFocusRow === rowIdx;
                    const isSelected = settings.selectedSoundEffectId === effect.id;

                    return (
                      <div
                        key={effect.id}
                        data-testid={`sfx-effect-${effect.id}`}
                        data-selected={isSelected ? 'true' : 'false'}
                        onMouseEnter={() => hoverSubFocus(rowIdx, subFocusCol)}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 transition-colors ${
                          isRowFocused
                            ? 'border-blue-400 bg-blue-500/14 ring-1 ring-blue-400/70'
                            : isSelected
                              ? 'border-blue-400/55 bg-blue-500/10'
                              : 'border-white/10 bg-black/25'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[10px] text-neutral-500 tabular-nums">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span className="truncate text-xs font-semibold text-white">
                              {effect.name}
                            </span>
                            <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9px] uppercase text-neutral-300 shrink-0">
                              {effect.textureTag}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-neutral-400">
                            {effect.description}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            aria-label={`Preview ${effect.name}`}
                            data-testid={`preview-effect-${effect.id}`}
                            data-kb-focused={
                              isRowFocused && subFocusCol === 0 ? 'true' : undefined
                            }
                            onMouseEnter={() => hoverSubFocus(rowIdx, 0)}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onSubFocusChange(rowIdx, 0);
                              onPreviewSoundEffectId(effect.id);
                            }}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/15 hover:text-white cursor-pointer ${focusBtnClass(
                              isRowFocused && subFocusCol === 0,
                            )}`}
                          >
                            <Play className="h-3 w-3" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            data-testid={`select-effect-${effect.id}`}
                            data-kb-focused={
                              isRowFocused && subFocusCol === 1 ? 'true' : undefined
                            }
                            onMouseEnter={() => hoverSubFocus(rowIdx, 1)}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onSubFocusChange(rowIdx, 1);
                              onSelectSoundEffectId(effect.id);
                            }}
                            className={`flex h-8 min-w-[76px] items-center justify-center gap-1 rounded-lg border px-2 font-mono text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${
                              isSelected
                                ? 'border-blue-400 bg-blue-600 text-white'
                                : 'border-white/15 bg-white/[0.05] text-neutral-300 hover:bg-white/14 hover:text-white'
                            } ${focusBtnClass(isRowFocused && subFocusCol === 1)}`}
                          >
                            {isSelected && <Check className="h-3 w-3" aria-hidden="true" />}
                            <span>{isSelected ? 'Active' : 'Select'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Row 37: Explicit Back Button */}
              <div className="flex justify-center">
                <button
                  type="button"
                  data-testid="effects-back-button"
                  data-kb-focused={subFocusRow === EFFECTS_BACK_ROW ? 'true' : undefined}
                  onMouseEnter={() => hoverSubFocus(EFFECTS_BACK_ROW, 0)}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onBackToHub();
                  }}
                  className={`flex h-10 w-full max-w-xs items-center justify-center rounded-lg border text-xs sm:text-sm font-semibold uppercase tracking-[0.12em] text-white transition-colors cursor-pointer ${
                    subFocusRow === EFFECTS_BACK_ROW
                      ? 'border-blue-400 bg-white/18 ring-2 ring-blue-400'
                      : 'border-white/15 bg-white/[0.07] hover:bg-white/15'
                  }`}
                >
                  Back
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Helper Line */}
        <p className="mt-3 text-center font-mono text-[11px] tracking-[0.06em] text-neutral-500">
          {category === 'skins' || category === 'backgrounds'
            ? '↑/↓ Focus · ←/→ Browse · Enter Activate · Esc Categories'
            : '↑/↓ Navigate · ←/→ Adjust / Switch · Enter Activate · Esc Categories'}
        </p>
      </div>
    </main>
  );
}
