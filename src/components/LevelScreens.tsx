import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Gift,
  Lock,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { BACKGROUND_THEMES, getBackgroundById } from '../game/backgrounds';
import type { MysteryBoxOpenResult } from '../game/economy';
import {
  CAMPAIGN_MAP_SVG_WIDTH,
  CAMPAIGN_MAP_TOTAL_HEIGHT,
  getCampaignColorTier,
  getCampaignNodeCoord,
  getDynamicLevelRewardCoins,
  getLevelName,
  getLevelObjective,
  getLevelWinConditionLabel,
  isMysteryBoxMilestoneLevel,
  levelSpeedToPresets,
  TOTAL_LEVELS,
} from '../game/levels';
import { getMusicTrackById, MUSIC_TRACKS } from '../game/musicTracks';
import { getSkinById, SNAKE_SKINS } from '../game/skins';
import type {
  BotDifficulty,
  LevelConfig,
  LevelGameSpeed,
  MysteryBoxRewardResult,
  PlayerSaveDataV2,
  RunSummary,
} from '../game/types';
import { CoinBadge, SnakeCoinIcon } from './CoinBadge';
import { BackgroundPreviewCanvas, SkinPreviewCanvas } from './CustomizationHub';

// ---------- 1. Continuous 100-Level Campaign Map ----------

interface LevelSelectScreenProps {
  saveData: PlayerSaveDataV2;
  focusIndex: number; // 0..99 = Levels 1..100, 100 = Back
  lockedMessage?: string | null;
  isFullscreen: boolean;
  onFocusIndexChange: (idx: number) => void;
  onSelectLevel: (levelNumber: number) => void;
  onLockedLevelClick?: (levelNumber: number) => void;
  onBack: () => void;
}

const ALL_CAMPAIGN_LEVELS = Array.from(
  { length: TOTAL_LEVELS },
  (_, i) => i + 1,
);

export function LevelSelectScreen({
  saveData,
  focusIndex,
  lockedMessage = null,
  isFullscreen,
  onFocusIndexChange,
  onSelectLevel,
  onLockedLevelClick,
  onBack,
}: LevelSelectScreenProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const didMountRef = useRef(false);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const target = container.querySelector('[data-kb-focused="true"]');
    if (!didMountRef.current) {
      didMountRef.current = true;
      if (target instanceof HTMLElement) {
        target.scrollIntoView({
          block: 'center',
          inline: 'center',
          behavior: 'instant' as ScrollBehavior,
        });
      }
      return;
    }
    if (target instanceof HTMLElement) {
      target.scrollIntoView({
        block: 'center',
        inline: 'center',
        behavior: 'smooth',
      });
    }
  }, [focusIndex]);

  const coords = ALL_CAMPAIGN_LEVELS.map((lvl) => getCampaignNodeCoord(lvl));

  return (
    <main className="fixed inset-0 z-10 flex items-center justify-center px-3 sm:px-6 py-4 pointer-events-none">
      <div
        data-testid="level-select-screen"
        className="pointer-events-auto flex w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-cyan-300/20 bg-gradient-to-b from-[#0b1523]/96 via-[#08101c]/96 to-[#050811]/98 shadow-2xl max-h-[94dvh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="levels-heading"
      >
        {/* Top Bar: Back button, Campaign Map title, Coin wallet */}
        <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0b1728]/85 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="levels-back-button"
              onMouseEnter={() => {
                if (!isFullscreen) onFocusIndexChange(TOTAL_LEVELS);
              }}
              onClick={(e) => {
                e.currentTarget.blur();
                onBack();
              }}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold uppercase tracking-[0.12em] text-white transition-all cursor-pointer ${
                focusIndex === TOTAL_LEVELS
                  ? 'border-cyan-300 bg-cyan-500/25 ring-2 ring-cyan-300'
                  : 'border-cyan-400/35 bg-[#102238] hover:border-cyan-300/70 hover:bg-[#16304d]'
              }`}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>

            <div>
              <h2
                id="levels-heading"
                className="text-lg sm:text-xl font-extrabold tracking-[0.14em] uppercase text-white"
              >
                Campaign Map
              </h2>
              <p className="text-[11px] text-slate-300/80">
                {TOTAL_LEVELS} Sequential Levels · Rewards scale with challenge
              </p>
            </div>
          </div>

          <CoinBadge
            balance={saveData.walletBalance}
            size="lg"
            testId="levels-wallet-balance"
            className="border-white/20 bg-[#070d18]/90"
          />
        </header>

        {/* Locked Level Feedback Banner */}
        {lockedMessage && (
          <div
            data-testid="campaign-locked-message"
            role="status"
            className="shrink-0 flex items-center justify-center gap-2 border-b border-rose-400/35 bg-rose-950/85 px-4 py-2 text-xs font-bold text-rose-100"
          >
            <Lock className="h-3.5 w-3.5 text-rose-300 shrink-0" aria-hidden="true" />
            <span>{lockedMessage}</span>
          </div>
        )}

        {/* Single Continuous Scrollable Campaign Map (5 columns x 20 zigzag rows = 100 levels) */}
        <div
          ref={scrollContainerRef}
          data-testid="campaign-map-scroll"
          onKeyDown={(e) => {
            if (
              e.code === 'ArrowUp' ||
              e.code === 'ArrowDown' ||
              e.code === 'ArrowLeft' ||
              e.code === 'ArrowRight' ||
              e.code === 'PageUp' ||
              e.code === 'PageDown'
            ) {
              e.preventDefault();
            }
          }}
          className="flex-1 min-h-0 overflow-auto bg-gradient-to-b from-[#081221] via-[#060d18] to-[#040811] px-3 sm:px-6 py-4"
        >
          <div
            data-testid="campaign-map-canvas"
            className="relative mx-auto w-full min-w-[660px]"
            style={{ height: `${CAMPAIGN_MAP_TOTAL_HEIGHT}px` }}
          >
            {/* Dashed Sequential Paths (SVG Layer) */}
            <svg
              viewBox={`0 0 ${CAMPAIGN_MAP_SVG_WIDTH} ${CAMPAIGN_MAP_TOTAL_HEIGHT}`}
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <defs>
                {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((boundaryLvl) => {
                  const fromCoord = coords[boundaryLvl - 1];
                  const toCoord = coords[boundaryLvl];
                  const fromColor = getCampaignColorTier(boundaryLvl);
                  const toColor = getCampaignColorTier(boundaryLvl + 1);
                  const y1 = fromCoord.yPx + 72;
                  const y2 = toCoord.yPx - 34;
                  return (
                    <linearGradient
                      key={`grad-${boundaryLvl}`}
                      id={`campaign-grad-${boundaryLvl}`}
                      gradientUnits="userSpaceOnUse"
                      x1={fromCoord.xSvg}
                      y1={y1}
                      x2={toCoord.xSvg}
                      y2={y2}
                    >
                      <stop offset="0%" stopColor={fromColor.strokeHex} />
                      <stop offset="100%" stopColor={toColor.strokeHex} />
                    </linearGradient>
                  );
                })}
              </defs>

              {coords.slice(0, -1).map((fromCoord, idx) => {
                const toCoord = coords[idx + 1];
                const fromTier = getCampaignColorTier(fromCoord.level);
                const toTier = getCampaignColorTier(toCoord.level);
                const sameRow = fromCoord.row === toCoord.row;

                if (sameRow) {
                  const y = fromCoord.yPx + 4;
                  const midX = (fromCoord.xSvg + toCoord.xSvg) / 2;
                  const ctrlY = fromCoord.yPx - 16;
                  const d = `M ${fromCoord.xSvg} ${y} Q ${midX} ${ctrlY} ${toCoord.xSvg} ${y}`;
                  return (
                    <path
                      key={`path-${fromCoord.level}-${toCoord.level}`}
                      data-testid={`campaign-path-${fromCoord.level}-${toCoord.level}`}
                      data-color-tier={fromTier.id}
                      d={d}
                      fill="none"
                      stroke={fromTier.strokeHex}
                      strokeOpacity={0.85}
                      strokeWidth="2.5"
                      strokeDasharray="6 6"
                      strokeLinecap="round"
                    />
                  );
                }

                // Vertical turn connector between rows (levels 5->6, 10->11, ..., 45->46)
                const x = fromCoord.xSvg;
                const y1 = fromCoord.yPx + 72;
                const y2 = toCoord.yPx - 34;
                const isColorTransition = fromTier.id !== toTier.id;
                return (
                  <line
                    key={`path-${fromCoord.level}-${toCoord.level}`}
                    data-testid={`campaign-path-${fromCoord.level}-${toCoord.level}`}
                    data-color-tier={toTier.id}
                    x1={x}
                    y1={y1}
                    x2={x}
                    y2={y2}
                    stroke={
                      isColorTransition
                        ? `url(#campaign-grad-${fromCoord.level})`
                        : fromTier.strokeHex
                    }
                    strokeOpacity={0.85}
                    strokeWidth="2.5"
                    strokeDasharray="6 6"
                    strokeLinecap="round"
                  />
                );
              })}
            </svg>

            {/* 100 Diamond Level Nodes */}
            {coords.map((coord) => {
              const lvl = coord.level;
              const idx = lvl - 1;
              const entry = saveData.levels[lvl];
              const unlocked = Boolean(entry?.unlocked);
              const completed = Boolean(entry?.completed);
              const isFocused = focusIndex === idx;
              const colorTier = getCampaignColorTier(lvl);
              const dynamicCoins = getDynamicLevelRewardCoins(
                lvl,
                entry?.config,
              );
              const paddedLevel = String(lvl).padStart(2, '0');

              const baseGlow = completed
                ? `0 0 18px ${colorTier.glowRgba}`
                : unlocked
                  ? `0 0 24px ${colorTier.glowRgba}, inset 0 0 12px ${colorTier.glowRgba}`
                  : '';
              const focusRingShadow = isFocused
                ? '0 0 0 3px #070f1c, 0 0 0 5px #ffffff'
                : '';
              const diamondBoxShadow =
                [focusRingShadow, baseGlow].filter(Boolean).join(', ') || 'none';

              return (
                <button
                  key={lvl}
                  type="button"
                  data-testid={`level-card-${lvl}`}
                  data-color-tier={colorTier.id}
                  data-unlocked={unlocked ? 'true' : 'false'}
                  data-completed={completed ? 'true' : 'false'}
                  data-kb-focused={isFocused ? 'true' : undefined}
                  onMouseEnter={() => {
                    if (!isFullscreen) onFocusIndexChange(idx);
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onFocusIndexChange(idx);
                    if (unlocked) {
                      onSelectLevel(lvl);
                    } else {
                      onLockedLevelClick?.(lvl);
                    }
                  }}
                  style={{
                    left: `${coord.xPct}%`,
                    top: `${coord.yPx}px`,
                  }}
                  className={`group absolute -translate-x-1/2 -translate-y-[28px] flex flex-col items-center transition-all duration-200 ${
                    unlocked
                      ? 'cursor-pointer hover:scale-105'
                      : 'cursor-not-allowed'
                  } ${isFocused ? 'scale-110 z-20' : 'z-10'}`}
                >
                  {/* Diamond Level Indicator */}
                  <div className="relative flex h-14 w-14 items-center justify-center">
                    <span
                      style={{ boxShadow: diamondBoxShadow }}
                      className={`absolute inset-1.5 rotate-45 rounded-lg border-2 transition-all ${
                        unlocked
                          ? `${colorTier.borderClass} ${colorTier.bgClass}`
                          : `${colorTier.lockedBorderClass} ${colorTier.lockedBgClass}`
                      }`}
                      aria-hidden="true"
                    />
                    {unlocked ? (
                      <span
                        className={`relative z-10 font-mono text-2xl font-black leading-none ${colorTier.textClass}`}
                      >
                        {lvl}
                      </span>
                    ) : (
                      <Lock
                        className={`relative z-10 h-5 w-5 ${colorTier.lockedTextClass}`}
                        aria-hidden="true"
                      />
                    )}
                    {completed && (
                      <span
                        aria-label="Completed"
                        className={`absolute -top-0.5 -right-0.5 z-20 flex h-4 w-4 items-center justify-center rounded-full border border-[#070f1c] ${colorTier.badgeBgClass} text-black shadow`}
                      >
                        <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
                      </span>
                    )}
                  </div>

                  {/* White LEVEL Label Plaque with Color-Group Bottom Trim */}
                  <div
                    className={`relative z-10 -mt-2 flex min-w-[108px] items-center justify-center rounded-md bg-white px-2.5 py-0.5 shadow-md border-b-[3px] ${colorTier.plaqueBottomClass}`}
                  >
                    <span className="whitespace-nowrap font-mono text-[10px] font-black tracking-[0.08em] text-slate-900 uppercase">
                      LEVEL {paddedLevel}
                    </span>
                  </div>

                  {/* Coin Reward Badge + Mystery Box Milestone Indicator (? before clear) */}
                  <div className="mt-1.5 flex items-center gap-1 rounded-full border border-white/10 bg-[#050912]/90 px-2.5 py-0.5 font-mono text-[10px] font-bold tabular-nums shadow">
                    {entry?.rewardClaimed ? (
                      <span className="flex items-center gap-1 text-slate-200">
                        <Check
                          className="h-3 w-3 text-emerald-400"
                          aria-hidden="true"
                        />
                        <span>Best {entry.bestScore}</span>
                      </span>
                    ) : (
                      <>
                        <SnakeCoinIcon className="h-3.5 w-3.5" />
                        <span className="text-amber-300">+{dynamicCoins}</span>
                      </>
                    )}
                    {isMysteryBoxMilestoneLevel(lvl) && (
                      <span
                        data-testid={`level-milestone-badge-${lvl}`}
                        title="Mystery Box Milestone"
                        className={`ml-0.5 inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-black ${
                          (saveData.claimedMysteryMilestones ?? []).includes(lvl)
                            ? 'bg-emerald-500/25 text-emerald-300'
                            : 'bg-amber-400/25 text-amber-200'
                        }`}
                      >
                        <Gift className="h-2.5 w-2.5" aria-hidden="true" />
                        {(saveData.claimedMysteryMilestones ?? []).includes(lvl) ? (
                          <Check className="h-2.5 w-2.5" aria-hidden="true" />
                        ) : (
                          <span>?</span>
                        )}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <footer className="shrink-0 border-t border-white/10 bg-[#08101c]/90 px-4 py-2.5 text-center font-mono text-[11px] tracking-[0.06em] text-slate-400">
          ←/→ or A/D Select Level · Enter Configure · Esc Back
        </footer>
      </div>
    </main>
  );
}

// ---------- 2. Level Configuration Screen ----------

interface LevelConfigScreenProps {
  saveData: PlayerSaveDataV2;
  levelNumber: number;
  focusRow: number; // 0..8
  focusCol: 0 | 1; // Row 7: 0 = Start Level, 1 = Randomize All
  isFullscreen: boolean;
  onFocusChange: (row: number, col?: 0 | 1) => void;
  onUpdateConfig: (patch: Partial<LevelConfig>) => void;
  onRandomizeAll: () => void;
  onStartLevel: () => void;
  onBack: () => void;
}

export function LevelConfigScreen({
  saveData,
  levelNumber,
  focusRow,
  focusCol,
  isFullscreen,
  onFocusChange,
  onUpdateConfig,
  onRandomizeAll,
  onStartLevel,
  onBack,
}: LevelConfigScreenProps) {
  const entry = saveData.levels[levelNumber];
  if (!entry) return null;
  const config = entry.config;
  const rewardCoins = getDynamicLevelRewardCoins(levelNumber, config);

  const ownedSkins = SNAKE_SKINS.filter((s) => saveData.ownedSkins.includes(s.id));
  const ownedBgs = BACKGROUND_THEMES.filter((b) =>
    saveData.ownedBackgrounds.includes(b.id),
  );
  const ownedMusic = MUSIC_TRACKS.filter((m) =>
    saveData.ownedMusic.includes(m.id),
  );

  const currentPlayerSkin = getSkinById(config.playerSkinId);
  const currentBg = getBackgroundById(config.backgroundId);
  const currentTrack = getMusicTrackById(config.musicTrackId);
  const { botSpeed } = levelSpeedToPresets(config.gameSpeed);

  const cycleValue = <T,>(list: readonly T[], current: T, delta: -1 | 1): T => {
    if (list.length === 0) return current;
    const idx = list.indexOf(current);
    const safeIdx = idx >= 0 ? idx : 0;
    return list[(safeIdx + delta + list.length) % list.length];
  };

  const rowBoxClass = (row: number) =>
    focusRow === row
      ? 'border-blue-400 bg-blue-500/12 ring-1 ring-blue-400/70'
      : 'border-white/10 bg-white/[0.03]';

  return (
    <main className="fixed inset-0 z-10 flex items-center justify-center px-3 sm:px-6 py-4 pointer-events-none">
      <div
        data-testid="level-config-screen"
        className="pointer-events-auto flex w-full max-w-3xl flex-col rounded-2xl border border-white/15 bg-[#070A12]/94 px-5 sm:px-7 py-5 shadow-2xl max-h-[94dvh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="level-config-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="level-config-heading"
                className="text-xl font-bold tracking-[0.16em] uppercase text-white"
              >
                Level {levelNumber} · {getLevelName(levelNumber)}
              </h2>
              <span
                data-testid="level-config-reward"
                className="inline-flex items-center gap-1 rounded border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300"
              >
                {entry.rewardClaimed ? (
                  'Reward Claimed'
                ) : (
                  <>
                    <SnakeCoinIcon className="h-3.5 w-3.5" />
                    <span>Reward +{rewardCoins}</span>
                  </>
                )}
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-400">
              {getLevelObjective(levelNumber, config).description} · Best Score:{' '}
              <span className="font-mono text-white">{entry.bestScore}</span> · Speed:{' '}
              <span className="font-mono uppercase text-blue-300">{botSpeed}</span>
            </p>
          </div>

          <CoinBadge
            balance={saveData.walletBalance}
            label="Wallet"
            size="md"
            testId="levelconfig-wallet-balance"
          />
        </div>

        {/* Win Condition Banner */}
        <div
          data-testid="level-win-condition"
          className="mt-3.5 rounded-xl border border-blue-400/30 bg-blue-500/10 px-4 py-2.5 text-xs text-blue-100"
        >
          <span className="font-mono font-bold uppercase tracking-wider text-blue-300 mr-2">
            Win Condition:
          </span>
          <span>{getLevelWinConditionLabel(config.botCount, levelNumber)}</span>
        </div>

        {/* Preview Strip */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="overflow-hidden rounded-xl border border-white/12 bg-black/60">
            <BackgroundPreviewCanvas
              themeId={currentBg.id}
              skin={currentPlayerSkin}
              width={320}
              height={72}
              animate={true}
              className="block h-[66px] w-full object-cover"
            />
          </div>
          <div className="overflow-hidden rounded-xl border border-white/12 bg-[#05070B]">
            <SkinPreviewCanvas
              skin={currentPlayerSkin}
              width={320}
              height={72}
              animate={true}
              className="block h-[66px] w-full object-cover"
            />
          </div>
        </div>

        {/* Config Rows */}
        <div className="mt-3.5 flex flex-col gap-2">
          {/* Row 0: Bot Count */}
          <div
            onMouseEnter={() => {
              if (!isFullscreen) onFocusChange(0);
            }}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 transition-colors ${rowBoxClass(0)}`}
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
              Bot Count
            </span>
            <div className="flex flex-wrap gap-1.5">
              {([1, 2, 3, 4, 5] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  data-testid={`lvlcfg-botcount-${cnt}`}
                  onClick={() => {
                    onFocusChange(0);
                    onUpdateConfig({ botCount: cnt });
                  }}
                  className={`h-8 rounded-lg border px-2.5 font-mono text-xs font-semibold uppercase cursor-pointer ${
                    config.botCount === cnt
                      ? 'border-blue-400 bg-blue-600 text-white'
                      : 'border-white/12 bg-white/[0.04] text-neutral-400 hover:text-white'
                  }`}
                >
                  {cnt} {cnt === 1 ? 'Bot' : 'Bots'}
                </button>
              ))}
            </div>
          </div>

          {/* Row 1: Bot Difficulty */}
          <div
            onMouseEnter={() => {
              if (!isFullscreen) onFocusChange(1);
            }}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 transition-colors ${rowBoxClass(1)}`}
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
              Bot Difficulty
            </span>
            <div className="flex gap-1.5">
              {(['easy', 'normal', 'hard'] as BotDifficulty[]).map((diff) => (
                <button
                  key={diff}
                  type="button"
                  data-testid={`lvlcfg-difficulty-${diff}`}
                  onClick={() => {
                    onFocusChange(1);
                    onUpdateConfig({ botDifficulty: diff });
                  }}
                  className={`h-8 rounded-lg border px-3 font-mono text-xs font-semibold uppercase cursor-pointer ${
                    config.botDifficulty === diff
                      ? 'border-blue-400 bg-blue-600 text-white'
                      : 'border-white/12 bg-white/[0.04] text-neutral-400 hover:text-white'
                  }`}
                >
                  {diff}
                </button>
              ))}
            </div>
          </div>

          {/* Row 2: Game Speed */}
          <div
            onMouseEnter={() => {
              if (!isFullscreen) onFocusChange(2);
            }}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 transition-colors ${rowBoxClass(2)}`}
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
              Game Speed
            </span>
            <div className="flex gap-1.5">
              {(['slow', 'normal', 'fast'] as LevelGameSpeed[]).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  data-testid={`lvlcfg-speed-${spd}`}
                  onClick={() => {
                    onFocusChange(2);
                    onUpdateConfig({ gameSpeed: spd });
                  }}
                  className={`h-8 rounded-lg border px-3 font-mono text-xs font-semibold uppercase cursor-pointer ${
                    config.gameSpeed === spd
                      ? 'border-blue-400 bg-blue-600 text-white'
                      : 'border-white/12 bg-white/[0.04] text-neutral-400 hover:text-white'
                  }`}
                >
                  {spd}
                </button>
              ))}
            </div>
          </div>

          {/* Row 3: Arena Background */}
          <div
            onMouseEnter={() => {
              if (!isFullscreen) onFocusChange(3);
            }}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 transition-colors ${rowBoxClass(3)}`}
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
              Arena Background
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous Background"
                onClick={() => {
                  onFocusChange(3);
                  const next = cycleValue(ownedBgs, currentBg, -1);
                  onUpdateConfig({ backgroundId: next.id });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.05] text-neutral-200 hover:bg-white/15 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span
                data-testid="lvlcfg-bg-label"
                className="min-w-[140px] text-center font-mono text-xs font-semibold text-white truncate"
              >
                {currentBg.name}
              </span>
              <button
                type="button"
                aria-label="Next Background"
                onClick={() => {
                  onFocusChange(3);
                  const next = cycleValue(ownedBgs, currentBg, 1);
                  onUpdateConfig({ backgroundId: next.id });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.05] text-neutral-200 hover:bg-white/15 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Row 4: Background Music */}
          <div
            onMouseEnter={() => {
              if (!isFullscreen) onFocusChange(4);
            }}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 transition-colors ${rowBoxClass(4)}`}
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
              Music Track
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous Music Track"
                onClick={() => {
                  onFocusChange(4);
                  const next = cycleValue(ownedMusic, currentTrack, -1);
                  onUpdateConfig({ musicTrackId: next.id });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.05] text-neutral-200 hover:bg-white/15 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span
                data-testid="lvlcfg-music-label"
                className="min-w-[140px] text-center font-mono text-xs font-semibold text-white truncate"
              >
                {currentTrack.name}
              </span>
              <button
                type="button"
                aria-label="Next Music Track"
                onClick={() => {
                  onFocusChange(4);
                  const next = cycleValue(ownedMusic, currentTrack, 1);
                  onUpdateConfig({ musicTrackId: next.id });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.05] text-neutral-200 hover:bg-white/15 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Row 5: Player Skin */}
          <div
            onMouseEnter={() => {
              if (!isFullscreen) onFocusChange(5);
            }}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 transition-colors ${rowBoxClass(5)}`}
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
              Player Skin
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous Player Skin"
                onClick={() => {
                  onFocusChange(5);
                  const next = cycleValue(ownedSkins, currentPlayerSkin, -1);
                  onUpdateConfig({ playerSkinId: next.id });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.05] text-neutral-200 hover:bg-white/15 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <span
                data-testid="lvlcfg-skin-label"
                className="min-w-[140px] text-center font-mono text-xs font-semibold text-white truncate"
              >
                {currentPlayerSkin.name}
              </span>
              <button
                type="button"
                aria-label="Next Player Skin"
                onClick={() => {
                  onFocusChange(5);
                  const next = cycleValue(ownedSkins, currentPlayerSkin, 1);
                  onUpdateConfig({ playerSkinId: next.id });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.05] text-neutral-200 hover:bg-white/15 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Row 6: Bot Skins */}
          <div
            onMouseEnter={() => {
              if (!isFullscreen) onFocusChange(6);
            }}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 transition-colors ${rowBoxClass(6)}`}
          >
            <span className="text-xs font-semibold uppercase tracking-wider text-neutral-300">
              Bot Skins
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="lvlcfg-botskins-auto"
                onClick={() => {
                  onFocusChange(6);
                  onUpdateConfig({ botSkinMode: 'auto' });
                }}
                className={`h-8 rounded-lg border px-2.5 font-mono text-xs font-semibold uppercase cursor-pointer ${
                  config.botSkinMode === 'auto'
                    ? 'border-blue-400 bg-blue-600 text-white'
                    : 'border-white/12 bg-white/[0.04] text-neutral-400 hover:text-white'
                }`}
              >
                Auto
              </button>
              <button
                type="button"
                data-testid="lvlcfg-botskins-custom"
                onClick={() => {
                  onFocusChange(6);
                  const nextIdx =
                    (SNAKE_SKINS.findIndex((s) => s.id === config.botSkinIds[0]) +
                      3) %
                    SNAKE_SKINS.length;
                  const botIds = [0, 7, 14, 21, 28].map(
                    (offset) =>
                      SNAKE_SKINS[(nextIdx + offset) % SNAKE_SKINS.length]?.id ??
                      'crimson-viper',
                  );
                  onUpdateConfig({
                    botSkinMode: 'custom',
                    botSkinIds: botIds,
                  });
                }}
                className={`h-8 rounded-lg border px-2.5 font-mono text-xs font-semibold uppercase cursor-pointer ${
                  config.botSkinMode === 'custom'
                    ? 'border-blue-400 bg-blue-600 text-white'
                    : 'border-white/12 bg-white/[0.04] text-neutral-400 hover:text-white'
                }`}
              >
                Custom Set
              </button>
            </div>
          </div>
        </div>

        {/* Action Row 7: Start Level / Randomize All */}
        <div className="mt-4 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-testid="start-level-button"
            onMouseEnter={() => {
              if (!isFullscreen) onFocusChange(7, 0);
            }}
            onClick={(e) => {
              e.currentTarget.blur();
              onStartLevel();
            }}
            className={`flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border text-sm font-bold uppercase tracking-[0.12em] text-white transition-colors cursor-pointer ${
              focusRow === 7 && focusCol === 0
                ? 'border-blue-300 bg-blue-500 ring-2 ring-blue-300'
                : 'border-blue-400 bg-blue-600 hover:bg-blue-500'
            }`}
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
            <span>Start Level</span>
          </button>

          <button
            type="button"
            data-testid="randomize-level-button"
            onMouseEnter={() => {
              if (!isFullscreen) onFocusChange(7, 1);
            }}
            onClick={(e) => {
              e.currentTarget.blur();
              onFocusChange(7, 1);
              onRandomizeAll();
            }}
            className={`flex h-11 items-center justify-center gap-2 rounded-lg border px-5 text-xs font-bold uppercase tracking-[0.12em] text-white transition-colors cursor-pointer whitespace-nowrap ${
              focusRow === 7 && focusCol === 1
                ? 'border-blue-400 bg-white/18 ring-2 ring-blue-400'
                : 'border-white/18 bg-white/[0.08] hover:bg-white/16'
            }`}
          >
            <Shuffle className="h-4 w-4 text-blue-300" aria-hidden="true" />
            <span>Randomize All</span>
          </button>
        </div>

        {/* Row 8: Back */}
        <button
          type="button"
          data-testid="levelconfig-back-button"
          onMouseEnter={() => {
            if (!isFullscreen) onFocusChange(8, 0);
          }}
          onClick={(e) => {
            e.currentTarget.blur();
            onBack();
          }}
          className={`mt-2.5 flex h-10 w-full items-center justify-center gap-2 rounded-lg border text-xs font-semibold uppercase tracking-[0.12em] text-neutral-200 transition-colors cursor-pointer ${
            focusRow === 8
              ? 'border-blue-400 bg-white/16 text-white ring-2 ring-blue-400'
              : 'border-white/14 bg-white/[0.05] hover:bg-white/12'
          }`}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Levels</span>
        </button>

        <p className="mt-3 text-center font-mono text-[11px] tracking-[0.06em] text-neutral-500">
          ↑/↓ Rows · ←/→ Change Setting · Enter Start / Activate · Esc Levels
        </p>
      </div>
    </main>
  );
}

// ---------- 3. Level Victory Screen (incl. Mystery Box Popup & Level 100 Finale) ----------

interface LevelVictoryScreenProps {
  runSummary: RunSummary;
  saveData: PlayerSaveDataV2;
  focusIndex: number; // 0 = Next Level (L1..99) or Retry (L100), 1 = Retry / Level Select, 2 = Level Select
  isFullscreen: boolean;
  onFocusIndexChange: (idx: number) => void;
  onNextLevel: () => void;
  onRetryLevel: () => void;
  onLevelSelect: () => void;
  onOpenMysteryBox: (boxId: string) => MysteryBoxOpenResult;
  onStoreMysteryBox: () => void;
}

export function LevelVictoryScreen({
  runSummary,
  saveData,
  focusIndex,
  isFullscreen,
  onFocusIndexChange,
  onNextLevel,
  onRetryLevel,
  onLevelSelect,
  onOpenMysteryBox,
  onStoreMysteryBox,
}: LevelVictoryScreenProps) {
  const breakdown = runSummary.levelRewardResult;
  const levelNum = breakdown?.levelNumber ?? runSummary.levelNumber ?? 1;
  const totalAwarded = breakdown?.totalCoinsAwarded ?? 0;
  const isFinalCampaignComplete =
    Boolean(breakdown?.isCampaignComplete) || levelNum >= TOTAL_LEVELS;

  const unlockedBox = breakdown?.unlockedMysteryBox ?? null;
  const liveBox = unlockedBox
    ? (saveData.mysteryBoxes ?? []).find((b) => b.id === unlockedBox.id) ?? unlockedBox
    : null;

  const [displayCoins, setDisplayCoins] = useState(0);
  const [showMysteryPopup, setShowMysteryPopup] = useState<boolean>(
    Boolean(unlockedBox),
  );
  const [isOpeningChest, setIsOpeningChest] = useState(false);
  const [revealedReward, setRevealedReward] =
    useState<MysteryBoxRewardResult | null>(liveBox?.reward ?? null);

  const chestTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (chestTimerRef.current !== null) {
      window.clearTimeout(chestTimerRef.current);
      chestTimerRef.current = null;
    }
    setShowMysteryPopup(Boolean(unlockedBox));
    setIsOpeningChest(false);
    setRevealedReward(liveBox?.reward ?? null);
  }, [unlockedBox?.id]);

  useEffect(() => {
    return () => {
      if (chestTimerRef.current !== null) {
        window.clearTimeout(chestTimerRef.current);
        chestTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (totalAwarded <= 0) {
      setDisplayCoins(0);
      return;
    }
    let rafId = 0;
    const startMs = performance.now();
    const durationMs = 620;
    const step = (now: number) => {
      const t = Math.min(1, (now - startMs) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayCoins(Math.round(totalAwarded * eased));
      if (t < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [totalAwarded]);

  const completedLevelsCount = Object.values(saveData.levels ?? {}).filter(
    (entry) => entry?.completed,
  ).length;
  const milestoneChestsEarned = (saveData.claimedMysteryMilestones ?? []).length;

  const handleOpenVictoryChest = () => {
    if (!liveBox || isOpeningChest || revealedReward) return;
    if (chestTimerRef.current !== null) {
      window.clearTimeout(chestTimerRef.current);
    }
    setIsOpeningChest(true);
    chestTimerRef.current = window.setTimeout(() => {
      chestTimerRef.current = null;
      const res = onOpenMysteryBox(liveBox.id);
      setIsOpeningChest(false);
      if (res.ok && res.reward) {
        setRevealedReward(res.reward);
      }
    }, 560);
  };

  const handleBackFromChest = () => {
    if (liveBox && !liveBox.opened && !revealedReward) {
      onStoreMysteryBox();
    } else {
      setShowMysteryPopup(false);
    }
  };

  return (
    <main className="fixed inset-0 z-20 flex items-center justify-center bg-black/80 px-4 py-6 overflow-y-auto">
      <div
        data-testid="level-victory-screen"
        data-campaign-complete={isFinalCampaignComplete ? 'true' : 'false'}
        className={`animate-result-card flex w-full ${
          isFinalCampaignComplete ? 'max-w-lg border-amber-300/70 bg-gradient-to-b from-[#17122b] via-[#10141D] to-[#0a0d16]' : 'max-w-md border-amber-400/35 bg-[#10141D]'
        } flex-col rounded-2xl border-2 p-6 shadow-2xl`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="level-victory-heading"
      >
        <div className="flex items-center justify-between gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold uppercase tracking-wider ${
              isFinalCampaignComplete
                ? 'border-amber-300/70 bg-amber-500/20 text-amber-200'
                : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
            }`}
          >
            {isFinalCampaignComplete ? (
              <Crown className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            ) : (
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {isFinalCampaignComplete
                ? `100 / ${TOTAL_LEVELS} Levels Complete`
                : `Level ${levelNum} Complete`}
            </span>
          </span>
          <CoinBadge
            balance={saveData.walletBalance}
            size="sm"
            testId="victory-wallet-balance"
          />
        </div>

        <h2
          id="level-victory-heading"
          className={`mt-4 text-center font-black italic tracking-[0.12em] uppercase ${
            isFinalCampaignComplete
              ? 'text-2xl sm:text-3xl text-amber-200'
              : 'text-3xl text-white'
          }`}
        >
          {isFinalCampaignComplete ? '100 LEVELS COMPLETED' : 'LEVEL VICTORY'}
        </h2>

        {isFinalCampaignComplete && (
          <div
            data-testid="campaign-100-celebration"
            className="mt-3 rounded-xl border border-amber-300/50 bg-gradient-to-r from-amber-500/20 via-purple-600/25 to-amber-500/20 px-4 py-3 text-center"
          >
            <div className="flex items-center justify-center gap-2 font-mono text-xs font-black uppercase tracking-wider text-amber-200">
              <Sparkles className="h-4 w-4 animate-pulse text-amber-300" aria-hidden="true" />
              <span>Grand Campaign Champion</span>
              <Sparkles className="h-4 w-4 animate-pulse text-amber-300" aria-hidden="true" />
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px]">
              <div className="rounded-lg border border-white/10 bg-black/40 py-1.5">
                <div className="text-neutral-400">Levels Cleared</div>
                <div className="font-black text-white">
                  {Math.max(completedLevelsCount, TOTAL_LEVELS)} / {TOTAL_LEVELS}
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-black/40 py-1.5">
                <div className="text-neutral-400">Milestone Chests</div>
                <div className="font-black text-amber-300">
                  {milestoneChestsEarned} / 10
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-white/10 bg-black/45 p-3 text-center">
            <div className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
              Score
            </div>
            <div
              data-testid="victory-score"
              className="mt-1 font-mono text-2xl font-extrabold text-white tabular-nums"
            >
              {runSummary.score}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/45 p-3 text-center">
            <div className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
              Level Best
            </div>
            <div
              data-testid="victory-best"
              className="mt-1 font-mono text-2xl font-extrabold text-blue-400 tabular-nums"
            >
              {runSummary.bestScore}
            </div>
          </div>
        </div>

        {/* Animated Coin Reward Box */}
        <div className="animate-coin-pop mt-4 rounded-xl border border-amber-400/35 bg-amber-500/10 p-4 text-center">
          <div className="flex items-center justify-center gap-2 font-mono text-2xl font-black text-amber-300 tabular-nums">
            <SnakeCoinIcon className="h-6 w-6 shrink-0" />
            <span data-testid="victory-coins-awarded">+{displayCoins} Coins</span>
          </div>

          {breakdown?.alreadyClaimedBefore && totalAwarded === 0 ? (
            <p
              data-testid="victory-replay-note"
              className="mt-1.5 text-xs text-neutral-300"
            >
              Level reward already claimed on a previous clear · No duplicate coins earned
            </p>
          ) : (
            <div className="mt-2 flex flex-col gap-0.5 font-mono text-[11px] text-neutral-300">
              {(breakdown?.levelCoinsAwarded ?? 0) > 0 && (
                <span>
                  Level {levelNum} Clear: +{breakdown!.levelCoinsAwarded} Coins
                </span>
              )}
              {(breakdown?.firstVictoryBonusAwarded ?? 0) > 0 && (
                <span className="text-amber-200 font-semibold">
                  First-Ever Victory Bonus: +{breakdown!.firstVictoryBonusAwarded} Coins
                </span>
              )}
            </div>
          )}
        </div>

        {/* Milestone Mystery Box Popup Card (Levels 10, 20, ..., 100) */}
        {liveBox && showMysteryPopup && (
          <div
            data-testid="milestone-mystery-popup"
            className="mt-4 rounded-xl border-2 border-amber-300/75 bg-gradient-to-br from-amber-500/20 via-purple-900/35 to-[#0b1020] p-4 text-center shadow-lg"
          >
            <div className="flex items-center justify-center gap-2 font-mono text-xs font-black uppercase tracking-[0.14em] text-amber-200">
              <Gift
                className={`h-5 w-5 text-amber-300 ${isOpeningChest ? 'animate-bounce' : ''}`}
                aria-hidden="true"
              />
              <span>Mystery Box Unlocked!</span>
            </div>

            <div className="mt-1.5 flex items-center justify-center gap-2">
              <span
                data-testid="mystery-popup-tier"
                className="rounded border border-amber-300/60 bg-black/50 px-2 py-0.5 font-mono text-[11px] font-black uppercase text-amber-300"
              >
                {liveBox.tier} Chest
              </span>
              <span className="font-mono text-[11px] text-neutral-300">
                Level {liveBox.milestoneLevel} Reward
              </span>
            </div>

            {revealedReward ? (
              <div
                data-testid="mystery-popup-reward"
                className="mt-3 rounded-lg border border-emerald-400/50 bg-emerald-500/18 px-3 py-2 text-xs font-bold text-emerald-200"
              >
                Reward Granted: {revealedReward.label}
              </div>
            ) : (
              <p className="mt-2 text-xs text-neutral-300">
                Open your {liveBox.tier} Mystery Box now or save it for later in Rewards → Mystery Box.
              </p>
            )}

            <div className="mt-3 flex gap-2">
              {!revealedReward && (
                <button
                  type="button"
                  data-testid="mystery-popup-open-btn"
                  disabled={isOpeningChest}
                  onClick={handleOpenVictoryChest}
                  className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-gradient-to-r from-amber-500 to-yellow-400 text-xs font-black uppercase tracking-wider text-black hover:from-amber-400 hover:to-yellow-300 cursor-pointer"
                >
                  <Gift className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isOpeningChest ? 'Opening...' : 'Open Chest'}</span>
                </button>
              )}

              <button
                type="button"
                data-testid="mystery-popup-back-btn"
                onClick={handleBackFromChest}
                className="flex h-9 flex-1 items-center justify-center rounded-lg border border-white/20 bg-white/[0.08] text-xs font-bold uppercase tracking-wider text-white hover:bg-white/16 cursor-pointer"
              >
                <span>{revealedReward ? 'Done' : 'Back'}</span>
              </button>
            </div>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2">
          {!isFinalCampaignComplete && (
            <button
              type="button"
              data-testid="victory-next-level"
              onMouseEnter={() => {
                if (!isFullscreen) onFocusIndexChange(0);
              }}
              onClick={onNextLevel}
              className={`flex h-11 w-full items-center justify-center gap-2 rounded-lg border text-sm font-bold uppercase tracking-[0.12em] text-white cursor-pointer ${
                focusIndex === 0
                  ? 'border-blue-300 bg-blue-500 ring-2 ring-blue-300'
                  : 'border-blue-400 bg-blue-600 hover:bg-blue-500'
              }`}
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>Next Level (Level {levelNum + 1})</span>
            </button>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              data-testid="victory-retry"
              onMouseEnter={() => {
                if (!isFullscreen)
                  onFocusIndexChange(isFinalCampaignComplete ? 0 : 1);
              }}
              onClick={onRetryLevel}
              className={`flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg border text-xs font-bold uppercase tracking-[0.1em] text-white cursor-pointer ${
                focusIndex === (isFinalCampaignComplete ? 0 : 1)
                  ? 'border-blue-400 bg-white/18 ring-2 ring-blue-400'
                  : 'border-white/15 bg-white/[0.06] hover:bg-white/14'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry</span>
            </button>

            <button
              type="button"
              data-testid="victory-level-select"
              onMouseEnter={() => {
                if (!isFullscreen)
                  onFocusIndexChange(isFinalCampaignComplete ? 1 : 2);
              }}
              onClick={onLevelSelect}
              className={`flex h-10 flex-1 items-center justify-center rounded-lg border text-xs font-bold uppercase tracking-[0.1em] text-white cursor-pointer ${
                focusIndex === (isFinalCampaignComplete ? 1 : 2)
                  ? 'border-blue-400 bg-white/18 ring-2 ring-blue-400'
                  : 'border-white/15 bg-white/[0.06] hover:bg-white/14'
              }`}
            >
              <span>Level Select</span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
