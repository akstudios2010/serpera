import type { SfxToggles, SoundEffectId, SoundPackId } from './types';

export interface SoundEffectDefinition {
  id: SoundEffectId;
  name: string;
  description: string;
  textureTag: string;
  assignedEvent: keyof SfxToggles;
  isNew: boolean;
}

export const DEFAULT_SOUND_EFFECT_ID: SoundEffectId = 'classic-eat';
export const DEFAULT_SOUND_PACK_ID: SoundPackId = 'standard-arcade';

export const SOUND_EFFECTS: SoundEffectDefinition[] = [
  // 10 Core Arcade Effects
  {
    id: 'classic-eat',
    name: 'Classic Pickup',
    description: 'Crisp dual-harmonic chime on food collection',
    textureTag: 'Tonal',
    assignedEvent: 'eat',
    isNew: false,
  },
  {
    id: 'arcade-turn',
    name: 'Arcade Turn Tick',
    description: 'Featherweight directional steering pulse',
    textureTag: 'Micro',
    assignedEvent: 'click',
    isNew: false,
  },
  {
    id: 'pause-down',
    name: 'Pause Soft Drop',
    description: 'Gentle descending cue when pausing gameplay',
    textureTag: 'Soft',
    assignedEvent: 'click',
    isNew: false,
  },
  {
    id: 'resume-up',
    name: 'Resume Lift',
    description: 'Clean rising chord when resuming action',
    textureTag: 'Warm',
    assignedEvent: 'click',
    isNew: false,
  },
  {
    id: 'collision-crunch',
    name: 'Collision Crunch',
    description: 'Low-mid textured burst on snake crash',
    textureTag: 'Impact',
    assignedEvent: 'collision',
    isNew: false,
  },
  {
    id: 'gameover-fade',
    name: 'Game Over Fade',
    description: 'Two-step dramatic descending resolution',
    textureTag: 'Sub',
    assignedEvent: 'gameover',
    isNew: false,
  },
  {
    id: 'victory-fanfare',
    name: 'Victory Fanfare',
    description: 'Bright triad arpeggio celebrating match win',
    textureTag: 'Harmonic',
    assignedEvent: 'score',
    isNew: false,
  },
  {
    id: 'match-start',
    name: 'Match Start Chime',
    description: 'Three-note launch cadence before round begins',
    textureTag: 'Triad',
    assignedEvent: 'start',
    isNew: false,
  },
  {
    id: 'milestone-chime',
    name: 'Milestone Echo',
    description: 'Sparkling interval chime for streaks & kills',
    textureTag: 'Bell',
    assignedEvent: 'score',
    isNew: false,
  },
  {
    id: 'menu-blip',
    name: 'Menu Select Cue',
    description: 'Minimal glass tactile confirm tone',
    textureTag: 'Clean',
    assignedEvent: 'click',
    isNew: false,
  },

  // 10 New Distinct Sound Effects
  {
    id: 'digital-blip',
    name: 'Digital Blip',
    description: 'Short, clean, futuristic electronic FM blip',
    textureTag: 'Digital',
    assignedEvent: 'eat',
    isNew: true,
  },
  {
    id: 'retro-arcade',
    name: 'Retro Arcade',
    description: 'Classic 8-bit square-wave stepped arpeggio',
    textureTag: 'Chiptune',
    assignedEvent: 'eat',
    isNew: true,
  },
  {
    id: 'soft-bubble',
    name: 'Soft Bubble',
    description: 'Liquid-like resonant filter pop with upward bend',
    textureTag: 'Organic',
    assignedEvent: 'eat',
    isNew: true,
  },
  {
    id: 'metallic-click',
    name: 'Metallic Click',
    description: 'Crisp inharmonic metallic transient with ring decay',
    textureTag: 'Metallic',
    assignedEvent: 'click',
    isNew: true,
  },
  {
    id: 'deep-impact',
    name: 'Deep Impact',
    description: 'Punchy sub-bass thump with filtered noise punch',
    textureTag: 'Sub Punch',
    assignedEvent: 'collision',
    isNew: true,
  },
  {
    id: 'glitch-zap',
    name: 'Glitch Zap',
    description: 'Sharp irregular quantized digital burst',
    textureTag: 'Glitch',
    assignedEvent: 'collision',
    isNew: true,
  },
  {
    id: 'crystal-chime',
    name: 'Crystal Chime',
    description: 'Delicate shimmering multi-overtone glass ring',
    textureTag: 'Crystalline',
    assignedEvent: 'score',
    isNew: true,
  },
  {
    id: 'spring-bounce',
    name: 'Spring Bounce',
    description: 'Playful elastic pitch-wobble boing character',
    textureTag: 'Elastic',
    assignedEvent: 'eat',
    isNew: true,
  },
  {
    id: 'whoosh-sweep',
    name: 'Whoosh Sweep',
    description: 'Airy bandpass noise sweep with tonal shimmer',
    textureTag: 'Noise Sweep',
    assignedEvent: 'start',
    isNew: true,
  },
  {
    id: 'electric-pulse',
    name: 'Electric Pulse',
    description: 'Rhythmic 3-pulse modulated synth staccato',
    textureTag: 'Rhythmic',
    assignedEvent: 'score',
    isNew: true,
  },
];

export interface SoundPackDefinition {
  id: SoundPackId;
  name: string;
  description: string;
  price: number;
  eatEffect: SoundEffectId;
  collisionEffect: SoundEffectId;
  clickEffect: SoundEffectId;
  startEffect: SoundEffectId;
  scoreEffect: SoundEffectId;
}

export const SOUND_PACKS: SoundPackDefinition[] = [
  {
    id: 'standard-arcade',
    name: 'Classic Arcade Pack',
    description: 'Balanced default tones across pickup, turns, and impacts',
    price: 0,
    eatEffect: 'classic-eat',
    collisionEffect: 'collision-crunch',
    clickEffect: 'menu-blip',
    startEffect: 'match-start',
    scoreEffect: 'milestone-chime',
  },
  {
    id: 'futuristic-synth',
    name: 'Cyber Synth Pack',
    description: 'Digital Blip pickups, Glitch Zap impacts, Electric Pulse milestones',
    price: 250,
    eatEffect: 'digital-blip',
    collisionEffect: 'glitch-zap',
    clickEffect: 'metallic-click',
    startEffect: 'whoosh-sweep',
    scoreEffect: 'electric-pulse',
  },
  {
    id: 'tactile-bounce',
    name: 'Crystal Kinetic Pack',
    description: 'Soft Bubble pickups, Spring Bounce movement, Crystal Chime wins',
    price: 250,
    eatEffect: 'soft-bubble',
    collisionEffect: 'deep-impact',
    clickEffect: 'spring-bounce',
    startEffect: 'crystal-chime',
    scoreEffect: 'crystal-chime',
  },
  {
    id: 'impact-retro',
    name: 'Retro Impact Pack',
    description: 'Retro Arcade pickups, Deep Impact crashes, Whoosh transitions',
    price: 250,
    eatEffect: 'retro-arcade',
    collisionEffect: 'deep-impact',
    clickEffect: 'metallic-click',
    startEffect: 'retro-arcade',
    scoreEffect: 'victory-fanfare',
  },
];

const SOUND_EFFECT_MAP = new Map<SoundEffectId, SoundEffectDefinition>(
  SOUND_EFFECTS.map((s) => [s.id, s]),
);

const SOUND_PACK_MAP = new Map<SoundPackId, SoundPackDefinition>(
  SOUND_PACKS.map((p) => [p.id, p]),
);

export function isValidSoundEffectId(id: unknown): id is SoundEffectId {
  return typeof id === 'string' && SOUND_EFFECT_MAP.has(id as SoundEffectId);
}

export function getSoundEffectById(id?: string): SoundEffectDefinition {
  if (id && SOUND_EFFECT_MAP.has(id as SoundEffectId)) {
    return SOUND_EFFECT_MAP.get(id as SoundEffectId)!;
  }
  return SOUND_EFFECTS[0];
}

export function isValidSoundPackId(id: unknown): id is SoundPackId {
  return typeof id === 'string' && SOUND_PACK_MAP.has(id as SoundPackId);
}

export function getSoundPackById(id?: string): SoundPackDefinition {
  if (id && SOUND_PACK_MAP.has(id as SoundPackId)) {
    return SOUND_PACK_MAP.get(id as SoundPackId)!;
  }
  return SOUND_PACKS[0];
}
