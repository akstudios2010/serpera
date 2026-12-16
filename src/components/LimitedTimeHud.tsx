import type { RefObject } from 'react';
import {
  Clock,
  Maximize2,
  Minimize2,
  Pause,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameState, RunSummary } from '../game/types';
import type { PowerUpHudFlags } from './GameOverlays';

interface LimitedTimeHudProps {
  gameState: GameState;
  playerName: string;
  score: number;
  foodCollected: number;
  foodGoal: number;
  remainingMs: number;
  activePowerUpHud: PowerUpHudFlags;
  magnetBarRef?: RefObject<HTMLDivElement | null>;
  shieldBarRef?: RefObject<HTMLDivElement | null>;
  speedBarRef?: RefObject<HTMLDivElement | null>;
  ratBarRef?: RefObject<HTMLDivElement | null>;
  isAudioMuted: boolean;
  isFullscreen: boolean;
  runSummary: RunSummary | null;
  gameOverSelectedIndex: number;
  onGameOverSelectedIndex: (idx: number) => void;
  onHoverSound: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onPlayAgain: () => void;
  onBackToPlayzone: () => void;
}

export function formatCountdownLabel(ms: number): string {
  const safe = Math.max(0, ms);
  if (safe < 10_000) {
    return `${(safe / 1000).toFixed(1)}s`;
  }
  const totalSec = Math.ceil(safe / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return mins > 0
    ? `${mins}:${String(secs).padStart(2, '0')}`
    : `${secs}s`;
}

export function LimitedTimeHud({
  gameState,
  playerName,
  score,
  foodCollected,
  foodGoal,
  remainingMs,
  activePowerUpHud,
  magnetBarRef,
  shieldBarRef,
  speedBarRef,
  ratBarRef,
  isAudioMuted,
  isFullscreen,
  runSummary,
  gameOverSelectedIndex,
  onGameOverSelectedIndex,
  onHoverSound,
  onTogglePause,
  onToggleMute,
  onToggleFullscreen,
  onPlayAgain,
  onBackToPlayzone,
}: LimitedTimeHudProps) {
  const showHud =
    gameState === 'playing' || gameState === 'paused' || gameState === 'dying';
  const urgent = remainingMs > 0 && remainingMs <= 10_000;

  return (
    <>
      {showHud && (
        <div
          className="fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 pointer-events-none"
          aria-label="Limited Time HUD"
        >
          {/* Top-Left: Player + Score + Food Goal + Power-ups */}
          <div className="flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-2.5 rounded-lg border border-white/12 bg-[#090D16]/92 px-3.5 py-2">
              <div className="flex flex-col">
                <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                  {playerName || 'Player'}
                </span>
                <span
                  data-testid="limited-hud-score"
                  className="font-mono text-lg font-bold text-white tabular-nums leading-tight"
                >
                  Score: {score}
                </span>
              </div>
              <div className="h-7 w-px bg-white/12" aria-hidden="true" />
              <div className="flex flex-col">
                <span className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                  Food Goal
                </span>
                <span
                  data-testid="limited-hud-food"
                  className="font-mono text-lg font-bold text-cyan-200 tabular-nums leading-tight"
                >
                  {foodCollected} / {foodGoal}
                </span>
              </div>
            </div>

            {(activePowerUpHud.magnet ||
              activePowerUpHud.shield ||
              activePowerUpHud.speed ||
              activePowerUpHud.rat) && (
              <div className="flex flex-col gap-1">
                {activePowerUpHud.magnet && (
                  <div className="w-36 rounded bg-black/85 border border-rose-400/35 px-2 py-1">
                    <div className="font-mono text-[9px] font-bold uppercase text-rose-200">
                      Magnet
                    </div>
                    <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                      <div
                        ref={magnetBarRef}
                        className="h-full w-full origin-left rounded-full bg-rose-400"
                      />
                    </div>
                  </div>
                )}
                {activePowerUpHud.shield && (
                  <div className="w-36 rounded bg-black/85 border border-sky-400/35 px-2 py-1">
                    <div className="font-mono text-[9px] font-bold uppercase text-sky-200">
                      Shield
                    </div>
                    <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                      <div
                        ref={shieldBarRef}
                        className="h-full w-full origin-left rounded-full bg-sky-400"
                      />
                    </div>
                  </div>
                )}
                {activePowerUpHud.speed && (
                  <div className="w-36 rounded bg-black/85 border border-amber-400/35 px-2 py-1">
                    <div className="font-mono text-[9px] font-bold uppercase text-amber-200">
                      Speed
                    </div>
                    <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                      <div
                        ref={speedBarRef}
                        className="h-full w-full origin-left rounded-full bg-amber-400"
                      />
                    </div>
                  </div>
                )}
                {activePowerUpHud.rat && (
                  <div className="w-36 rounded bg-black/85 border border-emerald-400/35 px-2 py-1">
                    <div className="font-mono text-[9px] font-bold uppercase text-emerald-200">
                      Wild Rat Boost
                    </div>
                    <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                      <div
                        ref={ratBarRef}
                        className="h-full w-full origin-left rounded-full bg-emerald-400"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Top-Center: Large Countdown Timer */}
          <div
            data-testid="limited-hud-timer"
            className={`flex items-center gap-2 rounded-xl border px-4 py-2 ${
              urgent
                ? 'border-red-400/70 bg-red-950/90 text-red-200'
                : 'border-white/15 bg-[#090D16]/92 text-white'
            }`}
          >
            <Clock
              className={`h-4 w-4 ${urgent ? 'text-red-300' : 'text-cyan-300'}`}
              aria-hidden="true"
            />
            <span className="font-mono text-2xl font-extrabold tabular-nums leading-none">
              {formatCountdownLabel(remainingMs)}
            </span>
          </div>

          {/* Top-Right: Audio / Fullscreen / Pause */}
          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              tabIndex={-1}
              aria-label={isAudioMuted ? 'Unmute Audio' : 'Mute Audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-black/80 text-neutral-300 hover:bg-white/12 hover:text-white cursor-pointer"
            >
              {isAudioMuted ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleFullscreen();
              }}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-black/80 text-neutral-300 hover:bg-white/12 hover:text-white cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="limited-pause-btn"
              aria-label={gameState === 'paused' ? 'Resume Game' : 'Pause Game'}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePause();
              }}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-black/80 text-neutral-300 hover:bg-white/12 hover:text-white cursor-pointer"
            >
              <Pause className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Win / Time's Up Result Modals */}
      {gameState === 'gameover' &&
        runSummary?.mode === 'limited' &&
        (runSummary.outcome === 'won' || runSummary.timeoutLost) && (
          <div
            className="fixed inset-0 z-20 flex items-center justify-center px-5 py-6 bg-black/75"
            role="dialog"
            aria-modal="true"
            aria-labelledby="limited-result-heading"
          >
            <div className="w-full max-w-sm rounded-2xl border border-white/14 bg-[#070B12] p-6 text-center shadow-2xl">
              {runSummary.outcome === 'won' ? (
                <>
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-500/15">
                    <Trophy className="h-6 w-6 text-emerald-300" aria-hidden="true" />
                  </div>
                  <h2
                    id="limited-result-heading"
                    data-testid="limited-win-heading"
                    className="mt-3 text-2xl font-extrabold uppercase tracking-[0.16em] text-emerald-300"
                  >
                    You Win!
                  </h2>
                  <p className="mt-1 text-xs text-neutral-300">
                    Food goal reached before time ran out
                  </p>
                </>
              ) : (
                <>
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/50 bg-amber-500/15">
                    <Clock className="h-6 w-6 text-amber-300" aria-hidden="true" />
                  </div>
                  <h2
                    id="limited-result-heading"
                    data-testid="limited-timeout-heading"
                    className="mt-3 text-2xl font-extrabold uppercase tracking-[0.16em] text-amber-300"
                  >
                    Time&apos;s Up!
                  </h2>
                  <p className="mt-1 text-xs text-neutral-300">
                    You didn&apos;t reach your Food Goal!
                  </p>
                </>
              )}

              <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div>
                  <div className="font-mono text-[10px] uppercase text-neutral-400">
                    Food
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-cyan-200 tabular-nums">
                    {runSummary.foodCollected ?? 0}/{runSummary.foodGoal ?? foodGoal}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-neutral-400">
                    Time Taken
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-white tabular-nums">
                    {((runSummary.elapsedMs ?? 0) / 1000).toFixed(1)}s
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-neutral-400">
                    Score
                  </div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-white tabular-nums">
                    {runSummary.score}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  data-start="true"
                  data-testid="limited-result-retry"
                  onMouseEnter={() => {
                    if (!isFullscreen && gameOverSelectedIndex !== 0) {
                      onHoverSound();
                      onGameOverSelectedIndex(0);
                    }
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onPlayAgain();
                  }}
                  className={`flex h-11 w-full items-center justify-center rounded-lg border text-xs font-bold uppercase tracking-[0.14em] text-white cursor-pointer transition-colors ${
                    gameOverSelectedIndex === 0
                      ? 'border-blue-300 bg-blue-500 ring-2 ring-blue-400/80'
                      : 'border-blue-400 bg-blue-600 hover:bg-blue-500'
                  }`}
                >
                  {runSummary.outcome === 'won' ? 'Play Again' : 'Try Again'}
                </button>
                <button
                  type="button"
                  data-testid="limited-result-playzone"
                  onMouseEnter={() => {
                    if (!isFullscreen && gameOverSelectedIndex !== 1) {
                      onHoverSound();
                      onGameOverSelectedIndex(1);
                    }
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onBackToPlayzone();
                  }}
                  className={`flex h-10 w-full items-center justify-center rounded-lg border text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer transition-colors ${
                    gameOverSelectedIndex === 1
                      ? 'border-blue-400 bg-white/18 text-white ring-2 ring-blue-400/80'
                      : 'border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/14'
                  }`}
                >
                  Back to Playzone
                </button>
              </div>
              <p className="mt-3 text-center font-mono text-[10px] tracking-[0.1em] text-neutral-500 uppercase">
                ↑/↓ Select · Enter Confirm · Esc Playzone
              </p>
            </div>
          </div>
        )}
    </>
  );
}
