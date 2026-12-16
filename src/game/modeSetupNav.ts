import {
  STARTER_VISUAL_EFFECT_IDS,
  VISUAL_EFFECT_CATALOG,
} from './shopCatalog';
import type {
  EatParticleStyleSetting,
  ParticleVariationId,
  SpeedPreset,
} from './types';

export type ModeSetupKind = 'limited' | 'openworld' | '3d';

export const LIMITED_TIME_PRESETS = [10, 20, 30, 60, 90, 120] as const;
export const LIMITED_FOOD_GOAL_PRESETS = [5, 10, 15, 20, 30] as const;
export const OPEN_WORLD_BOT_PRESETS = [
  10, 20, 30, 40, 50, 60, 70, 80, 90, 100,
] as const;
export const SNAKE_3D_BOT_PRESETS = [0, 1, 2, 3, 4] as const;
export const SNAKE_3D_SPEED_PRESETS: readonly SpeedPreset[] = [
  'relaxed',
  'standard',
  'fast',
];

export interface ModeEffectOption {
  id: EatParticleStyleSetting;
  name: string;
  accentColor: string;
  secondaryColor: string;
}

export function buildOwnedEffectOptions(
  ownedVisualEffects?: readonly ParticleVariationId[],
): ModeEffectOption[] {
  const ownedIds =
    ownedVisualEffects && ownedVisualEffects.length > 0
      ? ownedVisualEffects
      : STARTER_VISUAL_EFFECT_IDS;
  const ownedSet = new Set<ParticleVariationId>(ownedIds);
  const ownedSpecs = VISUAL_EFFECT_CATALOG.filter((item) =>
    ownedSet.has(item.id),
  ).map((item) => ({
    id: item.id as EatParticleStyleSetting,
    name: item.name,
    accentColor: item.accentColor,
    secondaryColor: item.secondaryColor,
  }));
  return [
    {
      id: 'auto',
      name: 'Auto Mix (All Owned)',
      accentColor: '#38BDF8',
      secondaryColor: '#A855F7',
    },
    ...ownedSpecs,
  ];
}

export function getModeEffectLabel(
  effectId: EatParticleStyleSetting | undefined,
): string {
  if (!effectId || effectId === 'auto') return 'Auto Mix';
  const found = VISUAL_EFFECT_CATALOG.find((item) => item.id === effectId);
  return found?.name ?? effectId;
}

export interface ModeSetupRowLayout {
  skinRow: number;
  backgroundRow: number;
  effectRow: number;
  musicTrackRow: number;
  musicToggleRow: number;
  sfxToggleRow: number;
  timeLimitRow: number | null;
  foodGoalRow: number | null;
  openWorldBotsRow: number | null;
  snake3dBotsRow: number | null;
  snake3dSpeedRow: number | null;
  actionsRow: number;
  totalRows: number;
}

export function getModeSetupRowLayout(mode: ModeSetupKind): ModeSetupRowLayout {
  if (mode === 'limited') {
    return {
      skinRow: 0,
      backgroundRow: 1,
      effectRow: 2,
      musicTrackRow: 3,
      musicToggleRow: 4,
      sfxToggleRow: 5,
      timeLimitRow: 6,
      foodGoalRow: 7,
      openWorldBotsRow: null,
      snake3dBotsRow: null,
      snake3dSpeedRow: null,
      actionsRow: 8,
      totalRows: 9,
    };
  }
  if (mode === 'openworld') {
    return {
      skinRow: 0,
      backgroundRow: 1,
      effectRow: 2,
      musicTrackRow: 3,
      musicToggleRow: 4,
      sfxToggleRow: 5,
      timeLimitRow: null,
      foodGoalRow: null,
      openWorldBotsRow: 6,
      snake3dBotsRow: null,
      snake3dSpeedRow: null,
      actionsRow: 7,
      totalRows: 8,
    };
  }
  return {
    skinRow: 0,
    backgroundRow: 1,
    effectRow: 2,
    musicTrackRow: 3,
    musicToggleRow: 4,
    sfxToggleRow: 5,
    timeLimitRow: null,
    foodGoalRow: null,
    openWorldBotsRow: null,
    snake3dBotsRow: 6,
    snake3dSpeedRow: 7,
    actionsRow: 8,
    totalRows: 9,
  };
}

export function stepWrappedRow(
  currentRow: number,
  delta: number,
  totalRows: number,
): number {
  if (totalRows <= 0) return 0;
  return (((currentRow + delta) % totalRows) + totalRows) % totalRows;
}

export function stepPresetValue<T extends string | number>(
  presets: readonly T[],
  current: T,
  delta: number,
): T {
  if (presets.length === 0) return current;
  const exactIdx = presets.indexOf(current);
  if (exactIdx >= 0) {
    const nextIdx =
      (((exactIdx + delta) % presets.length) + presets.length) % presets.length;
    return presets[nextIdx];
  }
  if (typeof current === 'number') {
    // Pick nearest preset cleanly when current was a custom number
    let nearestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < presets.length; i++) {
      const p = presets[i];
      if (typeof p !== 'number') continue;
      const dist = Math.abs(p - current);
      if (dist < bestDist) {
        bestDist = dist;
        nearestIdx = i;
      }
    }
    const nextIdx =
      (((nearestIdx + delta) % presets.length) + presets.length) %
      presets.length;
    return presets[nextIdx];
  }
  return presets[0];
}

export function parseCustomNumberInput(
  raw: string,
  min: number,
  max: number,
): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) return null;
  const intVal = Math.floor(parsed);
  if (intVal < min || intVal > max) return null;
  return intVal;
}

export function commitCustomNumberDraft(
  raw: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const trimmed = raw.trim();
  if (!trimmed) return Math.max(min, Math.min(max, Math.round(fallback)));
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return Math.max(min, Math.min(max, Math.round(fallback)));
  }
  return Math.max(min, Math.min(max, Math.floor(parsed)));
}

