import type { RefObject } from 'react';
import {
  AlertTriangle,
  Crown,
  Maximize2,
  Minimize2,
  Pause,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  getSnake3DBoundaryInfo,
  type Snake3DState,
} from '../game/snake3dEngine';
import type { GameState } from '../game/types';
import { CircularMinimap } from './CircularMinimap';

interface Snake3DHudProps {
  gameState: GameState;
  simState: Snake3DState | null;
  minimapCanvasRef: RefObject<HTMLCanvasElement | null>;
  isAudioMuted: boolean;
  isFullscreen: boolean;
  pauseSelectedIndex: number;
  onPauseSelectedIndex: (idx: number) => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onTogglePause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onBackToPlayzone: () => void;
  onHoverSound: () => void;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function Snake3DHud({
  gameState,
  simState,
  minimapCanvasRef,
  isAudioMuted,
  isFullscreen,
  pauseSelectedIndex,
  onPauseSelectedIndex,
  onToggleMute,
  onToggleFullscreen,
  onTogglePause,
  onResume,
  onRestart,
  onBackToPlayzone,
  onHoverSound,
}: Snake3DHudProps) {
  const player = simState?.snakes[0] ?? null;
  const showHud =
    simState !== null &&
    (gameState === 'playing' || gameState === 'paused' || gameState === 'dying');

  if (!simState) return null;

  const sortedSnakes = [...simState.snakes].sort((a, b) => {
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    return b.score - a.score;
  });
  const topEntries = sortedSnakes.slice(0, 6);
  const playerRankIdx = sortedSnakes.findIndex((s) => !s.isBot);
  const showPinnedPlayer = playerRankIdx >= 6 && player !== null;
  const boundaryInfo = getSnake3DBoundaryInfo(simState);
  const showBoundaryWarning =
    simState.introPhase === 'active' &&
    gameState === 'playing' &&
    Boolean(player?.alive) &&
    Boolean(boundaryInfo?.isNearBoundary);

  return (
    <>
      {showHud && (
        <div
          className={`fixed inset-0 z-10 pointer-events-none ${
            showBoundaryWarning && boundaryInfo?.isCriticalBoundary
              ? 'border-2 border-red-500/65 shadow-[inset_0_0_52px_rgba(239,68,68,0.28)]'
              : ''
          }`}
          aria-label="3D Snake HUD"
        >
          {/* Top-Left Stats Capsule + Utility Strip + Active Power-Up Bars (2D HUD Layout) */}
          <div className="absolute top-3.5 left-4 sm:left-5 flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-3.5 rounded-xl border border-white/12 bg-[#090D16]/90 px-3.5 py-2">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-neutral-400">
                    {player?.name || 'Player'}
                  </div>
                  <div className="font-mono text-lg font-bold text-white tabular-nums leading-tight">
                    {player?.score ?? 0} pts · Len{' '}
                    <span data-testid="snake3d-length">
                      {player?.segments.length ?? 0}
                    </span>
                  </div>
                </div>
                <div className="h-7 w-px bg-white/12" aria-hidden="true" />
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-rose-300">
                    Kills
                  </div>
                  <div
                    data-testid="snake3d-kills"
                    className="font-mono text-lg font-bold text-rose-200 tabular-nums leading-tight"
                  >
                    {simState.kills}
                  </div>
                </div>
                <div className="h-7 w-px bg-white/12" aria-hidden="true" />
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-300">
                    Time
                  </div>
                  <div
                    data-testid="snake3d-timer"
                    className="font-mono text-lg font-bold text-cyan-200 tabular-nums leading-tight"
                  >
                    {formatClock(simState.elapsedMs)}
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
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-black/80 text-neutral-300 transition-colors hover:bg-white/12 hover:text-white cursor-pointer"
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
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-black/80 text-neutral-300 transition-colors hover:bg-white/12 hover:text-white cursor-pointer"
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
                  data-testid="snake3d-pause-btn"
                  aria-label={gameState === 'paused' ? 'Resume Game' : 'Pause Game'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTogglePause();
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-black/80 text-neutral-300 transition-colors hover:bg-white/12 hover:text-white cursor-pointer"
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Active Power-Up Bars directly under top-left stats (matching 2D World HUD) */}
            {player &&
              (player.magnetMs > 0 ||
                player.shieldMs > 0 ||
                player.speedMs > 0 ||
                player.doubleFoodMs > 0) && (
                <div
                  data-testid="snake3d-powerups-stack"
                  aria-label="Active Power-Ups"
                  className="flex flex-col gap-1.5"
                >
                  {player.magnetMs > 0 && (
                    <div className="flex w-[164px] flex-col gap-1 rounded-lg border border-rose-400/35 bg-black/84 px-2.5 py-1.5 shadow-md">
                      <div className="flex items-center gap-1.5">
                        <svg
                          viewBox="0 0 24 24"
                          className="h-3.5 w-3.5 shrink-0"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M6 4v7a6 6 0 0 0 12 0V4"
                            stroke="#EF4444"
                            strokeWidth="3"
                            strokeLinecap="butt"
                          />
                          <path d="M18 4v4" stroke="#38BDF8" strokeWidth="3" />
                          <path d="M4.5 4h3M16.5 4h3" stroke="#F8FAFC" strokeWidth="2.4" />
                        </svg>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-rose-200">
                          Magnet
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                        <div
                          className="h-full w-full origin-left rounded-full bg-gradient-to-r from-rose-500 to-sky-400 transition-none"
                          style={{
                            transform: `scaleX(${Math.max(0, Math.min(1, player.magnetMs / 10_000)).toFixed(3)})`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {player.shieldMs > 0 && (
                    <div className="flex w-[164px] flex-col gap-1 rounded-lg border border-cyan-400/35 bg-black/84 px-2.5 py-1.5 shadow-md">
                      <div className="flex items-center gap-1.5">
                        <svg
                          viewBox="0 0 24 24"
                          className="h-3.5 w-3.5 shrink-0"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z"
                            fill="#06B6D4"
                            stroke="#BAE6FD"
                            strokeWidth="1.8"
                          />
                        </svg>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-200">
                          Shield
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                        <div
                          className="h-full w-full origin-left rounded-full bg-gradient-to-r from-cyan-400 to-sky-200 transition-none"
                          style={{
                            transform: `scaleX(${Math.max(0, Math.min(1, player.shieldMs / 10_000)).toFixed(3)})`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {player.speedMs > 0 && (
                    <div className="flex w-[164px] flex-col gap-1 rounded-lg border border-amber-400/45 bg-black/84 px-2.5 py-1.5 shadow-md">
                      <div className="flex items-center gap-1.5">
                        <Zap
                          className="h-3.5 w-3.5 shrink-0 text-amber-300 fill-amber-300"
                          aria-hidden="true"
                        />
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-amber-200">
                          Speed
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                        <div
                          className="h-full w-full origin-left rounded-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-none"
                          style={{
                            transform: `scaleX(${Math.max(0, Math.min(1, player.speedMs / 10_000)).toFixed(3)})`,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {player.doubleFoodMs > 0 && (
                    <div className="flex w-[164px] flex-col gap-1 rounded-lg border border-emerald-400/40 bg-black/84 px-2.5 py-1.5 shadow-md">
                      <div className="flex items-center gap-1.5">
                        <Crown
                          className="h-3.5 w-3.5 shrink-0 text-emerald-300"
                          aria-hidden="true"
                        />
                        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-200">
                          2x Food
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/12">
                        <div
                          className="h-full w-full origin-left rounded-full bg-gradient-to-r from-emerald-400 to-lime-200 transition-none"
                          style={{
                            transform: `scaleX(${Math.max(0, Math.min(1, player.doubleFoodMs / 10_000)).toFixed(3)})`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}
          </div>

          {/* Top-Right Live Leaderboard matching 2D World HUD */}
          <div
            data-testid="snake3d-leaderboard"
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
                    !entry.isBot
                      ? 'bg-blue-500/20 border border-blue-400/40 text-white font-semibold'
                      : 'text-neutral-200'
                  } ${!entry.alive ? 'opacity-50' : ''}`}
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
                    {!entry.alive && (
                      <span className="font-mono text-[9px] uppercase text-neutral-500 shrink-0">
                        OUT
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-[11px] tabular-nums shrink-0 text-neutral-300">
                    {entry.score} · {entry.segments.length}
                  </span>
                </div>
              ))}
              {showPinnedPlayer && player && (
                <div className="mt-1 flex items-center justify-between gap-2 rounded bg-blue-500/20 border border-blue-400/40 px-1.5 py-0.5 text-xs text-white font-semibold">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="font-mono text-[10px] text-blue-300 w-4 shrink-0">
                      #{playerRankIdx + 1}
                    </span>
                    <span
                      className="h-2.5 w-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: player.color }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{player.name}</span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums shrink-0">
                    {player.score} · {player.segments.length}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Cinematic Camera Intro Status Indicator (locked controls until View 2 settles) */}
          {simState.introPhase !== 'active' && gameState === 'playing' && (
            <div
              data-testid="snake3d-intro-indicator"
              className="absolute top-3.5 left-1/2 -translate-x-1/2 rounded-xl border border-white/12 bg-[#090D16]/90 px-4 py-1.5 text-center"
            >
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-amber-300">
                {simState.introPhase === 'wide_hold' ? 'Arena Overview · Get Ready' : 'Engaging Follow Camera...'}
              </span>
            </div>
          )}

          {/* Distance-Based Red Boundary Warning Badge (Synced with Open World) */}
          {showBoundaryWarning && boundaryInfo && (
            <div
              data-testid="snake3d-boundary-warning"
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

          {/* Bottom-Left Subtle Control Hint */}
          <div className="absolute bottom-4 left-4 sm:left-5 rounded-lg border border-white/12 bg-[#090D16]/88 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-neutral-400">
            W/↑ Forward · A/D or ←/→ Turn · P / Space Pause
          </div>

          {/* Bottom-Right Live Circular Radar Minimap (Synced with Open World) */}
          <CircularMinimap
            canvasRef={minimapCanvasRef}
            size={140}
            boxTestId="snake3d-minimap-box"
            canvasTestId="snake3d-minimap-canvas"
            ariaLabel="3D World Radar Minimap"
          />
        </div>
      )}

      {/* 3D Pause Overlay matching 2D World Pause Design */}
      {gameState === 'paused' && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-black/75 px-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="snake3d-pause-heading"
        >
          <div className="flex w-full max-w-xs flex-col items-center rounded-2xl border border-white/12 bg-black/95 px-7 py-7">
            <img
              src="/assets/aistudio/image_ffaae28a.png"
              alt="SERPERA"
              draggable={false}
              className="mb-3 h-14 w-14 aspect-square object-contain rounded-lg select-none"
            />
            <h2
              id="snake3d-pause-heading"
              className="text-3xl font-extrabold tracking-[0.2em] uppercase text-white pl-[0.2em]"
            >
              PAUSED
            </h2>
            <p className="mt-2.5 text-center font-mono text-xs tracking-[0.14em] uppercase text-blue-400">
              PRESS SPACE TO RESUME
            </p>

            <div className="mt-7 flex w-full flex-col gap-2.5">
              {[
                {
                  label: 'Resume',
                  testId: 'snake3d-resume-btn',
                  action: onResume,
                  primary: true,
                },
                {
                  label: 'Restart',
                  testId: 'snake3d-restart-btn',
                  action: onRestart,
                  primary: false,
                },
                {
                  label: 'Back to Playzone',
                  testId: 'snake3d-playzone-btn',
                  action: onBackToPlayzone,
                  primary: false,
                },
              ].map((btn, idx) => {
                const selected = pauseSelectedIndex === idx;
                return (
                  <button
                    key={btn.label}
                    type="button"
                    data-testid={btn.testId}
                    onMouseEnter={() => {
                      if (!isFullscreen && pauseSelectedIndex !== idx) {
                        onHoverSound();
                        onPauseSelectedIndex(idx);
                      }
                    }}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      btn.action();
                    }}
                    className={`flex h-11 w-full items-center justify-center rounded-lg px-4 text-sm font-semibold uppercase tracking-[0.12em] transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                      btn.primary
                        ? selected
                          ? 'bg-blue-500 text-white border border-blue-300 ring-2 ring-blue-400/75'
                          : 'bg-blue-600/90 text-white border border-blue-500/60 hover:bg-blue-500'
                        : selected
                          ? 'bg-white/15 text-white border border-blue-400 ring-2 ring-blue-400/75'
                          : 'bg-white/[0.04] text-neutral-300 border border-white/10 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
