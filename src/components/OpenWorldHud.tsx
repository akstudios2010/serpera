import type { RefObject } from 'react';
import {
  AlertTriangle,
  Crown,
  Maximize2,
  Minimize2,
  Pause,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { OpenWorldBoundaryDistanceInfo } from '../game/openWorldEngine';
import type { GameState, RunSummary } from '../game/types';
import { CircularMinimap } from './CircularMinimap';
import { CoinBadge } from './CoinBadge';
import type { PowerUpHudFlags } from './GameOverlays';

export interface OpenWorldLeaderboardEntry {
  id: string;
  name: string;
  color: string;
  score: number;
  foodCollected: number;
  length: number;
  isPlayer: boolean;
}

interface OpenWorldHudProps {
  gameState: GameState;
  playerName: string;
  score: number;
  playerLength: number;
  aliveBotCount: number;
  totalBotCount: number;
  totalFoodEatenAllSnakes: number;
  nextRatMilestone: number;
  ratActive: boolean;
  leaderboard: OpenWorldLeaderboardEntry[];
  minimapCanvasRef: RefObject<HTMLCanvasElement | null>;
  boundaryInfo?: OpenWorldBoundaryDistanceInfo | null;
  activePowerUpHud: PowerUpHudFlags;
  magnetBarRef?: RefObject<HTMLDivElement | null>;
  shieldBarRef?: RefObject<HTMLDivElement | null>;
  speedBarRef?: RefObject<HTMLDivElement | null>;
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

export function OpenWorldHud({
  gameState,
  playerName,
  score,
  playerLength,
  aliveBotCount,
  totalBotCount,
  totalFoodEatenAllSnakes,
  nextRatMilestone,
  ratActive,
  leaderboard,
  minimapCanvasRef,
  boundaryInfo = null,
  activePowerUpHud,
  magnetBarRef,
  shieldBarRef,
  speedBarRef,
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
}: OpenWorldHudProps) {
  const showHud =
    gameState === 'playing' || gameState === 'paused' || gameState === 'dying';
  const showBoundaryWarning =
    gameState === 'playing' && Boolean(boundaryInfo?.isNearBoundary);

  const topEntries = leaderboard.slice(0, 6);
  const playerRankIdx = leaderboard.findIndex((e) => e.isPlayer);
  const playerRow = playerRankIdx >= 0 ? leaderboard[playerRankIdx] : null;
  const showPinnedPlayer = playerRankIdx >= 6 && playerRow !== null;

  return (
    <>
      {showHud && (
        <div
          className={`fixed inset-0 z-10 pointer-events-none ${
            showBoundaryWarning && boundaryInfo?.isCriticalBoundary
              ? 'border-2 border-red-500/65 shadow-[inset_0_0_52px_rgba(239,68,68,0.28)]'
              : ''
          }`}
          aria-label="Open World HUD"
        >
          {showBoundaryWarning && boundaryInfo && (
            <div
              data-testid="openworld-boundary-warning"
              className={`absolute top-3.5 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-xl border px-3.5 py-1.5 ${
                boundaryInfo.isCriticalBoundary
                  ? 'border-red-400/80 bg-[#1B090D]/95 text-red-200 shadow-lg'
                  : 'border-amber-400/60 bg-[#090D16]/92 text-amber-200'
              }`}
            >
              <AlertTriangle
                className={`h-3.5 w-3.5 shrink-0 ${
                  boundaryInfo.isCriticalBoundary ? 'text-red-400' : 'text-amber-300'
                }`}
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] whitespace-nowrap">
                {boundaryInfo.isCriticalBoundary ? 'Danger · Red Boundary' : 'Red Boundary'} ·{' '}
                {Math.max(0, boundaryInfo.minEdgeDistance)} Cells ({boundaryInfo.nearestEdge})
              </span>
            </div>
          )}
          {/* Top-Left Stats + Utility Controls + Power-Up Bars */}
          <div className="absolute top-3.5 left-4 sm:left-5 flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-3.5 rounded-xl border border-white/12 bg-[#090D16]/90 px-3.5 py-2">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                    {playerName || 'Player'}
                  </div>
                  <div
                    data-testid="openworld-hud-score"
                    className="font-mono text-lg font-bold text-white tabular-nums leading-tight"
                  >
                    {score} pts · Len {playerLength}
                  </div>
                </div>
                <div className="h-7 w-px bg-white/12" aria-hidden="true" />
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-rose-300">
                    Bots Alive
                  </div>
                  <div
                    data-testid="openworld-hud-bots"
                    className="font-mono text-lg font-bold text-rose-200 tabular-nums leading-tight"
                  >
                    {aliveBotCount}/{totalBotCount}
                  </div>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5">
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
                  data-testid="openworld-pause-btn"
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

            <div
              data-testid="openworld-rat-milestone"
              className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${
                ratActive
                  ? 'border-amber-400/70 bg-amber-950/90 text-amber-200'
                  : 'border-white/12 bg-[#090D16]/90 text-neutral-300'
              }`}
            >
              {ratActive
                ? 'Wild Rat Active! Catch for 10s All Buffs'
                : `Global Food: ${totalFoodEatenAllSnakes} · Rat at ${nextRatMilestone}`}
            </div>

            {(activePowerUpHud.magnet ||
              activePowerUpHud.shield ||
              activePowerUpHud.speed) && (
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
                      Speed Boost
                    </div>
                    <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                      <div
                        ref={speedBarRef}
                        className="h-full w-full origin-left rounded-full bg-amber-400"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Top-Right Live Leaderboard */}
          <div
            data-testid="openworld-leaderboard"
            className="absolute top-3.5 right-4 sm:right-5 w-60 rounded-xl border border-white/12 bg-[#090D16]/90 px-3 py-2.5"
          >
            <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400 pb-1.5 border-b border-white/10">
              <span>Leaderboard</span>
              <span>Score · Len</span>
            </div>
            <div className="mt-1.5 space-y-1">
              {topEntries.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between gap-2 rounded px-1.5 py-0.5 text-xs ${
                    entry.isPlayer
                      ? 'bg-blue-500/20 border border-blue-400/40 text-white font-semibold'
                      : 'text-neutral-200'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="font-mono text-[10px] text-neutral-400 w-4 shrink-0">
                      #{idx + 1}
                    </span>
                    <span
                      className="h-2.5 w-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: entry.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{entry.name}</span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums shrink-0 text-neutral-300">
                    {entry.score} · {entry.length}
                  </span>
                </div>
              ))}
              {showPinnedPlayer && playerRow && (
                <div className="mt-1 flex items-center justify-between gap-2 rounded bg-blue-500/20 border border-blue-400/40 px-1.5 py-0.5 text-xs text-white font-semibold">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="font-mono text-[10px] text-blue-300 w-4 shrink-0">
                      #{playerRankIdx + 1}
                    </span>
                    <span
                      className="h-2.5 w-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: playerRow.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{playerRow.name}</span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums shrink-0">
                    {playerRow.score} · {playerRow.length}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Bottom-Right Live Circular Radar Minimap */}
          <CircularMinimap
            canvasRef={minimapCanvasRef}
            size={140}
            boxTestId="openworld-minimap-box"
            canvasTestId="openworld-minimap-canvas"
            ariaLabel="Open World Radar Minimap"
          />
        </div>
      )}

      {/* Open World Victory Screen (+300 Coins) */}
      {gameState === 'gameover' &&
        runSummary?.mode === 'openworld' &&
        runSummary.outcome === 'won' && (
          <div
            className="fixed inset-0 z-20 flex items-center justify-center px-5 py-6 bg-black/78"
            role="dialog"
            aria-modal="true"
            aria-labelledby="openworld-victory-heading"
          >
            <div className="w-full max-w-sm rounded-2xl border border-amber-400/40 bg-[#080C15] p-6 text-center shadow-2xl">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/60 bg-amber-500/15">
                <Crown className="h-6 w-6 text-amber-300" aria-hidden="true" />
              </div>
              <h2
                id="openworld-victory-heading"
                data-testid="openworld-victory-heading"
                className="mt-3 text-xl sm:text-2xl font-extrabold uppercase tracking-[0.14em] text-amber-300"
              >
                You Are The Last Snake!
              </h2>
              <p className="mt-1 text-xs text-neutral-300">
                All rival snakes have been eliminated in Open World
              </p>

              <div className="mt-4 flex items-center justify-center">
                <CoinBadge
                  balance={runSummary.coinsAwarded ?? 300}
                  size="md"
                  testId="openworld-victory-coins"
                />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div>
                  <div className="font-mono text-[10px] uppercase text-neutral-400">
                    Final Score
                  </div>
                  <div className="font-mono text-base font-bold text-white tabular-nums">
                    {runSummary.score}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-neutral-400">
                    Food Collected
                  </div>
                  <div className="font-mono text-base font-bold text-cyan-200 tabular-nums">
                    {runSummary.foodCollected ?? 0}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-neutral-400">
                    Snake Length
                  </div>
                  <div className="font-mono text-base font-bold text-white tabular-nums">
                    {runSummary.length}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-[10px] uppercase text-neutral-400">
                    Bots Eliminated
                  </div>
                  <div className="font-mono text-base font-bold text-emerald-300 tabular-nums">
                    {runSummary.botsEliminated ?? runSummary.totalBots ?? totalBotCount}
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  data-start="true"
                  data-testid="openworld-play-again"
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
                  Play Again
                </button>
                <button
                  type="button"
                  data-testid="openworld-back-playzone"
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
