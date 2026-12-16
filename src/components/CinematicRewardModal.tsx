import React, { useEffect, useState } from 'react';
import { CalendarCheck2, Disc3, Sparkles, Trophy, X } from 'lucide-react';
import {
  getCollectibleMeta,
  WorldCollectibleLogo,
  type WorldCollectibleEntityKind,
  type WorldCollectibleTier,
} from './ChestLogos';
import { SnakeCoinIcon } from './CoinBadge';

export type RewardRevealCategory =
  | 'daily'
  | 'mystery-box'
  | 'world-chest'
  | 'spin'
  | 'achievement';

export interface RewardRevealPayload {
  id: string;
  category: RewardRevealCategory;
  title: string;
  rewardLabel: string;
  subtitle?: string;
  quantityLabel?: string;
  rarityLabel: string;
  entityKind?: WorldCollectibleEntityKind;
  tier?: WorldCollectibleTier;
  coinsAwarded?: number;
  isMilestone?: boolean;
  /** Runs animated center chest/box opening before flipping the reward card */
  skipOpeningStage?: boolean;
}

interface CinematicRewardModalProps {
  reward: RewardRevealPayload | null;
  onCollect: () => void;
}

const SPARKLE_OFFSETS = [
  { tx: '-118px', ty: '-88px', delay: '0.02s', size: 12 },
  { tx: '124px', ty: '-82px', delay: '0.06s', size: 14 },
  { tx: '-142px', ty: '18px', delay: '0.1s', size: 10 },
  { tx: '146px', ty: '22px', delay: '0.08s', size: 11 },
  { tx: '-88px', ty: '112px', delay: '0.12s', size: 12 },
  { tx: '92px', ty: '108px', delay: '0.14s', size: 13 },
  { tx: '0px', ty: '-132px', delay: '0.04s', size: 15 },
  { tx: '0px', ty: '128px', delay: '0.16s', size: 11 },
];

export const CinematicRewardModal: React.FC<CinematicRewardModalProps> = ({
  reward,
  onCollect,
}) => {
  const needsOpeningStage = Boolean(
    reward &&
      !reward.skipOpeningStage &&
      (reward.category === 'mystery-box' || reward.category === 'world-chest'),
  );
  const [stage, setStage] = useState<'opening' | 'revealed'>(
    needsOpeningStage ? 'opening' : 'revealed',
  );

  useEffect(() => {
    if (!reward) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!needsOpeningStage || prefersReducedMotion) {
      setStage('revealed');
      return;
    }
    setStage('opening');
    const timer = window.setTimeout(() => {
      setStage('revealed');
    }, 640);
    return () => window.clearTimeout(timer);
  }, [reward, needsOpeningStage]);

  useEffect(() => {
    if (!reward) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        if (stage === 'opening') {
          setStage('revealed');
        } else {
          onCollect();
        }
      }
    };
    window.addEventListener('keydown', handleKey, true);
    return () => window.removeEventListener('keydown', handleKey, true);
  }, [reward, stage, onCollect]);

  if (!reward) return null;

  const entityKind: WorldCollectibleEntityKind =
    reward.entityKind ??
    (reward.category === 'world-chest' ? 'chest' : 'mystery-box');
  const tier: WorldCollectibleTier = reward.tier ?? 'normal';
  const collectibleMeta = getCollectibleMeta(entityKind, tier);

  const accentBorder =
    reward.category === 'daily'
      ? reward.isMilestone
        ? 'border-amber-400/55'
        : 'border-emerald-400/45'
      : reward.category === 'spin'
        ? 'border-cyan-400/45'
        : reward.category === 'achievement'
          ? 'border-amber-400/45'
          : tier === 'premium'
            ? 'border-yellow-300/55'
            : tier === 'epic'
              ? 'border-violet-400/50'
              : 'border-sky-400/45';

  const rarityBadgeClass =
    reward.category === 'daily'
      ? reward.isMilestone
        ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
        : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200'
      : reward.category === 'spin'
        ? 'border-cyan-400/35 bg-cyan-500/15 text-cyan-200'
        : reward.category === 'achievement'
          ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
          : collectibleMeta.badgeClass;

  const glowColor =
    reward.category === 'daily'
      ? reward.isMilestone
        ? 'rgba(250, 204, 21, 0.28)'
        : 'rgba(16, 185, 129, 0.25)'
      : reward.category === 'spin'
        ? 'rgba(56, 189, 248, 0.26)'
        : reward.category === 'achievement'
          ? 'rgba(245, 158, 11, 0.26)'
          : collectibleMeta.glow;

  const renderCenterIcon = () => {
    if (
      reward.category === 'mystery-box' ||
      reward.category === 'world-chest'
    ) {
      return (
        <WorldCollectibleLogo
          kind={entityKind}
          tier={tier}
          size={84}
          className="drop-shadow-[0_10px_24px_rgba(0,0,0,0.65)]"
        />
      );
    }
    if (reward.category === 'daily') {
      return (
        <div
          className={`flex h-20 w-20 items-center justify-center rounded-2xl border ${
            reward.isMilestone
              ? 'border-amber-300/45 bg-amber-500/15 text-amber-200'
              : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
          }`}
        >
          <CalendarCheck2 className="h-10 w-10" aria-hidden="true" />
        </div>
      );
    }
    if (reward.category === 'spin') {
      return (
        <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-cyan-400/40 bg-cyan-500/15 text-cyan-200">
          <Disc3 className="h-10 w-10" aria-hidden="true" />
        </div>
      );
    }
    return (
      <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15 text-amber-200">
        <Trophy className="h-10 w-10" aria-hidden="true" />
      </div>
    );
  };

  return (
    <div
      data-testid="cinematic-reward-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cinematic-reward-title"
      className="animate-reward-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/78 px-4 py-6"
      onClick={(e) => {
        if (e.target === e.currentTarget && stage === 'opening') {
          setStage('revealed');
        }
      }}
    >
      {/* Subtle radial glow */}
      <div
        className="animate-reward-radial pointer-events-none absolute h-[340px] w-[340px] rounded-full blur-3xl"
        style={{ background: glowColor }}
        aria-hidden="true"
      />

      {stage === 'opening' ? (
        <button
          type="button"
          data-testid="cinematic-reward-opening-stage"
          onClick={() => setStage('revealed')}
          className="relative flex flex-col items-center gap-4 rounded-2xl border border-white/15 bg-[#090E1A]/95 px-10 py-8 text-center shadow-2xl cursor-pointer"
        >
          <div className="animate-reward-chest-charge">
            <WorldCollectibleLogo kind={entityKind} tier={tier} size={108} />
          </div>
          <div className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-amber-200">
            Opening {collectibleMeta.title}...
          </div>
        </button>
      ) : (
        <div
          data-testid="cinematic-reward-card"
          className={`animate-reward-card-flip relative flex w-full max-w-[380px] flex-col items-center rounded-2xl border ${accentBorder} bg-[#0A0F1C]/98 px-6 pb-6 pt-5 text-center shadow-[0_28px_72px_rgba(0,0,0,0.88)]`}
        >
          {/* Particle sparkles */}
          <div className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden="true">
            {SPARKLE_OFFSETS.map((sp, i) => (
              <span
                key={i}
                className="animate-reward-sparkle absolute left-1/2 top-1/2 rounded-full bg-amber-300"
                style={
                  {
                    width: `${sp.size * 0.45}px`,
                    height: `${sp.size * 0.45}px`,
                    animationDelay: sp.delay,
                    boxShadow: '0 0 10px rgba(250, 204, 21, 0.8)',
                    '--tx': sp.tx,
                    '--ty': sp.ty,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          <button
            type="button"
            aria-label="Close reward popup"
            onClick={onCollect}
            className="absolute right-3.5 top-3.5 flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-neutral-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <span
            data-testid="cinematic-reward-rarity"
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${rarityBadgeClass}`}
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {reward.rarityLabel}
          </span>

          <div className="mt-4 flex items-center justify-center">
            {renderCenterIcon()}
          </div>

          <h2
            id="cinematic-reward-title"
            data-testid="cinematic-reward-title"
            className="mt-4 text-xl font-extrabold uppercase tracking-[0.06em] text-white"
          >
            {reward.title}
          </h2>

          {reward.subtitle && (
            <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.1em] text-neutral-400">
              {reward.subtitle}
            </p>
          )}

          <div className="mt-4 w-full rounded-xl border border-white/12 bg-black/45 px-4 py-3.5">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
              Reward Unlocked
            </div>
            <div
              data-testid="cinematic-reward-label"
              className="mt-1 flex items-center justify-center gap-2 text-lg font-extrabold text-amber-200"
            >
              {typeof reward.coinsAwarded === 'number' &&
                reward.coinsAwarded > 0 && (
                  <SnakeCoinIcon className="h-5 w-5 shrink-0" />
                )}
              <span>{reward.rewardLabel}</span>
            </div>
            {reward.quantityLabel && (
              <div
                data-testid="cinematic-reward-quantity"
                className="mt-1 font-mono text-xs font-semibold text-emerald-300"
              >
                {reward.quantityLabel}
              </div>
            )}
          </div>

          <button
            type="button"
            autoFocus
            data-testid="cinematic-reward-collect"
            onClick={onCollect}
            className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-blue-400/60 bg-blue-600 px-5 text-xs font-bold uppercase tracking-[0.14em] text-white transition-colors hover:bg-blue-500 cursor-pointer"
          >
            <span>Collect Reward</span>
          </button>

          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-neutral-500">
            Enter / Space to Collect · Esc to Close
          </p>
        </div>
      )}
    </div>
  );
};
