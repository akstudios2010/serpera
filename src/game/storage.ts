import { DEFAULT_BACKGROUND_ID, isValidBackgroundId } from './backgrounds';
import { DEFAULT_MUSIC_TRACK_ID, isValidMusicTrackId } from './musicTracks';
import { PARTICLE_VARIATIONS } from './particles';
import { DEFAULT_SKIN_ID, getSkinById } from './skins';
import {
  DEFAULT_SOUND_EFFECT_ID,
  DEFAULT_SOUND_PACK_ID,
  isValidSoundEffectId,
  isValidSoundPackId,
} from './soundEffects';
import type {
  EatParticleStyleSetting,
  GameSettings,
  ParticleVariationId,
  SfxToggles,
  VisualEffectsSettings,
} from './types';

export const HIGH_SCORE_KEY = 'minimal_snake_high_score_v1';
export const SETTINGS_KEY = 'minimal_snake_settings_v1';

export const DEFAULT_SFX_TOGGLES: SfxToggles = {
  eat: true,
  collision: true,
  gameover: true,
  click: true,
  start: true,
  score: true,
};

export const DEFAULT_VFX_SETTINGS: VisualEffectsSettings = {
  intensity: 0.75,
  collisionImpact: true,
  screenShake: true,
  deathAnimation: true,
  foodGlow: true,
  snakeTrail: true,
  eatParticles: true,
  gameOverAnimation: true,
  smoothMovement: true,
  eatParticleStyle: 'auto',
};

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  sfxVolume: 0.75,
  musicEnabled: true,
  musicVolume: 0.55,
  muted: false,
  speedPreset: 'standard',
  backgroundSnakesEnabled: true,
  infiniteMagnetEnabled: true,
  infiniteShieldEnabled: true,
  tripleFruitEnabled: true,
  eternalShieldEnabled: false,
  doubleBitesEnabled: false,
  selectedSkinId: DEFAULT_SKIN_ID,
  selectedBackgroundId: DEFAULT_BACKGROUND_ID,
  selectedMusicTrackId: DEFAULT_MUSIC_TRACK_ID,
  selectedSoundEffectId: DEFAULT_SOUND_EFFECT_ID,
  selectedClickEffectId: 'menu-blip',
  selectedSoundPackId: DEFAULT_SOUND_PACK_ID,
  sfxToggles: { ...DEFAULT_SFX_TOGGLES },
  vfx: { ...DEFAULT_VFX_SETTINGS },
};

function clampUnit(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(1, val));
}

function pickBool(val: unknown, fallback: boolean): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

export function sanitizeSettings(
  rawParsed: Partial<GameSettings> | null | undefined,
): GameSettings {
  const parsed = rawParsed ?? {};

  const speedPreset =
    parsed.speedPreset === 'relaxed' ||
    parsed.speedPreset === 'standard' ||
    parsed.speedPreset === 'fast'
      ? parsed.speedPreset
      : DEFAULT_SETTINGS.speedPreset;

  const validSkin = getSkinById(
    typeof parsed.selectedSkinId === 'string'
      ? parsed.selectedSkinId
      : DEFAULT_SETTINGS.selectedSkinId,
  );

  const selectedBackgroundId = isValidBackgroundId(parsed.selectedBackgroundId)
    ? parsed.selectedBackgroundId
    : DEFAULT_SETTINGS.selectedBackgroundId;

  const selectedMusicTrackId = isValidMusicTrackId(parsed.selectedMusicTrackId)
    ? parsed.selectedMusicTrackId
    : DEFAULT_SETTINGS.selectedMusicTrackId;

  const selectedSoundEffectId = isValidSoundEffectId(
    parsed.selectedSoundEffectId,
  )
    ? parsed.selectedSoundEffectId
    : DEFAULT_SETTINGS.selectedSoundEffectId;

  const selectedClickEffectId = isValidSoundEffectId(
    parsed.selectedClickEffectId,
  )
    ? parsed.selectedClickEffectId
    : DEFAULT_SETTINGS.selectedClickEffectId;

  const selectedSoundPackId = isValidSoundPackId(parsed.selectedSoundPackId)
    ? parsed.selectedSoundPackId
    : DEFAULT_SETTINGS.selectedSoundPackId;

  const rawSfx = (parsed.sfxToggles ?? {}) as Partial<SfxToggles>;
  const sfxToggles: SfxToggles = {
    eat: pickBool(rawSfx.eat, DEFAULT_SFX_TOGGLES.eat),
    collision: pickBool(rawSfx.collision, DEFAULT_SFX_TOGGLES.collision),
    gameover: pickBool(rawSfx.gameover, DEFAULT_SFX_TOGGLES.gameover),
    click: pickBool(rawSfx.click, DEFAULT_SFX_TOGGLES.click),
    start: pickBool(rawSfx.start, DEFAULT_SFX_TOGGLES.start),
    score: pickBool(rawSfx.score, DEFAULT_SFX_TOGGLES.score),
  };

  const rawVfx = (parsed.vfx ?? {}) as Partial<VisualEffectsSettings>;
  const eatParticleStyle: EatParticleStyleSetting =
    rawVfx.eatParticleStyle === 'auto' ||
    (typeof rawVfx.eatParticleStyle === 'string' &&
      PARTICLE_VARIATIONS.includes(rawVfx.eatParticleStyle as ParticleVariationId))
      ? rawVfx.eatParticleStyle
      : 'auto';
  const vfx: VisualEffectsSettings = {
    intensity: clampUnit(rawVfx.intensity, DEFAULT_VFX_SETTINGS.intensity),
    collisionImpact: pickBool(
      rawVfx.collisionImpact,
      DEFAULT_VFX_SETTINGS.collisionImpact,
    ),
    screenShake: pickBool(rawVfx.screenShake, DEFAULT_VFX_SETTINGS.screenShake),
    deathAnimation: pickBool(
      rawVfx.deathAnimation,
      DEFAULT_VFX_SETTINGS.deathAnimation,
    ),
    foodGlow: pickBool(rawVfx.foodGlow, DEFAULT_VFX_SETTINGS.foodGlow),
    snakeTrail: pickBool(rawVfx.snakeTrail, DEFAULT_VFX_SETTINGS.snakeTrail),
    eatParticles: pickBool(
      rawVfx.eatParticles,
      DEFAULT_VFX_SETTINGS.eatParticles,
    ),
    gameOverAnimation: pickBool(
      rawVfx.gameOverAnimation,
      DEFAULT_VFX_SETTINGS.gameOverAnimation,
    ),
    smoothMovement: pickBool(
      rawVfx.smoothMovement,
      DEFAULT_VFX_SETTINGS.smoothMovement,
    ),
    eatParticleStyle,
  };

  return {
    soundEnabled: pickBool(parsed.soundEnabled, DEFAULT_SETTINGS.soundEnabled),
    sfxVolume: clampUnit(parsed.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    musicEnabled: pickBool(parsed.musicEnabled, DEFAULT_SETTINGS.musicEnabled),
    musicVolume: clampUnit(parsed.musicVolume, DEFAULT_SETTINGS.musicVolume),
    muted: pickBool(parsed.muted, DEFAULT_SETTINGS.muted),
    speedPreset,
    backgroundSnakesEnabled: pickBool(
      parsed.backgroundSnakesEnabled,
      DEFAULT_SETTINGS.backgroundSnakesEnabled,
    ),
    infiniteMagnetEnabled: pickBool(
      parsed.infiniteMagnetEnabled,
      DEFAULT_SETTINGS.infiniteMagnetEnabled,
    ),
    infiniteShieldEnabled: pickBool(
      parsed.infiniteShieldEnabled,
      DEFAULT_SETTINGS.infiniteShieldEnabled,
    ),
    tripleFruitEnabled: pickBool(
      parsed.tripleFruitEnabled,
      DEFAULT_SETTINGS.tripleFruitEnabled,
    ),
    eternalShieldEnabled: pickBool(
      parsed.eternalShieldEnabled,
      DEFAULT_SETTINGS.eternalShieldEnabled,
    ),
    doubleBitesEnabled: pickBool(
      parsed.doubleBitesEnabled,
      DEFAULT_SETTINGS.doubleBitesEnabled,
    ),
    selectedSkinId: validSkin.id,
    selectedBackgroundId,
    selectedMusicTrackId,
    selectedSoundEffectId,
    selectedClickEffectId,
    selectedSoundPackId,
    sfxToggles,
    vfx,
  };
}

export function loadHighScore(): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 0;
    }
    const raw = window.localStorage.getItem(HIGH_SCORE_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(score: number): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    const safeScore = Math.max(0, Math.floor(score));
    window.localStorage.setItem(HIGH_SCORE_KEY, String(safeScore));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadSettings(): GameSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return sanitizeSettings(null);
    }
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return sanitizeSettings(null);
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return sanitizeSettings(parsed);
  } catch {
    return sanitizeSettings(null);
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}
