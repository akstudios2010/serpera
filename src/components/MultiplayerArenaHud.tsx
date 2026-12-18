import { Crown, LogOut, Play, RotateCcw, Trophy, Users, Wifi } from 'lucide-react';
import type { P2PGameSnapshot, P2PLobbySnapshot } from '../game/p2pProtocol';
import { getSkinById } from '../game/skins';
import type { GameState } from '../game/types';

interface MultiplayerArenaHudProps {
  gameState: GameState;
  role: 'none' | 'host' | 'guest';
  localPlayerId: string | null;
  lobby: P2PLobbySnapshot | null;
  snapshot: P2PGameSnapshot | null;
  pingMs: number | null;
  onResume: () => void;
  onEndMatch?: () => void;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
  onLeaveOrClose: () => void;
}

function formatRoundTimer(remainingMs: number): string {
  const totalSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatElapsedTimer(elapsedMs: number): string {
  const totalSec = Math.max(0, Math.floor(elapsedMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MultiplayerArenaHud({
  gameState,
  role,
  localPlayerId,
  lobby,
  snapshot,
  pingMs,
  onResume,
  onEndMatch,
  onPlayAgain,
  onReturnToLobby,
  onLeaveOrClose,
}: MultiplayerArenaHudProps) {
  if (!snapshot) return null;

  const isHost = role === 'host';
  const localSnake =
    snapshot.snakes.find((s) => s.id === localPlayerId) ?? snapshot.snakes[0];
  const sortedPlayers = [...snapshot.snakes].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.kills !== a.kills) return b.kills - a.kills;
    return a.deaths - b.deaths;
  });

  const showHud =
    gameState === 'playing' || gameState === 'paused' || gameState === 'dying';
  const showPause = gameState === 'paused';
  const showRoundEnd = gameState === 'gameover' || snapshot.status === 'ended';

  return (
    <>
      {showHud && (
        <div
          className="fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 pointer-events-none"
          aria-label="Multiplayer Match HUD"
        >
          {/* Left: Timer, Room Badge, Respawn Banner */}
          <div className="flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/12 bg-[#090D16]/90 px-3.5 py-2 shadow-lg">
              <div className="flex flex-col pr-2 border-r border-white/12">
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                  {snapshot.isUnlimited ? 'Time · ∞' : 'Time'}
                </span>
                <span
                  data-testid="p2p-hud-timer"
                  className={`font-mono text-lg font-extrabold tabular-nums leading-tight ${
                    !snapshot.isUnlimited && snapshot.remainingMs <= 10_000
                      ? 'text-rose-300'
                      : 'text-cyan-300'
                  }`}
                >
                  {snapshot.isUnlimited
                    ? formatElapsedTimer(snapshot.elapsedMs)
                    : formatRoundTimer(snapshot.remainingMs)}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                  {lobby?.room.roomName ?? 'WebRTC Match'}
                </span>
                <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-blue-300">
                  <Wifi className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                  <span>
                    {lobby?.room.roomCode ?? 'P2P'} · {isHost ? 'HOST' : pingMs ? `${pingMs}ms` : 'LIVE'}
                  </span>
                </div>
              </div>
            </div>

            {localSnake && !localSnake.alive && snapshot.status === 'playing' && (
              <div
                data-testid="p2p-respawn-banner"
                role="status"
                className="rounded-lg border border-amber-400/45 bg-amber-950/88 px-3 py-1.5 font-mono text-xs font-bold uppercase tracking-[0.1em] text-amber-200 shadow-lg"
              >
                Respawning in {Math.max(1, Math.ceil(localSnake.respawnTimerMs / 1000))}s...
              </div>
            )}
          </div>

          {/* Right: Live P2P Standings */}
          <aside
            data-testid="p2p-hud-scoreboard"
            aria-label="Live Match Scoreboard"
            className="min-w-[180px] max-w-[240px] rounded-xl border border-white/12 bg-[#090D16]/90 px-3 py-2 shadow-lg"
          >
            <div className="mb-1 flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.14em] text-neutral-400">
              <span>Players ({snapshot.snakes.filter((s) => s.connected).length})</span>
              <span>Score</span>
            </div>
            <div className="flex max-h-[210px] flex-col gap-1 overflow-y-auto">
              {sortedPlayers.map((entry) => {
                const skin = getSkinById(entry.skinId);
                const isLocal = entry.id === localPlayerId;
                return (
                  <div
                    key={entry.id}
                    data-testid={`p2p-score-row-${entry.id}`}
                    className={`flex items-center justify-between gap-2 text-xs ${
                      !entry.connected ? 'opacity-40' : entry.alive ? 'opacity-100' : 'opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: skin.primaryColor }}
                        aria-hidden="true"
                      />
                      <span
                        className={`truncate font-semibold ${
                          isLocal ? 'text-blue-300' : 'text-neutral-200'
                        }`}
                      >
                        {entry.name}
                      </span>
                      {entry.isHost && (
                        <Crown className="h-2.5 w-2.5 text-amber-300 shrink-0" aria-hidden="true" />
                      )}
                      {!entry.connected ? (
                        <span className="font-mono text-[9px] uppercase text-neutral-500">
                          LEFT
                        </span>
                      ) : !entry.alive ? (
                        <span className="font-mono text-[9px] uppercase text-amber-300">
                          {Math.max(1, Math.ceil(entry.respawnTimerMs / 1000))}s
                        </span>
                      ) : null}
                    </div>
                    <span
                      data-testid={`p2p-hud-score-${entry.id}`}
                      className="font-mono text-sm font-bold text-white tabular-nums shrink-0"
                    >
                      {entry.score}
                    </span>
                  </div>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* Non-blocking Local Pause Menu (Host simulation continues live for peers) */}
      {showPause && !showRoundEnd && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-black/70 px-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="p2p-pause-heading"
        >
          <div className="w-full max-w-xs rounded-2xl border border-white/12 bg-black/95 px-6 py-6 text-center shadow-2xl">
            <h2
              id="p2p-pause-heading"
              className="text-2xl font-extrabold uppercase tracking-[0.18em] text-white"
            >
              Match Menu
            </h2>
            <p className="mt-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-blue-400">
              Live WebRTC match stays active
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                data-testid="p2p-pause-resume-btn"
                onClick={onResume}
                className="flex h-11 w-full items-center justify-center rounded-lg bg-blue-600 text-sm font-semibold uppercase tracking-[0.12em] text-white hover:bg-blue-500 cursor-pointer"
              >
                Resume
              </button>
              {isHost && snapshot.isUnlimited && onEndMatch && (
                <button
                  type="button"
                  data-testid="p2p-pause-end-btn"
                  onClick={onEndMatch}
                  className="flex h-11 w-full items-center justify-center rounded-lg border border-amber-400/35 bg-amber-950/50 text-xs font-semibold uppercase tracking-[0.12em] text-amber-200 hover:bg-amber-900/60 cursor-pointer"
                >
                  End Match &amp; Scoreboard
                </button>
              )}
              {isHost && (
                <button
                  type="button"
                  data-testid="p2p-pause-lobby-btn"
                  onClick={onReturnToLobby}
                  className="flex h-11 w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-xs font-semibold uppercase tracking-[0.12em] text-white hover:bg-white/14 cursor-pointer"
                >
                  Return to Lobby
                </button>
              )}
              <button
                type="button"
                data-testid="p2p-pause-leave-btn"
                onClick={onLeaveOrClose}
                className="flex h-11 w-full items-center justify-center rounded-lg border border-rose-400/35 bg-rose-950/50 text-xs font-semibold uppercase tracking-[0.12em] text-rose-200 hover:bg-rose-900/60 cursor-pointer"
              >
                {isHost ? 'Close Room' : 'Leave Room'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Round Finished / Winner Screen */}
      {showRoundEnd && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-black/75 px-4 py-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="p2p-gameover-heading"
        >
          <div
            data-testid="p2p-gameover-card"
            className="w-full max-w-md rounded-2xl border-2 border-[#2A303D] bg-[#14171E] p-5 shadow-2xl max-h-[92dvh] overflow-y-auto"
          >
            <div className="rounded-lg bg-white px-4 py-3 text-center">
              <div className="flex items-center justify-center gap-2 text-[#0B0E14]">
                <Trophy className="h-5 w-5 text-amber-500" aria-hidden="true" />
                <h2
                  id="p2p-gameover-heading"
                  className="text-2xl font-black italic uppercase tracking-[0.12em] leading-none"
                >
                  {snapshot.isTie ? 'DRAW MATCH' : 'MATCH COMPLETE'}
                </h2>
              </div>
              <p
                data-testid="p2p-winner-banner"
                className="mt-1.5 font-mono text-xs font-bold uppercase tracking-[0.14em] text-blue-700"
              >
                {snapshot.isTie
                  ? 'Top players finished tied'
                  : `Winner: ${snapshot.winnerName ?? 'Player'}`}
              </p>
            </div>

            <div className="mt-4 max-h-[240px] overflow-y-auto divide-y divide-white/10 rounded-xl border border-white/10 bg-black/40 px-3">
              {sortedPlayers.map((entry, idx) => {
                const skin = getSkinById(entry.skinId);
                const isWinner = !snapshot.isTie && entry.id === snapshot.winnerId;
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono text-[11px] font-bold text-neutral-400 w-5">
                        #{idx + 1}
                      </span>
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0 border border-white/30"
                        style={{ backgroundColor: skin.primaryColor }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-semibold text-white">
                        {entry.name}
                      </span>
                      {isWinner && (
                        <span className="rounded bg-amber-400/20 border border-amber-400/50 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-amber-300">
                          Winner
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 font-mono shrink-0">
                      <span className="text-[10px] text-neutral-400">
                        {entry.kills}K / {entry.deaths}D
                      </span>
                      <span className="text-sm font-bold text-white tabular-nums">
                        {entry.score}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 flex flex-wrap gap-2.5">
              {isHost ? (
                <>
                  <button
                    type="button"
                    data-testid="p2p-play-again-btn"
                    onClick={onPlayAgain}
                    className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 text-xs font-bold uppercase tracking-[0.1em] text-white hover:bg-blue-500 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    data-testid="p2p-return-lobby-btn"
                    onClick={onReturnToLobby}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-4 text-xs font-bold uppercase tracking-[0.1em] text-white hover:bg-white/14 cursor-pointer"
                  >
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Lobby</span>
                  </button>
                  <button
                    type="button"
                    data-testid="p2p-end-close-btn"
                    onClick={onLeaveOrClose}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-950/50 px-3.5 text-xs font-bold uppercase tracking-[0.1em] text-rose-200 hover:bg-rose-900/60 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Close</span>
                  </button>
                </>
              ) : (
                <div className="flex w-full flex-col gap-2.5">
                  <div className="flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 font-mono text-[11px] text-neutral-300">
                    <RotateCcw className="h-3.5 w-3.5 animate-spin text-blue-400" aria-hidden="true" />
                    <span>Waiting for host to start again or return to lobby...</span>
                  </div>
                  <button
                    type="button"
                    data-testid="p2p-guest-leave-end-btn"
                    onClick={onLeaveOrClose}
                    className="flex h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-4 text-xs font-bold uppercase tracking-[0.1em] text-neutral-200 hover:bg-white/14 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Leave Room</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
