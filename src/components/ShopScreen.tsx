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
  Music,
  Palette,
  Pause,
  Play,
  Sliders,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  BACKGROUND_THEMES,
  getBackgroundById,
  type BackgroundTheme,
} from '../game/backgrounds';
import { isCosmeticEquipped, isCosmeticOwned } from '../game/economy';
import { syncContainerScrollToTarget } from '../game/scrollSync';
import {
  getMusicTrackById,
  MUSIC_TRACKS,
  type MusicTrackDefinition,
} from '../game/musicTracks';
import {
  createParticlePool,
  spawnEatBurst,
  stepParticlePool,
} from '../game/particles';
import { drawSparkParticles } from '../game/renderer';
import {
  getBackgroundPricing,
  getBackgroundsByShopFilter,
  getEffectsByShopFilter,
  getMusicByShopFilter,
  getMusicPricing,
  getShopItem,
  getShopSkinsByCategory,
  getSkinsByCategory,
  VISUAL_EFFECT_CATALOG,
  type CosmeticTier,
  type ShopBgFilterId,
  type ShopCatalogItem,
  type ShopEffectCatalogEntry,
  type ShopEffectFilterId,
  type ShopMusicFilterId,
  type ShopSectionId,
  type SkinCategoryId,
} from '../game/shopCatalog';
import { getSkinById, SNAKE_SKINS } from '../game/skins';
import { SOUND_EFFECTS, SOUND_PACKS } from '../game/soundEffects';
import type {
  MusicTrackId,
  PlayerSaveDataV2,
} from '../game/types';
import { CoinBadge, SnakeCoinIcon } from './CoinBadge';
import {
  BackgroundPreviewCanvas,
  SkinCatalogBrowser,
} from './CustomizationHub';

export const SHOP_SKIN_CATEGORIES: {
  id: SkinCategoryId;
  label: string;
  stageTitle: string;
}[] = [
  {
    id: 'normal',
    label: 'Normal',
    stageTitle: 'Normal Skins',
  },
  {
    id: 'epic',
    label: 'Epic',
    stageTitle: 'Epic Skins',
  },
  {
    id: 'premium',
    label: 'Premium',
    stageTitle: 'Premium Skins',
  },
  {
    id: 'legendary',
    label: 'Legendary',
    stageTitle: 'Legendary Skins',
  },
];

export interface ShopFeedbackMessage {
  type: 'success' | 'error';
  text: string;
}

export const SHOP_HUB_SECTIONS: {
  id: Exclude<ShopSectionId, 'hub'>;
  label: string;
  tagline: string;
  accentClass: string;
  icon: typeof Palette;
}[] = [
  {
    id: 'snakes',
    label: 'Snakes',
    tagline: 'Normal, Epic, Premium & Legendary Skins',
    accentClass: 'text-cyan-300',
    icon: Palette,
  },
  {
    id: 'backgrounds',
    label: 'Backgrounds',
    tagline: 'Animated Arena Themes & Visual Worlds',
    accentClass: 'text-blue-300',
    icon: Image,
  },
  {
    id: 'music',
    label: 'Musics',
    tagline: 'Soundtrack Loops with Live Track Preview',
    accentClass: 'text-emerald-300',
    icon: Music,
  },
  {
    id: 'effects',
    label: 'Effects',
    tagline: 'Sound FX, Click FX, Visual Particles & Sound Packs',
    accentClass: 'text-amber-300',
    icon: Sliders,
  },
];

function getVisibleCarouselOffsets(total: number): number[] {
  if (total <= 1) return [0];
  if (total === 2) return [0, 1];
  if (total < 9) {
    return Array.from(
      { length: total },
      (_, i) => i - Math.floor((total - 1) / 2),
    );
  }
  return [-4, -3, -2, -1, 0, 1, 2, 3, 4];
}

interface FilterTabStyle {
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

const BG_FILTER_ORDER: readonly ShopBgFilterId[] = [
  'normal',
  'epic',
  'premium',
  'legendary',
];

const BG_FILTER_META: Record<ShopBgFilterId, FilterTabStyle> = {
  normal: {
    label: 'NORMAL',
    rangeLabel: '0–180 Coins',
    tabActiveClass:
      'border-emerald-400 bg-gradient-to-b from-emerald-500/28 to-teal-700/24 text-emerald-50 ring-2 ring-emerald-400/80 shadow-[0_0_18px_rgba(16,185,129,0.22)]',
    tabIdleClass:
      'border-emerald-500/25 bg-emerald-950/25 text-emerald-200/75 hover:border-emerald-400/55 hover:text-emerald-100',
    stageBorderClass:
      'border-emerald-400/45 shadow-[0_0_24px_rgba(16,185,129,0.12)]',
    cardSelectedClass:
      'border-emerald-400 bg-emerald-500/20 ring-2 ring-emerald-400/80 shadow-[0_0_16px_rgba(16,185,129,0.28)]',
    trackFocusClass:
      'border-emerald-400/70 bg-emerald-500/[0.04] ring-1 ring-emerald-400/45',
    dotActiveClass: 'bg-emerald-400',
    rarityBadgeClass: 'border-emerald-400/45 bg-emerald-500/18 text-emerald-200',
  },
  epic: {
    label: 'EPIC',
    rangeLabel: '450–700 Coins',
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
    rangeLabel: '900–1,500 Coins',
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
    rangeLabel: 'Free · 2k–3k Coins',
    tabActiveClass:
      'border-amber-300 bg-gradient-to-b from-amber-500/32 via-purple-600/28 to-rose-700/24 text-amber-50 ring-2 ring-amber-300/85 shadow-[0_0_22px_rgba(251,191,36,0.3)]',
    tabIdleClass:
      'border-amber-400/25 bg-purple-950/30 text-amber-200/75 hover:border-amber-300/55 hover:text-amber-100',
    stageBorderClass:
      'border-amber-300/60 shadow-[0_0_30px_rgba(251,191,36,0.2)]',
    cardSelectedClass:
      'border-amber-300 bg-gradient-to-b from-amber-500/22 to-purple-600/22 ring-2 ring-amber-300/85 shadow-[0_0_18px_rgba(251,191,36,0.34)]',
    trackFocusClass:
      'border-amber-300/70 bg-amber-500/[0.05] ring-1 ring-amber-300/45',
    dotActiveClass: 'bg-amber-300',
    rarityBadgeClass:
      'border-amber-300/75 bg-gradient-to-r from-amber-500/32 via-purple-600/35 to-amber-500/25 text-amber-100',
  },
};

const MUSIC_FILTER_ORDER: readonly ShopMusicFilterId[] = [
  'all',
  'basic',
  'rare',
  'premium',
];

const MUSIC_FILTER_META: Record<ShopMusicFilterId, FilterTabStyle> = {
  all: {
    label: 'ALL TRACKS',
    rangeLabel: '0–500 Coins',
    tabActiveClass:
      'border-emerald-400 bg-gradient-to-b from-emerald-500/30 to-teal-700/24 text-emerald-50 ring-2 ring-emerald-400/80 shadow-[0_0_18px_rgba(16,185,129,0.22)]',
    tabIdleClass:
      'border-emerald-500/25 bg-emerald-950/25 text-emerald-200/75 hover:border-emerald-400/55 hover:text-emerald-100',
    stageBorderClass:
      'border-emerald-400/45 shadow-[0_0_24px_rgba(16,185,129,0.14)]',
    cardSelectedClass:
      'border-emerald-400 bg-emerald-500/20 ring-2 ring-emerald-400/80 shadow-[0_0_16px_rgba(16,185,129,0.28)]',
    trackFocusClass:
      'border-emerald-400/70 bg-emerald-500/[0.04] ring-1 ring-emerald-400/45',
    dotActiveClass: 'bg-emerald-400',
    rarityBadgeClass: 'border-emerald-400/45 bg-emerald-500/18 text-emerald-200',
  },
  basic: {
    label: 'BASIC',
    rangeLabel: '0–200 Coins',
    tabActiveClass:
      'border-cyan-400 bg-gradient-to-b from-cyan-500/28 to-blue-600/24 text-cyan-50 ring-2 ring-cyan-400/80 shadow-[0_0_18px_rgba(34,211,238,0.22)]',
    tabIdleClass:
      'border-cyan-500/25 bg-cyan-950/25 text-cyan-200/75 hover:border-cyan-400/55 hover:text-cyan-100',
    stageBorderClass:
      'border-cyan-400/45 shadow-[0_0_24px_rgba(34,211,238,0.12)]',
    cardSelectedClass:
      'border-cyan-400 bg-cyan-500/20 ring-2 ring-cyan-400/80 shadow-[0_0_16px_rgba(34,211,238,0.28)]',
    trackFocusClass:
      'border-cyan-400/70 bg-cyan-500/[0.04] ring-1 ring-cyan-400/45',
    dotActiveClass: 'bg-cyan-400',
    rarityBadgeClass: 'border-cyan-400/45 bg-cyan-500/18 text-cyan-200',
  },
  rare: {
    label: 'RARE & EPIC',
    rangeLabel: '240–380 Coins',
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
    rangeLabel: '420–500 Coins',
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
};

const EFFECT_FILTER_ORDER: readonly ShopEffectFilterId[] = [
  'sound',
  'click',
  'visual',
  'packs',
];

const EFFECT_FILTER_META: Record<ShopEffectFilterId, FilterTabStyle> = {
  sound: {
    label: 'SOUND FX',
    rangeLabel: '0–220 Coins',
    tabActiveClass:
      'border-emerald-400 bg-gradient-to-b from-emerald-500/30 to-cyan-700/24 text-emerald-50 ring-2 ring-emerald-400/80 shadow-[0_0_18px_rgba(16,185,129,0.22)]',
    tabIdleClass:
      'border-emerald-500/25 bg-emerald-950/25 text-emerald-200/75 hover:border-emerald-400/55 hover:text-emerald-100',
    stageBorderClass:
      'border-emerald-400/45 shadow-[0_0_24px_rgba(16,185,129,0.14)]',
    cardSelectedClass:
      'border-emerald-400 bg-emerald-500/20 ring-2 ring-emerald-400/80 shadow-[0_0_16px_rgba(16,185,129,0.28)]',
    trackFocusClass:
      'border-emerald-400/70 bg-emerald-500/[0.04] ring-1 ring-emerald-400/45',
    dotActiveClass: 'bg-emerald-400',
    rarityBadgeClass: 'border-emerald-400/45 bg-emerald-500/18 text-emerald-200',
  },
  click: {
    label: 'CLICK FX',
    rangeLabel: '0–120 Coins',
    tabActiveClass:
      'border-cyan-400 bg-gradient-to-b from-cyan-500/28 to-blue-600/24 text-cyan-50 ring-2 ring-cyan-400/80 shadow-[0_0_18px_rgba(34,211,238,0.22)]',
    tabIdleClass:
      'border-cyan-500/25 bg-cyan-950/25 text-cyan-200/75 hover:border-cyan-400/55 hover:text-cyan-100',
    stageBorderClass:
      'border-cyan-400/45 shadow-[0_0_24px_rgba(34,211,238,0.12)]',
    cardSelectedClass:
      'border-cyan-400 bg-cyan-500/20 ring-2 ring-cyan-400/80 shadow-[0_0_16px_rgba(34,211,238,0.28)]',
    trackFocusClass:
      'border-cyan-400/70 bg-cyan-500/[0.04] ring-1 ring-cyan-400/45',
    dotActiveClass: 'bg-cyan-400',
    rarityBadgeClass: 'border-cyan-400/45 bg-cyan-500/18 text-cyan-200',
  },
  visual: {
    label: 'VISUAL FX',
    rangeLabel: '0–300 Coins',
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
  packs: {
    label: 'SOUND PACKS',
    rangeLabel: '0–250 Coins',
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
};

function tierBadgeClass(tier: CosmeticTier): string {
  switch (tier) {
    case 'Legendary':
      return 'border-amber-300/75 bg-gradient-to-r from-amber-500/30 via-purple-600/35 to-amber-500/25 text-amber-100';
    case 'Premium':
    case 'Sound Pack':
      return 'border-amber-400/55 bg-amber-500/20 text-amber-200';
    case 'Epic':
    case 'Rare':
      return 'border-purple-400/55 bg-purple-500/20 text-purple-200';
    case 'Basic':
    case 'Uncommon':
      return 'border-cyan-400/45 bg-cyan-500/18 text-cyan-200';
    default:
      return 'border-emerald-400/45 bg-emerald-500/18 text-emerald-200';
  }
}

interface MusicSpectrumCanvasProps {
  track: MusicTrackDefinition;
  width?: number;
  height?: number;
  animate?: boolean;
  playing?: boolean;
  className?: string;
}

function MusicSpectrumCanvas({
  track,
  width = 620,
  height = 124,
  animate = false,
  playing = false,
  className = '',
}: MusicSpectrumCanvasProps) {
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

      // Deep dark studio gradient backdrop
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#05070E');
      grad.addColorStop(0.5, '#09111F');
      grad.addColorStop(1, '#04060B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle ambient radial glow matching track accent
      const rad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.62,
        6,
        width * 0.5,
        height * 0.62,
        width * 0.45,
      );
      rad.addColorStop(0, `${track.accentColor}2e`);
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, width, height);

      // Dotted baseline grid matching SERPERA canvas style
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      const step = width > 300 ? 22 : 16;
      for (let gx = 10; gx < width; gx += step) {
        for (let gy = 10; gy < height; gy += step) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }

      const barCount = width > 300 ? 34 : 14;
      const padX = width > 300 ? 28 : 14;
      const usableW = width - padX * 2;
      const gap = width > 300 ? 5 : 3;
      const barW = Math.max(2, (usableW - gap * (barCount - 1)) / barCount);
      const speedMul = (track.bpm / 110) * (playing ? 1.85 : 0.72);
      const maxH = height * (playing ? 0.72 : 0.54);

      for (let i = 0; i < barCount; i++) {
        const noteIdx = i % track.leadNotes.length;
        const noteNorm = ((track.leadNotes[noteIdx] ?? 320) - 180) / 520;
        const wave =
          0.5 +
          0.5 *
            Math.sin(timeSec * 3.8 * speedMul + i * 0.55 + noteNorm * 4.2);
        const harmonic =
          0.5 +
          0.5 *
            Math.cos(timeSec * 2.1 * speedMul - i * 0.32 + noteNorm * 2.1);
        const hRatio = Math.min(
          0.95,
          Math.max(0.16, 0.24 + wave * 0.46 + harmonic * 0.24),
        );
        const barH = Math.max(5, maxH * hRatio);
        const bx = padX + i * (barW + gap);
        const by = height - 10 - barH;

        ctx.fillStyle = track.accentColor;
        ctx.globalAlpha = playing ? 0.92 : 0.68;
        ctx.beginPath();
        ctx.roundRect(bx, by, barW, barH, Math.min(3, barW / 2));
        ctx.fill();

        // Top cap spark when playing
        ctx.fillStyle = '#FFFFFF';
        ctx.globalAlpha = playing ? 0.85 : 0.35;
        ctx.fillRect(bx, Math.max(6, by - 3), barW, 2);
      }

      ctx.globalAlpha = 1;
      ctx.restore();
    };

    if (!animate) {
      renderFrame(0.6);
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
  }, [track, width, height, animate, playing]);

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

interface EffectPreviewCanvasProps {
  entry: ShopEffectCatalogEntry;
  pulseKey: number;
  width?: number;
  height?: number;
  animate?: boolean;
  className?: string;
}

function EffectPreviewCanvas({
  entry,
  pulseKey,
  width = 620,
  height = 124,
  animate = false,
  className = '',
}: EffectPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseTimestampRef = useRef<number>(0);

  useEffect(() => {
    if (pulseKey > 0) {
      pulseTimestampRef.current = performance.now();
    }
  }, [pulseKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pool = createParticlePool(96);
    const cols = width > 300 ? 22 : 10;
    const cellSize = width / cols;
    const rows = Math.max(2, Math.round(height / cellSize));
    const grid = {
      cols,
      rows,
      cellSize,
      offsetX: 0,
      offsetY: 0,
    };

    const spawnVisual = () => {
      if (entry.visualEffect) {
        spawnEatBurst(
          pool,
          cols * 0.5 - 0.5,
          rows * 0.5 - 0.5,
          animate ? 20 : 16,
          Math.random,
          entry.accentColor,
          undefined,
          entry.visualEffect.id,
        );
      }
    };

    spawnVisual();
    if (!animate) {
      stepParticlePool(pool, 0.12);
    }

    const renderFrame = (nowMs: number, dtSec: number, lastBurstElapsedSec: number) => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, '#05070E');
      bg.addColorStop(0.5, '#0A0F1D');
      bg.addColorStop(1, '#04060B');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Subtle arena grid dots
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      const dotGap = width > 300 ? 22 : 16;
      for (let gx = 10; gx < width; gx += dotGap) {
        for (let gy = 10; gy < height; gy += dotGap) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }

      const cx = width * 0.5;
      const cy = height * 0.5;

      if (entry.visualEffect) {
        if (animate) {
          stepParticlePool(pool, dtSec);
        }
        drawSparkParticles(ctx, pool, grid, 1.0);

        // Glowing central orb indicating burst anchor
        ctx.fillStyle = entry.accentColor;
        ctx.globalAlpha = 0.25 + 0.15 * Math.sin(nowMs * 0.006);
        ctx.beginPath();
        ctx.arc(cx, cy, width > 300 ? 14 : 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else {
        // Sound / Click / Sound Pack concentric acoustic waveform preview
        const timeSincePulse =
          pulseTimestampRef.current > 0
            ? (nowMs - pulseTimestampRef.current) / 1000
            : 99;
        const burstBoost =
          timeSincePulse >= 0 && timeSincePulse < 0.85
            ? Math.max(0, 1 - timeSincePulse / 0.85)
            : 0;

        // Expanding sonar rings
        const ringCycle = (lastBurstElapsedSec % 1.4) / 1.4;
        const activeRingT =
          burstBoost > 0 ? Math.min(1, timeSincePulse / 0.85) : ringCycle;
        const maxRadius = Math.min(width, height) * (width > 300 ? 0.56 : 0.48);

        for (let r = 0; r < 2; r++) {
          const rt = (activeRingT + r * 0.45) % 1;
          ctx.strokeStyle = r === 0 ? entry.accentColor : entry.secondaryColor;
          ctx.globalAlpha = (1 - rt) * (burstBoost > 0 ? 0.8 : 0.38);
          ctx.lineWidth = width > 300 ? 2.2 : 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, 8 + rt * maxRadius, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Waveform ribbon across stage
        const bars = width > 300 ? 28 : 12;
        const span = width * 0.72;
        const barW = Math.max(2.5, (span / bars) * 0.58);
        const startX = cx - span * 0.5;
        const t = nowMs * 0.004;
        for (let i = 0; i < bars; i++) {
          const env = 1 - Math.abs(i / (bars - 1) - 0.5) * 1.45;
          const osc = Math.abs(Math.sin(t + i * 0.52));
          const amp =
            Math.max(0.14, env) *
            (0.28 + 0.52 * osc + burstBoost * 0.55) *
            (height * 0.36);
          const bx = startX + (i / Math.max(1, bars - 1)) * span;
          ctx.fillStyle = i % 2 === 0 ? entry.accentColor : entry.secondaryColor;
          ctx.globalAlpha = 0.78 + burstBoost * 0.22;
          ctx.beginPath();
          ctx.roundRect(bx - barW * 0.5, cy - amp, barW, amp * 2, barW * 0.5);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      ctx.restore();
    };

    if (!animate) {
      renderFrame(performance.now(), 0.016, 0.35);
      return;
    }

    let rafId = 0;
    let lastMs = performance.now();
    let lastDrawMs = 0;
    let sinceBurst = 0;
    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) {
        lastMs = now;
        return;
      }
      if (lastDrawMs > 0 && now - lastDrawMs < 32) {
        return;
      }
      lastDrawMs = now;
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000));
      lastMs = now;
      sinceBurst += dtSec;
      if (entry.visualEffect && sinceBurst >= 0.92) {
        sinceBurst = 0;
        spawnVisual();
      }
      renderFrame(now, dtSec, sinceBurst);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [entry, pulseKey, width, height, animate]);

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

interface ShopScreenProps {
  saveData: PlayerSaveDataV2;
  section: ShopSectionId;
  hubIndex: number;
  category: SkinCategoryId;
  bgFilter: ShopBgFilterId;
  musicFilter: ShopMusicFilterId;
  effectFilter: ShopEffectFilterId;
  focusRow: number; // 0 = category/filter tabs, 1 = carousel, 2 = Buy/Equip & Back footer
  focusCol: 0 | 1;
  previewingItemId: string | null;
  previewingTrackId: MusicTrackId | null;
  previewPulseKey: number;
  liveBgPeek: boolean;
  feedback: ShopFeedbackMessage | null;
  isFullscreen: boolean;
  onSelectSection: (section: ShopSectionId) => void;
  onHubIndexChange: (index: number) => void;
  onCategoryChange: (cat: SkinCategoryId) => void;
  onBgFilterChange: (filter: ShopBgFilterId) => void;
  onMusicFilterChange: (filter: ShopMusicFilterId) => void;
  onEffectFilterChange: (filter: ShopEffectFilterId) => void;
  onFocusChange: (row: number, col?: 0 | 1) => void;
  onPreviewItem: (item: ShopCatalogItem) => void;
  onToggleTrackPreview: (trackId: MusicTrackId) => void;
  onPreviewEffect: (entry: ShopEffectCatalogEntry) => void;
  onToggleLiveBgPeek: () => void;
  onBuyItem: (item: ShopCatalogItem) => void;
  onEquipItem: (item: ShopCatalogItem) => void;
  onBack: () => void;
}

export function ShopScreen({
  saveData,
  section,
  hubIndex,
  category,
  bgFilter,
  musicFilter,
  effectFilter,
  focusRow,
  focusCol,
  previewingItemId,
  previewingTrackId,
  previewPulseKey,
  liveBgPeek,
  feedback,
  isFullscreen,
  onSelectSection,
  onHubIndexChange,
  onCategoryChange,
  onBgFilterChange,
  onMusicFilterChange,
  onEffectFilterChange,
  onFocusChange,
  onPreviewItem,
  onToggleTrackPreview,
  onPreviewEffect,
  onToggleLiveBgPeek,
  onBuyItem,
  onEquipItem,
  onBack,
}: ShopScreenProps) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const lastWheelAtRef = useRef<number>(0);

  // Sync vertical scrolling cleanly with focus movement across Hub & all Shop sections
  useEffect(() => {
    const container = bodyRef.current;
    if (!container) return;
    if (section === 'hub') {
      if (hubIndex === 0) {
        syncContainerScrollToTarget(container, null, { edge: 'top' });
        return;
      }
      const target = container.querySelector<HTMLElement>('[data-kb-focused="true"]');
      syncContainerScrollToTarget(container, target, { margin: 14 });
      return;
    }
    if (focusRow === 0) {
      syncContainerScrollToTarget(container, null, { edge: 'top' });
      return;
    }
    if (focusRow >= 2) {
      syncContainerScrollToTarget(container, null, { edge: 'bottom' });
      return;
    }
    const target = container.querySelector<HTMLElement>('[data-kb-focused="true"]');
    if (target) {
      syncContainerScrollToTarget(container, target, {
        align: container.scrollTop > 96 ? 'center' : 'nearest',
        margin: 14,
      });
    }
  }, [section, hubIndex, category, bgFilter, musicFilter, effectFilter, focusRow, focusCol]);

  const hoverFocus = (row: number, col?: 0 | 1) => {
    if (!isFullscreen) onFocusChange(row, col);
  };

  const focusBtnClass = (active: boolean) =>
    active ? 'ring-2 ring-blue-400 border-blue-300' : '';

  const handleWheelStep =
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

  const ownedAttr = (val: boolean): 'true' | 'false' =>
    val ? 'true' : 'false';

  // ---------------- LIVE BACKGROUND PEEK BAR ----------------
  if (section === 'backgrounds' && liveBgPeek) {
    const activeBgList = getBackgroundsByShopFilter(bgFilter);
    const peekBg =
      activeBgList.find((b) => b.id === previewingItemId) ??
      activeBgList[0] ??
      getBackgroundById(saveData.settings.selectedBackgroundId);
    const peekCatalog = getShopItem('backgrounds', peekBg.id);
    const peekOwned = isCosmeticOwned(saveData, 'backgrounds', peekBg.id);
    const peekEquipped = isCosmeticEquipped(saveData, 'backgrounds', peekBg.id);
    const peekPrice = getBackgroundPricing(peekBg.id).price;

    return (
      <div className="fixed inset-x-0 bottom-5 z-20 flex justify-center px-4 pointer-events-none">
        <div
          data-testid="shop-bg-live-preview-bar"
          className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-2xl border border-white/20 bg-black/82 px-4 py-2.5 shadow-2xl backdrop-blur-md"
        >
          <div className="pr-2">
            <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-blue-400">
              Live Arena Preview
            </p>
            <p className="text-sm font-bold text-white">{peekBg.name}</p>
          </div>
          {peekCatalog && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                if (peekOwned) {
                  onEquipItem(peekCatalog);
                } else {
                  onBuyItem(peekCatalog);
                }
              }}
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-bold uppercase tracking-wider cursor-pointer ${
                !peekOwned
                  ? 'border-amber-400 bg-amber-500 text-black hover:bg-amber-400'
                  : peekEquipped
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                    : 'border-blue-400 bg-blue-600 text-white hover:bg-blue-500'
              }`}
            >
              {peekEquipped
                ? 'Equipped'
                : peekOwned
                  ? 'Equip'
                  : `Buy · ${peekPrice.toLocaleString()}`}
            </button>
          )}
          <button
            type="button"
            data-testid="shop-bg-exit-live-preview"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleLiveBgPeek();
            }}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-white/[0.08] px-3.5 text-xs font-semibold uppercase tracking-wider text-neutral-100 hover:bg-white/16 cursor-pointer"
          >
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Shop</span>
          </button>
        </div>
      </div>
    );
  }

  // ================= SECTION TITLE METADATA =================
  const sectionHeaderTitle =
    section === 'hub'
      ? 'SHOP'
      : section === 'snakes'
        ? 'SHOP · SNAKES'
        : section === 'backgrounds'
          ? 'SHOP · BACKGROUNDS'
          : section === 'music'
            ? 'SHOP · MUSICS'
            : 'SHOP · EFFECTS';

  // ================= 1. SNAKES SECTION RESOLVERS =================
  const categorySkins = getSkinsByCategory(category);
  const categorySkinItems = getShopSkinsByCategory(category);
  const resolvedSkinIndex = (() => {
    if (categorySkins.length === 0) return 0;
    if (previewingItemId) {
      const matchIdx = categorySkins.findIndex((s) => s.id === previewingItemId);
      if (matchIdx >= 0) return matchIdx;
    }
    const equippedIdx = categorySkins.findIndex((s) =>
      isCosmeticEquipped(saveData, 'skins', s.id),
    );
    return equippedIdx >= 0 ? equippedIdx : 0;
  })();

  const toSkinShopItem = (skinId: string): ShopCatalogItem | undefined =>
    categorySkinItems.find((it) => it.id === skinId) ??
    getShopItem('skins', skinId);

  const handleSetSkinIndex = (idx: number) => {
    const len = categorySkins.length;
    if (len === 0) return;
    const safeIdx = ((idx % len) + len) % len;
    const skin = categorySkins[safeIdx];
    const item = skin ? toSkinShopItem(skin.id) : undefined;
    if (item) onPreviewItem(item);
  };

  // ================= 2. BACKGROUNDS SECTION RESOLVERS =================
  const filteredBgs = getBackgroundsByShopFilter(bgFilter);
  const totalBgs = Math.max(1, filteredBgs.length);
  const resolvedBgIndex = (() => {
    if (filteredBgs.length === 0) return 0;
    if (previewingItemId) {
      const matchIdx = filteredBgs.findIndex((b) => b.id === previewingItemId);
      if (matchIdx >= 0) return matchIdx;
    }
    const equippedIdx = filteredBgs.findIndex((b) =>
      isCosmeticEquipped(saveData, 'backgrounds', b.id),
    );
    return equippedIdx >= 0 ? equippedIdx : 0;
  })();
  const focusedBg: BackgroundTheme =
    filteredBgs[resolvedBgIndex] ??
    getBackgroundById(saveData.settings.selectedBackgroundId);
  const focusedBgPricing = getBackgroundPricing(focusedBg.id);
  const bgTabMeta = BG_FILTER_META[bgFilter];
  const selectedSkinForPreview = getSkinById(saveData.settings.selectedSkinId);

  const handleSetBgIndex = (idx: number) => {
    const len = filteredBgs.length;
    if (len === 0) return;
    const safeIdx = ((idx % len) + len) % len;
    const bg = filteredBgs[safeIdx];
    const item = bg ? getShopItem('backgrounds', bg.id) : undefined;
    if (item) onPreviewItem(item);
  };

  const handleBgPrimaryAction = (bgId: string) => {
    const item = getShopItem('backgrounds', bgId);
    if (!item) return;
    if (isCosmeticOwned(saveData, 'backgrounds', item.id)) {
      onEquipItem(item);
    } else {
      onBuyItem(item);
    }
  };

  // ================= 3. MUSICS SECTION RESOLVERS =================
  const filteredMusic = getMusicByShopFilter(musicFilter);
  const totalMusic = Math.max(1, filteredMusic.length);
  const resolvedMusicIndex = (() => {
    if (filteredMusic.length === 0) return 0;
    if (previewingItemId) {
      const matchIdx = filteredMusic.findIndex((t) => t.id === previewingItemId);
      if (matchIdx >= 0) return matchIdx;
    }
    const equippedIdx = filteredMusic.findIndex((t) =>
      isCosmeticEquipped(saveData, 'music', t.id),
    );
    return equippedIdx >= 0 ? equippedIdx : 0;
  })();
  const focusedTrack: MusicTrackDefinition =
    filteredMusic[resolvedMusicIndex] ??
    getMusicTrackById(saveData.settings.selectedMusicTrackId);
  const focusedTrackPricing = getMusicPricing(focusedTrack.id);
  const musicTabMeta = MUSIC_FILTER_META[musicFilter];

  const handleSetMusicIndex = (idx: number) => {
    const len = filteredMusic.length;
    if (len === 0) return;
    const safeIdx = ((idx % len) + len) % len;
    const track = filteredMusic[safeIdx];
    const item = track ? getShopItem('music', track.id) : undefined;
    if (item) onPreviewItem(item);
  };

  const handleMusicPrimaryAction = (trackId: string) => {
    const item = getShopItem('music', trackId);
    if (!item) return;
    if (isCosmeticOwned(saveData, 'music', item.id)) {
      onEquipItem(item);
    } else {
      onBuyItem(item);
    }
  };

  // ================= 4. EFFECTS SECTION RESOLVERS =================
  const filteredEffects = getEffectsByShopFilter(effectFilter);
  const totalEffects = Math.max(1, filteredEffects.length);
  const resolvedEffectIndex = (() => {
    if (filteredEffects.length === 0) return 0;
    if (previewingItemId) {
      const matchIdx = filteredEffects.findIndex((fx) => fx.id === previewingItemId);
      if (matchIdx >= 0) return matchIdx;
    }
    const equippedIdx = filteredEffects.findIndex((fx) =>
      isCosmeticEquipped(saveData, fx.category, fx.id),
    );
    return equippedIdx >= 0 ? equippedIdx : 0;
  })();
  const focusedEffect: ShopEffectCatalogEntry | undefined =
    filteredEffects[resolvedEffectIndex] ?? filteredEffects[0];
  const effectTabMeta = EFFECT_FILTER_META[effectFilter];

  const handleSetEffectIndex = (idx: number) => {
    const len = filteredEffects.length;
    if (len === 0) return;
    const safeIdx = ((idx % len) + len) % len;
    const entry = filteredEffects[safeIdx];
    const item = entry ? getShopItem(entry.category, entry.id) : undefined;
    if (item) onPreviewItem(item);
  };

  const handleEffectPrimaryAction = (entry: ShopEffectCatalogEntry) => {
    const item = getShopItem(entry.category, entry.id);
    if (!item) return;
    if (isCosmeticOwned(saveData, entry.category, item.id)) {
      onEquipItem(item);
    } else {
      onBuyItem(item);
    }
  };

  // Hub summary counts
  const totalEffectsCatalogCount =
    SOUND_EFFECTS.length + VISUAL_EFFECT_CATALOG.length + SOUND_PACKS.length;
  const totalOwnedEffectsCount =
    (saveData.ownedSoundEffects?.length ?? 8) +
    (saveData.ownedVisualEffects?.length ?? 3) +
    saveData.ownedSoundPacks.length;

  return (
    <main className="fixed inset-0 z-10 flex items-center justify-center px-3 sm:px-6 py-4 pointer-events-none">
      <div
        data-testid="shop-screen"
        data-shop-section={section}
        data-shop-category={category}
        className="pointer-events-auto flex w-full max-w-5xl flex-col rounded-2xl border border-white/15 bg-[#070A12]/90 px-4 sm:px-7 py-3.5 sm:py-4 shadow-xl max-h-[94dvh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-heading"
      >
        {/* Top Bar: Back + Title + Coin Balance */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <button
            type="button"
            data-testid="shop-top-back-button"
            onClick={(e) => {
              e.currentTarget.blur();
              onBack();
            }}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-200 transition-colors hover:bg-white/14 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>

          <h2
            id="shop-heading"
            className="text-base sm:text-xl font-bold tracking-[0.18em] uppercase text-white pl-[0.18em]"
          >
            {sectionHeaderTitle}
          </h2>

          <CoinBadge
            balance={saveData.walletBalance}
            size="sm"
            testId="shop-wallet-balance"
          />
        </div>

        {/* Optional Purchase / Equip Feedback Banner */}
        {feedback && (
          <div
            data-testid="shop-feedback"
            data-feedback-type={feedback.type}
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`mt-2 rounded-lg border px-3.5 py-1.5 text-xs font-semibold ${
              feedback.type === 'error'
                ? 'border-rose-400/50 bg-rose-500/12 text-rose-200'
                : 'border-amber-400/40 bg-amber-500/12 text-amber-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Scrollable Content Container */}
        <div
          ref={bodyRef}
          data-testid="shop-scroll-body"
          className="mt-3 flex-1 overflow-y-auto pr-0.5"
        >
          {/* ================= SHOP HUB ================= */}
          {section === 'hub' && (
            <div
              data-testid="shop-hub"
              className="mx-auto flex w-full max-w-2xl flex-col gap-3 py-1"
            >
              <div className="flex flex-col gap-2.5">
                {SHOP_HUB_SECTIONS.map((entry, idx) => {
                  const Icon = entry.icon;
                  const active = hubIndex === idx;
                  const summaryBadge =
                    entry.id === 'snakes'
                      ? `${saveData.ownedSkins.length} / ${SNAKE_SKINS.length} Owned`
                      : entry.id === 'backgrounds'
                        ? `${saveData.ownedBackgrounds.length} / ${BACKGROUND_THEMES.length} Owned`
                        : entry.id === 'music'
                          ? `${saveData.ownedMusic.length} / ${MUSIC_TRACKS.length} Owned`
                          : `${totalOwnedEffectsCount} / ${totalEffectsCatalogCount} Owned`;
                  const equippedLabel =
                    entry.id === 'snakes'
                      ? getSkinById(saveData.settings.selectedSkinId).name
                      : entry.id === 'backgrounds'
                        ? getBackgroundById(saveData.settings.selectedBackgroundId).name
                        : entry.id === 'music'
                          ? getMusicTrackById(saveData.settings.selectedMusicTrackId).name
                          : (SOUND_EFFECTS.find(
                              (fx) => fx.id === saveData.settings.selectedSoundEffectId,
                            )?.name ?? 'Classic Pickup');

                  return (
                    <button
                      key={entry.id}
                      type="button"
                      data-testid={`shop-hub-btn-${entry.id}`}
                      data-kb-focused={active ? 'true' : undefined}
                      onMouseEnter={() => {
                        if (!isFullscreen) onHubIndexChange(idx);
                      }}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSelectSection(entry.id);
                      }}
                      className={`group flex items-center justify-between gap-4 rounded-xl border px-4 py-3.5 text-left transition-all cursor-pointer ${
                        active
                          ? 'border-blue-400 bg-blue-500/18 ring-2 ring-blue-400/70 shadow-[0_0_18px_rgba(59,130,246,0.22)]'
                          : 'border-white/12 bg-white/[0.04] hover:border-white/25 hover:bg-white/[0.08]'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-black/55 ${entry.accentClass}`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm sm:text-base font-extrabold tracking-[0.12em] uppercase text-white">
                              {entry.label}
                            </span>
                            <span className="rounded border border-white/12 bg-black/45 px-2 py-0.5 font-mono text-[10px] font-bold text-neutral-300 tabular-nums">
                              {summaryBadge}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-neutral-400">
                            {entry.tagline} ·{' '}
                            <span className="text-neutral-200">{equippedLabel}</span>
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        className={`h-5 w-5 shrink-0 transition-transform ${
                          active ? 'translate-x-0.5 text-blue-300' : 'text-neutral-500'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="shop-hub-back-button"
                data-kb-focused={hubIndex === SHOP_HUB_SECTIONS.length ? 'true' : undefined}
                onMouseEnter={() => {
                  if (!isFullscreen) onHubIndexChange(SHOP_HUB_SECTIONS.length);
                }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onBack();
                }}
                className={`mt-1 flex h-11 w-full items-center justify-center rounded-xl border text-xs sm:text-sm font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
                  hubIndex === SHOP_HUB_SECTIONS.length
                    ? 'border-blue-400 bg-white/[0.14] text-white ring-2 ring-blue-400'
                    : 'border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/12 hover:text-white'
                }`}
              >
                Back
              </button>
            </div>
          )}

          {/* ================= SECTION 1: SNAKES ================= */}
          {section === 'snakes' && (
            <SkinCatalogBrowser
              skinCategory={category}
              skinCarouselIndex={resolvedSkinIndex}
              focusRow={focusRow}
              focusCol={focusCol}
              isFullscreen={isFullscreen}
              saveData={saveData}
              actionLabelMode="buy"
              testIdPrefix="shop"
              onFocusChange={onFocusChange}
              onSelectCategory={onCategoryChange}
              onSetCarouselIndex={handleSetSkinIndex}
              onStepCarousel={(delta) => handleSetSkinIndex(resolvedSkinIndex + delta)}
              onPrimaryAction={(skin) => {
                const item = toSkinShopItem(skin.id);
                if (!item) return;
                if (isCosmeticOwned(saveData, 'skins', item.id)) {
                  onEquipItem(item);
                } else {
                  onBuyItem(item);
                }
              }}
              onBack={onBack}
            />
          )}

          {/* ================= SECTION 2: BACKGROUNDS ================= */}
          {section === 'backgrounds' && (
            <div className="flex flex-col items-center">
              {/* Row 0: Filter Tabs */}
              <div
                role="tablist"
                aria-label="Background Categories"
                data-kb-focused={focusRow === 0 ? 'true' : undefined}
                onMouseEnter={() => hoverFocus(0, 0)}
                className={`mb-2.5 grid w-full max-w-3xl grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border p-1.5 transition-colors ${
                  focusRow === 0
                    ? 'border-white/35 bg-white/[0.06] ring-1 ring-white/25'
                    : 'border-white/10 bg-black/50'
                }`}
              >
                {BG_FILTER_ORDER.map((filterId) => {
                  const meta = BG_FILTER_META[filterId];
                  const active = bgFilter === filterId;
                  const count = getBackgroundsByShopFilter(filterId).length;
                  return (
                    <button
                      key={filterId}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`shop-bg-tab-${filterId}`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onFocusChange(0, 0);
                        onBgFilterChange(filterId);
                      }}
                      className={`flex flex-col items-center justify-center rounded-lg border px-2 py-2 text-center transition-all duration-150 cursor-pointer ${
                        active ? meta.tabActiveClass : meta.tabIdleClass
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        {filterId === 'legendary' && (
                          <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
                        )}
                        {filterId === 'premium' && (
                          <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span className="text-xs sm:text-sm font-black tracking-[0.12em] uppercase">
                          {meta.label}
                        </span>
                        <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] font-bold opacity-85">
                          {count}
                        </span>
                      </div>
                      <span className="mt-0.5 font-mono text-[10px] opacity-80 truncate max-w-full">
                        {meta.rangeLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Large Background Showcase Stage */}
              <div
                data-testid="shop-selected-preview"
                className={`w-full max-w-2xl overflow-hidden rounded-xl border bg-[#05070B] transition-all duration-200 ${bgTabMeta.stageBorderClass}`}
              >
                <BackgroundPreviewCanvas
                  themeId={focusedBg.id}
                  skin={selectedSkinForPreview}
                  width={620}
                  height={144}
                  animate={true}
                  className="block h-[106px] sm:h-[124px] w-full object-cover"
                />
                <div className="border-t border-white/10 bg-black/65 px-4 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        data-testid="shop-showcase-name"
                        className="text-base sm:text-lg font-extrabold tracking-wide text-white truncate"
                      >
                        {focusedBg.name}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${tierBadgeClass(
                          focusedBgPricing.tier,
                        )}`}
                      >
                        {focusedBgPricing.tier}
                      </span>
                      {focusedBgPricing.price === 0 &&
                        focusedBgPricing.tier === 'Legendary' && (
                          <span className="rounded border border-emerald-400/60 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-black uppercase tracking-wider text-emerald-200">
                            FREE
                          </span>
                        )}
                      <span className="font-mono text-xs text-neutral-400 whitespace-nowrap">
                        {focusedBg.styleTag}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs shrink-0">
                      <button
                        type="button"
                        data-testid="shop-bg-live-preview-button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onToggleLiveBgPeek();
                        }}
                        className="flex h-7 items-center gap-1 rounded-md border border-white/18 bg-white/[0.08] px-2.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white hover:bg-white/16 cursor-pointer"
                      >
                        <Eye className="h-3 w-3 text-blue-400" aria-hidden="true" />
                        <span>Live Preview</span>
                      </button>

                      {isCosmeticEquipped(saveData, 'backgrounds', focusedBg.id) ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Equipped
                        </span>
                      ) : isCosmeticOwned(saveData, 'backgrounds', focusedBg.id) ? (
                        <span className="rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-200">
                          {focusedBgPricing.price === 0 ? 'Free · Unlocked' : 'Owned'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          <SnakeCoinIcon className="h-3.5 w-3.5" />
                          <span>{focusedBgPricing.price.toLocaleString()}</span>
                        </span>
                      )}

                      <span className="font-mono text-[11px] text-neutral-400 tabular-nums">
                        {resolvedBgIndex + 1} / {totalBgs}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sliding Carousel (Row 1) */}
              <div
                data-testid="shop-carousel-track"
                data-kb-focused={focusRow === 1 ? 'true' : undefined}
                onMouseEnter={() => hoverFocus(1, 0)}
                onWheel={handleWheelStep((d) =>
                  handleSetBgIndex(resolvedBgIndex + d),
                )}
                className={`relative mt-2.5 flex h-[150px] sm:h-[166px] w-full items-center justify-center rounded-xl border select-none transition-colors ${
                  focusRow === 1 ? bgTabMeta.trackFocusClass : 'border-transparent'
                }`}
              >
                <button
                  type="button"
                  aria-label="Previous Background"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onFocusChange(1, 0);
                    handleSetBgIndex(resolvedBgIndex - 1);
                  }}
                  className="absolute left-0 sm:left-1 z-30 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-white/20 bg-black/85 text-neutral-200 transition-colors hover:border-white/40 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>

                <div className="skin-carousel-mask relative h-full w-full overflow-hidden">
                  {getVisibleCarouselOffsets(totalBgs).map((offset) => {
                    const targetIdx =
                      (((resolvedBgIndex + offset) % totalBgs) + totalBgs) %
                      totalBgs;
                    const bg = filteredBgs[targetIdx];
                    if (!bg) return null;
                    const isCenter = offset === 0;
                    const isOwned = isCosmeticOwned(saveData, 'backgrounds', bg.id);
                    const isEquipped = isCosmeticEquipped(
                      saveData,
                      'backgrounds',
                      bg.id,
                    );
                    const pricing = getBackgroundPricing(bg.id);

                    return (
                      <button
                        key={bg.id}
                        type="button"
                        data-testid={`shop-item-${bg.id}`}
                        data-owned={ownedAttr(isOwned)}
                        data-equipped={ownedAttr(isEquipped)}
                        data-carousel-offset={offset}
                        aria-label={`${bg.name}${isEquipped ? ' (Equipped)' : ''}`}
                        aria-current={isCenter ? 'true' : undefined}
                        tabIndex={isCenter ? 0 : -1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onFocusChange(1, 0);
                          if (isCenter) {
                            handleBgPrimaryAction(bg.id);
                          } else {
                            handleSetBgIndex(targetIdx);
                          }
                        }}
                        className={`skin-carousel-card skin-carousel-slot-${offset} flex w-[138px] sm:w-[158px] flex-col overflow-hidden rounded-xl border p-2 text-left cursor-pointer ${
                          isCenter
                            ? bgTabMeta.cardSelectedClass
                            : 'border-white/12 bg-white/[0.04] hover:border-white/30 hover:bg-white/[0.09]'
                        }`}
                      >
                        <div className="relative w-full overflow-hidden rounded-lg border border-white/10 bg-[#05070B]">
                          <BackgroundPreviewCanvas
                            themeId={bg.id}
                            skin={selectedSkinForPreview}
                            width={176}
                            height={68}
                            className="block h-[50px] sm:h-[64px] w-full object-cover"
                          />
                          {pricing.tier === 'Legendary' ? (
                            <span className="absolute top-1 left-1 rounded bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 px-1.5 py-0.5 font-mono text-[8px] font-black uppercase tracking-wider text-black shadow">
                              {pricing.price === 0 ? 'FREE' : 'LEGENDARY'}
                            </span>
                          ) : pricing.tier === 'Premium' ? (
                            <span className="absolute top-1 left-1 rounded bg-gradient-to-r from-amber-400 to-yellow-300 px-1.5 py-0.5 font-mono text-[8px] font-black uppercase tracking-wider text-black shadow">
                              PREMIUM
                            </span>
                          ) : null}
                          {isEquipped ? (
                            <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 rounded bg-emerald-500 px-1.5 py-0.5 font-mono text-[8px] font-black uppercase text-black shadow">
                              <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                              Equipped
                            </span>
                          ) : !isOwned ? (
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
                            {bg.name}
                          </span>
                          <span
                            className="h-2 w-2 rounded-full shrink-0 border border-white/25"
                            style={{ backgroundColor: bg.accentColor }}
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
                              {pricing.price === 0 ? 'Free' : 'Owned'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-bold text-amber-300 tabular-nums">
                              <SnakeCoinIcon className="h-3 w-3" />
                              <span>{pricing.price.toLocaleString()}</span>
                            </span>
                          )}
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
                    onFocusChange(1, 0);
                    handleSetBgIndex(resolvedBgIndex + 1);
                  }}
                  className="absolute right-0 sm:right-1 z-30 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-white/20 bg-black/85 text-neutral-200 transition-colors hover:border-white/40 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {/* Pagination Indicators */}
              <div
                data-testid="shop-pagination-dots"
                className="mt-2 flex max-w-full flex-wrap items-center justify-center gap-1 px-2"
                role="tablist"
                aria-label="Background pagination"
              >
                {filteredBgs.map((bg, idx) => {
                  const active = idx === resolvedBgIndex;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Background ${idx + 1}: ${bg.name}`}
                      onClick={() => handleSetBgIndex(idx)}
                      className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                        active
                          ? `w-5 ${bgTabMeta.dotActiveClass}`
                          : isCosmeticEquipped(saveData, 'backgrounds', bg.id)
                            ? 'w-2 bg-emerald-400/75 hover:bg-emerald-400'
                            : 'w-1.5 bg-white/22 hover:bg-white/45'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Footer Row 2: Buy/Equip + Back */}
              <div className="mt-2.5 flex w-full max-w-sm items-center gap-3">
                {(() => {
                  const owned = isCosmeticOwned(saveData, 'backgrounds', focusedBg.id);
                  const equipped = isCosmeticEquipped(
                    saveData,
                    'backgrounds',
                    focusedBg.id,
                  );
                  return (
                    <button
                      type="button"
                      data-testid="shop-action-button"
                      data-kb-focused={
                        focusRow === 2 && focusCol === 0 ? 'true' : undefined
                      }
                      onMouseEnter={() => hoverFocus(2, 0)}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onFocusChange(2, 0);
                        handleBgPrimaryAction(focusedBg.id);
                      }}
                      className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border text-xs sm:text-sm font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap ${
                        !owned
                          ? 'border-amber-400 bg-amber-500 text-black hover:bg-amber-400'
                          : equipped
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                            : 'border-blue-400 bg-blue-600 text-white hover:bg-blue-500'
                      } ${focusBtnClass(focusRow === 2 && focusCol === 0)}`}
                    >
                      {equipped && <Check className="h-4 w-4" aria-hidden="true" />}
                      {!owned && <SnakeCoinIcon className="h-4 w-4 shrink-0" />}
                      <span>
                        {equipped
                          ? 'Equipped'
                          : owned
                            ? 'Equip'
                            : `Buy · ${focusedBgPricing.price.toLocaleString()}`}
                      </span>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  data-testid="shop-back-button"
                  data-kb-focused={
                    focusRow === 2 && focusCol === 1 ? 'true' : undefined
                  }
                  onMouseEnter={() => hoverFocus(2, 1)}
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
          )}

          {/* ================= SECTION 3: MUSICS ================= */}
          {section === 'music' && (
            <div className="flex flex-col items-center">
              {/* Row 0: Filter Tabs */}
              <div
                role="tablist"
                aria-label="Music Track Categories"
                data-kb-focused={focusRow === 0 ? 'true' : undefined}
                onMouseEnter={() => hoverFocus(0, 0)}
                className={`mb-2.5 grid w-full max-w-3xl grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border p-1.5 transition-colors ${
                  focusRow === 0
                    ? 'border-white/35 bg-white/[0.06] ring-1 ring-white/25'
                    : 'border-white/10 bg-black/50'
                }`}
              >
                {MUSIC_FILTER_ORDER.map((filterId) => {
                  const meta = MUSIC_FILTER_META[filterId];
                  const active = musicFilter === filterId;
                  const count = getMusicByShopFilter(filterId).length;
                  return (
                    <button
                      key={filterId}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`shop-music-tab-${filterId}`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onFocusChange(0, 0);
                        onMusicFilterChange(filterId);
                      }}
                      className={`flex flex-col items-center justify-center rounded-lg border px-2 py-2 text-center transition-all duration-150 cursor-pointer ${
                        active ? meta.tabActiveClass : meta.tabIdleClass
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        {filterId === 'premium' && (
                          <Crown
                            className="h-3.5 w-3.5 shrink-0 text-amber-300"
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-xs sm:text-sm font-black tracking-[0.12em] uppercase">
                          {meta.label}
                        </span>
                        <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] font-bold opacity-85">
                          {count}
                        </span>
                      </div>
                      <span className="mt-0.5 font-mono text-[10px] opacity-80 truncate max-w-full">
                        {meta.rangeLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Large Music Showcase Stage */}
              <div
                data-testid="shop-selected-preview"
                className={`w-full max-w-2xl overflow-hidden rounded-xl border bg-[#05070B] transition-all duration-200 ${musicTabMeta.stageBorderClass}`}
              >
                <MusicSpectrumCanvas
                  track={focusedTrack}
                  width={620}
                  height={124}
                  animate={true}
                  playing={previewingTrackId === focusedTrack.id}
                  className="block h-[106px] sm:h-[124px] w-full object-cover"
                />
                <div className="border-t border-white/10 bg-black/65 px-4 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        data-testid="shop-showcase-name"
                        className="text-base sm:text-lg font-extrabold tracking-wide text-white truncate"
                      >
                        {focusedTrack.name}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${tierBadgeClass(
                          focusedTrackPricing.tier,
                        )}`}
                      >
                        {focusedTrackPricing.tier}
                      </span>
                      <span className="font-mono text-xs text-neutral-400 whitespace-nowrap">
                        {focusedTrack.genre} · {focusedTrack.bpm} BPM
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs shrink-0">
                      <button
                        type="button"
                        data-testid="shop-music-preview-button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onToggleTrackPreview(focusedTrack.id);
                        }}
                        className={`flex h-7 items-center gap-1 rounded-md border px-2.5 font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                          previewingTrackId === focusedTrack.id
                            ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                            : 'border-white/18 bg-white/[0.08] text-white hover:bg-white/16'
                        }`}
                      >
                        {previewingTrackId === focusedTrack.id ? (
                          <Pause className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Play className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>
                          {previewingTrackId === focusedTrack.id ? 'Stop' : 'Preview'}
                        </span>
                      </button>

                      {isCosmeticEquipped(saveData, 'music', focusedTrack.id) ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Equipped
                        </span>
                      ) : isCosmeticOwned(saveData, 'music', focusedTrack.id) ? (
                        <span className="rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-200">
                          Owned
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          <SnakeCoinIcon className="h-3.5 w-3.5" />
                          <span>{focusedTrackPricing.price.toLocaleString()}</span>
                        </span>
                      )}

                      <span className="font-mono text-[11px] text-neutral-400 tabular-nums">
                        {resolvedMusicIndex + 1} / {totalMusic}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sliding Carousel (Row 1) */}
              <div
                data-testid="shop-carousel-track"
                data-kb-focused={focusRow === 1 ? 'true' : undefined}
                onMouseEnter={() => hoverFocus(1, 0)}
                onWheel={handleWheelStep((d) =>
                  handleSetMusicIndex(resolvedMusicIndex + d),
                )}
                className={`relative mt-2.5 flex h-[150px] sm:h-[166px] w-full items-center justify-center rounded-xl border select-none transition-colors ${
                  focusRow === 1 ? musicTabMeta.trackFocusClass : 'border-transparent'
                }`}
              >
                <button
                  type="button"
                  aria-label="Previous Track"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onFocusChange(1, 0);
                    handleSetMusicIndex(resolvedMusicIndex - 1);
                  }}
                  className="absolute left-0 sm:left-1 z-30 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-white/20 bg-black/85 text-neutral-200 transition-colors hover:border-white/40 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>

                <div className="skin-carousel-mask relative h-full w-full overflow-hidden">
                  {getVisibleCarouselOffsets(totalMusic).map((offset) => {
                    const targetIdx =
                      (((resolvedMusicIndex + offset) % totalMusic) + totalMusic) %
                      totalMusic;
                    const track = filteredMusic[targetIdx];
                    if (!track) return null;
                    const isCenter = offset === 0;
                    const isOwned = isCosmeticOwned(saveData, 'music', track.id);
                    const isEquipped = isCosmeticEquipped(saveData, 'music', track.id);
                    const pricing = getMusicPricing(track.id);

                    return (
                      <button
                        key={track.id}
                        type="button"
                        data-testid={`shop-item-${track.id}`}
                        data-owned={ownedAttr(isOwned)}
                        data-equipped={ownedAttr(isEquipped)}
                        data-carousel-offset={offset}
                        aria-label={`${track.name}${isEquipped ? ' (Equipped)' : ''}`}
                        aria-current={isCenter ? 'true' : undefined}
                        tabIndex={isCenter ? 0 : -1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onFocusChange(1, 0);
                          if (isCenter) {
                            handleMusicPrimaryAction(track.id);
                          } else {
                            handleSetMusicIndex(targetIdx);
                          }
                        }}
                        className={`skin-carousel-card skin-carousel-slot-${offset} flex w-[138px] sm:w-[158px] flex-col overflow-hidden rounded-xl border p-2 text-left cursor-pointer ${
                          isCenter
                            ? musicTabMeta.cardSelectedClass
                            : 'border-white/12 bg-white/[0.04] hover:border-white/30 hover:bg-white/[0.09]'
                        }`}
                      >
                        <div className="relative w-full overflow-hidden rounded-lg border border-white/10 bg-[#05070B]">
                          <MusicSpectrumCanvas
                            track={track}
                            width={176}
                            height={68}
                            animate={isCenter && previewingTrackId === track.id}
                            playing={previewingTrackId === track.id}
                            className="block h-[50px] sm:h-[64px] w-full object-cover"
                          />
                          {pricing.tier === 'Premium' && (
                            <span className="absolute top-1 left-1 rounded bg-gradient-to-r from-amber-400 to-yellow-300 px-1.5 py-0.5 font-mono text-[8px] font-black uppercase tracking-wider text-black shadow">
                              PREMIUM
                            </span>
                          )}
                          <span className="absolute bottom-1 left-1 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[8px] font-bold text-neutral-300">
                            {track.bpm} BPM
                          </span>
                          {isEquipped ? (
                            <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 rounded bg-emerald-500 px-1.5 py-0.5 font-mono text-[8px] font-black uppercase text-black shadow">
                              <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                              Equipped
                            </span>
                          ) : !isOwned ? (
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
                            {track.name}
                          </span>
                          <span
                            className="h-2 w-2 rounded-full shrink-0 border border-white/25"
                            style={{ backgroundColor: track.accentColor }}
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
                              {pricing.price === 0 ? 'Free' : 'Owned'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-bold text-amber-300 tabular-nums">
                              <SnakeCoinIcon className="h-3 w-3" />
                              <span>{pricing.price.toLocaleString()}</span>
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  aria-label="Next Track"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onFocusChange(1, 0);
                    handleSetMusicIndex(resolvedMusicIndex + 1);
                  }}
                  className="absolute right-0 sm:right-1 z-30 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-white/20 bg-black/85 text-neutral-200 transition-colors hover:border-white/40 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {/* Pagination Indicators */}
              <div
                data-testid="shop-pagination-dots"
                className="mt-2 flex max-w-full flex-wrap items-center justify-center gap-1 px-2"
                role="tablist"
                aria-label="Music pagination"
              >
                {filteredMusic.map((track, idx) => {
                  const active = idx === resolvedMusicIndex;
                  const compact = filteredMusic.length > 20;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Track ${idx + 1}: ${track.name}`}
                      onClick={() => handleSetMusicIndex(idx)}
                      className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                        active
                          ? `${compact ? 'w-3.5' : 'w-5'} ${musicTabMeta.dotActiveClass}`
                          : isCosmeticEquipped(saveData, 'music', track.id)
                            ? `${compact ? 'w-1' : 'w-2'} bg-emerald-400/75 hover:bg-emerald-400`
                            : `${compact ? 'w-1' : 'w-1.5'} bg-white/22 hover:bg-white/45`
                      }`}
                    />
                  );
                })}
              </div>

              {/* Footer Row 2: Buy/Equip + Back */}
              <div className="mt-2.5 flex w-full max-w-sm items-center gap-3">
                {(() => {
                  const owned = isCosmeticOwned(saveData, 'music', focusedTrack.id);
                  const equipped = isCosmeticEquipped(
                    saveData,
                    'music',
                    focusedTrack.id,
                  );
                  return (
                    <button
                      type="button"
                      data-testid="shop-action-button"
                      data-kb-focused={
                        focusRow === 2 && focusCol === 0 ? 'true' : undefined
                      }
                      onMouseEnter={() => hoverFocus(2, 0)}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onFocusChange(2, 0);
                        handleMusicPrimaryAction(focusedTrack.id);
                      }}
                      className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border text-xs sm:text-sm font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap ${
                        !owned
                          ? 'border-amber-400 bg-amber-500 text-black hover:bg-amber-400'
                          : equipped
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                            : 'border-blue-400 bg-blue-600 text-white hover:bg-blue-500'
                      } ${focusBtnClass(focusRow === 2 && focusCol === 0)}`}
                    >
                      {equipped && <Check className="h-4 w-4" aria-hidden="true" />}
                      {!owned && <SnakeCoinIcon className="h-4 w-4 shrink-0" />}
                      <span>
                        {equipped
                          ? 'Equipped'
                          : owned
                            ? 'Equip'
                            : `Buy · ${focusedTrackPricing.price.toLocaleString()}`}
                      </span>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  data-testid="shop-back-button"
                  data-kb-focused={
                    focusRow === 2 && focusCol === 1 ? 'true' : undefined
                  }
                  onMouseEnter={() => hoverFocus(2, 1)}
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
          )}

          {/* ================= SECTION 4: EFFECTS ================= */}
          {section === 'effects' && focusedEffect && (
            <div className="flex flex-col items-center">
              {/* Row 0: Filter Tabs (Sound FX | Click FX | Visual FX | Sound Packs) */}
              <div
                role="tablist"
                aria-label="Effects Categories"
                data-kb-focused={focusRow === 0 ? 'true' : undefined}
                onMouseEnter={() => hoverFocus(0, 0)}
                className={`mb-2.5 grid w-full max-w-3xl grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border p-1.5 transition-colors ${
                  focusRow === 0
                    ? 'border-white/35 bg-white/[0.06] ring-1 ring-white/25'
                    : 'border-white/10 bg-black/50'
                }`}
              >
                {EFFECT_FILTER_ORDER.map((filterId) => {
                  const meta = EFFECT_FILTER_META[filterId];
                  const active = effectFilter === filterId;
                  const count = getEffectsByShopFilter(filterId).length;
                  return (
                    <button
                      key={filterId}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`shop-effect-tab-${filterId}`}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onFocusChange(0, 0);
                        onEffectFilterChange(filterId);
                      }}
                      className={`flex flex-col items-center justify-center rounded-lg border px-2 py-2 text-center transition-all duration-150 cursor-pointer ${
                        active ? meta.tabActiveClass : meta.tabIdleClass
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs sm:text-sm font-black tracking-[0.12em] uppercase">
                          {meta.label}
                        </span>
                        <span className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] font-bold opacity-85">
                          {count}
                        </span>
                      </div>
                      <span className="mt-0.5 font-mono text-[10px] opacity-80 truncate max-w-full">
                        {meta.rangeLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Large Effects Showcase Stage */}
              <div
                data-testid="shop-selected-preview"
                className={`w-full max-w-2xl overflow-hidden rounded-xl border bg-[#05070B] transition-all duration-200 ${effectTabMeta.stageBorderClass}`}
              >
                <EffectPreviewCanvas
                  entry={focusedEffect}
                  pulseKey={previewPulseKey}
                  width={620}
                  height={124}
                  animate={true}
                  className="block h-[106px] sm:h-[124px] w-full object-cover"
                />
                <div className="border-t border-white/10 bg-black/65 px-4 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span
                        data-testid="shop-showcase-name"
                        className="text-base sm:text-lg font-extrabold tracking-wide text-white truncate"
                      >
                        {focusedEffect.name}
                      </span>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${tierBadgeClass(
                          focusedEffect.tier,
                        )}`}
                      >
                        {focusedEffect.tier}
                      </span>
                      <span className="font-mono text-xs text-neutral-400 whitespace-nowrap">
                        {focusedEffect.textureTag}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs shrink-0">
                      <button
                        type="button"
                        data-testid="shop-effect-preview-button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onPreviewEffect(focusedEffect);
                        }}
                        className="flex h-7 items-center gap-1 rounded-md border border-white/18 bg-white/[0.08] px-2.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white hover:bg-white/16 cursor-pointer"
                      >
                        {focusedEffect.kind === 'visual' ? (
                          <Sparkles className="h-3 w-3 text-purple-300" aria-hidden="true" />
                        ) : (
                          <Volume2 className="h-3 w-3 text-cyan-300" aria-hidden="true" />
                        )}
                        <span>Preview FX</span>
                      </button>

                      {isCosmeticEquipped(
                        saveData,
                        focusedEffect.category,
                        focusedEffect.id,
                      ) ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Equipped
                        </span>
                      ) : isCosmeticOwned(
                          saveData,
                          focusedEffect.category,
                          focusedEffect.id,
                        ) ? (
                        <span className="rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-200">
                          Owned
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          <SnakeCoinIcon className="h-3.5 w-3.5" />
                          <span>{focusedEffect.price.toLocaleString()}</span>
                        </span>
                      )}

                      <span className="font-mono text-[11px] text-neutral-400 tabular-nums">
                        {resolvedEffectIndex + 1} / {totalEffects}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1 truncate text-xs text-neutral-400">
                    {focusedEffect.subtitle}
                  </p>
                </div>
              </div>

              {/* Sliding Carousel (Row 1) */}
              <div
                data-testid="shop-carousel-track"
                data-kb-focused={focusRow === 1 ? 'true' : undefined}
                onMouseEnter={() => hoverFocus(1, 0)}
                onWheel={handleWheelStep((d) =>
                  handleSetEffectIndex(resolvedEffectIndex + d),
                )}
                className={`relative mt-2.5 flex h-[150px] sm:h-[166px] w-full items-center justify-center rounded-xl border select-none transition-colors ${
                  focusRow === 1 ? effectTabMeta.trackFocusClass : 'border-transparent'
                }`}
              >
                <button
                  type="button"
                  aria-label="Previous Effect"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onFocusChange(1, 0);
                    handleSetEffectIndex(resolvedEffectIndex - 1);
                  }}
                  className="absolute left-0 sm:left-1 z-30 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-white/20 bg-black/85 text-neutral-200 transition-colors hover:border-white/40 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>

                <div className="skin-carousel-mask relative h-full w-full overflow-hidden">
                  {getVisibleCarouselOffsets(totalEffects).map((offset) => {
                    const targetIdx =
                      (((resolvedEffectIndex + offset) % totalEffects) +
                        totalEffects) %
                      totalEffects;
                    const entry = filteredEffects[targetIdx];
                    if (!entry) return null;
                    const isCenter = offset === 0;
                    const isOwned = isCosmeticOwned(saveData, entry.category, entry.id);
                    const isEquipped = isCosmeticEquipped(
                      saveData,
                      entry.category,
                      entry.id,
                    );

                    return (
                      <button
                        key={entry.id}
                        type="button"
                        data-testid={`shop-item-${entry.id}`}
                        data-owned={ownedAttr(isOwned)}
                        data-equipped={ownedAttr(isEquipped)}
                        data-carousel-offset={offset}
                        aria-label={`${entry.name}${isEquipped ? ' (Equipped)' : ''}`}
                        aria-current={isCenter ? 'true' : undefined}
                        tabIndex={isCenter ? 0 : -1}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onFocusChange(1, 0);
                          if (isCenter) {
                            handleEffectPrimaryAction(entry);
                          } else {
                            handleSetEffectIndex(targetIdx);
                          }
                        }}
                        className={`skin-carousel-card skin-carousel-slot-${offset} flex w-[138px] sm:w-[158px] flex-col overflow-hidden rounded-xl border p-2 text-left cursor-pointer ${
                          isCenter
                            ? effectTabMeta.cardSelectedClass
                            : 'border-white/12 bg-white/[0.04] hover:border-white/30 hover:bg-white/[0.09]'
                        }`}
                      >
                        <div className="relative w-full overflow-hidden rounded-lg border border-white/10 bg-[#05070B]">
                          <EffectPreviewCanvas
                            entry={entry}
                            pulseKey={isCenter ? previewPulseKey : 0}
                            width={176}
                            height={68}
                            animate={false}
                            className="block h-[50px] sm:h-[64px] w-full object-cover"
                          />
                          <span className="absolute top-1 left-1 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase tracking-wider text-neutral-200 border border-white/15">
                            {entry.textureTag}
                          </span>
                          {isEquipped ? (
                            <span className="absolute top-1 right-1 inline-flex items-center gap-0.5 rounded bg-emerald-500 px-1.5 py-0.5 font-mono text-[8px] font-black uppercase text-black shadow">
                              <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                              Equipped
                            </span>
                          ) : !isOwned ? (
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
                            {entry.name}
                          </span>
                          <span
                            className="h-2 w-2 rounded-full shrink-0 border border-white/25"
                            style={{ backgroundColor: entry.accentColor }}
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
                              {entry.price === 0 ? 'Free' : 'Owned'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-bold text-amber-300 tabular-nums">
                              <SnakeCoinIcon className="h-3 w-3" />
                              <span>{entry.price.toLocaleString()}</span>
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  aria-label="Next Effect"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onFocusChange(1, 0);
                    handleSetEffectIndex(resolvedEffectIndex + 1);
                  }}
                  className="absolute right-0 sm:right-1 z-30 flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border border-white/20 bg-black/85 text-neutral-200 transition-colors hover:border-white/40 hover:bg-white/15 hover:text-white cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {/* Pagination Indicators */}
              <div
                data-testid="shop-pagination-dots"
                className="mt-2 flex max-w-full flex-wrap items-center justify-center gap-1 px-2"
                role="tablist"
                aria-label="Effects pagination"
              >
                {filteredEffects.map((entry, idx) => {
                  const active = idx === resolvedEffectIndex;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Effect ${idx + 1}: ${entry.name}`}
                      onClick={() => handleSetEffectIndex(idx)}
                      className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                        active
                          ? `w-5 ${effectTabMeta.dotActiveClass}`
                          : isCosmeticEquipped(saveData, entry.category, entry.id)
                            ? 'w-2 bg-emerald-400/75 hover:bg-emerald-400'
                            : 'w-1.5 bg-white/22 hover:bg-white/45'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Footer Row 2: Buy/Equip + Back */}
              <div className="mt-2.5 flex w-full max-w-sm items-center gap-3">
                {(() => {
                  const owned = isCosmeticOwned(
                    saveData,
                    focusedEffect.category,
                    focusedEffect.id,
                  );
                  const equipped = isCosmeticEquipped(
                    saveData,
                    focusedEffect.category,
                    focusedEffect.id,
                  );
                  return (
                    <button
                      type="button"
                      data-testid="shop-action-button"
                      data-kb-focused={
                        focusRow === 2 && focusCol === 0 ? 'true' : undefined
                      }
                      onMouseEnter={() => hoverFocus(2, 0)}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onFocusChange(2, 0);
                        handleEffectPrimaryAction(focusedEffect);
                      }}
                      className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-lg border text-xs sm:text-sm font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap ${
                        !owned
                          ? 'border-amber-400 bg-amber-500 text-black hover:bg-amber-400'
                          : equipped
                            ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                            : 'border-blue-400 bg-blue-600 text-white hover:bg-blue-500'
                      } ${focusBtnClass(focusRow === 2 && focusCol === 0)}`}
                    >
                      {equipped && <Check className="h-4 w-4" aria-hidden="true" />}
                      {!owned && <SnakeCoinIcon className="h-4 w-4 shrink-0" />}
                      <span>
                        {equipped
                          ? 'Equipped'
                          : owned
                            ? 'Equip'
                            : `Buy · ${focusedEffect.price.toLocaleString()}`}
                      </span>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  data-testid="shop-back-button"
                  data-kb-focused={
                    focusRow === 2 && focusCol === 1 ? 'true' : undefined
                  }
                  onMouseEnter={() => hoverFocus(2, 1)}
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
          )}
        </div>

        <p className="mt-2.5 pt-2 border-t border-white/10 text-center font-mono text-[11px] tracking-[0.06em] text-neutral-500">
          {section === 'hub'
            ? '↑/↓ or W/S Navigate · Enter Open Category · Esc Back'
            : '↑/↓ or W/S Scroll & Focus · ←/→ or A/D Browse · Enter Buy/Equip · Esc Back'}
        </p>
      </div>
    </main>
  );
}
