import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Music,
  Play,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BACKGROUND_THEMES, getBackgroundById } from '../game/backgrounds';
import {
  buildOwnedEffectOptions,
  commitCustomNumberDraft,
  getModeSetupRowLayout,
  LIMITED_FOOD_GOAL_PRESETS,
  LIMITED_TIME_PRESETS,
  OPEN_WORLD_BOT_PRESETS,
  parseCustomNumberInput,
  SNAKE_3D_BOT_PRESETS,
  SNAKE_3D_SPEED_PRESETS,
} from '../game/modeSetupNav';
import { getMusicTrackById, MUSIC_TRACKS } from '../game/musicTracks';
import { syncContainerScrollToTarget } from '../game/scrollSync';
import { VISUAL_EFFECT_CATALOG } from '../game/shopCatalog';
import { getSkinById, SNAKE_SKINS } from '../game/skins';
import type {
  EatParticleStyleSetting,
  LimitedTimeConfig,
  MusicTrackId,
  OpenWorldConfig,
  PlayerSaveDataV2,
  Snake3DConfig,
  SpeedPreset,
} from '../game/types';
import { CosmeticPreviewBox } from './CosmeticPreviewBox';

export {
  LIMITED_FOOD_GOAL_PRESETS,
  LIMITED_TIME_PRESETS,
  OPEN_WORLD_BOT_PRESETS,
  SNAKE_3D_BOT_PRESETS,
  SNAKE_3D_SPEED_PRESETS,
};

type ModeSettingsProps =
  | {
      mode: 'limited';
      saveData: PlayerSaveDataV2;
      config: LimitedTimeConfig;
      previewingTrackId: MusicTrackId | null;
      focusRow: number;
      actionCol: 0 | 1;
      isFullscreen: boolean;
      onFocusChange: (row: number, actionCol?: 0 | 1) => void;
      onUpdateConfig: (patch: Partial<LimitedTimeConfig>) => void;
      onToggleTrackPreview: (trackId: MusicTrackId) => void;
      onStartGame: () => void;
      onBack: () => void;
    }
  | {
      mode: 'openworld';
      saveData: PlayerSaveDataV2;
      config: OpenWorldConfig;
      previewingTrackId: MusicTrackId | null;
      focusRow: number;
      actionCol: 0 | 1;
      isFullscreen: boolean;
      onFocusChange: (row: number, actionCol?: 0 | 1) => void;
      onUpdateConfig: (patch: Partial<OpenWorldConfig>) => void;
      onToggleTrackPreview: (trackId: MusicTrackId) => void;
      onStartGame: () => void;
      onBack: () => void;
    }
  | {
      mode: '3d';
      saveData: PlayerSaveDataV2;
      config: Snake3DConfig;
      previewingTrackId: MusicTrackId | null;
      focusRow: number;
      actionCol: 0 | 1;
      isFullscreen: boolean;
      onFocusChange: (row: number, actionCol?: 0 | 1) => void;
      onUpdateConfig: (patch: Partial<Snake3DConfig>) => void;
      onToggleTrackPreview: (trackId: MusicTrackId) => void;
      onStartGame: () => void;
      onBack: () => void;
    };

export function ModeSettingsScreen(props: ModeSettingsProps) {
  const {
    mode,
    saveData,
    config,
    previewingTrackId,
    focusRow,
    actionCol,
    isFullscreen,
    onFocusChange,
    onToggleTrackPreview,
    onStartGame,
    onBack,
  } = props;

  const [showLockedDrawer, setShowLockedDrawer] = useState(false);
  const dialogScrollRef = useRef<HTMLDivElement | null>(null);
  const layout = useMemo(() => getModeSetupRowLayout(mode), [mode]);
  const [customTimeDraft, setCustomTimeDraft] = useState(() =>
    mode === 'limited' ? String(props.config.timeLimitSeconds) : '60',
  );
  const [customGoalDraft, setCustomGoalDraft] = useState(() =>
    mode === 'limited' ? String(props.config.foodGoal) : '15',
  );
  const propTimeLimit = mode === 'limited' ? props.config.timeLimitSeconds : 60;
  const propFoodGoal = mode === 'limited' ? props.config.foodGoal : 15;

  useEffect(() => {
    if (mode === 'limited') {
      setCustomTimeDraft(String(propTimeLimit));
    }
  }, [mode, propTimeLimit]);

  useEffect(() => {
    if (mode === 'limited') {
      setCustomGoalDraft(String(propFoodGoal));
    }
  }, [mode, propFoodGoal]);

  useEffect(() => {
    const container = dialogScrollRef.current;
    if (!container) return;
    if (focusRow === 0) {
      syncContainerScrollToTarget(container, null, { edge: 'top' });
      return;
    }
    const rowEl = container.querySelector<HTMLElement>(
      `[data-modesetup-row="${focusRow}"]`,
    );
    syncContainerScrollToTarget(container, rowEl, { margin: 14 });
  }, [focusRow, mode]);

  const ownedSkins = useMemo(() => {
    const ownedSet = new Set(saveData.ownedSkins);
    const list = SNAKE_SKINS.filter((s) => ownedSet.has(s.id));
    return list.length > 0 ? list : [SNAKE_SKINS[0]];
  }, [saveData.ownedSkins]);

  const lockedSkinCount = SNAKE_SKINS.length - ownedSkins.length;

  const ownedBackgrounds = useMemo(() => {
    const ownedSet = new Set(saveData.ownedBackgrounds);
    const list = BACKGROUND_THEMES.filter((b) => ownedSet.has(b.id));
    return list.length > 0 ? list : [BACKGROUND_THEMES[0]];
  }, [saveData.ownedBackgrounds]);

  const lockedBgCount = BACKGROUND_THEMES.length - ownedBackgrounds.length;

  const ownedEffects = useMemo(
    () => buildOwnedEffectOptions(saveData.ownedVisualEffects),
    [saveData.ownedVisualEffects],
  );
  const lockedEffectCount = Math.max(
    0,
    VISUAL_EFFECT_CATALOG.length - (ownedEffects.length - 1),
  );

  const ownedMusic = useMemo(() => {
    const ownedSet = new Set(saveData.ownedMusic);
    const list = MUSIC_TRACKS.filter((m) => ownedSet.has(m.id));
    return list.length > 0 ? list : [MUSIC_TRACKS[0]];
  }, [saveData.ownedMusic]);

  const lockedMusicCount = MUSIC_TRACKS.length - ownedMusic.length;

  const currentSkin = useMemo(() => {
    const found = ownedSkins.find((s) => s.id === config.skinId);
    return found ?? ownedSkins[0] ?? getSkinById(config.skinId);
  }, [ownedSkins, config.skinId]);

  const currentBg = useMemo(() => {
    const found = ownedBackgrounds.find((b) => b.id === config.backgroundId);
    return (
      found ?? ownedBackgrounds[0] ?? getBackgroundById(config.backgroundId)
    );
  }, [ownedBackgrounds, config.backgroundId]);

  const currentEffect = useMemo(() => {
    const found = ownedEffects.find((e) => e.id === config.effectId);
    return found ?? ownedEffects[0];
  }, [ownedEffects, config.effectId]);

  const currentTrack = useMemo(() => {
    const found = ownedMusic.find((m) => m.id === config.musicTrackId);
    return found ?? ownedMusic[0] ?? getMusicTrackById(config.musicTrackId);
  }, [ownedMusic, config.musicTrackId]);

  const updateShared = (patch: {
    skinId?: string;
    backgroundId?: typeof config.backgroundId;
    effectId?: EatParticleStyleSetting;
    musicTrackId?: MusicTrackId;
    musicEnabled?: boolean;
    sfxEnabled?: boolean;
  }) => {
    if (mode === 'limited') {
      props.onUpdateConfig(patch);
    } else if (mode === 'openworld') {
      props.onUpdateConfig(patch);
    } else {
      props.onUpdateConfig(patch);
    }
  };

  const stepSkin = (delta: number) => {
    const idx = Math.max(
      0,
      ownedSkins.findIndex((s) => s.id === currentSkin.id),
    );
    const nextIdx = (idx + delta + ownedSkins.length) % ownedSkins.length;
    updateShared({ skinId: ownedSkins[nextIdx].id });
  };

  const stepBg = (delta: number) => {
    const idx = Math.max(
      0,
      ownedBackgrounds.findIndex((b) => b.id === currentBg.id),
    );
    const nextIdx =
      (idx + delta + ownedBackgrounds.length) % ownedBackgrounds.length;
    updateShared({ backgroundId: ownedBackgrounds[nextIdx].id });
  };

  const stepEffect = (delta: number) => {
    const idx = Math.max(
      0,
      ownedEffects.findIndex((e) => e.id === currentEffect.id),
    );
    const nextIdx = (idx + delta + ownedEffects.length) % ownedEffects.length;
    updateShared({ effectId: ownedEffects[nextIdx].id });
  };

  const stepMusic = (delta: number) => {
    const idx = Math.max(
      0,
      ownedMusic.findIndex((m) => m.id === currentTrack.id),
    );
    const nextIdx = (idx + delta + ownedMusic.length) % ownedMusic.length;
    updateShared({ musicTrackId: ownedMusic[nextIdx].id });
  };

  const isPreviewing = previewingTrackId === currentTrack.id;

  const rowFocusClass = (row: number) =>
    focusRow === row
      ? 'border-blue-400 bg-blue-500/12 ring-1 ring-blue-400/60'
      : 'border-white/10 bg-white/[0.03]';

  const hoverRow = (row: number) => {
    if (!isFullscreen && focusRow !== row) {
      onFocusChange(row);
    }
  };

  const kickerText =
    mode === 'limited'
      ? 'PLAYZONE · TIMED CHALLENGE'
      : mode === 'openworld'
        ? 'PLAYZONE · BATTLE ARENA'
        : 'PLAYZONE · 3D ARENA';

  const titleText =
    mode === 'limited'
      ? 'Limited Time Settings'
      : mode === 'openworld'
        ? 'Open World Settings'
        : '3D Snake Settings';

  return (
    <main className="fixed inset-0 z-10 flex items-center justify-center px-4 py-3 pointer-events-none">
      <div
        ref={dialogScrollRef}
        className="pointer-events-auto w-full max-w-xl rounded-2xl border border-white/12 bg-black/92 px-6 py-4 sm:px-7 sm:py-5 max-h-[95dvh] overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mode-settings-heading"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-blue-400">
              {kickerText}
            </span>
            <h2
              id="mode-settings-heading"
              className="mt-0.5 text-xl sm:text-2xl font-bold uppercase tracking-[0.14em] text-white"
            >
              {titleText}
            </h2>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setShowLockedDrawer((v) => !v);
            }}
            data-testid="mode-locked-toggle"
            className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-neutral-300 hover:bg-white/10 cursor-pointer shrink-0"
          >
            <Lock className="h-3 w-3 text-amber-300" aria-hidden="true" />
            <span>
              {showLockedDrawer
                ? 'Hide Locked'
                : `Locked (${lockedSkinCount + lockedBgCount + lockedEffectCount + lockedMusicCount})`}
            </span>
          </button>
        </div>

        {/* Live Cosmetic Preview Box (Active Skin + Background + Visual Effect) */}
        <div className="mt-2.5 flex flex-col sm:flex-row items-center gap-3 rounded-xl border border-white/12 bg-white/[0.03] p-2.5">
          <CosmeticPreviewBox
            skinId={currentSkin.id}
            backgroundId={currentBg.id}
            effectStyle={currentEffect.id}
            width={216}
            height={72}
            testId="mode-live-preview-box"
            className="w-full sm:w-[216px] h-[72px]"
            ariaLabel={`Live preview: ${currentSkin.name} snake on ${currentBg.name} background with ${currentEffect.name} effects`}
          />
          <div className="min-w-0 flex-1 w-full space-y-0.5 text-left">
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-blue-300">
              Equipped Loadout Preview
            </div>
            <div className="truncate text-xs text-neutral-200">
              <span className="text-neutral-400">Snake: </span>
              <span className="font-semibold text-white">{currentSkin.name}</span>
            </div>
            <div className="truncate text-xs text-neutral-200">
              <span className="text-neutral-400">Background: </span>
              <span className="font-semibold text-white">{currentBg.name}</span>
            </div>
            <div className="truncate text-xs text-neutral-200">
              <span className="text-neutral-400">Effects: </span>
              <span className="font-semibold text-white">{currentEffect.name}</span>
            </div>
          </div>
        </div>

        {/* Owned Cosmetics & Session Audio Selectors */}
        <div className="mt-2.5 space-y-1.5">
          {/* Snake Skin Selector (Owned Only) */}
          <div
            data-modesetup-row={String(layout.skinRow)}
            onMouseEnter={() => hoverRow(layout.skinRow)}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-1.5 transition-colors ${rowFocusClass(layout.skinRow)}`}
          >
            <div className="min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                Snake Skin ({ownedSkins.length} Owned)
              </div>
              <div className="mt-0.5 flex items-center gap-2">
                <span
                  data-testid="mode-selected-skin-name"
                  className="truncate text-sm font-semibold text-white"
                >
                  {currentSkin.name}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Previous Owned Skin"
                data-testid="mode-skin-prev"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFocusChange(layout.skinRow);
                  stepSkin(-1);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-white hover:bg-white/14 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next Owned Skin"
                data-testid="mode-skin-next"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFocusChange(layout.skinRow);
                  stepSkin(1);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-white hover:bg-white/14 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Background Selector (Owned Only) */}
          <div
            data-modesetup-row={String(layout.backgroundRow)}
            onMouseEnter={() => hoverRow(layout.backgroundRow)}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-1.5 transition-colors ${rowFocusClass(layout.backgroundRow)}`}
          >
            <div className="min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                Background ({ownedBackgrounds.length} Owned)
              </div>
              <div className="mt-0.5 flex items-center gap-2">
                <span
                  data-testid="mode-selected-bg-name"
                  className="truncate text-sm font-semibold text-white"
                >
                  {currentBg.name}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Previous Owned Background"
                data-testid="mode-bg-prev"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFocusChange(layout.backgroundRow);
                  stepBg(-1);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-white hover:bg-white/14 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next Owned Background"
                data-testid="mode-bg-next"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFocusChange(layout.backgroundRow);
                  stepBg(1);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-white hover:bg-white/14 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Visual Effects Selector (Owned Only) */}
          <div
            data-modesetup-row={String(layout.effectRow)}
            onMouseEnter={() => hoverRow(layout.effectRow)}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-1.5 transition-colors ${rowFocusClass(layout.effectRow)}`}
          >
            <div className="min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                Effects ({ownedEffects.length - 1} Owned)
              </div>
              <div className="mt-0.5 flex items-center gap-2">
                <Sparkles
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: currentEffect.accentColor }}
                  aria-hidden="true"
                />
                <span
                  data-testid="mode-selected-effect-name"
                  className="truncate text-sm font-semibold text-white"
                >
                  {currentEffect.name}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Previous Owned Effect"
                data-testid="mode-effect-prev"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFocusChange(layout.effectRow);
                  stepEffect(-1);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-white hover:bg-white/14 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next Owned Effect"
                data-testid="mode-effect-next"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFocusChange(layout.effectRow);
                  stepEffect(1);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-white hover:bg-white/14 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Background Music (Owned Only + Preview) */}
          <div
            data-modesetup-row={String(layout.musicTrackRow)}
            onMouseEnter={() => hoverRow(layout.musicTrackRow)}
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-1.5 transition-colors ${rowFocusClass(layout.musicTrackRow)}`}
          >
            <div className="min-w-0">
              <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                Music Track ({ownedMusic.length} Owned)
              </div>
              <div className="mt-0.5 flex items-center gap-2">
                <Music className="h-3.5 w-3.5 text-blue-300 shrink-0" aria-hidden="true" />
                <span
                  data-testid="mode-selected-music-name"
                  className="truncate text-sm font-semibold text-white"
                >
                  {currentTrack.name}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Previous Owned Music Track"
                data-testid="mode-music-prev"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFocusChange(layout.musicTrackRow);
                  stepMusic(-1);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-white hover:bg-white/14 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next Owned Music Track"
                data-testid="mode-music-next"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFocusChange(layout.musicTrackRow);
                  stepMusic(1);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-white/[0.06] text-white hover:bg-white/14 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="mode-music-preview"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFocusChange(layout.musicTrackRow);
                  onToggleTrackPreview(currentTrack.id);
                }}
                className={`flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-mono font-semibold uppercase cursor-pointer ${
                  isPreviewing
                    ? 'border-blue-400 bg-blue-500/25 text-blue-200'
                    : 'border-white/12 bg-white/[0.06] text-neutral-200 hover:bg-white/14'
                }`}
              >
                {isPreviewing ? (
                  <Square className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Play className="h-3 w-3" aria-hidden="true" />
                )}
                <span>{isPreviewing ? 'Stop' : 'Preview'}</span>
              </button>
            </div>
          </div>

          {/* Mode Music Toggle (Session-only) */}
          <div
            data-modesetup-row={String(layout.musicToggleRow)}
            onMouseEnter={() => hoverRow(layout.musicToggleRow)}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-1.5 transition-colors ${rowFocusClass(layout.musicToggleRow)}`}
          >
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-white">
                Background Music
              </div>
              <div className="font-mono text-[10px] text-neutral-400">
                Applies to this mode session only
              </div>
            </div>
            <button
              type="button"
              data-testid="mode-music-toggle"
              aria-pressed={config.musicEnabled}
              onClick={(e) => {
                e.currentTarget.blur();
                onFocusChange(layout.musicToggleRow);
                updateShared({ musicEnabled: !config.musicEnabled });
              }}
              className={`h-8 min-w-[60px] rounded-lg border px-3 font-mono text-[11px] font-bold uppercase cursor-pointer ${
                config.musicEnabled
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/12 bg-white/[0.04] text-neutral-400'
              }`}
            >
              {config.musicEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Sound Effects Toggle (Session-only) */}
          <div
            data-modesetup-row={String(layout.sfxToggleRow)}
            onMouseEnter={() => hoverRow(layout.sfxToggleRow)}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-1.5 transition-colors ${rowFocusClass(layout.sfxToggleRow)}`}
          >
            <div className="flex items-center gap-2">
              {config.sfxEnabled ? (
                <Volume2 className="h-4 w-4 text-blue-300" aria-hidden="true" />
              ) : (
                <VolumeX className="h-4 w-4 text-neutral-500" aria-hidden="true" />
              )}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-white">
                  Sound Effects (SFX)
                </div>
                <div className="font-mono text-[10px] text-neutral-400">
                  Applies to this mode session only
                </div>
              </div>
            </div>
            <button
              type="button"
              data-testid="mode-sfx-toggle"
              aria-pressed={config.sfxEnabled}
              onClick={(e) => {
                e.currentTarget.blur();
                onFocusChange(layout.sfxToggleRow);
                updateShared({ sfxEnabled: !config.sfxEnabled });
              }}
              className={`h-8 min-w-[60px] rounded-lg border px-3 font-mono text-[11px] font-bold uppercase cursor-pointer ${
                config.sfxEnabled
                  ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/12 bg-white/[0.04] text-neutral-400'
              }`}
            >
              {config.sfxEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Locked Items Info Drawer */}
        {showLockedDrawer && (
          <div
            data-testid="mode-locked-list"
            className="mt-3 rounded-xl border border-amber-400/25 bg-amber-950/20 p-3 text-xs"
          >
            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Locked Items (Purchase in Shop to Select)
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
              {SNAKE_SKINS.filter((s) => !saveData.ownedSkins.includes(s.id))
                .slice(0, 10)
                .map((s) => (
                  <span
                    key={s.id}
                    className="inline-flex items-center gap-1 rounded border border-white/10 bg-black/50 px-2 py-0.5 text-[11px] text-neutral-400 opacity-75"
                  >
                    <Lock className="h-2.5 w-2.5 text-amber-400" aria-hidden="true" />
                    <span>{s.name}</span>
                  </span>
                ))}
              {BACKGROUND_THEMES.filter(
                (b) => !saveData.ownedBackgrounds.includes(b.id),
              )
                .slice(0, 5)
                .map((b) => (
                  <span
                    key={b.id}
                    className="inline-flex items-center gap-1 rounded border border-white/10 bg-black/50 px-2 py-0.5 text-[11px] text-neutral-400 opacity-75"
                  >
                    <Lock className="h-2.5 w-2.5 text-amber-400" aria-hidden="true" />
                    <span>BG: {b.name}</span>
                  </span>
                ))}
            </div>
          </div>
        )}

        {/* Mode-Specific Parameters */}
        {mode === 'limited' ? (
          <div className="mt-2.5 space-y-2">
            {/* Time Limit */}
            <div
              data-modesetup-row={String(layout.timeLimitRow)}
              onMouseEnter={() => {
                if (layout.timeLimitRow !== null) hoverRow(layout.timeLimitRow);
              }}
              className={`rounded-xl border p-2.5 transition-colors ${rowFocusClass(layout.timeLimitRow ?? -1)}`}
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="limited-custom-time"
                  className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400"
                >
                  Time Limit (Seconds)
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] text-neutral-500">Custom:</span>
                  <input
                    id="limited-custom-time"
                    data-testid="limited-custom-time-input"
                    type="number"
                    min={5}
                    max={600}
                    value={customTimeDraft}
                    onFocus={() => {
                      if (layout.timeLimitRow !== null) {
                        onFocusChange(layout.timeLimitRow);
                      }
                    }}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setCustomTimeDraft(raw);
                      const valid = parseCustomNumberInput(raw, 5, 600);
                      if (valid !== null) {
                        props.onUpdateConfig({ timeLimitSeconds: valid });
                      }
                    }}
                    onBlur={() => {
                      const committed = commitCustomNumberDraft(
                        customTimeDraft,
                        props.config.timeLimitSeconds,
                        5,
                        600,
                      );
                      setCustomTimeDraft(String(committed));
                      if (committed !== props.config.timeLimitSeconds) {
                        props.onUpdateConfig({ timeLimitSeconds: committed });
                      }
                    }}
                    className="h-7 w-16 rounded border border-white/15 bg-black/70 px-2 text-center font-mono text-xs text-white focus:border-blue-400 focus:outline-none"
                  />
                </div>
              </div>
              <div className="mt-1.5 grid grid-cols-6 gap-1.5">
                {LIMITED_TIME_PRESETS.map((sec) => {
                  const active = props.config.timeLimitSeconds === sec;
                  return (
                    <button
                      key={sec}
                      type="button"
                      data-testid={`limited-time-${sec}`}
                      aria-pressed={active}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (layout.timeLimitRow !== null) {
                          onFocusChange(layout.timeLimitRow);
                        }
                        setCustomTimeDraft(String(sec));
                        props.onUpdateConfig({ timeLimitSeconds: sec });
                      }}
                      className={`h-7 rounded-lg border font-mono text-xs font-semibold cursor-pointer ${
                        active
                          ? 'border-blue-400 bg-blue-600 text-white'
                          : 'border-white/10 bg-white/[0.04] text-neutral-300 hover:bg-white/10'
                      }`}
                    >
                      {sec}s
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Food Goal */}
            <div
              data-modesetup-row={String(layout.foodGoalRow)}
              onMouseEnter={() => {
                if (layout.foodGoalRow !== null) hoverRow(layout.foodGoalRow);
              }}
              className={`rounded-xl border p-2.5 transition-colors ${rowFocusClass(layout.foodGoalRow ?? -1)}`}
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="limited-custom-goal"
                  className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400"
                >
                  Food Goal
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[10px] text-neutral-500">Custom:</span>
                  <input
                    id="limited-custom-goal"
                    data-testid="limited-custom-goal-input"
                    type="number"
                    min={1}
                    max={200}
                    value={customGoalDraft}
                    onFocus={() => {
                      if (layout.foodGoalRow !== null) {
                        onFocusChange(layout.foodGoalRow);
                      }
                    }}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setCustomGoalDraft(raw);
                      const valid = parseCustomNumberInput(raw, 1, 200);
                      if (valid !== null) {
                        props.onUpdateConfig({ foodGoal: valid });
                      }
                    }}
                    onBlur={() => {
                      const committed = commitCustomNumberDraft(
                        customGoalDraft,
                        props.config.foodGoal,
                        1,
                        200,
                      );
                      setCustomGoalDraft(String(committed));
                      if (committed !== props.config.foodGoal) {
                        props.onUpdateConfig({ foodGoal: committed });
                      }
                    }}
                    className="h-7 w-16 rounded border border-white/15 bg-black/70 px-2 text-center font-mono text-xs text-white focus:border-blue-400 focus:outline-none"
                  />
                </div>
              </div>
              <div className="mt-1.5 grid grid-cols-5 gap-1.5">
                {LIMITED_FOOD_GOAL_PRESETS.map((goal) => {
                  const active = props.config.foodGoal === goal;
                  return (
                    <button
                      key={goal}
                      type="button"
                      data-testid={`limited-goal-${goal}`}
                      aria-pressed={active}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (layout.foodGoalRow !== null) {
                          onFocusChange(layout.foodGoalRow);
                        }
                        setCustomGoalDraft(String(goal));
                        props.onUpdateConfig({ foodGoal: goal });
                      }}
                      className={`h-7 rounded-lg border font-mono text-xs font-semibold cursor-pointer ${
                        active
                          ? 'border-cyan-400 bg-cyan-600 text-white'
                          : 'border-white/10 bg-white/[0.04] text-neutral-300 hover:bg-white/10'
                      }`}
                    >
                      {goal} Food
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Configuration Summary */}
            <div
              data-testid="limited-live-summary"
              className="rounded-lg border border-cyan-400/30 bg-cyan-950/35 px-3 py-1.5 text-center font-mono text-xs font-bold uppercase tracking-[0.12em] text-cyan-200"
            >
              TIME LIMIT: {props.config.timeLimitSeconds} SECONDS · FOOD GOAL:{' '}
              {props.config.foodGoal} FOOD
            </div>
          </div>
        ) : mode === 'openworld' ? (
          <div
            data-modesetup-row={String(layout.openWorldBotsRow)}
            onMouseEnter={() => {
              if (layout.openWorldBotsRow !== null) {
                hoverRow(layout.openWorldBotsRow);
              }
            }}
            className={`mt-3.5 rounded-xl border p-3 transition-colors ${rowFocusClass(layout.openWorldBotsRow ?? -1)}`}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
                Bot Count (Max 100)
              </span>
              <span
                data-testid="openworld-bot-count-label"
                className="font-mono text-xs font-bold text-rose-300"
              >
                {props.config.botCount} Bots
              </span>
            </div>
            <div className="mt-2 grid grid-cols-5 gap-1.5">
              {OPEN_WORLD_BOT_PRESETS.map((count) => {
                const active = props.config.botCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    data-testid={`openworld-bots-${count}`}
                    aria-pressed={active}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      if (layout.openWorldBotsRow !== null) {
                        onFocusChange(layout.openWorldBotsRow);
                      }
                      props.onUpdateConfig({ botCount: count });
                    }}
                    className={`h-8 rounded-lg border font-mono text-xs font-semibold cursor-pointer ${
                      active
                        ? 'border-rose-400 bg-rose-600 text-white'
                        : 'border-white/10 bg-white/[0.04] text-neutral-300 hover:bg-white/10'
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-3.5 space-y-2.5">
            {/* 3D Bot Count */}
            <div
              data-modesetup-row={String(layout.snake3dBotsRow)}
              onMouseEnter={() => {
                if (layout.snake3dBotsRow !== null) {
                  hoverRow(layout.snake3dBotsRow);
                }
              }}
              className={`rounded-xl border p-3 transition-colors ${rowFocusClass(layout.snake3dBotsRow ?? -1)}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
                  3D Arena Bots (0–4)
                </span>
                <span
                  data-testid="snake3d-bot-count-label"
                  className="font-mono text-xs font-bold text-orange-300"
                >
                  {props.config.botCount === 0
                    ? 'Solo Arena'
                    : `${props.config.botCount} Bots`}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-5 gap-1.5">
                {SNAKE_3D_BOT_PRESETS.map((count) => {
                  const active = props.config.botCount === count;
                  return (
                    <button
                      key={count}
                      type="button"
                      data-testid={`snake3d-bots-${count}`}
                      aria-pressed={active}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (layout.snake3dBotsRow !== null) {
                          onFocusChange(layout.snake3dBotsRow);
                        }
                        props.onUpdateConfig({ botCount: count });
                      }}
                      className={`h-8 rounded-lg border font-mono text-xs font-semibold cursor-pointer ${
                        active
                          ? 'border-orange-400 bg-orange-600 text-white'
                          : 'border-white/10 bg-white/[0.04] text-neutral-300 hover:bg-white/10'
                      }`}
                    >
                      {count === 0 ? 'Solo' : `${count}`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3D Movement Speed */}
            <div
              data-modesetup-row={String(layout.snake3dSpeedRow)}
              onMouseEnter={() => {
                if (layout.snake3dSpeedRow !== null) {
                  hoverRow(layout.snake3dSpeedRow);
                }
              }}
              className={`rounded-xl border p-3 transition-colors ${rowFocusClass(layout.snake3dSpeedRow ?? -1)}`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
                  3D Snake Speed
                </span>
                <span
                  data-testid="snake3d-speed-label"
                  className="font-mono text-xs font-bold uppercase text-orange-300"
                >
                  {props.config.speedPreset}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {SNAKE_3D_SPEED_PRESETS.map((preset: SpeedPreset) => {
                  const active = props.config.speedPreset === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      data-testid={`snake3d-speed-${preset}`}
                      aria-pressed={active}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        if (layout.snake3dSpeedRow !== null) {
                          onFocusChange(layout.snake3dSpeedRow);
                        }
                        props.onUpdateConfig({ speedPreset: preset });
                      }}
                      className={`h-8 rounded-lg border font-mono text-xs font-semibold uppercase cursor-pointer ${
                        active
                          ? 'border-orange-400 bg-orange-600 text-white'
                          : 'border-white/10 bg-white/[0.04] text-neutral-300 hover:bg-white/10'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Start & Back Actions */}
        <div
          data-modesetup-row={String(layout.actionsRow)}
          className="mt-3 flex gap-2.5"
        >
          <button
            type="button"
            data-testid="mode-settings-back"
            onMouseEnter={() => {
              if (!isFullscreen) onFocusChange(layout.actionsRow, 0);
            }}
            onClick={(e) => {
              e.currentTarget.blur();
              onBack();
            }}
            className={`flex h-10 flex-1 items-center justify-center rounded-lg border text-xs font-semibold uppercase tracking-[0.14em] transition-colors cursor-pointer ${
              focusRow === layout.actionsRow && actionCol === 0
                ? 'border-blue-400 bg-white/18 text-white ring-1 ring-blue-400/70'
                : 'border-white/15 bg-white/[0.06] text-neutral-200 hover:bg-white/14'
            }`}
          >
            Back
          </button>
          <button
            type="button"
            data-start="true"
            data-testid="mode-settings-start"
            onMouseEnter={() => {
              if (!isFullscreen) onFocusChange(layout.actionsRow, 1);
            }}
            onClick={(e) => {
              e.currentTarget.blur();
              onStartGame();
            }}
            className={`flex h-10 flex-[1.6] items-center justify-center rounded-lg border text-xs sm:text-sm font-bold uppercase tracking-[0.14em] text-white transition-colors cursor-pointer ${
              focusRow === layout.actionsRow && actionCol === 1
                ? 'border-blue-300 bg-blue-500 ring-2 ring-blue-300/80'
                : 'border-blue-400 bg-blue-600 hover:bg-blue-500'
            }`}
          >
            Start Game
          </button>
        </div>

        <p className="mt-2.5 text-center font-mono text-[11px] tracking-[0.06em] text-neutral-500">
          W/S or ↑/↓ Navigate · A/D or ←/→ Adjust · Enter Select · Esc Back
        </p>
      </div>
    </main>
  );
}
