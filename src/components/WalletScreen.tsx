import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarCheck2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Disc3,
  Flame,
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
  TrendingUp,
  Volume2,
  VolumeX,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { SFX_ORDER, VFX_ORDER } from '../game/customizationNav';
import { getWalletMoneyStats } from '../game/economy';
import { syncContainerScrollToTarget } from '../game/scrollSync';
import {
  createParticlePool,
  PARTICLE_VARIATIONS,
  spawnEatBurst,
  stepParticlePool,
} from '../game/particles';
import { drawSparkParticles } from '../game/renderer';
import { getShopItem, type ShopCategory } from '../game/shopCatalog';
import { getSkinById } from '../game/skins';
import { SOUND_EFFECTS } from '../game/soundEffects';
import type {
  EatParticleStyleSetting,
  GameSettings,
  MusicTrackId,
  PlayerSaveDataV2,
  SfxToggles,
  SoundEffectId,
  SoundPackId,
  VisualEffectsSettings,
} from '../game/types';
import {
  cycleParticleStyleSetting,
  filterWalletSkins,
  getWalletBackgroundsCatalog,
  getWalletMusicCatalog,
  getWalletSkinsCatalog,
  getWalletSoundPacksCatalog,
  WALLET_EFFECTS_EVENT_START_ROW,
  WALLET_EFFECTS_INTENSITY_ROW,
  WALLET_EFFECTS_LIBRARY_START_ROW,
  WALLET_EFFECTS_PACKS_START_ROW,
  WALLET_EFFECTS_PARTICLE_STYLE_ROW,
  WALLET_EFFECTS_SFX_MASTER_ROW,
  WALLET_EFFECTS_SFX_VOLUME_ROW,
  WALLET_EFFECTS_VFX_START_ROW,
  WALLET_MUSIC_MASTER_ROW,
  WALLET_MUSIC_TRACKS_START_ROW,
  WALLET_MUSIC_VOLUME_ROW,
  WALLET_SECTIONS,
  type WalletFocusZone,
  type WalletSectionId,
  type WalletSkinFilter,
} from '../game/walletNav';
import { WorldCollectibleLogo } from './ChestLogos';
import { CoinBadge, SnakeCoinIcon } from './CoinBadge';
import { BackgroundPreviewCanvas, SkinPreviewCanvas } from './CustomizationHub';

const VFX_LABELS: Record<
  Exclude<keyof VisualEffectsSettings, 'intensity' | 'eatParticleStyle'>,
  string
> = {
  eatParticles: 'Eat Food Particles',
  snakeTrail: 'Snake Trail',
  foodGlow: 'Food Glow',
  screenShake: 'Screen Shake',
  collisionImpact: 'Collision Impact',
  smoothMovement: 'Smooth Movement',
  deathAnimation: 'Death Animation',
  gameOverAnimation: 'Game Over Motion',
};

const SFX_LABELS: Record<keyof SfxToggles, string> = {
  eat: 'Eating Food',
  collision: 'Snake Collision',
  gameover: 'Game Over',
  click: 'Button Clicks',
  start: 'Match Start',
  score: 'Score & Milestones',
};

export interface WalletScreenProps {
  saveData: PlayerSaveDataV2;
  activeSection: WalletSectionId;
  focusZone: WalletFocusZone;
  skinFilter: WalletSkinFilter;
  skinIndex: number;
  bgIndex: number;
  effectRow: number;
  effectCol: 0 | 1;
  musicRow: number;
  musicCol: 0 | 1;
  moneySection: number;
  footerCol: 0 | 1;
  previewingTrackId: MusicTrackId | null;
  previewPulseKey: number;
  toastMessage: string | null;
  onSelectSection: (section: WalletSectionId) => void;
  onSkinFilterChange: (filter: WalletSkinFilter) => void;
  onGridColsChange: (cols: number) => void;
  onSkinFocusIndexChange: (index: number) => void;
  onBgFocusIndexChange: (index: number) => void;
  onEffectFocusChange: (row: number, col?: 0 | 1) => void;
  onMusicFocusChange: (row: number, col?: 0 | 1) => void;
  onMoneySectionChange: (sectionIdx: number) => void;
  onSelectOrPurchaseCosmetic: (category: ShopCategory, itemId: string) => void;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onToggleTrackPreview: (trackId: MusicTrackId) => void;
  onPreviewSfxEvent: (key: keyof SfxToggles) => void;
  onPreviewSoundEffectId: (id: SoundEffectId) => void;
  onSpotlightPreview: () => void;
  onBack: () => void;
}

const SOUND_PACK_PREVIEW_SFX: Record<SoundPackId, SoundEffectId> = {
  'standard-arcade': 'classic-eat',
  'futuristic-synth': 'digital-blip',
  'tactile-bounce': 'soft-bubble',
  'impact-retro': 'retro-arcade',
};

function formatParticleStyleLabel(style: EatParticleStyleSetting | undefined): string {
  if (!style || style === 'auto') return 'Auto Cycle (All 15)';
  return style
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function rarityBadgeClass(rarity: string): string {
  const r = rarity.toLowerCase();
  if (r.includes('legendary') || r.includes('tier')) {
    return 'border-amber-300/75 bg-gradient-to-r from-amber-500/30 via-purple-600/35 to-amber-500/25 text-amber-100';
  }
  if (r.includes('premium')) {
    return 'border-amber-300/65 bg-amber-500/20 text-amber-200';
  }
  if (r.includes('epic')) {
    return 'border-purple-400/60 bg-purple-500/22 text-purple-200';
  }
  if (r.includes('rare')) {
    return 'border-sky-400/55 bg-sky-500/20 text-sky-200';
  }
  if (r.includes('uncommon')) {
    return 'border-teal-400/50 bg-teal-500/20 text-teal-200';
  }
  if (r.includes('basic')) {
    return 'border-cyan-400/45 bg-cyan-500/18 text-cyan-200';
  }
  return 'border-white/20 bg-white/[0.07] text-neutral-200';
}

function SectionTabIcon({
  id,
  className = 'h-4 w-4',
}: {
  id: WalletSectionId;
  className?: string;
}) {
  switch (id) {
    case 'skins':
      return <Palette className={className} aria-hidden="true" />;
    case 'backgrounds':
      return <Image className={className} aria-hidden="true" />;
    case 'effects':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'musics':
      return <Music className={className} aria-hidden="true" />;
    case 'money':
      return <Coins className={className} aria-hidden="true" />;
  }
}

const SKIN_FILTER_OPTIONS: readonly {
  value: WalletSkinFilter;
  label: string;
}[] = [
  { value: 'all', label: 'All Skins' },
  { value: 'unlocked', label: 'Unlocked Only' },
  { value: 'normal', label: 'Normal Tier' },
  { value: 'epic', label: 'Epic Tier' },
  { value: 'premium', label: 'Premium Tier' },
  { value: 'legendary', label: 'Legendary Tier' },
];

interface WalletDropdownOption<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

function WalletDropdown<T extends string>({
  value,
  options,
  onChange,
  testId,
  ariaLabel,
  prefixLabel,
  align = 'left',
  className = '',
}: {
  value: T;
  options: readonly WalletDropdownOption<T>[];
  onChange: (nextValue: T) => void;
  testId: string;
  ariaLabel: string;
  prefixLabel?: string;
  align?: 'left' | 'right';
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [open]);

  const selectedOption =
    options.find((opt) => opt.value === value) ?? options[0];

  return (
    <div ref={rootRef} className={`relative ${open ? 'z-[60]' : 'z-20'} ${className}`}>
      <button
        type="button"
        data-testid={testId}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          e.currentTarget.blur();
          setOpen((prev) => !prev);
        }}
        className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg border px-3 text-xs font-bold transition-colors cursor-pointer ${
          open
            ? 'border-cyan-300 bg-[#0e1b33] text-white ring-2 ring-cyan-400/40'
            : 'border-white/15 bg-[#091224] text-neutral-100 hover:border-cyan-300/60 hover:bg-[#0e1b33]'
        }`}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {prefixLabel && (
            <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-400 shrink-0">
              {prefixLabel}:
            </span>
          )}
          <span
            data-testid={`${testId}-label`}
            className="truncate font-semibold text-white"
          >
            {selectedOption?.label ?? value}
          </span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-cyan-300 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          data-testid={`${testId}-menu`}
          aria-label={ariaLabel}
          className={`absolute top-full mt-1.5 min-w-full w-max max-w-[260px] max-h-60 overflow-y-auto rounded-xl border border-cyan-300/45 bg-[#070f20]/98 p-1 shadow-[0_18px_42px_rgba(0,0,0,0.88)] backdrop-blur-md z-[70] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <li key={opt.value} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-testid={`${testId}-option-${opt.value}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.currentTarget.blur();
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-500/25 text-cyan-100'
                      : 'text-neutral-200 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {opt.hint && (
                      <span className="font-mono text-[10px] text-neutral-400">
                        {opt.hint}
                      </span>
                    )}
                    {isSelected && (
                      <Check className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ParticlePreviewCanvas({
  styleSetting,
  intensity,
  pulseKey,
}: {
  styleSetting: EatParticleStyleSetting;
  intensity: number;
  pulseKey: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const poolRef = useRef(createParticlePool(64));
  const timerRef = useRef(0);

  useEffect(() => {
    const variation = styleSetting === 'auto' ? undefined : styleSetting;
    spawnEatBurst(
      poolRef.current,
      3.5,
      1.6,
      Math.max(10, Math.round(18 * (0.4 + intensity * 0.6))),
      Math.random,
      '#38BDF8',
      'apple',
      variation,
    );
    timerRef.current = 0;
  }, [styleSetting, intensity, pulseKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = 220;
    const height = 84;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastMs = performance.now();
    let lastDrawMs = 0;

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
      const dt = Math.min(0.05, Math.max(0.008, (now - lastMs) / 1000));
      lastMs = now;
      timerRef.current += dt;
      if (timerRef.current >= 0.72) {
        timerRef.current = 0;
        const variation = styleSetting === 'auto' ? undefined : styleSetting;
        spawnEatBurst(
          poolRef.current,
          3.5,
          1.6,
          Math.max(8, Math.round(15 * (0.4 + intensity * 0.6))),
          Math.random,
          '#38BDF8',
          'orange',
          variation,
        );
      }

      stepParticlePool(poolRef.current, dt);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#070c18';
      ctx.fillRect(0, 0, width, height);

      // Subtle anchor dot grid
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      for (let gx = 14; gx < width; gx += 24) {
        for (let gy = 14; gy < height; gy += 24) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }

      drawSparkParticles(
        ctx,
        poolRef.current,
        {
          cols: 7,
          rows: 3,
          cellSize: 28,
          offsetX: 12,
          offsetY: 0,
        },
        intensity,
      );
      ctx.restore();
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [styleSetting, intensity]);

  return (
    <canvas
      ref={canvasRef}
      width={220}
      height={84}
      className="block h-[72px] w-full rounded-lg border border-white/12 bg-[#070c18]"
      aria-hidden="true"
    />
  );
}

export function WalletScreen({
  saveData,
  activeSection,
  focusZone,
  skinFilter,
  skinIndex,
  bgIndex,
  effectRow,
  effectCol,
  musicRow,
  musicCol,
  moneySection,
  footerCol,
  previewingTrackId,
  previewPulseKey,
  toastMessage,
  onSelectSection,
  onSkinFilterChange,
  onGridColsChange,
  onSkinFocusIndexChange,
  onBgFocusIndexChange,
  onEffectFocusChange,
  onMusicFocusChange,
  onMoneySectionChange,
  onSelectOrPurchaseCosmetic,
  onUpdateSettings,
  onToggleTrackPreview,
  onPreviewSfxEvent,
  onPreviewSoundEffectId,
  onSpotlightPreview,
  onBack,
}: WalletScreenProps) {
  const settings = saveData.settings;
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const [deckCardIdx, setDeckCardIdx] = useState<number>(0);
  const [showBalanceDetails, setShowBalanceDetails] = useState<boolean>(false);
  const deckDragStartXRef = useRef<number | null>(null);

  useEffect(() => {
    if (!showBalanceDetails) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setShowBalanceDetails(false);
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [showBalanceDetails]);

  const skinsCatalog = useMemo(() => getWalletSkinsCatalog(saveData), [saveData]);
  const filteredIndexedSkins = useMemo(
    () => filterWalletSkins(skinsCatalog, skinFilter),
    [skinsCatalog, skinFilter],
  );
  const unlockedSkins = useMemo(
    () => filteredIndexedSkins.filter(({ entry }) => entry.unlocked),
    [filteredIndexedSkins],
  );
  const lockedSkins = useMemo(
    () => filteredIndexedSkins.filter(({ entry }) => !entry.unlocked),
    [filteredIndexedSkins],
  );

  const bgCatalog = useMemo(
    () => getWalletBackgroundsCatalog(saveData),
    [saveData],
  );
  const unlockedBgs = useMemo(
    () => bgCatalog.filter((b) => b.unlocked),
    [bgCatalog],
  );
  const lockedBgs = useMemo(
    () => bgCatalog.filter((b) => !b.unlocked),
    [bgCatalog],
  );

  const musicCatalog = useMemo(() => getWalletMusicCatalog(saveData), [saveData]);
  const soundPacksCatalog = useMemo(
    () => getWalletSoundPacksCatalog(saveData),
    [saveData],
  );
  const moneyStats = useMemo(() => getWalletMoneyStats(saveData), [saveData]);

  const safeSkinIndex = Math.max(
    0,
    Math.min(Math.max(0, skinsCatalog.length - 1), skinIndex),
  );
  const selectedSkin = skinsCatalog[safeSkinIndex] ?? null;

  const safeBgIndex = Math.max(
    0,
    Math.min(Math.max(0, bgCatalog.length - 1), bgIndex),
  );
  const selectedBg = bgCatalog[safeBgIndex] ?? null;

  // Measure grid column count accurately so Up/Down arrow navigation matches visual rows
  useEffect(() => {
    const el = gridContainerRef.current;
    if (!el || (activeSection !== 'skins' && activeSection !== 'backgrounds')) {
      return;
    }
    const updateCols = () => {
      const w = el.clientWidth;
      onGridColsChange(w >= 540 ? 3 : 2);
    };
    updateCols();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(updateCols);
      obs.observe(el);
      return () => obs.disconnect();
    }
    window.addEventListener('resize', updateCols);
    return () => window.removeEventListener('resize', updateCols);
  }, [activeSection, onGridColsChange]);

  // Keep focused element visible inside scrollable panels with responsive W/S & Arrow scrolling
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    if (focusZone === 'tabs') {
      syncContainerScrollToTarget(container, null, { edge: 'top' });
      return;
    }
    if (focusZone === 'footer') {
      if (activeSection !== 'skins' && activeSection !== 'backgrounds') {
        syncContainerScrollToTarget(container, null, { edge: 'bottom' });
      }
      return;
    }
    const firstVisibleSkinIdx = filteredIndexedSkins[0]?.catalogIdx ?? 0;
    if (
      (activeSection === 'skins' && skinIndex === firstVisibleSkinIdx) ||
      (activeSection === 'backgrounds' && bgIndex === 0) ||
      (activeSection === 'effects' && effectRow === 0) ||
      (activeSection === 'musics' && musicRow === 0) ||
      (activeSection === 'money' && moneySection === 0)
    ) {
      syncContainerScrollToTarget(container, null, { edge: 'top' });
      return;
    }
    const focused = container.querySelector<HTMLElement>('[data-kb-focused="true"]');
    syncContainerScrollToTarget(container, focused, { margin: 14 });
  }, [
    activeSection,
    focusZone,
    skinFilter,
    skinIndex,
    bgIndex,
    effectRow,
    effectCol,
    musicRow,
    musicCol,
    moneySection,
    filteredIndexedSkins,
  ]);

  const currentTrackIndex = Math.max(
    0,
    Math.min(
      musicCatalog.length - 1,
      musicRow - WALLET_MUSIC_TRACKS_START_ROW,
    ),
  );
  const activePreviewTrack =
    previewingTrackId
      ? musicCatalog.find((t) => t.id === previewingTrackId) ?? null
      : null;

  const focusRing = (isFocused: boolean) =>
    isFocused
      ? 'ring-2 ring-cyan-300 ring-offset-1 ring-offset-[#060c18] shadow-[0_0_20px_rgba(34,211,238,0.28)]'
      : '';

  const eatStyle: EatParticleStyleSetting = settings.vfx.eatParticleStyle ?? 'auto';
  const equippedSkinObj = getSkinById(settings.selectedSkinId);

  const sectionDropdownOptions = useMemo(
    () =>
      WALLET_SECTIONS.map((s) => ({
        value: s.id,
        label: s.label,
      })),
    [],
  );

  const particleDropdownOptions = useMemo(
    () => [
      { value: 'auto' as EatParticleStyleSetting, label: 'Auto Cycle (All 15)' },
      ...PARTICLE_VARIATIONS.map((style) => ({
        value: style as EatParticleStyleSetting,
        label: formatParticleStyleLabel(style),
      })),
    ],
    [],
  );

  return (
    <main className="fixed inset-0 z-10 flex items-center justify-center px-3 sm:px-6 py-4 pointer-events-none">
      <div
        data-testid="wallet-screen"
        data-active-section={activeSection}
        className="pointer-events-auto flex w-full max-w-6xl flex-col overflow-visible rounded-2xl border border-cyan-300/20 bg-gradient-to-b from-[#0b1324]/97 via-[#080e1c]/97 to-[#050811]/99 shadow-[0_28px_80px_rgba(0,0,0,0.88)] max-h-[94dvh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-heading"
      >
        {/* Top Bar */}
        <header className="relative z-30 shrink-0 rounded-t-2xl border-b border-white/10 bg-[#0b1528]/92 px-4 sm:px-6 pt-3.5 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                data-testid="wallet-back-button"
                data-kb-focused={focusZone === 'footer' && footerCol === 1 ? 'true' : undefined}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onBack();
                }}
                className={`flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-3 text-xs font-bold uppercase tracking-[0.12em] text-neutral-100 hover:bg-white/[0.12] transition-colors cursor-pointer ${focusRing(
                  focusZone === 'footer' && footerCol === 1,
                )}`}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-300/35 bg-cyan-500/15 text-cyan-200">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="wallet-heading"
                    className="text-lg sm:text-xl font-black tracking-[0.14em] uppercase text-white"
                  >
                    Creative Wallet
                  </h2>
                  <p className="font-mono text-[10px] tracking-[0.06em] text-neutral-400">
                    {WALLET_SECTIONS.find((s) => s.id === activeSection)?.description}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <WalletDropdown<WalletSectionId>
                value={activeSection}
                options={sectionDropdownOptions}
                onChange={onSelectSection}
                testId="wallet-section-dropdown"
                ariaLabel="Select Wallet Section"
                prefixLabel="Section"
                align="right"
                className="w-[175px]"
              />
              <CoinBadge
                balance={saveData.walletBalance}
                testId="wallet-coin-balance"
              />
            </div>
          </div>

          {/* 5 Dedicated Category Tabs */}
          <nav
            aria-label="Creative Wallet Sections"
            className="mt-3 grid grid-cols-5 gap-1.5 rounded-xl border border-white/10 bg-[#060b16]/90 p-1"
          >
            {WALLET_SECTIONS.map((sec) => {
              const isSelected = activeSection === sec.id;
              const isFocusedTab = focusZone === 'tabs' && isSelected;
              return (
                <button
                  key={sec.id}
                  type="button"
                  data-testid={`wallet-tab-${sec.id}`}
                  data-kb-focused={isFocusedTab ? 'true' : undefined}
                  aria-pressed={isSelected}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectSection(sec.id);
                  }}
                  className={`flex h-9 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-extrabold uppercase tracking-[0.09em] transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-cyan-500/30 via-blue-500/30 to-cyan-500/25 text-white border border-cyan-300/60 shadow-[0_0_16px_rgba(34,211,238,0.2)]'
                      : 'border border-transparent text-neutral-300 hover:bg-white/[0.06] hover:text-white'
                  } ${focusRing(isFocusedTab)}`}
                >
                  <SectionTabIcon id={sec.id} className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{sec.label}</span>
                </button>
              );
            })}
          </nav>

          {toastMessage && (
            <div
              data-testid="wallet-toast"
              className="mt-2.5 flex items-center justify-between rounded-lg border border-cyan-300/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-100"
            >
              <span>{toastMessage}</span>
            </div>
          )}
        </header>

        {/* ===================== TAB 1: SKINS ===================== */}
        {activeSection === 'skins' && (
          <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_340px]">
            <div
              ref={scrollContainerRef}
              className="min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-5"
            >
              {/* Skin Rarity Filter Dropdown Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#070d1b] px-3 py-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-neutral-300">
                  Showing {filteredIndexedSkins.length} of {skinsCatalog.length} Skins
                </span>
                <WalletDropdown<WalletSkinFilter>
                  value={skinFilter}
                  options={SKIN_FILTER_OPTIONS}
                  onChange={(nextFilter) => {
                    onSkinFilterChange(nextFilter);
                    const nextList = filterWalletSkins(skinsCatalog, nextFilter);
                    if (
                      nextList.length > 0 &&
                      !nextList.some(({ catalogIdx }) => catalogIdx === safeSkinIndex)
                    ) {
                      onSkinFocusIndexChange(nextList[0].catalogIdx);
                    }
                  }}
                  testId="wallet-skin-filter-dropdown"
                  ariaLabel="Filter Skins by Tier"
                  prefixLabel="Filter"
                  align="right"
                  className="w-[200px]"
                />
              </div>

              <div ref={gridContainerRef}>
                {/* Unlocked Skins */}
                {unlockedSkins.length > 0 && (
                  <section aria-label="Unlocked Skins">
                    <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-1.5">
                      <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-emerald-300">
                        Unlocked Skins ({unlockedSkins.length})
                      </h3>
                      <span className="font-mono text-[10px] text-neutral-400">
                        Ready to equip anytime
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {unlockedSkins.map(({ entry, catalogIdx }) => {
                        const isFocused =
                          focusZone === 'content' && safeSkinIndex === catalogIdx;
                        const isInspected = safeSkinIndex === catalogIdx;
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            data-testid={`wallet-skin-card-${entry.id}`}
                            data-kb-focused={isFocused ? 'true' : undefined}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onSkinFocusIndexChange(catalogIdx);
                            }}
                            className={`group flex flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition-colors duration-100 cursor-pointer ${
                              entry.equipped
                                ? 'border-lime-400/80 bg-gradient-to-br from-lime-500/18 via-[#0e1928] to-[#0a101d] shadow-[0_0_18px_rgba(132,204,22,0.18)]'
                                : isInspected
                                  ? 'border-cyan-300/75 bg-cyan-500/12'
                                  : 'border-white/12 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]'
                            } ${focusRing(isFocused)}`}
                          >
                            <div className="flex w-full items-center justify-between gap-1.5">
                              <span
                                className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${rarityBadgeClass(
                                  entry.rarityLabel,
                                )}`}
                              >
                                {entry.rarityLabel}
                              </span>
                              {entry.equipped ? (
                                <span className="inline-flex items-center gap-1 rounded bg-lime-400/20 px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase text-lime-200">
                                  <Check className="h-2.5 w-2.5" aria-hidden="true" />
                                  Equipped
                                </span>
                              ) : (
                                <span className="font-mono text-[9px] font-bold uppercase text-emerald-300">
                                  {entry.price === 0 && entry.category === 'legendary'
                                    ? 'Free'
                                    : 'Unlocked'}
                                </span>
                              )}
                            </div>
                            <div className="w-full overflow-hidden rounded-lg border border-white/10 bg-[#050811]">
                              <SkinPreviewCanvas
                                skin={entry.skin}
                                width={190}
                                height={58}
                                animate={false}
                                className="block h-[54px] w-full"
                              />
                            </div>
                            <div className="w-full">
                              <div className="truncate text-xs font-extrabold text-white">
                                {entry.name}
                              </div>
                              <div className="mt-0.5 flex items-center justify-between gap-1 font-mono text-[10px] text-neutral-400">
                                <span className="truncate">{entry.styleTag}</span>
                                {entry.exclusiveAbility && (
                                  <Crown
                                    className="h-3 w-3 shrink-0 text-amber-300"
                                    aria-hidden="true"
                                  />
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Locked Skins */}
                {lockedSkins.length > 0 && (
                  <section
                    aria-label="Locked Skins"
                    className={unlockedSkins.length > 0 ? 'mt-6' : ''}
                  >
                    <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-1.5">
                      <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-amber-300">
                        Locked Skins ({lockedSkins.length})
                      </h3>
                      <span className="font-mono text-[10px] text-neutral-400">
                        Select to preview or unlock with Coins
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {lockedSkins.map(({ entry, catalogIdx }) => {
                        const isFocused =
                          focusZone === 'content' && safeSkinIndex === catalogIdx;
                        const isInspected = safeSkinIndex === catalogIdx;
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            data-testid={`wallet-skin-card-${entry.id}`}
                            data-kb-focused={isFocused ? 'true' : undefined}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onSkinFocusIndexChange(catalogIdx);
                            }}
                            className={`group flex flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition-colors duration-100 cursor-pointer ${
                              isInspected
                                ? 'border-amber-300/75 bg-amber-500/12'
                                : 'border-white/10 bg-black/35 opacity-90 hover:opacity-100 hover:border-white/25'
                            } ${focusRing(isFocused)}`}
                          >
                            <div className="flex w-full items-center justify-between gap-1.5">
                              <span
                                className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${rarityBadgeClass(
                                  entry.rarityLabel,
                                )}`}
                              >
                                {entry.rarityLabel}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase text-amber-300">
                                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                Locked
                              </span>
                            </div>
                            <div className="relative w-full overflow-hidden rounded-lg border border-white/10 bg-[#04070e]">
                              <SkinPreviewCanvas
                                skin={entry.skin}
                                width={190}
                                height={58}
                                animate={false}
                                className="block h-[54px] w-full opacity-80"
                              />
                            </div>
                            <div className="w-full">
                              <div className="truncate text-xs font-extrabold text-neutral-100">
                                {entry.name}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1 font-mono text-[10px] font-bold text-amber-200 tabular-nums">
                                <SnakeCoinIcon className="h-3 w-3 shrink-0" />
                                <span>{entry.price.toLocaleString()} Coins</span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {filteredIndexedSkins.length === 0 && (
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-8 text-center text-xs text-neutral-400">
                    No skins match the selected filter.
                  </div>
                )}
              </div>
            </div>

            {/* Right Preview & Action Inspector */}
            <aside className="flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-white/10 bg-[#060c18]/92 p-4 sm:p-5">
              {selectedSkin && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-300">
                      Live Skin Preview
                    </span>
                    <button
                      type="button"
                      data-testid="wallet-skin-preview-btn"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSpotlightPreview();
                      }}
                      className="rounded border border-cyan-400/35 bg-cyan-500/12 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                    >
                      Pulse Preview (Space)
                    </button>
                  </div>

                  <div
                    key={previewPulseKey}
                    className={`overflow-hidden rounded-xl border bg-[#04070f] transition-all ${
                      previewPulseKey > 0
                        ? 'border-cyan-300/80 shadow-[0_0_26px_rgba(34,211,238,0.28)]'
                        : 'border-white/15'
                    }`}
                  >
                    <SkinPreviewCanvas
                      skin={selectedSkin.skin}
                      width={320}
                      height={128}
                      animate={true}
                      className="block h-[126px] w-full"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4
                        data-testid="wallet-skin-inspector-name"
                        className="text-lg font-black text-white"
                      >
                        {selectedSkin.name}
                      </h4>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${rarityBadgeClass(
                          selectedSkin.rarityLabel,
                        )}`}
                      >
                        {selectedSkin.rarityLabel}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-neutral-300">
                      {selectedSkin.styleTag} Style ·{' '}
                      <span
                        className={
                          selectedSkin.equipped
                            ? 'text-lime-300 font-bold'
                            : selectedSkin.unlocked
                              ? 'text-emerald-300 font-bold'
                              : 'text-amber-300 font-bold'
                        }
                      >
                        {selectedSkin.unlockRequirement}
                      </span>
                    </p>
                  </div>

                  {selectedSkin.exclusiveAbility && (
                    <div className="rounded-xl border border-amber-300/45 bg-gradient-to-br from-amber-500/18 via-purple-900/25 to-transparent p-3">
                      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.1em] text-amber-200">
                        <Crown className="h-4 w-4 text-amber-300" aria-hidden="true" />
                        <span>{selectedSkin.exclusiveAbility.name}</span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-neutral-200">
                        {selectedSkin.exclusiveAbility.description}
                      </p>
                    </div>
                  )}

                  {selectedSkin.abilityUnlock && !selectedSkin.exclusiveAbility && (
                    <div className="rounded-xl border border-cyan-300/35 bg-cyan-500/10 p-3">
                      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.1em] text-cyan-200">
                        {selectedSkin.abilityUnlock === 'infinite-magnet' ? (
                          <Magnet className="h-4 w-4" aria-hidden="true" />
                        ) : selectedSkin.abilityUnlock === 'eternal-shield' ? (
                          <Shield className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Zap className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>Unlocks Special Ability</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 space-y-2.5 border-t border-white/10 pt-3">
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <button
                    type="button"
                    data-testid="wallet-skin-select-btn"
                    data-kb-focused={
                      focusZone === 'footer' && footerCol === 0 ? 'true' : undefined
                    }
                    disabled={!selectedSkin || selectedSkin.equipped}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (selectedSkin && !selectedSkin.equipped) {
                        onSelectOrPurchaseCosmetic('skins', selectedSkin.id);
                      }
                    }}
                    className={`flex h-10 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-black uppercase tracking-[0.12em] transition-all ${
                      !selectedSkin
                        ? 'border-white/10 bg-white/5 text-neutral-500'
                        : selectedSkin.equipped
                          ? 'border-lime-400/70 bg-lime-500/20 text-lime-200 cursor-default'
                          : selectedSkin.unlocked
                            ? 'border-cyan-300 bg-cyan-600 text-white hover:bg-cyan-500 cursor-pointer'
                            : saveData.walletBalance >= selectedSkin.price
                              ? 'border-amber-300 bg-gradient-to-r from-amber-500 to-yellow-400 text-black hover:from-amber-400 hover:to-yellow-300 cursor-pointer'
                              : 'border-white/15 bg-white/[0.06] text-neutral-300 hover:bg-white/[0.1] cursor-pointer'
                    } ${focusRing(focusZone === 'footer' && footerCol === 0)}`}
                  >
                    {selectedSkin?.equipped ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Equipped</span>
                      </>
                    ) : selectedSkin?.unlocked ? (
                      <span>Select Skin (Enter)</span>
                    ) : selectedSkin ? (
                      <>
                        <SnakeCoinIcon className="h-3.5 w-3.5" />
                        <span>Unlock {selectedSkin.price.toLocaleString()}</span>
                      </>
                    ) : null}
                  </button>

                  <button
                    type="button"
                    data-testid="wallet-footer-back-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onBack();
                    }}
                    className={`flex h-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-3.5 text-xs font-bold uppercase tracking-[0.12em] text-neutral-200 hover:bg-white/[0.12] cursor-pointer ${focusRing(
                      focusZone === 'footer' && footerCol === 1,
                    )}`}
                  >
                    Back
                  </button>
                </div>
                <p className="font-mono text-[10px] text-neutral-400">
                  Arrows/WASD Browse · Space Pulse Preview · Enter Select · Esc Exit
                </p>
              </div>
            </aside>
          </div>
        )}

        {/* ===================== TAB 2: BACKGROUNDS ===================== */}
        {activeSection === 'backgrounds' && (
          <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_340px]">
            <div
              ref={scrollContainerRef}
              className="min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-5"
            >
              <div ref={gridContainerRef}>
                <section aria-label="Unlocked Backgrounds">
                  <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-1.5">
                    <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-emerald-300">
                      Unlocked Backgrounds ({unlockedBgs.length})
                    </h3>
                    <span className="font-mono text-[10px] text-neutral-400">
                      Ready to equip
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {unlockedBgs.map((entry, idx) => {
                      const isFocused =
                        focusZone === 'content' && safeBgIndex === idx;
                      const isInspected = safeBgIndex === idx;
                      return (
                        <button
                          key={entry.id}
                          type="button"
                          data-testid={`wallet-bg-card-${entry.id}`}
                          data-kb-focused={isFocused ? 'true' : undefined}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onBgFocusIndexChange(idx);
                          }}
                          className={`flex flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition-colors duration-100 cursor-pointer ${
                            entry.equipped
                              ? 'border-lime-400/80 bg-gradient-to-br from-lime-500/18 via-[#0e1928] to-[#0a101d]'
                              : isInspected
                                ? 'border-cyan-300/75 bg-cyan-500/12'
                                : 'border-white/12 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]'
                          } ${focusRing(isFocused)}`}
                        >
                          <div className="flex w-full items-center justify-between gap-1.5">
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${rarityBadgeClass(
                                entry.rarityLabel,
                              )}`}
                            >
                              {entry.rarityLabel}
                            </span>
                            {entry.equipped ? (
                              <span className="inline-flex items-center gap-1 rounded bg-lime-400/20 px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase text-lime-200">
                                <Check className="h-2.5 w-2.5" aria-hidden="true" />
                                Equipped
                              </span>
                            ) : entry.price === 0 && entry.tier === 'Legendary' ? (
                              <span className="rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase text-emerald-200">
                                Free
                              </span>
                            ) : (
                              <span className="font-mono text-[9px] font-bold uppercase text-emerald-300">
                                Unlocked
                              </span>
                            )}
                          </div>
                          <div className="w-full overflow-hidden rounded-lg border border-white/10 bg-[#050811]">
                            <BackgroundPreviewCanvas
                              themeId={entry.id}
                              skin={equippedSkinObj}
                              width={190}
                              height={64}
                              animate={false}
                              className="block h-[58px] w-full"
                            />
                          </div>
                          <div className="w-full">
                            <div className="truncate text-xs font-extrabold text-white">
                              {entry.name}
                            </div>
                            <div className="mt-0.5 truncate font-mono text-[10px] text-neutral-400">
                              {entry.styleTag}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {lockedBgs.length > 0 && (
                  <section aria-label="Locked Backgrounds" className="mt-6">
                    <div className="mb-2.5 flex items-center justify-between border-b border-white/10 pb-1.5">
                      <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-amber-300">
                        Locked Backgrounds ({lockedBgs.length})
                      </h3>
                      <span className="font-mono text-[10px] text-neutral-400">
                        Select to preview live or unlock with Coins
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {lockedBgs.map((entry, offsetIdx) => {
                        const globalIdx = unlockedBgs.length + offsetIdx;
                        const isFocused =
                          focusZone === 'content' && safeBgIndex === globalIdx;
                        const isInspected = safeBgIndex === globalIdx;
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            data-testid={`wallet-bg-card-${entry.id}`}
                            data-kb-focused={isFocused ? 'true' : undefined}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onBgFocusIndexChange(globalIdx);
                            }}
                            className={`flex flex-col items-start gap-2 rounded-xl border p-2.5 text-left transition-colors duration-100 cursor-pointer ${
                              isInspected
                                ? 'border-amber-300/75 bg-amber-500/12'
                                : 'border-white/10 bg-black/35 opacity-90 hover:opacity-100 hover:border-white/25'
                            } ${focusRing(isFocused)}`}
                          >
                            <div className="flex w-full items-center justify-between gap-1.5">
                              <span
                                className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${rarityBadgeClass(
                                  entry.rarityLabel,
                                )}`}
                              >
                                {entry.rarityLabel}
                              </span>
                              <span className="inline-flex items-center gap-1 font-mono text-[9px] font-bold uppercase text-amber-300">
                                <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                                Locked
                              </span>
                            </div>
                            <div className="w-full overflow-hidden rounded-lg border border-white/10 bg-[#04070e]">
                              <BackgroundPreviewCanvas
                                themeId={entry.id}
                                skin={equippedSkinObj}
                                width={190}
                                height={64}
                                animate={false}
                                className="block h-[58px] w-full opacity-80"
                              />
                            </div>
                            <div className="w-full">
                              <div className="truncate text-xs font-extrabold text-neutral-100">
                                {entry.name}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1 font-mono text-[10px] font-bold text-amber-200 tabular-nums">
                                <SnakeCoinIcon className="h-3 w-3 shrink-0" />
                                <span>{entry.price.toLocaleString()} Coins</span>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            </div>

            <aside className="flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-white/10 bg-[#060c18]/92 p-4 sm:p-5">
              {selectedBg && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-300">
                      Animated Arena Preview
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onSpotlightPreview();
                      }}
                      className="rounded border border-cyan-400/35 bg-cyan-500/12 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-cyan-200 hover:bg-cyan-500/25 cursor-pointer"
                    >
                      Pulse Preview (Space)
                    </button>
                  </div>

                  <div
                    key={previewPulseKey}
                    className={`overflow-hidden rounded-xl border bg-[#04070f] transition-all ${
                      previewPulseKey > 0
                        ? 'border-cyan-300/80 shadow-[0_0_26px_rgba(34,211,238,0.28)]'
                        : 'border-white/15'
                    }`}
                  >
                    <BackgroundPreviewCanvas
                      themeId={selectedBg.id}
                      skin={equippedSkinObj}
                      width={340}
                      height={146}
                      animate={true}
                      className="block h-[142px] w-full"
                    />
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4
                        data-testid="wallet-bg-inspector-name"
                        className="text-lg font-black text-white"
                      >
                        {selectedBg.name}
                      </h4>
                      <span
                        className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${rarityBadgeClass(
                          selectedBg.rarityLabel,
                        )}`}
                      >
                        {selectedBg.rarityLabel}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-neutral-300">
                      {selectedBg.styleTag} Arena ·{' '}
                      <span
                        className={
                          selectedBg.equipped
                            ? 'text-lime-300 font-bold'
                            : selectedBg.unlocked
                              ? 'text-emerald-300 font-bold'
                              : 'text-amber-300 font-bold'
                        }
                      >
                        {selectedBg.unlockRequirement}
                      </span>
                    </p>
                  </div>
                </div>
              )}

              <div className="mt-4 space-y-2.5 border-t border-white/10 pt-3">
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <button
                    type="button"
                    data-testid="wallet-bg-select-btn"
                    data-kb-focused={
                      focusZone === 'footer' && footerCol === 0 ? 'true' : undefined
                    }
                    disabled={!selectedBg || selectedBg.equipped}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (selectedBg && !selectedBg.equipped) {
                        onSelectOrPurchaseCosmetic('backgrounds', selectedBg.id);
                      }
                    }}
                    className={`flex h-10 items-center justify-center gap-2 rounded-xl border px-3 text-xs font-black uppercase tracking-[0.12em] transition-all ${
                      !selectedBg
                        ? 'border-white/10 bg-white/5 text-neutral-500'
                        : selectedBg.equipped
                          ? 'border-lime-400/70 bg-lime-500/20 text-lime-200 cursor-default'
                          : selectedBg.unlocked
                            ? 'border-cyan-300 bg-cyan-600 text-white hover:bg-cyan-500 cursor-pointer'
                            : saveData.walletBalance >= selectedBg.price
                              ? 'border-amber-300 bg-gradient-to-r from-amber-500 to-yellow-400 text-black hover:from-amber-400 hover:to-yellow-300 cursor-pointer'
                              : 'border-white/15 bg-white/[0.06] text-neutral-300 hover:bg-white/[0.1] cursor-pointer'
                    } ${focusRing(focusZone === 'footer' && footerCol === 0)}`}
                  >
                    {selectedBg?.equipped ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Equipped</span>
                      </>
                    ) : selectedBg?.unlocked ? (
                      <span>Select Arena (Enter)</span>
                    ) : selectedBg ? (
                      <>
                        <SnakeCoinIcon className="h-3.5 w-3.5" />
                        <span>Unlock {selectedBg.price.toLocaleString()}</span>
                      </>
                    ) : null}
                  </button>

                  <button
                    type="button"
                    data-testid="wallet-footer-back-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onBack();
                    }}
                    className={`flex h-10 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] px-3.5 text-xs font-bold uppercase tracking-[0.12em] text-neutral-200 hover:bg-white/[0.12] cursor-pointer ${focusRing(
                      focusZone === 'footer' && footerCol === 1,
                    )}`}
                  >
                    Back
                  </button>
                </div>
                <p className="font-mono text-[10px] text-neutral-400">
                  Arrows/WASD Browse · Space Pulse Preview · Enter Select · Esc Exit
                </p>
              </div>
            </aside>
          </div>
        )}

        {/* ===================== TAB 3: EFFECTS ===================== */}
        {activeSection === 'effects' && (
          <div className="flex min-h-0 flex-1 flex-col">
            <div
              ref={scrollContainerRef}
              className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-2 gap-4 overflow-y-auto px-4 sm:px-6 py-4"
            >
              {/* Left Column: Visual Effects */}
              <section
                aria-label="Visual Effects"
                className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-4"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                    <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-white">
                      Visual Effects (VFX)
                    </h3>
                  </div>
                  <span className="font-mono text-[10px] text-neutral-400">
                    Space to Burst Preview
                  </span>
                </div>

                {/* Row 0: Intensity */}
                <div
                  data-testid="wallet-effects-intensity-row"
                  data-kb-focused={
                    focusZone === 'content' && effectRow === WALLET_EFFECTS_INTENSITY_ROW
                      ? 'true'
                      : undefined
                  }
                  onClick={() => onEffectFocusChange(WALLET_EFFECTS_INTENSITY_ROW, 0)}
                  className={`rounded-xl border px-3 py-2.5 transition-all ${
                    focusZone === 'content' && effectRow === WALLET_EFFECTS_INTENSITY_ROW
                      ? 'border-cyan-300/75 bg-cyan-500/12'
                      : 'border-white/10 bg-[#081020]'
                  } ${focusRing(
                    focusZone === 'content' && effectRow === WALLET_EFFECTS_INTENSITY_ROW,
                  )}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <Sliders className="h-3.5 w-3.5 text-cyan-300" aria-hidden="true" />
                      FX Intensity
                    </span>
                    <span className="font-mono text-xs font-bold text-cyan-300 tabular-nums">
                      {Math.round(settings.vfx.intensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    aria-label="Visual Effects Intensity"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(settings.vfx.intensity * 100)}
                    onChange={(e) => {
                      onEffectFocusChange(WALLET_EFFECTS_INTENSITY_ROW, 0);
                      onUpdateSettings({
                        vfx: {
                          ...settings.vfx,
                          intensity: Number(e.target.value) / 100,
                        },
                      });
                    }}
                    className="mt-2 w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                {/* Row 1: Particle Style Preset + Live Preview */}
                <div
                  data-testid="wallet-effects-particle-style-row"
                  data-kb-focused={
                    focusZone === 'content' &&
                    effectRow === WALLET_EFFECTS_PARTICLE_STYLE_ROW
                      ? 'true'
                      : undefined
                  }
                  onClick={() =>
                    onEffectFocusChange(WALLET_EFFECTS_PARTICLE_STYLE_ROW, 0)
                  }
                  className={`rounded-xl border px-3 py-2.5 transition-all space-y-2.5 ${
                    focusZone === 'content' &&
                    effectRow === WALLET_EFFECTS_PARTICLE_STYLE_ROW
                      ? 'border-cyan-300/75 bg-cyan-500/12'
                      : 'border-white/10 bg-[#081020]'
                  } ${focusRing(
                    focusZone === 'content' &&
                      effectRow === WALLET_EFFECTS_PARTICLE_STYLE_ROW,
                  )}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-white">
                        Eat Particle Style
                      </div>
                      <div className="font-mono text-[10px] text-cyan-200">
                        {formatParticleStyleLabel(eatStyle)} · {PARTICLE_VARIATIONS.length} Styles
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <WalletDropdown<EatParticleStyleSetting>
                        value={eatStyle}
                        options={particleDropdownOptions}
                        onChange={(nextStyle) => {
                          onEffectFocusChange(WALLET_EFFECTS_PARTICLE_STYLE_ROW, 0);
                          onUpdateSettings({
                            vfx: {
                              ...settings.vfx,
                              eatParticleStyle: nextStyle,
                            },
                          });
                          onSpotlightPreview();
                        }}
                        testId="wallet-particle-dropdown"
                        ariaLabel="Select Eat Particle Style"
                        align="right"
                        className="w-[185px]"
                      />
                      <button
                        type="button"
                        aria-label="Previous Particle Style"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.currentTarget.blur();
                          onEffectFocusChange(WALLET_EFFECTS_PARTICLE_STYLE_ROW, 0);
                          onUpdateSettings({
                            vfx: {
                              ...settings.vfx,
                              eatParticleStyle: cycleParticleStyleSetting(eatStyle, -1),
                            },
                          });
                        }}
                        className="flex h-9 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.15] cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next Particle Style"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.currentTarget.blur();
                          onEffectFocusChange(WALLET_EFFECTS_PARTICLE_STYLE_ROW, 0);
                          onUpdateSettings({
                            vfx: {
                              ...settings.vfx,
                              eatParticleStyle: cycleParticleStyleSetting(eatStyle, 1),
                            },
                          });
                        }}
                        className="flex h-9 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.15] cursor-pointer"
                      >
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <ParticlePreviewCanvas
                    styleSetting={eatStyle}
                    intensity={settings.vfx.intensity}
                    pulseKey={previewPulseKey}
                  />
                </div>

                {/* Rows 2..9: 8 VFX Boolean Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {VFX_ORDER.map((key, idx) => {
                    const row = WALLET_EFFECTS_VFX_START_ROW + idx;
                    const enabled = Boolean(settings.vfx[key]);
                    const isFocused = focusZone === 'content' && effectRow === row;
                    return (
                      <button
                        key={key}
                        type="button"
                        data-testid={`wallet-vfx-toggle-${key}`}
                        data-kb-focused={isFocused ? 'true' : undefined}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onEffectFocusChange(row, 0);
                          onUpdateSettings({
                            vfx: {
                              ...settings.vfx,
                              [key]: !enabled,
                            },
                          });
                        }}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                          isFocused
                            ? 'border-cyan-300/75 bg-cyan-500/14'
                            : 'border-white/10 bg-[#081020] hover:border-white/20'
                        } ${focusRing(isFocused)}`}
                      >
                        <span className="truncate pr-2 text-xs font-semibold text-neutral-100">
                          {VFX_LABELS[key]}
                        </span>
                        <span
                          className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
                            enabled
                              ? 'bg-emerald-500/22 text-emerald-200 border border-emerald-400/50'
                              : 'bg-white/[0.06] text-neutral-400 border border-white/12'
                          }`}
                        >
                          {enabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Right Column: Sound Effects */}
              <section
                aria-label="Sound Effects"
                className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-4"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                    <h3 className="text-xs font-extrabold uppercase tracking-[0.14em] text-white">
                      Sound Effects (SFX)
                    </h3>
                  </div>
                  <span className="font-mono text-[10px] text-neutral-400">
                    Space Test · Enter Select
                  </span>
                </div>

                {/* Row 10 + 11: Master SFX Toggle & Volume */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    data-testid="wallet-sfx-master-toggle"
                    data-kb-focused={
                      focusZone === 'content' &&
                      effectRow === WALLET_EFFECTS_SFX_MASTER_ROW
                        ? 'true'
                        : undefined
                    }
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onEffectFocusChange(WALLET_EFFECTS_SFX_MASTER_ROW, 0);
                      onUpdateSettings({ soundEnabled: !settings.soundEnabled });
                    }}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 cursor-pointer ${
                      focusZone === 'content' &&
                      effectRow === WALLET_EFFECTS_SFX_MASTER_ROW
                        ? 'border-cyan-300/75 bg-cyan-500/14'
                        : 'border-white/10 bg-[#081020]'
                    } ${focusRing(
                      focusZone === 'content' &&
                        effectRow === WALLET_EFFECTS_SFX_MASTER_ROW,
                    )}`}
                  >
                    <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                      {settings.soundEnabled ? (
                        <Volume2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                      ) : (
                        <VolumeX className="h-3.5 w-3.5 text-neutral-400" aria-hidden="true" />
                      )}
                      Master SFX
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
                        settings.soundEnabled
                          ? 'bg-emerald-500/22 text-emerald-200 border border-emerald-400/50'
                          : 'bg-white/[0.06] text-neutral-400 border border-white/12'
                      }`}
                    >
                      {settings.soundEnabled ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <div
                    data-kb-focused={
                      focusZone === 'content' &&
                      effectRow === WALLET_EFFECTS_SFX_VOLUME_ROW
                        ? 'true'
                        : undefined
                    }
                    onClick={() => onEffectFocusChange(WALLET_EFFECTS_SFX_VOLUME_ROW, 0)}
                    className={`rounded-xl border px-3 py-2 transition-all ${
                      focusZone === 'content' &&
                      effectRow === WALLET_EFFECTS_SFX_VOLUME_ROW
                        ? 'border-cyan-300/75 bg-cyan-500/14'
                        : 'border-white/10 bg-[#081020]'
                    } ${focusRing(
                      focusZone === 'content' &&
                        effectRow === WALLET_EFFECTS_SFX_VOLUME_ROW,
                    )}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">SFX Volume</span>
                      <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums">
                        {Math.round(settings.sfxVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      aria-label="Sound Effects Volume"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round(settings.sfxVolume * 100)}
                      onChange={(e) => {
                        onEffectFocusChange(WALLET_EFFECTS_SFX_VOLUME_ROW, 0);
                        onUpdateSettings({ sfxVolume: Number(e.target.value) / 100 });
                      }}
                      className="mt-1.5 w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>
                </div>

                {/* Rows 12..15: Sound Packs */}
                <div>
                  <div className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-neutral-400">
                    Sound Packs ({soundPacksCatalog.length})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {soundPacksCatalog.map((pack, idx) => {
                      const row = WALLET_EFFECTS_PACKS_START_ROW + idx;
                      const isFocused = focusZone === 'content' && effectRow === row;
                      return (
                        <div
                          key={pack.id}
                          data-kb-focused={isFocused ? 'true' : undefined}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 ${
                            pack.equipped
                              ? 'border-lime-400/70 bg-lime-500/14'
                              : isFocused
                                ? 'border-cyan-300/75 bg-cyan-500/12'
                                : 'border-white/10 bg-[#081020]'
                          } ${focusRing(isFocused)}`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onEffectFocusChange(row, 0);
                              onPreviewSoundEffectId(SOUND_PACK_PREVIEW_SFX[pack.id]);
                            }}
                            className="flex min-w-0 flex-1 flex-col text-left cursor-pointer"
                          >
                            <span className="truncate text-xs font-extrabold text-white">
                              {pack.name}
                            </span>
                            <span className="truncate font-mono text-[10px] text-neutral-400">
                              {pack.unlockRequirement}
                            </span>
                          </button>
                          <button
                            type="button"
                            data-testid={`wallet-sound-pack-${pack.id}`}
                            onClick={(e) => {
                              e.currentTarget.blur();
                              onEffectFocusChange(row, 1);
                              onSelectOrPurchaseCosmetic('sound-packs', pack.id);
                            }}
                            className={`shrink-0 rounded-lg border px-2 py-1 font-mono text-[10px] font-extrabold uppercase cursor-pointer ${
                              pack.equipped
                                ? 'border-lime-400/60 bg-lime-500/20 text-lime-200'
                                : pack.unlocked
                                  ? 'border-cyan-400/50 bg-cyan-600 text-white hover:bg-cyan-500'
                                  : 'border-amber-300/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/35'
                            }`}
                          >
                            {pack.equipped
                              ? 'Active'
                              : pack.unlocked
                                ? 'Use'
                                : `${pack.price}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Rows 16..21: Per-Event SFX Controls */}
                <div>
                  <div className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-neutral-400">
                    Event Sound Triggers
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {SFX_ORDER.map((key, idx) => {
                      const row = WALLET_EFFECTS_EVENT_START_ROW + idx;
                      const enabled = settings.sfxToggles[key];
                      const isRowFocused = focusZone === 'content' && effectRow === row;
                      return (
                        <div
                          key={key}
                          data-kb-focused={isRowFocused ? 'true' : undefined}
                          className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-1.5 ${
                            isRowFocused
                              ? 'border-cyan-300/75 bg-cyan-500/12'
                              : 'border-white/10 bg-[#081020]'
                          }`}
                        >
                          <span className="truncate text-xs font-semibold text-neutral-100">
                            {SFX_LABELS[key]}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                onEffectFocusChange(row, 0);
                                onPreviewSfxEvent(key);
                              }}
                              className={`rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200 hover:bg-white/[0.14] cursor-pointer ${focusRing(
                                isRowFocused && effectCol === 0,
                              )}`}
                            >
                              Test
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                onEffectFocusChange(row, 1);
                                onUpdateSettings({
                                  sfxToggles: {
                                    ...settings.sfxToggles,
                                    [key]: !enabled,
                                  },
                                });
                              }}
                              className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase cursor-pointer ${
                                enabled
                                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                                  : 'border-white/12 bg-white/[0.06] text-neutral-400'
                              } ${focusRing(isRowFocused && effectCol === 1)}`}
                            >
                              {enabled ? 'ON' : 'OFF'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Rows 22..41: 20 Sound Effects Library */}
                <div>
                  <div className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-neutral-400">
                    Sound Effects Library ({SOUND_EFFECTS.length})
                  </div>
                  <div className="space-y-1.5">
                    {SOUND_EFFECTS.map((fx, idx) => {
                      const row = WALLET_EFFECTS_LIBRARY_START_ROW + idx;
                      const selected = settings.selectedSoundEffectId === fx.id;
                      const isRowFocused = focusZone === 'content' && effectRow === row;
                      return (
                        <div
                          key={fx.id}
                          data-kb-focused={isRowFocused ? 'true' : undefined}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${
                            selected
                              ? 'border-lime-400/65 bg-lime-500/12'
                              : isRowFocused
                                ? 'border-cyan-300/75 bg-cyan-500/12'
                                : 'border-white/10 bg-[#081020]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-bold text-white">
                                {fx.name}
                              </span>
                              <span className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[9px] uppercase text-neutral-300">
                                {fx.textureTag}
                              </span>
                            </div>
                            <p className="truncate text-[10px] text-neutral-400">
                              {fx.description}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                onEffectFocusChange(row, 0);
                                onPreviewSoundEffectId(fx.id);
                              }}
                              className={`rounded border border-cyan-400/35 bg-cyan-500/14 px-2 py-1 font-mono text-[10px] font-bold uppercase text-cyan-200 hover:bg-cyan-500/25 cursor-pointer ${focusRing(
                                isRowFocused && effectCol === 0,
                              )}`}
                            >
                              Play
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                onEffectFocusChange(row, 1);
                                onUpdateSettings({ selectedSoundEffectId: fx.id });
                                onPreviewSoundEffectId(fx.id);
                              }}
                              className={`rounded border px-2 py-1 font-mono text-[10px] font-extrabold uppercase cursor-pointer ${
                                selected
                                  ? 'border-lime-400/60 bg-lime-500/20 text-lime-200'
                                  : 'border-white/15 bg-white/[0.08] text-white hover:bg-white/[0.16]'
                              } ${focusRing(isRowFocused && effectCol === 1)}`}
                            >
                              {selected ? 'Active' : 'Select'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>

            <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#070d1b] px-4 sm:px-6 py-2.5">
              <p className="font-mono text-[10px] text-neutral-400">
                W/S or ↑/↓ Row · A/D or ←/→ Adjust / Switch · Space Test FX · Enter Select · Esc Exit
              </p>
              <button
                type="button"
                data-kb-focused={focusZone === 'footer' ? 'true' : undefined}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onBack();
                }}
                className={`rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-neutral-100 hover:bg-white/[0.12] cursor-pointer ${focusRing(
                  focusZone === 'footer',
                )}`}
              >
                Back to Menu
              </button>
            </footer>
          </div>
        )}

        {/* ===================== TAB 4: MUSICS ===================== */}
        {activeSection === 'musics' && (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Top Music Controls */}
            <div className="shrink-0 grid grid-cols-1 md:grid-cols-[auto_1fr_1fr] items-center gap-3 border-b border-white/10 bg-[#081020] px-4 sm:px-6 py-3">
              {/* Row 0: Master Music On/Off */}
              <button
                type="button"
                data-testid="wallet-music-master-toggle"
                data-kb-focused={
                  focusZone === 'content' && musicRow === WALLET_MUSIC_MASTER_ROW
                    ? 'true'
                    : undefined
                }
                onClick={(e) => {
                  e.currentTarget.blur();
                  onMusicFocusChange(WALLET_MUSIC_MASTER_ROW, 0);
                  onUpdateSettings({ musicEnabled: !settings.musicEnabled });
                }}
                className={`flex h-10 items-center justify-between gap-3 rounded-xl border px-3.5 cursor-pointer ${
                  focusZone === 'content' && musicRow === WALLET_MUSIC_MASTER_ROW
                    ? 'border-cyan-300/75 bg-cyan-500/14'
                    : 'border-white/12 bg-white/[0.03]'
                } ${focusRing(
                  focusZone === 'content' && musicRow === WALLET_MUSIC_MASTER_ROW,
                )}`}
              >
                <span className="flex items-center gap-2 text-xs font-bold text-white">
                  <Music className="h-4 w-4 text-purple-300" aria-hidden="true" />
                  Music Audio
                </span>
                <span
                  className={`rounded px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
                    settings.musicEnabled
                      ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                      : 'border border-white/15 bg-white/[0.06] text-neutral-400'
                  }`}
                >
                  {settings.musicEnabled ? 'ON' : 'OFF'}
                </span>
              </button>

              {/* Row 1: Music Volume Slider */}
              <div
                data-kb-focused={
                  focusZone === 'content' && musicRow === WALLET_MUSIC_VOLUME_ROW
                    ? 'true'
                    : undefined
                }
                onClick={() => onMusicFocusChange(WALLET_MUSIC_VOLUME_ROW, 0)}
                className={`rounded-xl border px-3.5 py-2 ${
                  focusZone === 'content' && musicRow === WALLET_MUSIC_VOLUME_ROW
                    ? 'border-cyan-300/75 bg-cyan-500/14'
                    : 'border-white/12 bg-white/[0.03]'
                } ${focusRing(
                  focusZone === 'content' && musicRow === WALLET_MUSIC_VOLUME_ROW,
                )}`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-white">Music Volume</span>
                  <span className="font-mono text-purple-300 tabular-nums">
                    {Math.round(settings.musicVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Music Volume"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(settings.musicVolume * 100)}
                  onChange={(e) => {
                    onMusicFocusChange(WALLET_MUSIC_VOLUME_ROW, 0);
                    onUpdateSettings({ musicVolume: Number(e.target.value) / 100 });
                  }}
                  className="mt-1 w-full accent-purple-400 cursor-pointer"
                />
              </div>

              {/* Now Playing Indicator */}
              <div className="flex h-10 items-center justify-between gap-2 rounded-xl border border-purple-400/25 bg-purple-500/10 px-3.5">
                <div className="min-w-0">
                  <div className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-purple-300">
                    {activePreviewTrack ? 'Now Previewing' : 'Equipped Track'}
                  </div>
                  <div className="truncate text-xs font-extrabold text-white">
                    {activePreviewTrack
                      ? activePreviewTrack.name
                      : musicCatalog.find((t) => t.equipped)?.name ?? 'None'}
                  </div>
                </div>
                {activePreviewTrack ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleTrackPreview(activePreviewTrack.id);
                    }}
                    className="flex h-7 items-center gap-1 rounded-lg border border-purple-300/60 bg-purple-500/30 px-2.5 font-mono text-[10px] font-bold uppercase text-white hover:bg-purple-500/45 cursor-pointer"
                  >
                    <Pause className="h-3 w-3" aria-hidden="true" />
                    <span>Pause</span>
                  </button>
                ) : (
                  <span className="font-mono text-[10px] text-neutral-400">
                    {musicCatalog.length} Tracks
                  </span>
                )}
              </div>
            </div>

            {/* Music Track List */}
            <div
              ref={scrollContainerRef}
              className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6 py-4"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {musicCatalog.map((entry, idx) => {
                  const row = WALLET_MUSIC_TRACKS_START_ROW + idx;
                  const isRowFocused = focusZone === 'content' && musicRow === row;
                  const isPreviewing = previewingTrackId === entry.id;
                  return (
                    <div
                      key={entry.id}
                      data-testid={`wallet-music-card-${entry.id}`}
                      data-kb-focused={isRowFocused ? 'true' : undefined}
                      onClick={() => {
                        onMusicFocusChange(row, musicCol);
                      }}
                      className={`flex items-center justify-between gap-2.5 rounded-xl border p-3 transition-all ${
                        entry.equipped
                          ? 'border-lime-400/75 bg-gradient-to-r from-lime-500/15 via-[#0b1526] to-[#081020]'
                          : isPreviewing
                            ? 'border-purple-400/75 bg-purple-500/14'
                            : isRowFocused
                              ? 'border-cyan-300/75 bg-cyan-500/12'
                              : 'border-white/10 bg-white/[0.025] hover:border-white/25'
                      } ${isRowFocused && focusZone === 'content' ? 'shadow-[0_0_16px_rgba(34,211,238,0.16)]' : ''}`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-extrabold text-white">
                            {entry.name}
                          </span>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${rarityBadgeClass(
                              entry.rarityLabel,
                            )}`}
                          >
                            {entry.rarityLabel}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] text-neutral-400">
                          <span>{entry.subtitle}</span>
                          <span>·</span>
                          <span
                            className={
                              entry.equipped
                                ? 'text-lime-300 font-bold'
                                : entry.unlocked
                                  ? 'text-emerald-300'
                                  : 'text-amber-300 font-bold'
                            }
                          >
                            {entry.unlockRequirement}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          data-testid={`wallet-music-preview-${entry.id}`}
                          aria-label={isPreviewing ? `Pause ${entry.name}` : `Play ${entry.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            e.currentTarget.blur();
                            onMusicFocusChange(row, 0);
                            onToggleTrackPreview(entry.id);
                          }}
                          className={`flex h-8 items-center gap-1 rounded-lg border px-2.5 font-mono text-[10px] font-bold uppercase cursor-pointer ${
                            isPreviewing
                              ? 'border-purple-300 bg-purple-500 text-white'
                              : 'border-white/15 bg-white/[0.06] text-purple-200 hover:bg-white/[0.14]'
                          } ${focusRing(isRowFocused && musicCol === 0)}`}
                        >
                          {isPreviewing ? (
                            <>
                              <Pause className="h-3 w-3" aria-hidden="true" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-3 w-3" aria-hidden="true" />
                              <span>Play</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid={`wallet-music-select-${entry.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            e.currentTarget.blur();
                            onMusicFocusChange(row, 1);
                            onSelectOrPurchaseCosmetic('music', entry.id);
                          }}
                          className={`flex h-8 items-center gap-1 rounded-lg border px-2.5 font-mono text-[10px] font-extrabold uppercase cursor-pointer ${
                            entry.equipped
                              ? 'border-lime-400/65 bg-lime-500/20 text-lime-200'
                              : entry.unlocked
                                ? 'border-cyan-400/55 bg-cyan-600 text-white hover:bg-cyan-500'
                                : 'border-amber-300/60 bg-amber-500/22 text-amber-100 hover:bg-amber-500/35'
                          } ${focusRing(isRowFocused && musicCol === 1)}`}
                        >
                          {entry.equipped ? (
                            <>
                              <Check className="h-3 w-3" aria-hidden="true" />
                              <span>Equipped</span>
                            </>
                          ) : entry.unlocked ? (
                            <span>Select</span>
                          ) : (
                            <>
                              <SnakeCoinIcon className="h-3 w-3" />
                              <span>{entry.price.toLocaleString()}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#070d1b] px-4 sm:px-6 py-2.5">
              <p className="font-mono text-[10px] text-neutral-400">
                Track {currentTrackIndex + 1}/{musicCatalog.length} · ↑/↓ Track · Space Play/Pause · Enter Select · Esc Exit
              </p>
              <button
                type="button"
                data-kb-focused={focusZone === 'footer' ? 'true' : undefined}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onBack();
                }}
                className={`rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-neutral-100 hover:bg-white/[0.12] cursor-pointer ${focusRing(
                  focusZone === 'footer',
                )}`}
              >
                Back to Menu
              </button>
            </footer>
          </div>
        )}

        {/* ===================== TAB 5: MONEY (CARD-BASED CREATIVE WALLET) ===================== */}
        {activeSection === 'money' && (() => {
          const deckCards = [
            {
              id: 'balance',
              label: 'Available Coins',
              value: moneyStats.currency.coinsAvailable.toLocaleString(),
              valueColor: 'text-amber-300',
              accentBorder: 'border-amber-400/40',
              accentBg: 'from-[#171619] via-[#0B1222] to-[#080D18]',
              statTestId: 'money-stat-coins-available',
              badge: 'Active Wallet',
              icon: <Coins className="h-5 w-5 text-amber-300" aria-hidden="true" />,
            },
            {
              id: 'earned',
              label: 'Total Coins Earned',
              value: `+${moneyStats.currency.totalCoinsEarned.toLocaleString()}`,
              valueColor: 'text-emerald-300',
              accentBorder: 'border-emerald-400/40',
              accentBg: 'from-[#0D1A1C] via-[#0B1222] to-[#080D18]',
              statTestId: 'money-stat-coins-earned',
              badge: 'Lifetime Gain',
              icon: <TrendingUp className="h-5 w-5 text-emerald-300" aria-hidden="true" />,
            },
            {
              id: 'spent',
              label: 'Total Coins Spent',
              value: moneyStats.currency.totalCoinsSpent.toLocaleString(),
              valueColor: 'text-rose-300',
              accentBorder: 'border-rose-400/40',
              accentBg: 'from-[#191019] via-[#0B1222] to-[#080D18]',
              statTestId: 'money-stat-coins-spent',
              badge: 'Shop Purchases',
              icon: <Wallet className="h-5 w-5 text-rose-300" aria-hidden="true" />,
            },
          ] as const;

          const activeDeckIdx = ((deckCardIdx % deckCards.length) + deckCards.length) % deckCards.length;
          const stepDeck = (delta: -1 | 1) => {
            setDeckCardIdx((prev) => (prev + delta + deckCards.length) % deckCards.length);
          };

          const ledgerEntries = [
            ...saveData.rewardTransactions.map((tx) => ({
              id: tx.id,
              title: tx.label,
              meta: `${tx.dateKey} · ${tx.source.replace(/_/g, ' ')}`,
              amount: tx.amount,
              positive: true,
              timestamp: tx.timestamp,
            })),
            ...saveData.purchaseHistory.map((p, idx) => {
              const catalogItem = getShopItem(p.category, p.itemId);
              const ts = Number.isFinite(p.timestamp) ? p.timestamp : 0;
              return {
                id: `pur-${p.itemId}-${ts}-${idx}`,
                title: `Purchased ${catalogItem?.name ?? p.itemId}`,
                meta: `${new Date(ts).toISOString().slice(0, 10)} · ${p.category}`,
                amount: p.price,
                positive: false,
                timestamp: ts,
              };
            }),
          ]
            .sort((a, b) => b.timestamp - a.timestamp)
            .slice(0, 30);

          return (
            <div className="flex min-h-0 flex-1 flex-col">
              <div
                ref={scrollContainerRef}
                className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6 py-2.5"
              >
                <div className="flex flex-col gap-2.5">
                  {/* Top Split Hero: Highlighted Balance Card + Interactive Stacked Card Deck */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                    {/* Highlighted Your Balance Card */}
                    <section
                      data-testid="wallet-money-currency"
                      data-kb-focused={
                        focusZone === 'content' && moneySection === 0 ? 'true' : undefined
                      }
                      onClick={() => onMoneySectionChange(0)}
                      className={`lg:col-span-7 flex flex-col justify-center rounded-2xl border p-4 transition-all cursor-pointer ${
                        focusZone === 'content' && moneySection === 0
                          ? 'border-blue-400/75 bg-gradient-to-br from-[#0F172A] via-[#0B1222] to-[#070C17]'
                          : 'border-white/12 bg-gradient-to-br from-[#0B1120] to-[#070B14] hover:border-white/25'
                      } ${focusRing(focusZone === 'content' && moneySection === 0)}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-amber-400/35 bg-amber-500/12">
                            <SnakeCoinIcon className="h-8 w-8" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300">
                              <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Your Balance</span>
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-3xl sm:text-4xl font-black tracking-tight text-white tabular-nums">
                              <span>{moneyStats.currency.coinsAvailable.toLocaleString()}</span>
                              <span className="font-mono text-xs font-bold uppercase tracking-wider text-neutral-400">
                                Coins
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          data-testid="wallet-view-details-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            e.currentTarget.blur();
                            setShowBalanceDetails(true);
                          }}
                          className="flex h-10 items-center gap-1.5 rounded-lg border border-blue-400/55 bg-blue-600 px-4 text-xs font-bold uppercase tracking-[0.12em] text-white transition-colors hover:bg-blue-500 cursor-pointer"
                        >
                          <span>View Details</span>
                          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </section>

                    {/* Right Interactive Swipeable & Stacked Card Deck */}
                    <div
                      data-testid="wallet-card-deck"
                      className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-white/12 bg-[#080D18] p-3.5"
                      onPointerDown={(e) => {
                        deckDragStartXRef.current = e.clientX;
                      }}
                      onPointerUp={(e) => {
                        if (deckDragStartXRef.current === null) return;
                        const dx = e.clientX - deckDragStartXRef.current;
                        deckDragStartXRef.current = null;
                        if (Math.abs(dx) >= 34) {
                          stepDeck(dx < 0 ? 1 : -1);
                        }
                      }}
                    >
                      <div className="relative h-[120px] w-full select-none overflow-hidden">
                        {deckCards.map((card, idx) => {
                          const offset = (idx - activeDeckIdx + deckCards.length) % deckCards.length;
                          const isFront = offset === 0;
                          const isSecond = offset === 1;
                          const transformStyle = isFront
                            ? 'translateX(0px) scale(1)'
                            : isSecond
                              ? 'translateX(38px) scale(0.91)'
                              : 'translateX(68px) scale(0.83)';
                          const zIndexClass = isFront
                            ? 'z-30 opacity-100'
                            : isSecond
                              ? 'z-20 opacity-75'
                              : 'z-10 opacity-45';

                          return (
                            <div
                              key={card.id}
                              data-deck-active={isFront ? 'true' : 'false'}
                              onClick={() => {
                                if (!isFront) setDeckCardIdx(idx);
                              }}
                              style={{ transform: transformStyle }}
                              className={`absolute inset-y-1 left-0 w-[84%] rounded-xl border ${card.accentBorder} bg-gradient-to-br ${card.accentBg} p-3.5 shadow-xl transition-all duration-300 ease-out cursor-pointer ${zIndexClass}`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-black/40">
                                  {card.icon}
                                </span>
                                <span className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-neutral-400">
                                  {card.badge}
                                </span>
                              </div>
                              <div className="mt-3 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-neutral-400">
                                {card.label}
                              </div>
                              <div
                                data-testid={card.statTestId}
                                className={`mt-0.5 text-2xl font-black tabular-nums ${card.valueColor}`}
                              >
                                {card.value}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Navigation Arrows & Dot Indicators */}
                      <div className="mt-2.5 flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          data-testid="wallet-deck-prev"
                          aria-label="Previous wallet card"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            stepDeck(-1);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.05] text-neutral-300 transition-colors hover:bg-white/12 hover:text-white cursor-pointer"
                        >
                          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        </button>

                        <div
                          data-testid="wallet-deck-dots"
                          className="flex items-center gap-1.5"
                          role="tablist"
                          aria-label="Wallet Metric Cards"
                        >
                          {deckCards.map((c, idx) => {
                            const active = idx === activeDeckIdx;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                aria-label={`Show ${c.label}`}
                                onClick={(e) => {
                                  e.currentTarget.blur();
                                  setDeckCardIdx(idx);
                                }}
                                className={`h-2 rounded-full transition-all cursor-pointer ${
                                  active
                                    ? 'w-6 bg-blue-400'
                                    : 'w-2 bg-white/25 hover:bg-white/45'
                                }`}
                              />
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          data-testid="wallet-deck-next"
                          aria-label="Next wallet card"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            stepDeck(1);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.05] text-neutral-300 transition-colors hover:bg-white/12 hover:text-white cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Bottom 2x2 Statistics Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* 1. Mystery Box Statistics */}
                    <section
                      data-testid="wallet-money-mystery-boxes"
                      data-kb-focused={
                        focusZone === 'content' && moneySection === 1 ? 'true' : undefined
                      }
                      onClick={() => onMoneySectionChange(1)}
                      className={`rounded-2xl border p-3.5 transition-all cursor-pointer ${
                        focusZone === 'content' && moneySection === 1
                          ? 'border-blue-400/75 bg-[#0D1528]'
                          : 'border-white/12 bg-white/[0.03] hover:border-white/25'
                      } ${focusRing(focusZone === 'content' && moneySection === 1)}`}
                    >
                      <div className="flex items-center justify-between border-b border-white/10 pb-2">
                        <div className="flex items-center gap-2.5">
                          <WorldCollectibleLogo kind="mystery-box" tier="epic" size={28} />
                          <h3 className="text-xs font-black uppercase tracking-[0.12em] text-white">
                            Mystery Box Statistics
                          </h3>
                        </div>
                        {moneyStats.mysteryBoxes.unopenedPending > 0 && (
                          <span className="rounded border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                            {moneyStats.mysteryBoxes.unopenedPending} Unopened
                          </span>
                        )}
                      </div>
                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="hidden sm:flex shrink-0 items-center justify-center">
                          <WorldCollectibleLogo kind="mystery-box" tier="premium" size={56} />
                        </div>
                        <div className="grid flex-1 grid-cols-2 gap-2">
                          <div className="rounded-xl border border-white/10 bg-[#070e1c] p-2">
                            <div className="font-mono text-[10px] text-neutral-400">
                              Total Opened
                            </div>
                            <div
                              data-testid="money-stat-boxes-total"
                              className="mt-0.5 text-base font-black text-white tabular-nums"
                            >
                              {moneyStats.mysteryBoxes.totalOpened}
                            </div>
                          </div>
                          <div className="rounded-xl border border-sky-400/20 bg-[#070e1c] p-2">
                            <div className="font-mono text-[10px] text-sky-300">
                              Normal Opened
                            </div>
                            <div
                              data-testid="money-stat-boxes-normal"
                              className="mt-0.5 text-base font-black text-sky-200 tabular-nums"
                            >
                              {moneyStats.mysteryBoxes.normalOpened}
                            </div>
                          </div>
                          <div className="rounded-xl border border-purple-400/20 bg-[#070e1c] p-2">
                            <div className="font-mono text-[10px] text-purple-300">
                              Epic Opened
                            </div>
                            <div
                              data-testid="money-stat-boxes-epic"
                              className="mt-0.5 text-base font-black text-purple-200 tabular-nums"
                            >
                              {moneyStats.mysteryBoxes.epicOpened}
                            </div>
                          </div>
                          <div className="rounded-xl border border-amber-400/25 bg-[#070e1c] p-2">
                            <div className="font-mono text-[10px] text-amber-300">
                              Premium Opened
                            </div>
                            <div
                              data-testid="money-stat-boxes-premium"
                              className="mt-0.5 text-base font-black text-amber-200 tabular-nums"
                            >
                              {moneyStats.mysteryBoxes.premiumOpened}
                            </div>
                          </div>
                        </div>
                      </div>
                    </section>

                    {/* 2. Chest Statistics */}
                    <section
                      data-testid="wallet-money-chests"
                      data-kb-focused={
                        focusZone === 'content' && moneySection === 2 ? 'true' : undefined
                      }
                      onClick={() => onMoneySectionChange(2)}
                      className={`rounded-2xl border p-3.5 transition-all cursor-pointer ${
                        focusZone === 'content' && moneySection === 2
                          ? 'border-amber-400/75 bg-[#0D1528]'
                          : 'border-white/12 bg-white/[0.03] hover:border-white/25'
                      } ${focusRing(focusZone === 'content' && moneySection === 2)}`}
                    >
                      <div className="flex items-center justify-between border-b border-white/10 pb-2">
                        <div className="flex items-center gap-2.5">
                          <WorldCollectibleLogo kind="chest" tier="normal" size={28} />
                          <h3 className="text-xs font-black uppercase tracking-[0.12em] text-amber-200">
                            Chest Statistics
                          </h3>
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="hidden sm:flex shrink-0 items-center justify-center">
                          <WorldCollectibleLogo kind="chest" tier="premium" size={56} />
                        </div>
                        <div className="grid flex-1 grid-cols-2 gap-2">
                          <div className="rounded-xl border border-white/10 bg-[#070e1c] p-2">
                            <div className="font-mono text-[10px] text-neutral-400">
                              Total Chests Opened
                            </div>
                            <div
                              data-testid="money-stat-chests-total"
                              className="mt-0.5 text-base font-black text-white tabular-nums"
                            >
                              {moneyStats.chests.totalOpened}
                            </div>
                          </div>
                          <div className="rounded-xl border border-sky-400/20 bg-[#070e1c] p-2">
                            <div className="font-mono text-[10px] text-sky-300">
                              Normal Chests
                            </div>
                            <div
                              data-testid="money-stat-chests-normal"
                              className="mt-0.5 text-base font-black text-sky-200 tabular-nums"
                            >
                              {moneyStats.chests.normalOpened}
                            </div>
                          </div>
                          <div className="rounded-xl border border-purple-400/20 bg-[#070e1c] p-2">
                            <div className="font-mono text-[10px] text-purple-300">
                              Epic Chests
                            </div>
                            <div
                              data-testid="money-stat-chests-epic"
                              className="mt-0.5 text-base font-black text-purple-200 tabular-nums"
                            >
                              {moneyStats.chests.epicOpened}
                            </div>
                          </div>
                          <div className="rounded-xl border border-amber-400/25 bg-[#070e1c] p-2">
                            <div className="font-mono text-[10px] text-amber-300">
                              Premium Chests
                            </div>
                            <div
                              data-testid="money-stat-chests-premium"
                              className="mt-0.5 text-base font-black text-amber-200 tabular-nums"
                            >
                              {moneyStats.chests.premiumOpened}
                            </div>
                          </div>
                        </div>
                      </div>
                    </section>

                    {/* 3. Daily Rewards Statistics */}
                    <section
                      data-testid="wallet-money-daily"
                      data-kb-focused={
                        focusZone === 'content' && moneySection === 3 ? 'true' : undefined
                      }
                      onClick={() => onMoneySectionChange(3)}
                      className={`rounded-2xl border p-3.5 transition-all cursor-pointer ${
                        focusZone === 'content' && moneySection === 3
                          ? 'border-emerald-400/75 bg-[#0D1528]'
                          : 'border-white/12 bg-white/[0.03] hover:border-white/25'
                      } ${focusRing(focusZone === 'content' && moneySection === 3)}`}
                    >
                      <div className="flex items-center justify-between border-b border-white/10 pb-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-400/35 bg-emerald-500/15">
                            <CalendarCheck2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                          </span>
                          <h3 className="text-xs font-black uppercase tracking-[0.12em] text-emerald-200">
                            Daily Rewards Statistics
                          </h3>
                        </div>
                        <Flame className="h-4 w-4 text-orange-300" aria-hidden="true" />
                      </div>
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        <div className="rounded-xl border border-white/10 bg-[#070e1c] p-2">
                          <div className="font-mono text-[10px] text-neutral-400">
                            Daily Rewards Collected
                          </div>
                          <div
                            data-testid="money-stat-daily-collected"
                            className="mt-0.5 text-base font-black text-white tabular-nums"
                          >
                            {moneyStats.dailyRewards.totalCollected}
                          </div>
                        </div>
                        <div className="rounded-xl border border-white/10 bg-[#070e1c] p-2">
                          <div className="font-mono text-[10px] text-neutral-400">
                            Total Daily Claims
                          </div>
                          <div
                            data-testid="money-stat-daily-claims"
                            className="mt-0.5 text-base font-black text-emerald-200 tabular-nums"
                          >
                            {moneyStats.dailyRewards.totalClaims}
                          </div>
                        </div>
                        <div className="rounded-xl border border-orange-400/20 bg-[#070e1c] p-2">
                          <div className="font-mono text-[10px] text-orange-300">
                            Current Login Streak
                          </div>
                          <div
                            data-testid="money-stat-daily-streak"
                            className="mt-0.5 text-base font-black text-orange-200 tabular-nums"
                          >
                            {moneyStats.dailyRewards.currentStreak}{' '}
                            {moneyStats.dailyRewards.currentStreak === 1 ? 'Day' : 'Days'}
                          </div>
                        </div>
                        <div className="rounded-xl border border-amber-400/20 bg-[#070e1c] p-2">
                          <div className="font-mono text-[10px] text-amber-300">
                            Daily Coins Earned
                          </div>
                          <div
                            data-testid="money-stat-daily-coins"
                            className="mt-0.5 text-base font-black text-amber-200 tabular-nums"
                          >
                            +{moneyStats.dailyRewards.totalCoinsEarned.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </section>

                    {/* 4. Spin Rewards Statistics */}
                    <section
                      data-testid="wallet-money-spins"
                      data-kb-focused={
                        focusZone === 'content' && moneySection === 4 ? 'true' : undefined
                      }
                      onClick={() => onMoneySectionChange(4)}
                      className={`rounded-2xl border p-3.5 transition-all cursor-pointer ${
                        focusZone === 'content' && moneySection === 4
                          ? 'border-cyan-400/75 bg-[#0D1528]'
                          : 'border-white/12 bg-white/[0.03] hover:border-white/25'
                      } ${focusRing(focusZone === 'content' && moneySection === 4)}`}
                    >
                      <div className="flex items-center justify-between border-b border-white/10 pb-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/35 bg-cyan-500/15">
                            <Disc3 className="h-4 w-4 text-cyan-300" aria-hidden="true" />
                          </span>
                          <h3 className="text-xs font-black uppercase tracking-[0.12em] text-cyan-200">
                            Spin Rewards Statistics
                          </h3>
                        </div>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2">
                        <div className="rounded-xl border border-white/10 bg-[#070e1c] p-2">
                          <div className="font-mono text-[10px] text-neutral-400">
                            Total Spins
                          </div>
                          <div
                            data-testid="money-stat-spins-completed"
                            className="mt-0.5 text-base font-black text-white tabular-nums"
                          >
                            {moneyStats.spinRewards.totalSpinsCompleted}
                          </div>
                        </div>
                        <div className="rounded-xl border border-cyan-400/20 bg-[#070e1c] p-2">
                          <div className="font-mono text-[10px] text-cyan-300">
                            Rewards Won
                          </div>
                          <div
                            data-testid="money-stat-spins-rewards"
                            className="mt-0.5 text-base font-black text-cyan-200 tabular-nums"
                          >
                            {moneyStats.spinRewards.totalRewardsCollected}
                          </div>
                        </div>
                        <div className="rounded-xl border border-amber-400/20 bg-[#070e1c] p-2">
                          <div className="font-mono text-[10px] text-amber-300">
                            Spin Coins
                          </div>
                          <div
                            data-testid="money-stat-spins-coins"
                            className="mt-0.5 text-base font-black text-amber-200 tabular-nums"
                          >
                            +{moneyStats.spinRewards.totalCoinsEarned.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </section>
                  </div>
                </div>
              </div>

              {/* Interactive Balance Details & Coin Ledger Modal */}
              {showBalanceDetails && (
                <div
                  data-testid="wallet-balance-details-modal"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="wallet-details-heading"
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 px-4 py-6"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) setShowBalanceDetails(false);
                  }}
                >
                  <div className="flex w-full max-w-lg max-h-[85dvh] flex-col rounded-2xl border border-white/15 bg-[#090E1C] p-5 shadow-2xl">
                    <div className="flex items-center justify-between border-b border-white/10 pb-3">
                      <div>
                        <h3
                          id="wallet-details-heading"
                          className="text-base font-extrabold uppercase tracking-[0.14em] text-white"
                        >
                          Wallet Ledger &amp; Breakdown
                        </h3>
                        <p className="mt-0.5 font-mono text-[11px] text-neutral-400">
                          Gameplay Coins Collected: {moneyStats.currency.eligibleGameplayCoins.toLocaleString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label="Close wallet details"
                        onClick={() => setShowBalanceDetails(false)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.05] text-neutral-300 hover:bg-white/12 hover:text-white cursor-pointer"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-3.5 grid grid-cols-3 gap-2.5">
                      <div className="rounded-xl border border-white/10 bg-[#070B14] p-2.5">
                        <div className="font-mono text-[10px] text-neutral-400">Balance</div>
                        <div className="mt-0.5 text-base font-black text-amber-300 tabular-nums">
                          {moneyStats.currency.coinsAvailable.toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-[#070B14] p-2.5">
                        <div className="font-mono text-[10px] text-neutral-400">Earned</div>
                        <div className="mt-0.5 text-base font-black text-emerald-300 tabular-nums">
                          +{moneyStats.currency.totalCoinsEarned.toLocaleString()}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-[#070B14] p-2.5">
                        <div className="font-mono text-[10px] text-neutral-400">Spent</div>
                        <div className="mt-0.5 text-base font-black text-rose-300 tabular-nums">
                          {moneyStats.currency.totalCoinsSpent.toLocaleString()}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
                      Recent Activity ({ledgerEntries.length})
                    </div>
                    <div className="mt-2 flex-1 overflow-y-auto divide-y divide-white/8 rounded-xl border border-white/10 bg-[#060912] px-3">
                      {ledgerEntries.length === 0 ? (
                        <div className="py-6 text-center font-mono text-xs text-neutral-500">
                          No coin transactions recorded yet. Play matches or claim rewards to populate your ledger!
                        </div>
                      ) : (
                        ledgerEntries.map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-center justify-between gap-3 py-2.5 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-white">
                                {entry.title}
                              </div>
                              <div className="mt-0.5 font-mono text-[10px] uppercase text-neutral-500">
                                {entry.meta}
                              </div>
                            </div>
                            <span
                              className={`shrink-0 font-mono text-xs font-extrabold tabular-nums ${
                                entry.positive ? 'text-emerald-300' : 'text-rose-300'
                              }`}
                            >
                              {entry.positive ? '+' : '-'}
                              {entry.amount.toLocaleString()}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#070d1b] px-4 sm:px-6 py-2.5">
                <p className="font-mono text-[10px] text-neutral-400">
                  Real-time persistent statistics · ↑/↓ Section · ←/→ Tabs · Esc Exit
                </p>
                <button
                  type="button"
                  data-kb-focused={focusZone === 'footer' ? 'true' : undefined}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onBack();
                  }}
                  className={`rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-neutral-100 hover:bg-white/[0.12] cursor-pointer ${focusRing(
                    focusZone === 'footer',
                  )}`}
                >
                  Back to Menu
                </button>
              </footer>
            </div>
          );
        })()}
      </div>
    </main>
  );
}
