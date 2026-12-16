import { useEffect, useRef, type RefObject } from 'react';
import {
  Crown,
  Home,
  Magnet,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Shield,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { drawArenaDeathSnapshot, drawSkinPreview } from '../game/renderer';
import { getSkinById, type SnakeSkin } from '../game/skins';
import type {
  AchievementId,
  ArenaSnapshot,
  BackgroundThemeId,
  GameMode,
  GameState,
  RunSummary,
} from '../game/types';
import { Snake3DDeathPreview } from './Snake3DDeathPreview';

export interface BotHudScore {
  id: string;
  name: string;
  color: string;
  score: number;
  alive: boolean;
}

export interface PowerUpHudFlags {
  magnet: boolean;
  shield: boolean;
  speed: boolean;
  rat: boolean;
}

export interface LevelObjectiveHudInfo {
  title: string;
  progressLabel: string;
  completed: boolean;
}

export interface AbilityHudInfo {
  infiniteMagnetActive: boolean;
  doubleBitesActive: boolean;
  tripleFruitActive: boolean;
  infiniteShieldActive: boolean;
  eternalShieldEnabled: boolean;
  eternalShieldReady: boolean;
  eternalShieldCooldownMs: number;
}

interface GameOverlaysProps {
  gameState: GameState;
  gameMode: GameMode;
  playerName: string;
  activeLevelNumber: number | null;
  score: number;
  highScore: number;
  botScores: BotHudScore[];
  activePowerUpHud?: PowerUpHudFlags;
  levelObjectiveHud?: LevelObjectiveHudInfo | null;
  abilityHud?: AbilityHudInfo;
  magnetBarRef?: RefObject<HTMLDivElement | null>;
  shieldBarRef?: RefObject<HTMLDivElement | null>;
  speedBarRef?: RefObject<HTMLDivElement | null>;
  ratBarRef?: RefObject<HTMLDivElement | null>;
  isAudioMuted: boolean;
  isFullscreen: boolean;
  selectedSkinId: string;
  snake3dBackgroundId?: BackgroundThemeId;
  gameOverAnimationEnabled?: boolean;
  runSummary: RunSummary | null;
  pauseSelectedIndex: number;
  gameOverSelectedIndex: number;
  onPauseSelectedIndex: (idx: number) => void;
  onGameOverSelectedIndex: (idx: number) => void;
  onTogglePause: () => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onBackToPlayzone?: () => void;
  onLevelSelect: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onHoverSound: () => void;
  achievementToast?: {
    id: AchievementId;
    name: string;
    rewardCoins: number;
  } | null;
}

export function ResultPreviewCanvas({
  skin,
  dead,
  snapshot,
}: {
  skin: SnakeSkin;
  dead: boolean;
  snapshot?: ArenaSnapshot;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = 390;
    const height = 138;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (snapshot) {
      drawArenaDeathSnapshot(ctx, width, height, snapshot, skin, dead);
    } else {
      drawSkinPreview(ctx, width, height, skin, 0, dead, true);
    }
    ctx.restore();
  }, [skin, dead, snapshot]);

  return (
    <canvas
      ref={canvasRef}
      width={390}
      height={138}
      data-testid="gameover-arena-snapshot"
      className="block h-[118px] sm:h-[136px] w-full object-cover"
      aria-hidden="true"
    />
  );
}

export function GameOverlays({
  gameState,
  gameMode,
  playerName,
  activeLevelNumber,
  score,
  highScore,
  botScores,
  activePowerUpHud = { magnet: false, shield: false, speed: false, rat: false },
  levelObjectiveHud = null,
  abilityHud,
  magnetBarRef,
  shieldBarRef,
  speedBarRef,
  ratBarRef,
  isAudioMuted,
  isFullscreen,
  selectedSkinId,
  snake3dBackgroundId,
  gameOverAnimationEnabled = true,
  runSummary,
  pauseSelectedIndex,
  gameOverSelectedIndex,
  onPauseSelectedIndex,
  onGameOverSelectedIndex,
  onTogglePause,
  onResume,
  onRestart,
  onMainMenu,
  onBackToPlayzone,
  onLevelSelect,
  onToggleMute,
  onToggleFullscreen,
  onHoverSound,
  achievementToast = null,
}: GameOverlaysProps) {
  const isCustomPlayzoneMode =
    gameMode === 'limited' || gameMode === 'openworld' || gameMode === '3d';
  const showHud =
    !isCustomPlayzoneMode &&
    (gameState === 'playing' || gameState === 'paused' || gameState === 'dying');
  const showPauseOverlay = gameState === 'paused' && gameMode !== '3d';
  const suppressStandardGameOver =
    (gameMode === 'limited' &&
      (runSummary?.outcome === 'won' || Boolean(runSummary?.timeoutLost))) ||
    (gameMode === 'openworld' && runSummary?.outcome === 'won');
  const showGameOverOverlay =
    gameState === 'gameover' && !suppressStandardGameOver;
  const hasAnyPowerUpHud =
    activePowerUpHud.magnet ||
    activePowerUpHud.shield ||
    activePowerUpHud.speed ||
    activePowerUpHud.rat;
  const hasAnyAbilityHud = Boolean(
    abilityHud &&
      (abilityHud.infiniteMagnetActive ||
        abilityHud.doubleBitesActive ||
        abilityHud.tripleFruitActive ||
        abilityHud.infiniteShieldActive ||
        abilityHud.eternalShieldEnabled),
  );

  const summarySkin = getSkinById(runSummary?.skinId ?? selectedSkinId);
  const isVictory =
    (runSummary?.mode === 'bots' || runSummary?.mode === 'level') &&
    runSummary.outcome === 'won';
  const isLevelGameOver = runSummary?.mode === 'level' && !isVictory;

  const activePlayerSkin = getSkinById(selectedSkinId);
  const panelParticipants =
    gameMode === 'single'
      ? [
          {
            id: 'player',
            name: playerName || 'Player',
            color: activePlayerSkin.primaryColor,
            score,
            alive: gameState !== 'dying',
            isLocal: true,
          },
        ]
      : botScores.map((entry) => ({
          id: entry.id,
          name:
            entry.id === 'player'
              ? playerName || entry.name || 'Player'
              : entry.name,
          color: entry.color,
          score: entry.score,
          alive: entry.alive,
          isLocal: entry.id === 'player',
        }));

  return (
    <>
      {/* Unobtrusive Top Perimeter HUD */}
      {showHud && (
        <div
          className="fixed inset-x-0 top-0 z-10 flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 pointer-events-none"
          aria-label="Game HUD"
        >
          {/* Left: Score / Level + Utility Controls + Stacked Active Power-Up Bars */}
          <div className="flex flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-baseline gap-4 rounded-lg bg-[#090D16]/90 px-3.5 py-2 border border-white/10">
                {gameMode === 'level' && activeLevelNumber !== null && (
                  <span
                    data-testid="hud-level-badge"
                    className="font-mono text-xs font-bold uppercase tracking-wider text-amber-300"
                  >
                    LVL {activeLevelNumber}
                  </span>
                )}
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-400">
                    Score
                  </span>
                  <span
                    data-testid="hud-score"
                    className="font-mono text-xl font-bold text-white tabular-nums leading-none"
                  >
                    {score}
                  </span>
                </div>
                {gameMode === 'single' && (
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-neutral-500">
                      Best
                    </span>
                    <span
                      data-testid="hud-best"
                      className="font-mono text-base font-semibold text-blue-400 tabular-nums leading-none"
                    >
                      {highScore}
                    </span>
                  </div>
                )}
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={isAudioMuted ? 'Unmute Audio' : 'Mute Audio'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleMute();
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-black/70 text-neutral-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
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
                  aria-label={gameState === 'paused' ? 'Resume Game' : 'Pause Game'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTogglePause();
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-black/70 text-neutral-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <Pause className="h-4 w-4" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleFullscreen();
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 bg-black/70 text-neutral-300 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {gameMode === 'level' && levelObjectiveHud && (
              <div
                data-testid="hud-level-objective"
                className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs ${
                  levelObjectiveHud.completed
                    ? 'border-emerald-400/50 bg-emerald-950/90 text-emerald-100'
                    : 'border-amber-400/35 bg-[#090D16]/90 text-amber-100'
                }`}
              >
                <Target
                  className={`h-3.5 w-3.5 shrink-0 ${
                    levelObjectiveHud.completed ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-semibold text-white">
                  {levelObjectiveHud.title}
                </span>
                <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                  {levelObjectiveHud.progressLabel}
                </span>
              </div>
            )}

            {hasAnyAbilityHud && abilityHud && (
              <div
                data-testid="hud-abilities-strip"
                className="flex flex-wrap items-center gap-1.5"
              >
                {abilityHud.infiniteShieldActive && (
                  <div
                    data-testid="hud-ability-infinite-shield"
                    className="flex items-center gap-1 rounded-lg border border-amber-300/70 bg-gradient-to-r from-purple-950/92 to-amber-950/88 px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.28)]"
                  >
                    <Shield className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
                    <span>Inf. Shield</span>
                  </div>
                )}
                {!abilityHud.infiniteShieldActive && abilityHud.eternalShieldEnabled && (
                  <div
                    data-testid="hud-ability-eternal-shield"
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider ${
                      abilityHud.eternalShieldReady
                        ? 'border-cyan-400/55 bg-cyan-950/90 text-cyan-200 shadow-[0_0_12px_rgba(34,211,238,0.28)]'
                        : 'border-white/15 bg-[#090D16]/90 text-neutral-300'
                    }`}
                  >
                    <Shield
                      className={`h-3 w-3 shrink-0 ${
                        abilityHud.eternalShieldReady ? 'text-cyan-300' : 'text-neutral-400'
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      {abilityHud.eternalShieldReady
                        ? 'Shield Ready'
                        : `Shield ${Math.max(1, Math.ceil(abilityHud.eternalShieldCooldownMs / 1000))}s`}
                    </span>
                  </div>
                )}
                {abilityHud.infiniteMagnetActive && (
                  <div
                    data-testid="hud-ability-infinite-magnet"
                    className="flex items-center gap-1 rounded-lg border border-rose-400/45 bg-rose-950/88 px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-rose-200"
                  >
                    <Magnet className="h-3 w-3 shrink-0 text-rose-300" aria-hidden="true" />
                    <span>Inf. Magnet</span>
                  </div>
                )}
                {abilityHud.tripleFruitActive && (
                  <div
                    data-testid="hud-ability-triple-fruit"
                    className="flex items-center gap-1 rounded-lg border border-amber-300/70 bg-gradient-to-r from-emerald-950/92 via-purple-950/90 to-amber-950/88 px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-amber-200 shadow-[0_0_12px_rgba(52,211,153,0.26)]"
                  >
                    <Crown className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
                    <span>3x Fruit</span>
                  </div>
                )}
                {!abilityHud.tripleFruitActive && abilityHud.doubleBitesActive && (
                  <div
                    data-testid="hud-ability-double-bites"
                    className="flex items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-950/88 px-2.5 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-amber-200"
                  >
                    <span>2x Bites</span>
                  </div>
                )}
              </div>
            )}

            {/* Active Power-Up & Wild Rat Progress Bars (independent, visual bar only — NO numeric timers) */}
            {hasAnyPowerUpHud && (
              <div
                data-testid="hud-powerups-stack"
                aria-label="Active Power-Ups"
                className="flex flex-col gap-1.5"
              >
                {activePowerUpHud.magnet && (
                  <div
                    data-testid="hud-bar-magnet"
                    className="flex w-[164px] flex-col gap-1 rounded-lg border border-rose-400/35 bg-black/84 px-2.5 py-1.5 shadow-md"
                  >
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
                        ref={magnetBarRef}
                        data-testid="hud-bar-magnet-fill"
                        className="h-full w-full origin-left rounded-full bg-gradient-to-r from-rose-500 to-sky-400 transition-none"
                        style={{ transform: 'scaleX(1)' }}
                      />
                    </div>
                  </div>
                )}

                {activePowerUpHud.shield && (
                  <div
                    data-testid="hud-bar-shield"
                    className="flex w-[164px] flex-col gap-1 rounded-lg border border-cyan-400/35 bg-black/84 px-2.5 py-1.5 shadow-md"
                  >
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
                        ref={shieldBarRef}
                        data-testid="hud-bar-shield-fill"
                        className="h-full w-full origin-left rounded-full bg-gradient-to-r from-cyan-400 to-sky-200 transition-none"
                        style={{ transform: 'scaleX(1)' }}
                      />
                    </div>
                  </div>
                )}

                {activePowerUpHud.speed && (
                  <div
                    data-testid="hud-bar-speed"
                    className="flex w-[164px] flex-col gap-1 rounded-lg border border-amber-400/45 bg-black/84 px-2.5 py-1.5 shadow-md"
                  >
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
                        ref={speedBarRef}
                        data-testid="hud-bar-speed-fill"
                        className="h-full w-full origin-left rounded-full bg-gradient-to-r from-amber-400 to-yellow-200 transition-none"
                        style={{ transform: 'scaleX(1)' }}
                      />
                    </div>
                  </div>
                )}

                {activePowerUpHud.rat && (
                  <div
                    data-testid="hud-bar-rat"
                    className="flex w-[164px] flex-col gap-1 rounded-lg border border-white/45 bg-black/84 px-2.5 py-1.5 shadow-md"
                  >
                    <div className="flex items-center gap-1.5">
                      <svg
                        viewBox="0 0 24 24"
                        className="h-3.5 w-3.5 shrink-0"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M3 16c2 2 4 0 5-2"
                          stroke="#F472B6"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                        <ellipse cx="13" cy="13" rx="6.5" ry="4" fill="#D1D5DB" />
                        <circle cx="15" cy="9" r="2.2" fill="#F9A8D4" stroke="#6B7280" strokeWidth="1" />
                        <circle cx="20" cy="13" r="1.1" fill="#FB7185" />
                      </svg>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white">
                        Wild Rat
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        ref={ratBarRef}
                        data-testid="hud-bar-rat-fill"
                        className="h-full w-full origin-left rounded-full bg-white transition-none shadow-[0_0_8px_rgba(255,255,255,0.85)]"
                        style={{ transform: 'scaleX(1)' }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Compact Upper-Right Player & Score Panel */}
          <aside
            data-testid="compact-player-panel"
            aria-label="Active Players Score Panel"
            className="min-w-[164px] max-w-[216px] rounded-xl border border-white/12 bg-[#090D16]/90 px-3 py-2 shadow-lg"
          >
            <div className="flex max-h-[196px] flex-col gap-1 overflow-y-auto pr-0.5 pointer-events-auto">
              {panelParticipants.map((entry) => (
                <div
                  key={entry.id}
                  data-testid={`panel-row-${entry.id}`}
                  className={`flex items-center justify-between gap-3 text-xs ${
                    entry.alive ? 'opacity-100' : 'opacity-45'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: entry.color }}
                      aria-hidden="true"
                    />
                    <span
                      className={`truncate font-semibold ${
                        entry.isLocal ? 'text-blue-300' : 'text-neutral-200'
                      }`}
                    >
                      {entry.name}
                    </span>
                    {!entry.alive && (
                      <span className="font-mono text-[9px] uppercase text-neutral-500 shrink-0">
                        OUT
                      </span>
                    )}
                  </div>
                  <span
                    data-testid={`hud-score-${entry.id}`}
                    className="font-mono text-sm font-bold text-white tabular-nums shrink-0"
                  >
                    {entry.score}
                  </span>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* Non-blocking Mid-Match Achievement Unlock Toast */}
      {showHud && achievementToast && (
        <div
          data-testid="hud-achievement-toast"
          role="status"
          className="fixed left-1/2 top-16 sm:top-4 z-20 -translate-x-1/2 pointer-events-none flex items-center gap-2 rounded-xl border border-amber-400/50 bg-[#090D16]/95 px-3.5 py-2 shadow-[0_12px_32px_rgba(0,0,0,0.75)]"
        >
          <Trophy className="h-4 w-4 text-amber-300 shrink-0" aria-hidden="true" />
          <div className="flex items-baseline gap-2 whitespace-nowrap">
            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Unlocked
            </span>
            <span className="text-xs font-bold text-white">
              {achievementToast.name}
            </span>
            <span className="font-mono text-[11px] font-bold text-amber-200 tabular-nums">
              +{achievementToast.rewardCoins}
            </span>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {showPauseOverlay && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-black/75 px-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-heading"
        >
          <div className="flex w-full max-w-xs flex-col items-center rounded-2xl border border-white/12 bg-black/95 px-7 py-7">
            <img
              src="/assets/aistudio/image_ffaae28a.png"
              alt="SERPERA"
              draggable={false}
              className="mb-3 h-14 w-14 aspect-square object-contain rounded-lg select-none"
            />
            <h2
              id="pause-heading"
              className="text-3xl font-extrabold tracking-[0.2em] uppercase text-white pl-[0.2em]"
            >
              PAUSED
            </h2>
            <p className="mt-2.5 text-center font-mono text-xs tracking-[0.14em] uppercase text-blue-400">
              PRESS SPACE TO RESUME
            </p>

            <div className="mt-7 flex w-full flex-col gap-2.5">
              {[
                { label: 'Resume', action: onResume, primary: true },
                {
                  label:
                    gameMode === 'level'
                      ? 'Retry Level'
                      : gameMode === 'bots'
                        ? 'Restart Match'
                        : 'Restart',
                  action: onRestart,
                  primary: false,
                },
                {
                  label:
                    gameMode === 'level'
                      ? 'Level Select'
                      : gameMode === 'limited' || gameMode === 'openworld'
                        ? 'Back to Playzone'
                        : 'Main Menu',
                  action:
                    gameMode === 'level'
                      ? onLevelSelect
                      : gameMode === 'limited' || gameMode === 'openworld'
                        ? (onBackToPlayzone ?? onMainMenu)
                        : onMainMenu,
                  primary: false,
                },
              ].map((btn, idx) => {
                const selected = pauseSelectedIndex === idx;
                return (
                  <button
                    key={btn.label}
                    type="button"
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

      {/* Cinematic Floating Game Over / Victory Card */}
      {showGameOverOverlay && (
        <div
          className={`${gameOverAnimationEnabled ? 'animate-gameover-backdrop ' : ''}fixed inset-0 z-20 flex items-center justify-center bg-black/74 px-4 py-5`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="gameover-heading"
        >
          <div
            data-testid="gameover-card"
            className={`${gameOverAnimationEnabled ? 'animate-result-card ' : '-rotate-[1.1deg] '}flex w-full max-w-[432px] max-h-[92dvh] flex-col overflow-y-auto rounded-2xl border-2 border-[#2A303D] bg-[#14171E] p-3.5 sm:p-4 shadow-[0_28px_72px_rgba(0,0,0,0.92)]`}
          >
            {/* Top Mini-Arena Preview Window (Full 3D Showcase for 3D Snake Mode) */}
            <div className="relative overflow-hidden rounded-xl border-2 border-blue-500/85 bg-[#05070B]">
              {runSummary?.mode === '3d' ? (
                <Snake3DDeathPreview
                  skin={summarySkin}
                  snapshot={runSummary.arenaSnapshot}
                  backgroundId={snake3dBackgroundId}
                  deathReason={runSummary.deathReason}
                />
              ) : (
                <ResultPreviewCanvas
                  skin={summarySkin}
                  dead={!isVictory}
                  snapshot={runSummary?.arenaSnapshot}
                />
              )}
              <div className="absolute bottom-2 left-2.5 flex items-center gap-1.5 rounded-md bg-black/80 px-2 py-0.5 border border-white/12">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: summarySkin.primaryColor }}
                  aria-hidden="true"
                />
                <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-neutral-200">
                  {summarySkin.name}
                </span>
              </div>
            </div>

            {/* High-Contrast Arcade Banner Strip */}
            <div className="mt-3 rounded-lg bg-white px-4 py-2 text-center shadow-inner">
              <h2
                id="gameover-heading"
                className="text-2xl sm:text-3xl font-black italic tracking-[0.12em] uppercase text-[#0B0E14] leading-none"
              >
                {isVictory ? 'VICTORY' : 'GAME OVER'}
              </h2>
              {isLevelGameOver ? (
                <p className="mt-1 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-600">
                  Level {runSummary?.levelNumber ?? activeLevelNumber} Failed · No Coins Earned
                </p>
              ) : runSummary?.mode === 'bots' ? (
                <p className="mt-1 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-600">
                  {isVictory ? 'All Rivals Eliminated' : 'You Were Eliminated'}
                </p>
              ) : runSummary?.mode === 'limited' ? (
                <p className="mt-1 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-600">
                  Food {runSummary.foodCollected ?? 0}/{runSummary.foodGoal ?? 0} · Collision
                </p>
              ) : runSummary?.mode === 'openworld' ? (
                <p
                  data-testid="gameover-collision-detail"
                  className="mt-1 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-600"
                >
                  {runSummary.deathReason === 'boundary'
                    ? `Hit Red Boundary · ${runSummary.botsEliminated ?? 0} Bots Defeated`
                    : runSummary.deathReason === 'self'
                      ? `Self Collision · ${runSummary.botsEliminated ?? 0} Bots Defeated`
                      : runSummary.killerName
                        ? `Eliminated by ${runSummary.killerName} · ${runSummary.botsEliminated ?? 0} Bots Defeated`
                        : `Collision in Open World · ${runSummary.botsEliminated ?? 0} Bots Defeated`}
                </p>
              ) : runSummary?.mode === '3d' ? (
                <p
                  data-testid="gameover-collision-detail"
                  className="mt-1 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-600"
                >
                  {runSummary.deathReason === 'boundary'
                    ? `Hit Red Boundary · ${runSummary.kills ?? 0} Kills`
                    : runSummary.deathReason === 'self'
                      ? `Self Collision · ${runSummary.kills ?? 0} Kills`
                      : runSummary.killerName
                        ? `Eliminated by ${runSummary.killerName} · ${runSummary.kills ?? 0} Kills`
                        : `Collision in 3D World · ${runSummary.kills ?? 0} Kills`}
                </p>
              ) : runSummary?.isNewRecord ? (
                <p className="mt-1 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-blue-600">
                  New High Score
                </p>
              ) : null}
            </div>

            {/* Arena Standings (compact) */}
            {(runSummary?.mode === 'bots' ||
              runSummary?.mode === 'level' ||
              (runSummary?.mode === '3d' &&
                (runSummary.standings?.length ?? 0) > 1)) && (
              <div className="mt-3 max-h-[212px] overflow-y-auto divide-y divide-white/10 rounded-xl border border-white/10 bg-black/40 px-3">
                {(runSummary.standings ?? []).map((entry) => {
                  const sSkin = getSkinById(entry.skinId);
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-2 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0 border border-white/25"
                          style={{ backgroundColor: entry.color }}
                          aria-hidden="true"
                        />
                        <span className="truncate font-semibold text-white">
                          {entry.name}
                        </span>
                        <span className="hidden sm:inline truncate font-mono text-[10px] text-neutral-400">
                          {sSkin.name}
                        </span>
                        <span
                          className={`font-mono text-[10px] uppercase shrink-0 ${
                            entry.alive ? 'text-blue-400' : 'text-neutral-500'
                          }`}
                        >
                          {entry.alive ? 'Alive' : 'Out'}
                        </span>
                      </div>
                      <span className="font-mono text-sm font-bold text-white tabular-nums shrink-0">
                        {entry.score}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bottom Score + Action Row */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-4">
                <div className="flex flex-col">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                    Score
                  </span>
                  <span
                    data-testid="gameover-score"
                    className="font-mono text-xl font-extrabold text-white tabular-nums leading-tight"
                  >
                    {runSummary?.score ?? score}
                  </span>
                </div>
                {(runSummary?.mode === 'openworld' || runSummary?.mode === '3d') && (
                  <>
                    <div className="h-7 w-px bg-white/12" aria-hidden="true" />
                    <div className="flex flex-col">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                        Length
                      </span>
                      <span
                        data-testid="gameover-length"
                        className="font-mono text-xl font-extrabold text-cyan-300 tabular-nums leading-tight"
                      >
                        {runSummary.length}
                      </span>
                    </div>
                  </>
                )}
                <div className="h-7 w-px bg-white/12" aria-hidden="true" />
                <div className="flex flex-col">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                    {isLevelGameOver ? 'Level Best' : 'Best'}
                  </span>
                  <span
                    data-testid="gameover-best"
                    className="font-mono text-xl font-extrabold text-blue-400 tabular-nums leading-tight"
                  >
                    {runSummary?.bestScore ?? highScore}
                  </span>
                </div>
              </div>

              <div className="flex w-full sm:w-auto items-center gap-2 sm:flex-initial justify-end">
                <button
                  type="button"
                  data-testid="gameover-primary-button"
                  data-start="true"
                  onMouseEnter={() => {
                    if (!isFullscreen && gameOverSelectedIndex !== 0) {
                      onHoverSound();
                      onGameOverSelectedIndex(0);
                    }
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onRestart();
                  }}
                  className={`flex h-10 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-bold uppercase tracking-[0.1em] transition-all duration-150 hover:translate-y-[-1px] active:translate-y-0 cursor-pointer whitespace-nowrap ${
                    gameOverSelectedIndex === 0
                      ? 'bg-blue-500 text-white border border-blue-300 ring-2 ring-blue-400/80'
                      : 'bg-blue-600 text-white border border-blue-500 hover:bg-blue-500'
                  }`}
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  <span>{isLevelGameOver ? 'Retry' : 'Play Again'}</span>
                </button>
                <button
                  type="button"
                  data-testid="gameover-secondary-button"
                  onMouseEnter={() => {
                    if (!isFullscreen && gameOverSelectedIndex !== 1) {
                      onHoverSound();
                      onGameOverSelectedIndex(1);
                    }
                  }}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (isLevelGameOver) {
                      onLevelSelect();
                    } else if (
                      gameMode === 'limited' ||
                      gameMode === 'openworld' ||
                      gameMode === '3d'
                    ) {
                      (onBackToPlayzone ?? onMainMenu)();
                    } else {
                      onMainMenu();
                    }
                  }}
                  className={`flex h-10 flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-bold uppercase tracking-[0.1em] transition-all duration-150 hover:translate-y-[-1px] active:translate-y-0 cursor-pointer whitespace-nowrap ${
                    gameOverSelectedIndex === 1
                      ? 'bg-white/18 text-white border border-blue-400 ring-2 ring-blue-400/80'
                      : 'bg-[#212632] text-neutral-200 border border-white/15 hover:bg-white/12 hover:text-white'
                  }`}
                >
                  <Home className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {isLevelGameOver
                      ? 'Level Select'
                      : gameMode === 'limited' ||
                          gameMode === 'openworld' ||
                          gameMode === '3d'
                        ? 'Playzone'
                        : 'Main Menu'}
                  </span>
                </button>
              </div>
            </div>

            <p className="mt-2.5 text-center font-mono text-[10px] tracking-[0.1em] text-neutral-500 uppercase">
              {isLevelGameOver
                ? 'Press Enter to Retry · Esc Level Select'
                : gameMode === 'limited' ||
                    gameMode === 'openworld' ||
                    gameMode === '3d'
                  ? 'Press Enter to Play Again · Esc Playzone'
                  : 'Press Enter to Play Again · Esc Main Menu'}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
