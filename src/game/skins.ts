export type SkinPatternType =
  | 'solid'
  | 'two-tone'
  | 'striped'
  | 'checker'
  | 'dotted'
  | 'gradient'
  | 'alternating'
  | 'geometric'
  | 'pixel'
  | 'rainbow'
  | 'neon'
  | 'metallic'
  | 'color-block'
  | 'color-shifting'
  | 'circuit'
  | 'scales'
  | 'glitch'
  | 'holographic'
  | 'galaxy'
  | 'flame'
  | 'crystal'
  | 'magnetic-flux'
  | 'aegis-hex'
  | 'triple-harvest';

export type SkinHeadStyle =
  | 'classic'
  | 'crowned'
  | 'visor'
  | 'striped'
  | 'pixel'
  | 'ringed'
  | 'diamond'
  | 'split'
  | 'magnet-crest'
  | 'shield-helm'
  | 'tri-crown';

export type SkinTailStyle =
  | 'tapered'
  | 'tipped'
  | 'banded'
  | 'glow-tip'
  | 'chevron';

export interface SnakeSkin {
  id: string;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  outlineColor: string;
  patternType: SkinPatternType;
  headStyle: SkinHeadStyle;
  tailStyle: SkinTailStyle;
  styleTag: string;
}

export const DEFAULT_SKIN_ID = 'cobalt-classic';

export const SNAKE_SKINS: SnakeSkin[] = [
  // ---------- Original 30 Skins (Preserved Intact) ----------
  {
    id: 'cobalt-classic',
    name: 'Cobalt Classic',
    primaryColor: '#3B82F6',
    secondaryColor: '#2563EB',
    accentColor: '#93C5FD',
    outlineColor: '#1D4ED8',
    patternType: 'solid',
    headStyle: 'classic',
    tailStyle: 'tapered',
    styleTag: 'Solid Arcade',
  },
  {
    id: 'crimson-viper',
    name: 'Crimson Viper',
    primaryColor: '#EF4444',
    secondaryColor: '#18181B',
    accentColor: '#FCA5A5',
    outlineColor: '#991B1B',
    patternType: 'striped',
    headStyle: 'visor',
    tailStyle: 'tipped',
    styleTag: 'Striped Contrast',
  },
  {
    id: 'sunset-coral',
    name: 'Sunset Coral',
    primaryColor: '#FB7185',
    secondaryColor: '#F59E0B',
    accentColor: '#FDE68A',
    outlineColor: '#BE123C',
    patternType: 'gradient',
    headStyle: 'classic',
    tailStyle: 'glow-tip',
    styleTag: 'Gradient Flow',
  },
  {
    id: 'cyber-cyan',
    name: 'Cyber Cyan',
    primaryColor: '#06B6D4',
    secondaryColor: '#0F172A',
    accentColor: '#67E8F9',
    outlineColor: '#0E7490',
    patternType: 'neon',
    headStyle: 'visor',
    tailStyle: 'glow-tip',
    styleTag: 'Subtle Neon',
  },
  {
    id: 'pastel-mint',
    name: 'Pastel Mint',
    primaryColor: '#6EE7B7',
    secondaryColor: '#ECFDF5',
    accentColor: '#A7F3D0',
    outlineColor: '#059669',
    patternType: 'two-tone',
    headStyle: 'classic',
    tailStyle: 'tapered',
    styleTag: 'Soft Pastel',
  },
  {
    id: 'arcade-checker',
    name: 'Arcade Checker',
    primaryColor: '#EC4899',
    secondaryColor: '#F8FAFC',
    accentColor: '#F9A8D4',
    outlineColor: '#9D174D',
    patternType: 'checker',
    headStyle: 'pixel',
    tailStyle: 'banded',
    styleTag: 'Checker Grid',
  },
  {
    id: 'prism-spectrum',
    name: 'Prism Spectrum',
    primaryColor: '#F43F5E',
    secondaryColor: '#3B82F6',
    accentColor: '#FACC15',
    outlineColor: '#312E81',
    patternType: 'rainbow',
    headStyle: 'ringed',
    tailStyle: 'glow-tip',
    styleTag: 'Rainbow',
  },
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    primaryColor: '#EAB308',
    secondaryColor: '#1F2937',
    accentColor: '#FEF08A',
    outlineColor: '#854D0E',
    patternType: 'metallic',
    headStyle: 'crowned',
    tailStyle: 'tipped',
    styleTag: 'Metallic Gold',
  },
  {
    id: 'berry-polka',
    name: 'Berry Polka',
    primaryColor: '#D946EF',
    secondaryColor: '#4C1D95',
    accentColor: '#F5D0FE',
    outlineColor: '#701A75',
    patternType: 'dotted',
    headStyle: 'classic',
    tailStyle: 'banded',
    styleTag: 'Dotted Spot',
  },
  {
    id: 'lime-pixel',
    name: 'Lime Pixel',
    primaryColor: '#84CC16',
    secondaryColor: '#365314',
    accentColor: '#D9F99D',
    outlineColor: '#3F6212',
    patternType: 'pixel',
    headStyle: 'pixel',
    tailStyle: 'tapered',
    styleTag: 'Retro Pixel',
  },
  {
    id: 'tangerine-volt',
    name: 'Tangerine Volt',
    primaryColor: '#F97316',
    secondaryColor: '#FACC15',
    accentColor: '#FFEDD5',
    outlineColor: '#9A3412',
    patternType: 'alternating',
    headStyle: 'diamond',
    tailStyle: 'tipped',
    styleTag: 'Alternating',
  },
  {
    id: 'silver-chrome',
    name: 'Silver Chrome',
    primaryColor: '#CBD5E1',
    secondaryColor: '#475569',
    accentColor: '#F8FAFC',
    outlineColor: '#334155',
    patternType: 'metallic',
    headStyle: 'visor',
    tailStyle: 'tapered',
    styleTag: 'Metallic Steel',
  },
  {
    id: 'lavender-dream',
    name: 'Lavender Dream',
    primaryColor: '#C4B5FD',
    secondaryColor: '#6366F1',
    accentColor: '#EDE9FE',
    outlineColor: '#4338CA',
    patternType: 'gradient',
    headStyle: 'ringed',
    tailStyle: 'glow-tip',
    styleTag: 'Pastel Fade',
  },
  {
    id: 'monochrome-noir',
    name: 'Monochrome Noir',
    primaryColor: '#F8FAFC',
    secondaryColor: '#18181B',
    accentColor: '#94A3B8',
    outlineColor: '#52525B',
    patternType: 'striped',
    headStyle: 'split',
    tailStyle: 'banded',
    styleTag: 'Monochrome',
  },
  {
    id: 'turquoise-tide',
    name: 'Turquoise Tide',
    primaryColor: '#2DD4BF',
    secondaryColor: '#0F766E',
    accentColor: '#99F6E4',
    outlineColor: '#115E59',
    patternType: 'color-shifting',
    headStyle: 'classic',
    tailStyle: 'glow-tip',
    styleTag: 'Wave Shift',
  },
  {
    id: 'solar-flare',
    name: 'Solar Flare',
    primaryColor: '#FACC15',
    secondaryColor: '#DC2626',
    accentColor: '#FEF9C3',
    outlineColor: '#991B1B',
    patternType: 'geometric',
    headStyle: 'diamond',
    tailStyle: 'chevron',
    styleTag: 'Geometric',
  },
  {
    id: 'bubblegum-pop',
    name: 'Bubblegum Pop',
    primaryColor: '#F472B6',
    secondaryColor: '#22D3EE',
    accentColor: '#FCE7F3',
    outlineColor: '#9D174D',
    patternType: 'color-block',
    headStyle: 'split',
    tailStyle: 'tipped',
    styleTag: 'Color Block',
  },
  {
    id: 'emerald-matrix',
    name: 'Emerald Matrix',
    primaryColor: '#10B981',
    secondaryColor: '#052E16',
    accentColor: '#6EE7B7',
    outlineColor: '#065F46',
    patternType: 'pixel',
    headStyle: 'visor',
    tailStyle: 'glow-tip',
    styleTag: 'Pixel Neon',
  },
  {
    id: 'amethyst-royal',
    name: 'Amethyst Royal',
    primaryColor: '#A855F7',
    secondaryColor: '#F59E0B',
    accentColor: '#E9D5FF',
    outlineColor: '#581C87',
    patternType: 'two-tone',
    headStyle: 'crowned',
    tailStyle: 'tipped',
    styleTag: 'Royal Two-Tone',
  },
  {
    id: 'peach-sorbet',
    name: 'Peach Sorbet',
    primaryColor: '#FDBA74',
    secondaryColor: '#FB7185',
    accentColor: '#FFF7ED',
    outlineColor: '#C2410C',
    patternType: 'dotted',
    headStyle: 'classic',
    tailStyle: 'glow-tip',
    styleTag: 'Pastel Dots',
  },
  {
    id: 'electric-violet',
    name: 'Electric Violet',
    primaryColor: '#8B5CF6',
    secondaryColor: '#0F172A',
    accentColor: '#38BDF8',
    outlineColor: '#4C1D95',
    patternType: 'neon',
    headStyle: 'visor',
    tailStyle: 'chevron',
    styleTag: 'Electric Neon',
  },
  {
    id: 'arctic-frost',
    name: 'Arctic Frost',
    primaryColor: '#7DD3FC',
    secondaryColor: '#E0F2FE',
    accentColor: '#FFFFFF',
    outlineColor: '#0284C7',
    patternType: 'geometric',
    headStyle: 'diamond',
    tailStyle: 'glow-tip',
    styleTag: 'Ice Geo',
  },
  {
    id: 'amber-honeycomb',
    name: 'Amber Honeycomb',
    primaryColor: '#F59E0B',
    secondaryColor: '#451A03',
    accentColor: '#FDE68A',
    outlineColor: '#92400E',
    patternType: 'checker',
    headStyle: 'ringed',
    tailStyle: 'banded',
    styleTag: 'Amber Grid',
  },
  {
    id: 'cherry-blossom',
    name: 'Cherry Blossom',
    primaryColor: '#F9A8D4',
    secondaryColor: '#FFF1F2',
    accentColor: '#F43F5E',
    outlineColor: '#BE185D',
    patternType: 'alternating',
    headStyle: 'classic',
    tailStyle: 'tapered',
    styleTag: 'Soft Blossom',
  },
  {
    id: 'stealth-slate',
    name: 'Stealth Slate',
    primaryColor: '#64748B',
    secondaryColor: '#1E293B',
    accentColor: '#CBD5E1',
    outlineColor: '#334155',
    patternType: 'two-tone',
    headStyle: 'visor',
    tailStyle: 'tipped',
    styleTag: 'Dark Minimal',
  },
  {
    id: 'acid-arcade',
    name: 'Acid Arcade',
    primaryColor: '#A3E635',
    secondaryColor: '#EC4899',
    accentColor: '#FEF08A',
    outlineColor: '#4D7C0F',
    patternType: 'striped',
    headStyle: 'split',
    tailStyle: 'chevron',
    styleTag: 'Arcade Bold',
  },
  {
    id: 'deep-ocean',
    name: 'Deep Ocean',
    primaryColor: '#14B8A6',
    secondaryColor: '#1D4ED8',
    accentColor: '#5EEAD4',
    outlineColor: '#1E3A8A',
    patternType: 'gradient',
    headStyle: 'ringed',
    tailStyle: 'glow-tip',
    styleTag: 'Ocean Fade',
  },
  {
    id: 'ruby-blocks',
    name: 'Ruby Blocks',
    primaryColor: '#F43F5E',
    secondaryColor: '#F1F5F9',
    accentColor: '#FB923C',
    outlineColor: '#9F1239',
    patternType: 'color-block',
    headStyle: 'pixel',
    tailStyle: 'banded',
    styleTag: 'Arcade Blocks',
  },
  {
    id: 'aurora-shift',
    name: 'Aurora Shift',
    primaryColor: '#34D399',
    secondaryColor: '#A78BFA',
    accentColor: '#67E8F9',
    outlineColor: '#047857',
    patternType: 'color-shifting',
    headStyle: 'diamond',
    tailStyle: 'glow-tip',
    styleTag: 'Aurora Shift',
  },
  {
    id: 'bronze-titan',
    name: 'Bronze Titan',
    primaryColor: '#D97706',
    secondaryColor: '#292524',
    accentColor: '#FCD34D',
    outlineColor: '#78350F',
    patternType: 'metallic',
    headStyle: 'crowned',
    tailStyle: 'chevron',
    styleTag: 'Metallic Bronze',
  },

  // ---------- +30 Additional Regular Skins ----------
  {
    id: 'lava-serpent',
    name: 'Lava Serpent',
    primaryColor: '#EA580C',
    secondaryColor: '#1C1917',
    accentColor: '#FDE047',
    outlineColor: '#7C2D12',
    patternType: 'flame',
    headStyle: 'diamond',
    tailStyle: 'chevron',
    styleTag: 'Molten Magma',
  },
  {
    id: 'glacier-crystal',
    name: 'Glacier Crystal',
    primaryColor: '#38BDF8',
    secondaryColor: '#E0F2FE',
    accentColor: '#FFFFFF',
    outlineColor: '#0369A1',
    patternType: 'crystal',
    headStyle: 'diamond',
    tailStyle: 'glow-tip',
    styleTag: 'Frosted Shard',
  },
  {
    id: 'toxic-green',
    name: 'Toxic Green',
    primaryColor: '#65A30D',
    secondaryColor: '#142608',
    accentColor: '#D9F99D',
    outlineColor: '#365314',
    patternType: 'dotted',
    headStyle: 'visor',
    tailStyle: 'glow-tip',
    styleTag: 'Bio Venom',
  },
  {
    id: 'galaxy',
    name: 'Galaxy',
    primaryColor: '#4338CA',
    secondaryColor: '#090D24',
    accentColor: '#E879F9',
    outlineColor: '#312E81',
    patternType: 'galaxy',
    headStyle: 'ringed',
    tailStyle: 'glow-tip',
    styleTag: 'Starfield',
  },
  {
    id: 'pixel-snake',
    name: 'Pixel Snake',
    primaryColor: '#22C55E',
    secondaryColor: '#0F172A',
    accentColor: '#86EFAC',
    outlineColor: '#166534',
    patternType: 'pixel',
    headStyle: 'pixel',
    tailStyle: 'banded',
    styleTag: 'Voxel Arcade',
  },
  {
    id: 'rainbow-flow',
    name: 'Rainbow Flow',
    primaryColor: '#F43F5E',
    secondaryColor: '#22D3EE',
    accentColor: '#FDE047',
    outlineColor: '#4338CA',
    patternType: 'rainbow',
    headStyle: 'classic',
    tailStyle: 'glow-tip',
    styleTag: 'Smooth Spectrum',
  },
  {
    id: 'shadow-snake',
    name: 'Shadow Snake',
    primaryColor: '#27272A',
    secondaryColor: '#09090B',
    accentColor: '#A1A1AA',
    outlineColor: '#52525B',
    patternType: 'solid',
    headStyle: 'visor',
    tailStyle: 'tapered',
    styleTag: 'Stealth Void',
  },
  {
    id: 'neon-circuit',
    name: 'Neon Circuit',
    primaryColor: '#0F172A',
    secondaryColor: '#1E293B',
    accentColor: '#00F5D4',
    outlineColor: '#0D9488',
    patternType: 'circuit',
    headStyle: 'visor',
    tailStyle: 'chevron',
    styleTag: 'Cyber Trace',
  },
  {
    id: 'marble',
    name: 'Marble',
    primaryColor: '#F1F5F9',
    secondaryColor: '#94A3B8',
    accentColor: '#FFFFFF',
    outlineColor: '#475569',
    patternType: 'color-shifting',
    headStyle: 'classic',
    tailStyle: 'tapered',
    styleTag: 'Alabaster Vein',
  },
  {
    id: 'lightning',
    name: 'Lightning',
    primaryColor: '#FACC15',
    secondaryColor: '#1E3A8A',
    accentColor: '#FEF9C3',
    outlineColor: '#CA8A04',
    patternType: 'neon',
    headStyle: 'diamond',
    tailStyle: 'chevron',
    styleTag: 'Volt Surge',
  },
  {
    id: 'candy-stripe',
    name: 'Candy Stripe',
    primaryColor: '#FB7185',
    secondaryColor: '#FFF1F2',
    accentColor: '#F43F5E',
    outlineColor: '#BE123C',
    patternType: 'striped',
    headStyle: 'striped',
    tailStyle: 'banded',
    styleTag: 'Peppermint',
  },
  {
    id: 'golden-stripe',
    name: 'Golden Stripe',
    primaryColor: '#F59E0B',
    secondaryColor: '#292524',
    accentColor: '#FEF08A',
    outlineColor: '#92400E',
    patternType: 'striped',
    headStyle: 'crowned',
    tailStyle: 'tipped',
    styleTag: 'Gilded Band',
  },
  {
    id: 'ocean-wave',
    name: 'Ocean Wave',
    primaryColor: '#0284C7',
    secondaryColor: '#2DD4BF',
    accentColor: '#BAE6FD',
    outlineColor: '#075985',
    patternType: 'gradient',
    headStyle: 'classic',
    tailStyle: 'glow-tip',
    styleTag: 'Seafoam Crest',
  },
  {
    id: 'forest-camo',
    name: 'Forest Camo',
    primaryColor: '#3F6212',
    secondaryColor: '#14532D',
    accentColor: '#A3E635',
    outlineColor: '#1A2E05',
    patternType: 'color-block',
    headStyle: 'split',
    tailStyle: 'banded',
    styleTag: 'Woodland Camo',
  },
  {
    id: 'glitch-snake',
    name: 'Glitch Snake',
    primaryColor: '#111827',
    secondaryColor: '#EC4899',
    accentColor: '#22D3EE',
    outlineColor: '#6366F1',
    patternType: 'glitch',
    headStyle: 'pixel',
    tailStyle: 'chevron',
    styleTag: 'Digital Glitch',
  },
  {
    id: 'holographic',
    name: 'Holographic',
    primaryColor: '#38BDF8',
    secondaryColor: '#F472B6',
    accentColor: '#FDE047',
    outlineColor: '#6366F1',
    patternType: 'holographic',
    headStyle: 'diamond',
    tailStyle: 'glow-tip',
    styleTag: 'Iridescent Foil',
  },
  {
    id: 'sakura',
    name: 'Sakura',
    primaryColor: '#FBCFE8',
    secondaryColor: '#BE185D',
    accentColor: '#FFF1F2',
    outlineColor: '#9D174D',
    patternType: 'dotted',
    headStyle: 'ringed',
    tailStyle: 'glow-tip',
    styleTag: 'Petal Drift',
  },
  {
    id: 'firefly',
    name: 'Firefly',
    primaryColor: '#1E293B',
    secondaryColor: '#0F172A',
    accentColor: '#D9F99D',
    outlineColor: '#4D7C0F',
    patternType: 'neon',
    headStyle: 'ringed',
    tailStyle: 'glow-tip',
    styleTag: 'Twilight Glow',
  },
  {
    id: 'chrome',
    name: 'Chrome',
    primaryColor: '#E2E8F0',
    secondaryColor: '#64748B',
    accentColor: '#FFFFFF',
    outlineColor: '#1E293B',
    patternType: 'metallic',
    headStyle: 'visor',
    tailStyle: 'tipped',
    styleTag: 'Mirror Alloy',
  },
  {
    id: 'meteor',
    name: 'Meteor',
    primaryColor: '#F97316',
    secondaryColor: '#431407',
    accentColor: '#FDBA74',
    outlineColor: '#9A3412',
    patternType: 'flame',
    headStyle: 'striped',
    tailStyle: 'chevron',
    styleTag: 'Comet Trail',
  },
  {
    id: 'polar-frost',
    name: 'Polar Frost',
    primaryColor: '#BAE6FD',
    secondaryColor: '#0C4A6E',
    accentColor: '#F0F9FF',
    outlineColor: '#0369A1',
    patternType: 'crystal',
    headStyle: 'ringed',
    tailStyle: 'tipped',
    styleTag: 'Glacial Rim',
  },
  {
    id: 'midnight-blue',
    name: 'Midnight Blue',
    primaryColor: '#1D4ED8',
    secondaryColor: '#090E2B',
    accentColor: '#93C5FD',
    outlineColor: '#1E3A8A',
    patternType: 'two-tone',
    headStyle: 'visor',
    tailStyle: 'tapered',
    styleTag: 'Deep Indigo',
  },
  {
    id: 'desert-sand',
    name: 'Desert Sand',
    primaryColor: '#D97706',
    secondaryColor: '#FDE68A',
    accentColor: '#FFFBEB',
    outlineColor: '#92400E',
    patternType: 'alternating',
    headStyle: 'classic',
    tailStyle: 'banded',
    styleTag: 'Dune Ripple',
  },
  {
    id: 'jungle-pattern',
    name: 'Jungle Pattern',
    primaryColor: '#16A34A',
    secondaryColor: '#052E16',
    accentColor: '#FACC15',
    outlineColor: '#14532D',
    patternType: 'scales',
    headStyle: 'diamond',
    tailStyle: 'tipped',
    styleTag: 'Viper Canopy',
  },
  {
    id: 'bubble-pop',
    name: 'Bubble Pop',
    primaryColor: '#06B6D4',
    secondaryColor: '#EC4899',
    accentColor: '#FFFFFF',
    outlineColor: '#0E7490',
    patternType: 'dotted',
    headStyle: 'classic',
    tailStyle: 'glow-tip',
    styleTag: 'Soda Fizz',
  },
  {
    id: 'crimson-scale',
    name: 'Crimson Scale',
    primaryColor: '#DC2626',
    secondaryColor: '#450A0A',
    accentColor: '#FCA5A5',
    outlineColor: '#7F1D1D',
    patternType: 'scales',
    headStyle: 'diamond',
    tailStyle: 'chevron',
    styleTag: 'Dragon Scale',
  },
  {
    id: 'electric-purple',
    name: 'Electric Purple',
    primaryColor: '#9333EA',
    secondaryColor: '#1E1B4B',
    accentColor: '#E879F9',
    outlineColor: '#581C87',
    patternType: 'circuit',
    headStyle: 'visor',
    tailStyle: 'glow-tip',
    styleTag: 'Plasma Grid',
  },
  {
    id: 'emerald-scale',
    name: 'Emerald Scale',
    primaryColor: '#059669',
    secondaryColor: '#022C22',
    accentColor: '#6EE7B7',
    outlineColor: '#064E3B',
    patternType: 'scales',
    headStyle: 'crowned',
    tailStyle: 'tipped',
    styleTag: 'Jade Armor',
  },
  {
    id: 'cosmic-dust',
    name: 'Cosmic Dust',
    primaryColor: '#7C3AED',
    secondaryColor: '#0B1120',
    accentColor: '#FDE047',
    outlineColor: '#4C1D95',
    patternType: 'galaxy',
    headStyle: 'ringed',
    tailStyle: 'glow-tip',
    styleTag: 'Nebula Spark',
  },
  {
    id: 'sunburst-corona',
    name: 'Sunburst Corona',
    primaryColor: '#F59E0B',
    secondaryColor: '#B91C1C',
    accentColor: '#FEF9C3',
    outlineColor: '#9A3412',
    patternType: 'flame',
    headStyle: 'crowned',
    tailStyle: 'glow-tip',
    styleTag: 'Solar Blaze',
  },

  // ---------- +20 Additional PREMIUM Skins (500 to 5,000 Coins) ----------
  {
    id: 'molten-core',
    name: 'Molten Core',
    primaryColor: '#F97316',
    secondaryColor: '#1C0D07',
    accentColor: '#FEF08A',
    outlineColor: '#9A3412',
    patternType: 'flame',
    headStyle: 'crowned',
    tailStyle: 'glow-tip',
    styleTag: 'Obsidian Ember',
  },
  {
    id: 'frostbite-crown',
    name: 'Frostbite Crown',
    primaryColor: '#0EA5E9',
    secondaryColor: '#082F49',
    accentColor: '#E0F2FE',
    outlineColor: '#0284C7',
    patternType: 'crystal',
    headStyle: 'crowned',
    tailStyle: 'chevron',
    styleTag: 'Glacial Royalty',
  },
  {
    id: 'venom-flux',
    name: 'Venom Flux',
    primaryColor: '#84CC16',
    secondaryColor: '#0B1A08',
    accentColor: '#BEF264',
    outlineColor: '#3F6212',
    patternType: 'circuit',
    headStyle: 'diamond',
    tailStyle: 'glow-tip',
    styleTag: 'Bio Circuitry',
  },
  {
    id: 'prism-refraction',
    name: 'Prism Refraction',
    primaryColor: '#A855F7',
    secondaryColor: '#06B6D4',
    accentColor: '#FDE047',
    outlineColor: '#4338CA',
    patternType: 'holographic',
    headStyle: 'crystal' as never,
    tailStyle: 'glow-tip',
    styleTag: 'Spectral Foil',
  },
  {
    id: 'cyber-katana',
    name: 'Cyber Katana',
    primaryColor: '#E11D48',
    secondaryColor: '#0F172A',
    accentColor: '#38BDF8',
    outlineColor: '#9F1239',
    patternType: 'glitch',
    headStyle: 'visor',
    tailStyle: 'chevron',
    styleTag: 'Neon Blade',
  },
  {
    id: 'celestial-wyrm',
    name: 'Celestial Wyrm',
    primaryColor: '#6366F1',
    secondaryColor: '#090D1F',
    accentColor: '#FDE68A',
    outlineColor: '#3730A3',
    patternType: 'galaxy',
    headStyle: 'crowned',
    tailStyle: 'glow-tip',
    styleTag: 'Starborn Scale',
  },
  {
    id: 'void-revenant',
    name: 'Void Revenant',
    primaryColor: '#4C1D95',
    secondaryColor: '#050509',
    accentColor: '#C084FC',
    outlineColor: '#6D28D9',
    patternType: 'glitch',
    headStyle: 'diamond',
    tailStyle: 'chevron',
    styleTag: 'Abyssal Rift',
  },
  {
    id: 'plasma-seraph',
    name: 'Plasma Seraph',
    primaryColor: '#22D3EE',
    secondaryColor: '#1E1B4B',
    accentColor: '#F0ABFC',
    outlineColor: '#0891B2',
    patternType: 'holographic',
    headStyle: 'ringed',
    tailStyle: 'glow-tip',
    styleTag: 'Ion Halo',
  },
  {
    id: 'quantum-glitch',
    name: 'Quantum Glitch',
    primaryColor: '#10B981',
    secondaryColor: '#020617',
    accentColor: '#F43F5E',
    outlineColor: '#047857',
    patternType: 'glitch',
    headStyle: 'pixel',
    tailStyle: 'chevron',
    styleTag: 'Phase Shift',
  },
  {
    id: 'infernal-monarch',
    name: 'Infernal Monarch',
    primaryColor: '#DC2626',
    secondaryColor: '#18181B',
    accentColor: '#FACC15',
    outlineColor: '#991B1B',
    patternType: 'scales',
    headStyle: 'crowned',
    tailStyle: 'chevron',
    styleTag: 'Crimson Crown',
  },
  {
    id: 'starlight-nebula',
    name: 'Starlight Nebula',
    primaryColor: '#3B82F6',
    secondaryColor: '#1E1B4B',
    accentColor: '#F472B6',
    outlineColor: '#1D4ED8',
    patternType: 'galaxy',
    headStyle: 'ringed',
    tailStyle: 'glow-tip',
    styleTag: 'Deep Cosmos',
  },
  {
    id: 'emerald-sovereign',
    name: 'Emerald Sovereign',
    primaryColor: '#10B981',
    secondaryColor: '#064E3B',
    accentColor: '#FDE047',
    outlineColor: '#047857',
    patternType: 'scales',
    headStyle: 'crowned',
    tailStyle: 'tipped',
    styleTag: 'Gilded Jade',
  },
  {
    id: 'glacial-colossus',
    name: 'Glacial Colossus',
    primaryColor: '#7DD3FC',
    secondaryColor: '#0F172A',
    accentColor: '#FFFFFF',
    outlineColor: '#0369A1',
    patternType: 'crystal',
    headStyle: 'diamond',
    tailStyle: 'chevron',
    styleTag: 'Diamond Ice',
  },
  {
    id: 'solar-emperor',
    name: 'Solar Emperor',
    primaryColor: '#FBBF24',
    secondaryColor: '#450A0A',
    accentColor: '#FEF9C3',
    outlineColor: '#B45309',
    patternType: 'flame',
    headStyle: 'crowned',
    tailStyle: 'glow-tip',
    styleTag: 'Sun Sovereign',
  },
  {
    id: 'chrono-spectra',
    name: 'Chrono Spectra',
    primaryColor: '#14B8A6',
    secondaryColor: '#312E81',
    accentColor: '#A7F3D0',
    outlineColor: '#0F766E',
    patternType: 'holographic',
    headStyle: 'visor',
    tailStyle: 'glow-tip',
    styleTag: 'Temporal Foil',
  },
  {
    id: 'astral-dragon',
    name: 'Astral Dragon',
    primaryColor: '#8B5CF6',
    secondaryColor: '#0F172A',
    accentColor: '#38BDF8',
    outlineColor: '#5B21B6',
    patternType: 'scales',
    headStyle: 'crowned',
    tailStyle: 'chevron',
    styleTag: 'Mythic Wyrm',
  },
  {
    id: 'magna-vortex',
    name: 'Magna Vortex',
    primaryColor: '#38BDF8',
    secondaryColor: '#0F172A',
    accentColor: '#FACC15',
    outlineColor: '#0284C7',
    patternType: 'circuit',
    headStyle: 'visor',
    tailStyle: 'glow-tip',
    styleTag: 'Magnetic Core',
  },
  {
    id: 'aegis-bastion',
    name: 'Aegis Bastion',
    primaryColor: '#22D3EE',
    secondaryColor: '#1E293B',
    accentColor: '#F8FAFC',
    outlineColor: '#0E7490',
    patternType: 'crystal',
    headStyle: 'crowned',
    tailStyle: 'tipped',
    styleTag: 'Eternal Barrier',
  },
  {
    id: 'twin-fang-sovereign',
    name: 'Twin-Fang Sovereign',
    primaryColor: '#F43F5E',
    secondaryColor: '#18181B',
    accentColor: '#FDE047',
    outlineColor: '#BE123C',
    patternType: 'flame',
    headStyle: 'diamond',
    tailStyle: 'chevron',
    styleTag: 'Double Harvest',
  },
  {
    id: 'imperial-infinity',
    name: 'Imperial Infinity',
    primaryColor: '#FACC15',
    secondaryColor: '#09090B',
    accentColor: '#FFFFFF',
    outlineColor: '#A16207',
    patternType: 'holographic',
    headStyle: 'crowned',
    tailStyle: 'glow-tip',
    styleTag: 'Apex Prestige',
  },
  // ---------- 3 Exclusive Legendary Ability Snakes ----------
  {
    id: 'infinite-magnet-snake',
    name: 'Infinite Magnet Snake',
    primaryColor: '#EC4899',
    secondaryColor: '#3B0764',
    accentColor: '#38BDF8',
    outlineColor: '#9D174D',
    patternType: 'magnetic-flux',
    headStyle: 'magnet-crest',
    tailStyle: 'glow-tip',
    styleTag: 'Permanent Magnet',
  },
  {
    id: 'infinite-shield-snake',
    name: 'Infinite Shield Snake',
    primaryColor: '#F59E0B',
    secondaryColor: '#312E81',
    accentColor: '#67E8F9',
    outlineColor: '#B45309',
    patternType: 'aegis-hex',
    headStyle: 'shield-helm',
    tailStyle: 'chevron',
    styleTag: 'Permanent Barrier',
  },
  {
    id: 'triple-fruit-snake',
    name: 'Triple Fruit Snake',
    primaryColor: '#FACC15',
    secondaryColor: '#4C1D95',
    accentColor: '#34D399',
    outlineColor: '#CA8A04',
    patternType: 'triple-harvest',
    headStyle: 'tri-crown',
    tailStyle: 'glow-tip',
    styleTag: '3x Fruit Harvest',
  },
];

// Ensure 'prism-refraction' uses a valid SkinHeadStyle
SNAKE_SKINS.forEach((skin) => {
  if (skin.id === 'prism-refraction') {
    skin.headStyle = 'diamond';
  }
});

const SKIN_MAP = new Map<string, SnakeSkin>(
  SNAKE_SKINS.map((skin) => [skin.id, skin]),
);

export function getSkinById(id?: string): SnakeSkin {
  if (id && SKIN_MAP.has(id)) {
    return SKIN_MAP.get(id)!;
  }
  return SNAKE_SKINS[0];
}

/**
 * Assigns distinct skins to bots for a match, avoiding duplicates with the player's skin
 * and prioritizing distinct colors and pattern types across all bots.
 */
export function assignDistinctBotSkins(
  playerSkinId: string,
  botCount: number,
  rng: () => number = Math.random,
): SnakeSkin[] {
  const playerSkin = getSkinById(playerSkinId);
  const candidates = SNAKE_SKINS.filter((s) => s.id !== playerSkin.id);

  // Shuffle candidates with Fisher-Yates
  const shuffled = [...candidates];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)) % (i + 1);
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }

  const chosen: SnakeSkin[] = [];
  const usedIds = new Set<string>([playerSkin.id]);
  const usedColors = new Set<string>([playerSkin.primaryColor]);
  const usedPatterns = new Set<SkinPatternType>([playerSkin.patternType]);

  // Pass 1: pick bots with both unique primaryColor AND unique patternType
  for (const s of shuffled) {
    if (chosen.length >= botCount) break;
    if (
      !usedIds.has(s.id) &&
      !usedColors.has(s.primaryColor) &&
      !usedPatterns.has(s.patternType)
    ) {
      chosen.push(s);
      usedIds.add(s.id);
      usedColors.add(s.primaryColor);
      usedPatterns.add(s.patternType);
    }
  }

  // Pass 2: pick remaining bots with unique primaryColor
  for (const s of shuffled) {
    if (chosen.length >= botCount) break;
    if (!usedIds.has(s.id) && !usedColors.has(s.primaryColor)) {
      chosen.push(s);
      usedIds.add(s.id);
      usedColors.add(s.primaryColor);
    }
  }

  // Pass 3: fill any remaining slots with any unused skin ID
  for (const s of shuffled) {
    if (chosen.length >= botCount) break;
    if (!usedIds.has(s.id)) {
      chosen.push(s);
      usedIds.add(s.id);
    }
  }

  return chosen;
}
