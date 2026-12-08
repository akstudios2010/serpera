import type { BackgroundThemeId } from './types';

export interface BackgroundTheme {
  id: BackgroundThemeId;
  name: string;
  styleTag: string;
  description: string;
  baseColor: string;
  secondaryColor: string;
  accentColor: string;
  gridColor: string;
  boundaryColor: string;
}

export const DEFAULT_BACKGROUND_ID: BackgroundThemeId = 'dotted-dark';

export const BACKGROUND_THEMES: BackgroundTheme[] = [
  {
    id: 'dotted-dark',
    name: 'Dotted Dark',
    styleTag: 'Default · Crisp Matrix',
    description: 'Pure obsidian arena with balanced precision dots',
    baseColor: '#000000',
    secondaryColor: '#07090F',
    accentColor: '#3B82F6',
    gridColor: 'rgba(255, 255, 255, 0.13)',
    boundaryColor: 'rgba(255, 255, 255, 0.08)',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    styleTag: 'Atmospheric · Deep Navy',
    description: 'Deep indigo night canvas with cool horizon vignette',
    baseColor: '#040814',
    secondaryColor: '#0A1633',
    accentColor: '#60A5FA',
    gridColor: 'rgba(147, 197, 253, 0.14)',
    boundaryColor: 'rgba(96, 165, 250, 0.14)',
  },
  {
    id: 'cyber-grid',
    name: 'Cyber Grid',
    styleTag: 'Digital · Precision Wireframe',
    description: 'Clean dark slate crossed by subtle cyan telemetry lines',
    baseColor: '#050810',
    secondaryColor: '#0B1626',
    accentColor: '#22D3EE',
    gridColor: 'rgba(34, 211, 238, 0.09)',
    boundaryColor: 'rgba(34, 211, 238, 0.16)',
  },
  {
    id: 'deep-space',
    name: 'Deep Space',
    styleTag: 'Cosmic · Starfield',
    description: 'Quiet deep void dusted with distant stars and soft nebula',
    baseColor: '#03040A',
    secondaryColor: '#11142B',
    accentColor: '#A78BFA',
    gridColor: 'rgba(196, 181, 253, 0.1)',
    boundaryColor: 'rgba(167, 139, 250, 0.14)',
  },
  {
    id: 'aurora',
    name: 'Aurora',
    styleTag: 'Ambient · Polar Glow',
    description: 'Soft northern teal and sapphire atmospheric ribbons',
    baseColor: '#03080E',
    secondaryColor: '#08262B',
    accentColor: '#34D399',
    gridColor: 'rgba(110, 231, 183, 0.11)',
    boundaryColor: 'rgba(52, 211, 153, 0.14)',
  },
  {
    id: 'minimal-grey',
    name: 'Minimal Grey',
    styleTag: 'Monochrome · Studio',
    description: 'Muted charcoal matte surface with crisp neutral alignment ticks',
    baseColor: '#111317',
    secondaryColor: '#1B1F26',
    accentColor: '#D4D4D8',
    gridColor: 'rgba(255, 255, 255, 0.12)',
    boundaryColor: 'rgba(255, 255, 255, 0.11)',
  },
  {
    id: 'neon-city',
    name: 'Neon City',
    styleTag: 'Skyline · Subtle Dusk',
    description: 'Dark urban twilight horizon with subtle electric reflections',
    baseColor: '#060611',
    secondaryColor: '#18102B',
    accentColor: '#F472B6',
    gridColor: 'rgba(244, 114, 182, 0.11)',
    boundaryColor: 'rgba(244, 114, 182, 0.16)',
  },
  {
    id: 'ocean-depth',
    name: 'Ocean Depth',
    styleTag: 'Abyssal · Deep Teal',
    description: 'Calm abyssal waters with muted caustic depth layers',
    baseColor: '#020B12',
    secondaryColor: '#062130',
    accentColor: '#38BDF8',
    gridColor: 'rgba(56, 189, 248, 0.11)',
    boundaryColor: 'rgba(56, 189, 248, 0.15)',
  },
  {
    id: 'sunset',
    name: 'Sunset',
    styleTag: 'Warm · Twilight Fade',
    description: 'Deep plum shadow warmed by an understated amber dusk glow',
    baseColor: '#0D060B',
    secondaryColor: '#281119',
    accentColor: '#FB923C',
    gridColor: 'rgba(251, 146, 60, 0.12)',
    boundaryColor: 'rgba(251, 146, 60, 0.16)',
  },
  {
    id: 'glass-world',
    name: 'Glass World',
    styleTag: 'Frosted · Geometric',
    description: 'Translucent obsidian planes and subtle refracted glass facets',
    baseColor: '#070A10',
    secondaryColor: '#121A29',
    accentColor: '#93C5FD',
    gridColor: 'rgba(226, 232, 240, 0.13)',
    boundaryColor: 'rgba(147, 197, 253, 0.16)',
  },
];

export function isValidBackgroundId(id: unknown): id is BackgroundThemeId {
  return (
    typeof id === 'string' &&
    BACKGROUND_THEMES.some((theme) => theme.id === id)
  );
}

export function getBackgroundById(id: string | undefined): BackgroundTheme {
  if (id) {
    const found = BACKGROUND_THEMES.find((theme) => theme.id === id);
    if (found) return found;
  }
  return BACKGROUND_THEMES[0];
}
