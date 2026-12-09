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
  // ================= NORMAL (6) =================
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
    id: 'forest-canopy',
    name: 'Forest Canopy',
    styleTag: 'Botanical · Moss Shade',
    description: 'Deep woodland slate with soft emerald canopy shadows',
    baseColor: '#040D08',
    secondaryColor: '#0B2417',
    accentColor: '#4ADE80',
    gridColor: 'rgba(74, 222, 128, 0.11)',
    boundaryColor: 'rgba(74, 222, 128, 0.16)',
  },

  // ================= EPIC (6) =================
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
    id: 'crimson-forge',
    name: 'Crimson Forge',
    styleTag: 'Volcanic · Ember Slate',
    description: 'Smoldering obsidian basalt warmed by deep molten veins',
    baseColor: '#0D0406',
    secondaryColor: '#290B10',
    accentColor: '#F43F5E',
    gridColor: 'rgba(251, 113, 133, 0.11)',
    boundaryColor: 'rgba(244, 63, 94, 0.18)',
  },
  {
    id: 'emerald-matrix',
    name: 'Emerald Matrix',
    styleTag: 'Cybernetic · Jade Stream',
    description: 'Dark terminal surface accented with vertical emerald columns',
    baseColor: '#020B07',
    secondaryColor: '#072416',
    accentColor: '#10B981',
    gridColor: 'rgba(16, 185, 129, 0.12)',
    boundaryColor: 'rgba(16, 185, 129, 0.18)',
  },
  {
    id: 'royal-amethyst',
    name: 'Royal Amethyst',
    styleTag: 'Crystalline · Violet Cavern',
    description: 'Faceted twilight stone glowing with understated violet prisms',
    baseColor: '#090414',
    secondaryColor: '#1C0D36',
    accentColor: '#C084FC',
    gridColor: 'rgba(192, 132, 252, 0.12)',
    boundaryColor: 'rgba(192, 132, 252, 0.18)',
  },
  {
    id: 'arctic-tundra',
    name: 'Arctic Tundra',
    styleTag: 'Glacial · Frost Lines',
    description: 'Sub-zero midnight ice sheet etched with crystalline fractures',
    baseColor: '#040B14',
    secondaryColor: '#0E2438',
    accentColor: '#7DD3FC',
    gridColor: 'rgba(125, 211, 252, 0.12)',
    boundaryColor: 'rgba(125, 211, 252, 0.18)',
  },

  // ================= PREMIUM (6) =================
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
  {
    id: 'solar-eclipse',
    name: 'Solar Eclipse',
    styleTag: 'Celestial · Corona Halo',
    description: 'Total eclipse umbra ringed by a quiet golden solar corona',
    baseColor: '#070506',
    secondaryColor: '#1F130B',
    accentColor: '#FBBF24',
    gridColor: 'rgba(251, 191, 36, 0.11)',
    boundaryColor: 'rgba(251, 191, 36, 0.18)',
  },
  {
    id: 'prism-horizon',
    name: 'Prism Horizon',
    styleTag: 'Spectral · Refraction',
    description: 'Clean dark obsidian crossed by faint spectral light beams',
    baseColor: '#060710',
    secondaryColor: '#13162D',
    accentColor: '#E879F9',
    gridColor: 'rgba(232, 121, 249, 0.11)',
    boundaryColor: 'rgba(232, 121, 249, 0.17)',
  },
  {
    id: 'velvet-nebula',
    name: 'Velvet Nebula',
    styleTag: 'Astral · Drifting Clouds',
    description: 'Layered cosmic dusk clouds drifting smoothly across deep space',
    baseColor: '#06030D',
    secondaryColor: '#210D32',
    accentColor: '#F472B6',
    gridColor: 'rgba(244, 114, 182, 0.1)',
    boundaryColor: 'rgba(192, 132, 252, 0.17)',
  },

  // ================= LEGENDARY (6 · Last Section) =================
  {
    id: 'shadow-veil',
    name: 'Shadow Veil',
    styleTag: 'Free · Moving Snake Shadow',
    description:
      'Clean matte stage where shadows appear strictly beneath and trailing your moving snake',
    baseColor: '#0A0D14',
    secondaryColor: '#151B28',
    accentColor: '#CBD5E1',
    gridColor: 'rgba(226, 232, 240, 0.08)',
    boundaryColor: 'rgba(226, 232, 240, 0.14)',
  },
  {
    id: 'astral-cathedral',
    name: 'Astral Cathedral',
    styleTag: 'Sacred · Astrolabe Rings',
    description: 'Dark obsidian sanctuary inlaid with gilded celestial rings',
    baseColor: '#06060F',
    secondaryColor: '#18142C',
    accentColor: '#FACC15',
    gridColor: 'rgba(250, 204, 21, 0.11)',
    boundaryColor: 'rgba(250, 204, 21, 0.18)',
  },
  {
    id: 'quantum-rift',
    name: 'Quantum Rift',
    styleTag: 'Harmonic · Spacetime Lattice',
    description: 'Resonant abyssal field rippling with cyan and violet waves',
    baseColor: '#030812',
    secondaryColor: '#0E1F3A',
    accentColor: '#2DD4BF',
    gridColor: 'rgba(45, 212, 191, 0.11)',
    boundaryColor: 'rgba(45, 212, 191, 0.2)',
  },
  {
    id: 'imperial-obsidian',
    name: 'Imperial Obsidian',
    styleTag: 'Monolith · Gilded Filigree',
    description: 'Carved imperial onyx stone framed by subtle royal gold trim',
    baseColor: '#080709',
    secondaryColor: '#1B1610',
    accentColor: '#F59E0B',
    gridColor: 'rgba(245, 158, 11, 0.11)',
    boundaryColor: 'rgba(245, 158, 11, 0.2)',
  },
  {
    id: 'chrono-void',
    name: 'Chrono Void',
    styleTag: 'Orbital · Clockwork Dial',
    description: 'Timeless midnight dial rotating gently beneath the arena',
    baseColor: '#04060D',
    secondaryColor: '#0E172E',
    accentColor: '#93C5FD',
    gridColor: 'rgba(147, 197, 253, 0.11)',
    boundaryColor: 'rgba(147, 197, 253, 0.18)',
  },
  {
    id: 'dragon-sanctum',
    name: 'Dragon Sanctum',
    styleTag: 'Ancient · Sovereign Ember',
    description: 'Ancient sovereign throne room pulsing with warm gold embers',
    baseColor: '#0B0404',
    secondaryColor: '#260E09',
    accentColor: '#FB923C',
    gridColor: 'rgba(251, 146, 60, 0.12)',
    boundaryColor: 'rgba(251, 146, 60, 0.2)',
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
