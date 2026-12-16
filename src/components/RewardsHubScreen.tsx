import { useEffect, useRef, useState } from 'react';
import {
  Apple,
  ArrowLeft,
  Award,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Crosshair,
  Crown,
  Disc3,
  Flame,
  Gift,
  Lock,
  Medal,
  Ruler,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Timer,
  TrendingUp,
  Trophy,
  Users,
  Zap,
} from 'lucide-react';
import { syncContainerScrollToTarget } from '../game/scrollSync';
import {
  ACHIEVEMENTS_CATALOG,
  checkDailyRewardAvailability,
  checkSpinWheelAvailability,
  getAchievementProgress,
  getRewardsOverview,
  SPIN_WHEEL_SEGMENTS,
  type AchievementIconKey,
  type MysteryBoxOpenResult,
  type SpinWheelAwardResult,
} from '../game/economy';
import type { AchievementId, MysteryBoxItem, PlayerSaveDataV2 } from '../game/types';
import { WorldCollectibleLogo } from './ChestLogos';
import { CoinBadge, SnakeCoinIcon } from './CoinBadge';

export type RewardsSubView = 'hub' | 'daily' | 'achievements' | 'spin' | 'mystery';

function AchievementIcon({
  iconKey,
  unlocked,
}: {
  iconKey: AchievementIconKey;
  unlocked: boolean;
}) {
  const cls = `h-3.5 w-3.5 shrink-0 ${
    unlocked ? 'text-amber-300' : 'text-neutral-500'
  }`;
  switch (iconKey) {
    case 'trophy':
      return <Trophy className={cls} aria-hidden="true" />;
    case 'crosshair':
      return <Crosshair className={cls} aria-hidden="true" />;
    case 'award':
      return <Award className={cls} aria-hidden="true" />;
    case 'swords':
      return <Swords className={cls} aria-hidden="true" />;
    case 'shield':
      return <Shield className={cls} aria-hidden="true" />;
    case 'flame':
      return <Flame className={cls} aria-hidden="true" />;
    case 'sparkles':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'crown':
      return <Crown className={cls} aria-hidden="true" />;
    case 'apple':
      return <Apple className={cls} aria-hidden="true" />;
    case 'ruler':
      return <Ruler className={cls} aria-hidden="true" />;
    case 'timer':
      return <Timer className={cls} aria-hidden="true" />;
    case 'clock':
      return <Clock className={cls} aria-hidden="true" />;
    case 'trending':
      return <TrendingUp className={cls} aria-hidden="true" />;
    case 'skull':
      return <Skull className={cls} aria-hidden="true" />;
    case 'users':
      return <Users className={cls} aria-hidden="true" />;
    case 'medal':
      return <Medal className={cls} aria-hidden="true" />;
    case 'zap':
      return <Zap className={cls} aria-hidden="true" />;
  }
}

function polarPoint(cx: number, cy: number, r: number, clockDeg: number) {
  const rad = ((clockDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function wedgePath(
  cx: number,
  cy: number,
  r: number,
  startClockDeg: number,
  endClockDeg: number,
): string {
  const start = polarPoint(cx, cy, r, startClockDeg);
  const end = polarPoint(cx, cy, r, endClockDeg);
  const largeArc = endClockDeg - startClockDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
}

interface RewardsHubScreenProps {
  saveData: PlayerSaveDataV2;
  subView: RewardsSubView;
  focusRow: number;
  lastClaimToast: string | null;
  spinResult: SpinWheelAwardResult | null;
  isFullscreen: boolean;
  onSubViewChange: (view: RewardsSubView) => void;
  onFocusRowChange: (row: number) => void;
  onClaimDaily: () => void;
  onClaimAchievement: (id: AchievementId) => void;
  onSpinComplete: (segmentId: string) => void;
  onClearSpinResult: () => void;
  onOpenMysteryBox: (boxId: string) => MysteryBoxOpenResult;
  onBack: () => void;
}

export function RewardsHubScreen({
  saveData,
  subView,
  focusRow,
  lastClaimToast,
  spinResult,
  isFullscreen,
  onSubViewChange,
  onFocusRowChange,
  onClaimDaily,
  onClaimAchievement,
  onSpinComplete,
  onClearSpinResult,
  onOpenMysteryBox,
  onBack,
}: RewardsHubScreenProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const spinTimerRef = useRef<number | null>(null);
  const boxTimerRef = useRef<number | null>(null);
  const [wheelRotationDeg, setWheelRotationDeg] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [openingBoxId, setOpeningBoxId] = useState<string | null>(null);
  const [openedChestToast, setOpenedChestToast] = useState<string | null>(null);

  const overview = getRewardsOverview(saveData);
  const dailyStatus = checkDailyRewardAvailability(saveData);
  const spinAvail = checkSpinWheelAvailability(saveData);

  // Clear pending spin or mystery box timers if leaving subviews or unmounting
  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
        spinTimerRef.current = null;
      }
      if (boxTimerRef.current !== null) {
        window.clearTimeout(boxTimerRef.current);
        boxTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (subView !== 'spin' && spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current);
      spinTimerRef.current = null;
      setIsSpinning(false);
    }
    if (subView !== 'mystery') {
      if (boxTimerRef.current !== null) {
        window.clearTimeout(boxTimerRef.current);
        boxTimerRef.current = null;
      }
      setOpeningBoxId(null);
      setOpenedChestToast(null);
    }
  }, [subView]);

  // Responsive vertical scroll sync for keyboard navigation (Achievements & Mystery Boxes)
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    if (focusRow === 0) {
      syncContainerScrollToTarget(container, null, { edge: 'top' });
      return;
    }
    const target = container.querySelector<HTMLElement>('[data-kb-focused="true"]');
    if (target) {
      syncContainerScrollToTarget(container, target, { margin: 14 });
    } else {
      syncContainerScrollToTarget(container, null, { edge: 'top' });
    }
  }, [focusRow, subView]);

  const handleStartSpin = () => {
    if (isSpinning || !spinAvail.canSpinToday) return;
    onClearSpinResult();
    const count = SPIN_WHEEL_SEGMENTS.length;
    const sliceDeg = 360 / count;
    const chosenIdx = Math.floor(Math.random() * count);
    const chosenSegment = SPIN_WHEEL_SEGMENTS[chosenIdx];
    const desiredMod = (360 - (chosenIdx + 0.5) * sliceDeg + 360) % 360;
    const currentMod = ((wheelRotationDeg % 360) + 360) % 360;
    const deltaMod = (desiredMod - currentMod + 360) % 360;
    const nextDeg = wheelRotationDeg + 360 * 5 + deltaMod;

    setIsSpinning(true);
    setWheelRotationDeg(nextDeg);
    spinTimerRef.current = window.setTimeout(() => {
      spinTimerRef.current = null;
      setIsSpinning(false);
      onSpinComplete(chosenSegment.id);
    }, 3900);
  };

  const handleOpenBox = (box: MysteryBoxItem) => {
    if (box.opened || openingBoxId || boxTimerRef.current !== null) return;
    setOpenedChestToast(null);
    const res = onOpenMysteryBox(box.id);
    if (res.ok && res.reward) {
      setOpenedChestToast(
        `${box.tier.toUpperCase()} Mystery Box: Won ${res.reward.label}!`,
      );
      const remainingCount = (saveData.mysteryBoxes ?? []).filter(
        (b) => !b.opened && b.id !== box.id,
      ).length;
      if (focusRow > remainingCount) {
        onFocusRowChange(remainingCount);
      }
    }
  };

  const spinTriggerRef = useRef(handleStartSpin);
  spinTriggerRef.current = handleStartSpin;
  const openBoxRef = useRef(handleOpenBox);
  openBoxRef.current = handleOpenBox;
  const subViewRef = useRef(subView);
  subViewRef.current = subView;
  const mysteryBoxesRef = useRef(saveData.mysteryBoxes);
  mysteryBoxesRef.current = saveData.mysteryBoxes;

  // Expose keyboard trigger hooks for Spin & Mystery Box when Enter pressed from App.tsx
  useEffect(() => {
    const onExternalSpinTrigger = () => {
      spinTriggerRef.current();
    };
    const onExternalBoxTrigger = (ev: Event) => {
      if (subViewRef.current !== 'mystery') return;
      const detail = (ev as CustomEvent<{ boxId?: string }>).detail;
      const boxes = mysteryBoxesRef.current ?? [];
      const targetBox = boxes.find((b) => b.id === detail?.boxId && !b.opened);
      if (targetBox) {
        openBoxRef.current(targetBox);
      }
    };
    window.addEventListener('snake-trigger-spin-wheel', onExternalSpinTrigger);
    window.addEventListener('snake-trigger-open-mystery-box', onExternalBoxTrigger);
    return () => {
      window.removeEventListener('snake-trigger-spin-wheel', onExternalSpinTrigger);
      window.removeEventListener('snake-trigger-open-mystery-box', onExternalBoxTrigger);
    };
  }, []);

  // 1. MAIN REWARDS HUB VIEW: 4 compact icon-based stations
  if (subView === 'hub') {
    const hubBackRow = 4;
    const options = [
      {
        id: 'daily' as const,
        label: 'Daily Rewards',
        subtitle: dailyStatus.availableToday
          ? `Day ${dailyStatus.cycleDayToClaim} ready · +${dailyStatus.rewardAmount} Coins`
          : 'Claimed today · View 7-day cycle',
        badge: dailyStatus.availableToday ? 'Ready' : null,
        badgeTone: 'bg-amber-500 text-black',
        icon: Calendar,
        iconColor: 'text-amber-300',
      },
      {
        id: 'achievements' as const,
        label: 'Achievements',
        subtitle: `${overview.unlockedAchievementsCount} / ${ACHIEVEMENTS_CATALOG.length} Unlocked · ${overview.unclaimedAchievementsCount} Claimable`,
        badge:
          overview.unclaimedAchievementsCount > 0
            ? `${overview.unclaimedAchievementsCount}`
            : null,
        badgeTone: 'bg-emerald-400 text-black',
        icon: Trophy,
        iconColor: 'text-blue-300',
      },
      {
        id: 'spin' as const,
        label: 'Spin the Wheel',
        subtitle: spinAvail.canSpinToday
          ? `${spinAvail.spinsRemainingToday} / ${spinAvail.dailyLimit} Daily Spin Ready`
          : '0 / 1 Remaining · Come back tomorrow',
        badge: spinAvail.canSpinToday ? '1 Free' : null,
        badgeTone: 'bg-fuchsia-400 text-black',
        icon: Disc3,
        iconColor: 'text-fuchsia-300',
      },
      {
        id: 'mystery' as const,
        label: 'Mystery Box',
        subtitle:
          overview.unopenedMysteryBoxesCount > 0
            ? `${overview.unopenedMysteryBoxesCount} unopened box${overview.unopenedMysteryBoxesCount === 1 ? '' : 'es'} ready`
            : `${(saveData.mysteryBoxes ?? []).length} Mystery Boxes Collected`,
        badge:
          overview.unopenedMysteryBoxesCount > 0
            ? `${overview.unopenedMysteryBoxesCount}`
            : null,
        badgeTone: 'bg-amber-400 text-black',
        icon: Gift,
        iconColor: 'text-amber-300',
      },
    ];

    return (
      <main className="fixed inset-0 z-10 flex items-center justify-center px-3 sm:px-6 py-4 pointer-events-none">
        <div
          data-testid="rewards-hub-screen"
          data-subview="hub"
          className="pointer-events-auto flex w-full max-w-lg flex-col rounded-2xl border border-white/15 bg-[#070A12]/92 px-5 sm:px-7 py-6 shadow-2xl"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rewards-heading"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <h2
                id="rewards-heading"
                className="text-xl font-bold tracking-[0.18em] uppercase text-white"
              >
                Rewards
              </h2>
              <p className="mt-1 text-xs text-neutral-400">
                Choose a reward station
              </p>
            </div>
            <CoinBadge
              balance={overview.walletBalance}
              label="Wallet"
              size="md"
              testId="rewards-wallet-balance"
            />
          </div>

          {/* Three Compact Icon Buttons */}
          <nav
            aria-label="Rewards Categories"
            className="mt-5 flex flex-col gap-2.5"
          >
            {options.map((opt, idx) => {
              const Icon = opt.icon;
              const isFocused = focusRow === idx;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`rewards-hub-btn-${opt.id}`}
                  data-kb-focused={isFocused ? 'true' : undefined}
                  onMouseEnter={() => {
                    if (!isFullscreen) onFocusRowChange(idx);
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSubViewChange(opt.id);
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-all duration-150 cursor-pointer ${
                    isFocused
                      ? 'border-blue-400 bg-blue-500/20 text-white ring-2 ring-blue-400/75 translate-y-[-1px]'
                      : 'border-white/12 bg-white/[0.04] text-neutral-200 hover:border-white/25 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border shrink-0 ${
                        isFocused
                          ? 'border-blue-400/70 bg-blue-500/25'
                          : 'border-white/10 bg-white/[0.05]'
                      }`}
                    >
                      <Icon className={`h-5 w-5 ${opt.iconColor}`} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold uppercase tracking-[0.14em] text-white">
                          {opt.label}
                        </span>
                        {opt.badge && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase ${opt.badgeTone}`}
                          >
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-neutral-400 truncate">
                        {opt.subtitle}
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`h-4 w-4 shrink-0 ${
                      isFocused ? 'text-blue-300' : 'text-neutral-500'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </nav>

          {/* Back Button */}
          <button
            type="button"
            data-testid="rewards-back-button"
            data-kb-focused={focusRow === hubBackRow ? 'true' : undefined}
            onMouseEnter={() => {
              if (!isFullscreen) onFocusRowChange(hubBackRow);
            }}
            onClick={(e) => {
              e.currentTarget.blur();
              onBack();
            }}
            className={`mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-xl border text-xs sm:text-sm font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
              focusRow === hubBackRow
                ? 'border-blue-400 bg-white/18 text-white ring-2 ring-blue-400'
                : 'border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/14 hover:text-white'
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back</span>
          </button>

          <p className="mt-3.5 text-center font-mono text-[11px] tracking-[0.08em] text-neutral-500">
            ↑/↓ Navigate · Enter Open · Esc Back
          </p>
        </div>
      </main>
    );
  }

  // 2. DAILY REWARDS SUBVIEW
  if (subView === 'daily') {
    const dailyBackRow = 1;
    return (
      <main className="fixed inset-0 z-10 flex items-center justify-center px-3 sm:px-6 py-4 pointer-events-none">
        <div
          data-testid="rewards-hub-screen"
          data-subview="daily"
          className="pointer-events-auto flex w-full max-w-4xl flex-col rounded-2xl border border-white/15 bg-[#070A12]/92 px-4 sm:px-7 py-5 shadow-2xl max-h-[94dvh]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="daily-rewards-heading"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                data-testid="rewards-subview-back-button"
                data-kb-focused={focusRow === dailyBackRow ? 'true' : undefined}
                onMouseEnter={() => {
                  if (!isFullscreen) onFocusRowChange(dailyBackRow);
                }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSubViewChange('hub');
                }}
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap ${
                  focusRow === dailyBackRow
                    ? 'border-blue-400 bg-white/18 text-white ring-2 ring-blue-400'
                    : 'border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/14 hover:text-white'
                }`}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Rewards</span>
              </button>

              <div>
                <h2
                  id="daily-rewards-heading"
                  className="text-lg sm:text-xl font-bold tracking-[0.16em] uppercase text-white leading-none"
                >
                  Daily Rewards
                </h2>
                <p className="mt-1 text-xs text-neutral-400">
                  Check in each day to advance the 7-day coin streak
                </p>
              </div>
            </div>

            <CoinBadge
              balance={overview.walletBalance}
              label="Wallet"
              size="md"
              testId="rewards-wallet-balance"
            />
          </div>

          {lastClaimToast && (
            <div
              data-testid="rewards-claim-toast"
              className="mt-3.5 animate-coin-pop flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/14 px-4 py-2.5 text-xs font-semibold text-amber-200"
              role="status"
            >
              <SnakeCoinIcon className="h-4 w-4 shrink-0" />
              <span>{lastClaimToast}</span>
            </div>
          )}

          {/* Day Cards with clear visual hierarchy */}
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {dailyStatus.days.map((d) => {
              const isAvail = d.state === 'available';
              const isClaimed = d.state === 'claimed';
              return (
                <div
                  key={d.day}
                  data-testid={`daily-day-${d.day}`}
                  data-day-state={d.state}
                  className={`relative flex flex-col items-center justify-between rounded-xl border px-2.5 py-3.5 text-center transition-all ${
                    isAvail
                      ? 'border-amber-400 bg-gradient-to-b from-amber-500/25 to-amber-900/20 text-white shadow-[0_0_24px_rgba(245,158,11,0.22)] ring-1 ring-amber-400/60 scale-[1.02]'
                      : isClaimed
                        ? 'border-blue-400/35 bg-blue-500/10 text-blue-100'
                        : 'border-white/10 bg-white/[0.025] text-neutral-400'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider opacity-80">
                      Day {d.day}
                    </span>
                    {isAvail ? (
                      <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[9px] font-black uppercase text-black">
                        Today
                      </span>
                    ) : isClaimed ? (
                      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-blue-500 text-white">
                        <Check className="h-2.5 w-2.5" aria-hidden="true" />
                      </span>
                    ) : null}
                  </div>

                  <div className="my-2.5 flex items-center justify-center">
                    <SnakeCoinIcon
                      className={`h-8 w-8 ${
                        isAvail
                          ? 'drop-shadow-[0_0_10px_rgba(250,204,21,0.5)]'
                          : isClaimed
                            ? 'opacity-80'
                            : 'opacity-45 grayscale-[30%]'
                      }`}
                    />
                  </div>

                  <div className="font-mono text-sm font-extrabold tabular-nums">
                    +{d.amount}
                  </div>
                  <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider opacity-85">
                    {isClaimed ? 'Claimed' : isAvail ? 'Available' : 'Upcoming'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Primary Claim Action Row */}
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 rounded-xl border border-white/12 bg-white/[0.03] px-4 py-3.5">
            <div>
              <div
                data-testid="overview-daily-status"
                className="text-sm font-bold text-white"
              >
                {dailyStatus.availableToday
                  ? `Day ${dailyStatus.cycleDayToClaim} Reward Ready: +${dailyStatus.rewardAmount} Coins`
                  : `Day ${dailyStatus.cycleDayToClaim} opens tomorrow`}
              </div>
              <div className="mt-0.5 text-xs text-neutral-400">
                Streak advances sequentially D1 → D7 ({saveData.dailyReward.totalClaims} total claims)
              </div>
            </div>

            <button
              type="button"
              data-testid="claim-daily-reward-button"
              data-kb-focused={focusRow === 0 ? 'true' : undefined}
              disabled={!dailyStatus.availableToday}
              onMouseEnter={() => {
                if (!isFullscreen) onFocusRowChange(0);
              }}
              onClick={(e) => {
                e.currentTarget.blur();
                onClaimDaily();
              }}
              className={`flex h-11 min-w-[175px] items-center justify-center gap-2 rounded-xl border px-5 text-xs font-bold uppercase tracking-[0.14em] transition-all whitespace-nowrap ${
                dailyStatus.availableToday
                  ? `border-amber-300 bg-amber-500 text-black hover:bg-amber-400 cursor-pointer shadow-lg ${
                      focusRow === 0 ? 'ring-2 ring-white' : ''
                    }`
                  : 'border-white/10 bg-white/[0.05] text-neutral-400 cursor-not-allowed'
              }`}
            >
              <SnakeCoinIcon className="h-4 w-4" />
              <span>
                {dailyStatus.availableToday
                  ? `Claim +${dailyStatus.rewardAmount}`
                  : 'Claimed Today'}
              </span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  // 3. ACHIEVEMENTS SUBVIEW (all 60 achievements, no Reward Claim History)
  if (subView === 'achievements') {
    const achBackRow = ACHIEVEMENTS_CATALOG.length;
    return (
      <main className="fixed inset-0 z-10 flex items-center justify-center px-3 sm:px-6 py-4 pointer-events-none">
        <div
          data-testid="rewards-hub-screen"
          data-subview="achievements"
          className="pointer-events-auto flex w-full max-w-4xl flex-col rounded-2xl border border-white/15 bg-[#070A12]/92 px-4 sm:px-7 py-4 sm:py-5 shadow-2xl max-h-[94dvh]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="achievements-heading"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                data-testid="rewards-subview-back-button"
                data-kb-focused={focusRow === achBackRow ? 'true' : undefined}
                onMouseEnter={() => {
                  if (!isFullscreen) onFocusRowChange(achBackRow);
                }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSubViewChange('hub');
                }}
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap ${
                  focusRow === achBackRow
                    ? 'border-blue-400 bg-white/18 text-white ring-2 ring-blue-400'
                    : 'border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/14 hover:text-white'
                }`}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Rewards</span>
              </button>

              <div>
                <h2
                  id="achievements-heading"
                  className="text-lg sm:text-xl font-bold tracking-[0.16em] uppercase text-white leading-none"
                >
                  Achievements
                </h2>
                <p className="mt-1 font-mono text-[11px] text-neutral-400 tabular-nums">
                  {overview.unlockedAchievementsCount} / {ACHIEVEMENTS_CATALOG.length} Unlocked ·{' '}
                  {overview.claimedAchievementsCount} Claimed
                </p>
              </div>
            </div>

            <CoinBadge
              balance={overview.walletBalance}
              label="Wallet"
              size="md"
              testId="rewards-wallet-balance"
            />
          </div>

          {lastClaimToast && (
            <div
              data-testid="rewards-claim-toast"
              className="mt-3 animate-coin-pop flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/14 px-4 py-2.5 text-xs font-semibold text-amber-200"
              role="status"
            >
              <SnakeCoinIcon className="h-4 w-4 shrink-0" />
              <span>{lastClaimToast}</span>
            </div>
          )}

          {/* Achievements Grid (60 achievements, manual vertical scroll + ↑/↓ navigation) */}
          <div
            ref={scrollContainerRef}
            className="mt-4 flex-1 overflow-y-auto pr-1"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pb-1">
              {ACHIEVEMENTS_CATALOG.map((def, idx) => {
                const rec = saveData.achievements[def.id];
                const unlocked = Boolean(rec?.unlocked);
                const claimed = Boolean(rec?.claimed);
                const claimable = unlocked && !claimed;
                const progress = getAchievementProgress(saveData, def.id);
                const pct = Math.max(
                  0,
                  Math.min(100, Math.round((progress.current / progress.target) * 100)),
                );
                const isFocused = focusRow === idx;

                return (
                  <div
                    key={def.id}
                    data-testid={`achievement-card-${def.id}`}
                    data-kb-focused={isFocused ? 'true' : undefined}
                    onMouseEnter={() => {
                      if (!isFullscreen) onFocusRowChange(idx);
                    }}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                      isFocused
                        ? 'border-blue-400 bg-blue-500/16 ring-1 ring-blue-400/70'
                        : claimable
                          ? 'border-amber-400/50 bg-amber-500/10'
                          : unlocked
                            ? 'border-blue-400/35 bg-blue-500/8'
                            : 'border-white/10 bg-black/30'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold text-neutral-500 shrink-0 tabular-nums">
                          #{idx + 1}
                        </span>
                        <AchievementIcon iconKey={def.icon} unlocked={unlocked} />
                        <span className="truncate text-sm font-bold text-white">
                          {def.name}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-neutral-400">
                        {def.description}
                      </p>

                      {/* Progress Bar */}
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full transition-all ${
                              unlocked ? 'bg-blue-400' : 'bg-white/35'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-neutral-400 tabular-nums">
                          {progress.current}/{progress.target} {progress.unitLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-amber-300">
                        <SnakeCoinIcon className="h-3.5 w-3.5" />
                        +{def.rewardCoins}
                      </span>
                      {claimed ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-blue-400/35 bg-blue-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-200">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Claimed
                        </span>
                      ) : claimable ? (
                        <button
                          type="button"
                          data-testid={`claim-achievement-${def.id}`}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            onFocusRowChange(idx);
                            onClaimAchievement(def.id);
                          }}
                          className="rounded-md border border-amber-300 bg-amber-500 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-black hover:bg-amber-400 cursor-pointer shadow"
                        >
                          Claim
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                          <Lock className="h-2.5 w-2.5" aria-hidden="true" />
                          Locked
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </main>
    );
  }

  // 4. MYSTERY BOX SUBVIEW
  if (subView === 'mystery') {
    const boxes = saveData.mysteryBoxes ?? [];
    const unopened = boxes.filter((b) => !b.opened);
    const opened = boxes.filter((b) => b.opened);
    const mysteryBackRow = unopened.length;

    const chestCardTheme = (tier: MysteryBoxItem['tier']) => {
      if (tier === 'premium') {
        return 'border-amber-300/65 bg-gradient-to-br from-amber-500/20 via-amber-900/20 to-[#0e1222]';
      }
      if (tier === 'epic') {
        return 'border-purple-400/60 bg-gradient-to-br from-purple-500/20 via-purple-950/30 to-[#0e1222]';
      }
      return 'border-sky-400/50 bg-gradient-to-br from-sky-500/18 via-slate-900/40 to-[#0b101d]';
    };

    return (
      <main className="fixed inset-0 z-10 flex items-center justify-center px-3 sm:px-6 py-4 pointer-events-none">
        <div
          data-testid="rewards-hub-screen"
          data-subview="mystery"
          className="pointer-events-auto flex w-full max-w-3xl flex-col rounded-2xl border border-white/15 bg-[#070A12]/94 px-4 sm:px-7 py-5 shadow-2xl max-h-[94dvh]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mystery-box-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                data-testid="rewards-subview-back-button"
                data-kb-focused={focusRow === mysteryBackRow ? 'true' : undefined}
                onMouseEnter={() => {
                  if (!isFullscreen) onFocusRowChange(mysteryBackRow);
                }}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSubViewChange('hub');
                }}
                className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap ${
                  focusRow === mysteryBackRow
                    ? 'border-blue-400 bg-white/18 text-white ring-2 ring-blue-400'
                    : 'border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/14 hover:text-white'
                }`}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Rewards</span>
              </button>

              <div>
                <h2
                  id="mystery-box-heading"
                  className="text-lg sm:text-xl font-bold tracking-[0.16em] uppercase text-white leading-none"
                >
                  Mystery Boxes
                </h2>
                <p className="mt-1 text-xs text-neutral-400">
                  Rare world drops · Normal, Epic &amp; Premium mystery boxes
                </p>
              </div>
            </div>

            <CoinBadge
              balance={overview.walletBalance}
              label="Wallet"
              size="md"
              testId="rewards-wallet-balance"
            />
          </div>

          {openedChestToast && (
            <div
              data-testid="mystery-opened-toast"
              role="status"
              className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-amber-300/60 bg-amber-500/18 px-4 py-2.5 text-xs font-bold text-amber-100"
            >
              <SnakeCoinIcon className="h-4 w-4 shrink-0" />
              <span>{openedChestToast}</span>
            </div>
          )}

          <div
            ref={scrollContainerRef}
            className="mt-4 flex-1 overflow-y-auto space-y-5 pr-1"
          >
            <section>
              <h3 className="mb-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-amber-300">
                Unopened Mystery Boxes ({unopened.length})
              </h3>
              {unopened.length === 0 ? (
                <div
                  data-testid="mystery-empty-unopened"
                  className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-5 text-center text-xs text-neutral-400"
                >
                  No unopened mystery boxes right now. Collect rare Mystery Boxes spawned at food milestones (200+ foods) during gameplay!
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {unopened.map((box, idx) => {
                    const isOpening = openingBoxId === box.id;
                    const isKbFocused = focusRow === idx;
                    return (
                      <div
                        key={box.id}
                        data-testid={`mystery-box-card-${box.id}`}
                        data-kb-focused={isKbFocused ? 'true' : undefined}
                        onMouseEnter={() => {
                          if (!isFullscreen) onFocusRowChange(idx);
                        }}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-shadow ${chestCardTheme(box.tier)} ${
                          isKbFocused ? 'ring-2 ring-blue-400 border-blue-400' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="shrink-0">
                            <WorldCollectibleLogo
                              kind="mystery-box"
                              tier={box.tier}
                              size={46}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-black uppercase text-white truncate">
                              {box.tier} Mystery Box
                            </div>
                            <div className="mt-0.5 font-mono text-[11px] text-neutral-300">
                              Mystery Box Reward
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          data-testid={`mystery-open-btn-${box.id}`}
                          disabled={Boolean(openingBoxId)}
                          onClick={(e) => {
                            e.currentTarget.blur();
                            handleOpenBox(box);
                          }}
                          className="shrink-0 rounded-lg border border-amber-300 bg-gradient-to-r from-amber-500 to-yellow-400 px-3 py-2 font-mono text-xs font-black uppercase tracking-wider text-black hover:from-amber-400 hover:to-yellow-300 cursor-pointer disabled:opacity-50"
                        >
                          {isOpening ? 'Opening...' : 'Open Box'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {opened.length > 0 && (
              <section>
                <h3 className="mb-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-neutral-400">
                  Opened History ({opened.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {opened.map((box) => (
                    <div
                      key={box.id}
                      data-testid={`mystery-box-opened-${box.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold uppercase text-neutral-200 truncate">
                          {box.tier} Mystery Box
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-emerald-300 truncate">
                          {box.reward?.label ?? 'Claimed'}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-300">
                        <Check className="h-3 w-3" aria-hidden="true" />
                        Opened
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </main>
    );
  }

  // 5. SPIN THE WHEEL SUBVIEW (Daily 1-spin limit + animated circular SVG wheel)
  const spinBackRow = 1;
  const sliceDeg = 360 / SPIN_WHEEL_SEGMENTS.length;
  const wheelDisabled = isSpinning || !spinAvail.canSpinToday;

  return (
    <main className="fixed inset-0 z-10 flex items-center justify-center px-3 sm:px-6 py-4 pointer-events-none">
      <div
        data-testid="rewards-hub-screen"
        data-subview="spin"
        className="pointer-events-auto flex w-full max-w-2xl flex-col rounded-2xl border border-white/15 bg-[#070A12]/92 px-4 sm:px-7 py-5 shadow-2xl max-h-[94dvh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="spin-wheel-heading"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              data-testid="rewards-subview-back-button"
              data-kb-focused={focusRow === spinBackRow ? 'true' : undefined}
              onMouseEnter={() => {
                if (!isFullscreen) onFocusRowChange(spinBackRow);
              }}
              onClick={(e) => {
                e.currentTarget.blur();
                onSubViewChange('hub');
              }}
              className={`flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold uppercase tracking-[0.12em] transition-colors cursor-pointer whitespace-nowrap ${
                focusRow === spinBackRow
                  ? 'border-blue-400 bg-white/18 text-white ring-2 ring-blue-400'
                  : 'border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/14 hover:text-white'
              }`}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Rewards</span>
            </button>

            <div>
              <h2
                id="spin-wheel-heading"
                className="text-lg sm:text-xl font-bold tracking-[0.16em] uppercase text-white leading-none"
              >
                Spin the Wheel
              </h2>
              <p
                data-testid="spin-remaining-label"
                className="mt-1 font-mono text-[11px] text-neutral-300 tabular-nums"
              >
                Spins Remaining: {spinAvail.spinsRemainingToday} / {spinAvail.dailyLimit}
              </p>
            </div>
          </div>

          <CoinBadge
            balance={overview.walletBalance}
            label="Wallet"
            size="md"
            testId="rewards-wallet-balance"
          />
        </div>

        {/* Circular SVG Wheel + Top Pointer */}
        <div className="mt-4 flex flex-col items-center">
          <div className="relative flex items-center justify-center">
            {/* Fixed Top Pointer Triangle */}
            <div
              aria-hidden="true"
              className="absolute -top-2.5 left-1/2 z-20 -translate-x-1/2 drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)]"
            >
              <svg width="28" height="24" viewBox="0 0 28 24">
                <polygon
                  points="14,22 2,2 26,2"
                  fill="#FACC15"
                  stroke="#070A12"
                  strokeWidth="2.5"
                />
              </svg>
            </div>

            {/* Rotating Wheel SVG */}
            <div
              data-testid="spin-wheel-disc"
              className="relative h-[270px] w-[270px] sm:h-[300px] sm:w-[300px] rounded-full shadow-[0_0_40px_rgba(56,189,248,0.22)] transition-transform duration-[3850ms] ease-[cubic-bezier(0.14,0.85,0.2,1)]"
              style={{ transform: `rotate(${wheelRotationDeg}deg)` }}
            >
              <svg
                viewBox="0 0 280 280"
                className="h-full w-full"
                aria-label="Prize Wheel"
              >
                <circle
                  cx="140"
                  cy="140"
                  r="136"
                  fill="#0B1020"
                  stroke="#FACC15"
                  strokeWidth="4"
                />
                {SPIN_WHEEL_SEGMENTS.map((seg, idx) => {
                  const startDeg = idx * sliceDeg;
                  const endDeg = (idx + 1) * sliceDeg;
                  const midDeg = startDeg + sliceDeg / 2;
                  const labelPt = polarPoint(140, 140, 88, midDeg);
                  return (
                    <g key={seg.id}>
                      <path
                        d={wedgePath(140, 140, 130, startDeg, endDeg)}
                        fill={seg.color}
                        stroke="#070A12"
                        strokeWidth="2"
                      />
                      <text
                        x={labelPt.x}
                        y={labelPt.y}
                        fill="#FFFFFF"
                        fontSize="11.5"
                        fontWeight="800"
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`rotate(${midDeg - 90}, ${labelPt.x}, ${labelPt.y})`}
                        style={{ textShadow: '0 1px 2px rgba(0,0,0,0.8)' }}
                      >
                        {seg.shortLabel}
                      </text>
                    </g>
                  );
                })}
                {/* Center Hub Cap */}
                <circle
                  cx="140"
                  cy="140"
                  r="24"
                  fill="#0B1120"
                  stroke="#FDE047"
                  strokeWidth="3.5"
                />
                <circle cx="140" cy="140" r="8" fill="#FDE047" />
              </svg>
            </div>
          </div>

          {/* Spin Result Banner */}
          {spinResult && spinResult.ok && (
            <div
              data-testid="spin-result-banner"
              role="status"
              className="mt-4 animate-coin-pop flex w-full max-w-md items-center justify-center gap-2.5 rounded-xl border border-amber-400/55 bg-amber-500/18 px-4 py-3 text-center shadow-lg"
            >
              <SnakeCoinIcon className="h-5 w-5 shrink-0" />
              <div className="text-sm font-bold text-amber-100">
                Won:{' '}
                {spinResult.unlockedCategory === 'coins'
                  ? `+${spinResult.coinsAwarded} Coins`
                  : spinResult.unlockedItemName ?? spinResult.segment?.label}
                {spinResult.alreadyOwnedFallback ? ' (Duplicate Bonus!)' : ''}
              </div>
            </div>
          )}

          {/* Spin Button / Exhausted Message */}
          <div className="mt-5 flex flex-col items-center gap-2 w-full max-w-xs">
            <button
              type="button"
              data-testid="spin-wheel-button"
              data-kb-focused={focusRow === 0 ? 'true' : undefined}
              disabled={wheelDisabled}
              onMouseEnter={() => {
                if (!isFullscreen) onFocusRowChange(0);
              }}
              onClick={(e) => {
                e.currentTarget.blur();
                handleStartSpin();
              }}
              className={`flex h-11 w-full items-center justify-center gap-2 rounded-xl border px-6 text-sm font-black uppercase tracking-[0.16em] transition-all whitespace-nowrap ${
                !wheelDisabled
                  ? `border-amber-300 bg-gradient-to-r from-amber-500 to-yellow-400 text-black hover:from-amber-400 hover:to-yellow-300 cursor-pointer shadow-lg ${
                      focusRow === 0 ? 'ring-2 ring-white' : ''
                    }`
                  : 'border-white/12 bg-white/[0.05] text-neutral-400 cursor-not-allowed'
              }`}
            >
              <Disc3
                className={`h-4 w-4 ${isSpinning ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>
                {isSpinning
                  ? 'Spinning...'
                  : spinAvail.canSpinToday
                    ? 'Spin Wheel'
                    : 'Used Today'}
              </span>
            </button>

            {!spinAvail.canSpinToday && !isSpinning && (
              <p
                data-testid="spin-limit-message"
                className="text-xs font-medium text-neutral-400"
              >
                Daily spin limit reached. Come back tomorrow!
              </p>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
