import type { NaturalFoodId } from './types';

export interface NaturalFoodSpec {
  id: NaturalFoodId;
  name: string;
  color: string;
  highlightColor: string;
  secondaryColor: string;
  leafColor: string;
}

export const NATURAL_FOOD_CATALOG: readonly NaturalFoodSpec[] = [
  {
    id: 'orange',
    name: 'Orange',
    color: '#F97316',
    highlightColor: '#FED7AA',
    secondaryColor: '#EA580C',
    leafColor: '#22C55E',
  },
  {
    id: 'apple',
    name: 'Apple',
    color: '#EF4444',
    highlightColor: '#FECACA',
    secondaryColor: '#B91C1C',
    leafColor: '#22C55E',
  },
  {
    id: 'strawberry',
    name: 'Strawberry',
    color: '#E11D48',
    highlightColor: '#FDE047',
    secondaryColor: '#9F1239',
    leafColor: '#16A34A',
  },
  {
    id: 'banana',
    name: 'Banana',
    color: '#FACC15',
    highlightColor: '#FEF9C3',
    secondaryColor: '#CA8A04',
    leafColor: '#713F12',
  },
  {
    id: 'grapes',
    name: 'Grapes',
    color: '#8B5CF6',
    highlightColor: '#DDD6FE',
    secondaryColor: '#6D28D9',
    leafColor: '#22C55E',
  },
  {
    id: 'watermelon',
    name: 'Watermelon',
    color: '#F43F5E',
    highlightColor: '#FDA4AF',
    secondaryColor: '#16A34A',
    leafColor: '#14532D',
  },
  {
    id: 'pineapple',
    name: 'Pineapple',
    color: '#EAB308',
    highlightColor: '#FEF08A',
    secondaryColor: '#A16207',
    leafColor: '#15803D',
  },
  {
    id: 'pear',
    name: 'Pear',
    color: '#A3E635',
    highlightColor: '#ECFCCB',
    secondaryColor: '#65A30D',
    leafColor: '#16A34A',
  },
  {
    id: 'cherry',
    name: 'Cherry',
    color: '#DC2626',
    highlightColor: '#FECACA',
    secondaryColor: '#7F1D1D',
    leafColor: '#22C55E',
  },
  {
    id: 'blueberry',
    name: 'Blueberry',
    color: '#3B82F6',
    highlightColor: '#BFDBFE',
    secondaryColor: '#1D4ED8',
    leafColor: '#1E3A8A',
  },
  {
    id: 'mango',
    name: 'Mango',
    color: '#FB923C',
    highlightColor: '#FFEDD5',
    secondaryColor: '#FACC15',
    leafColor: '#16A34A',
  },
  {
    id: 'peach',
    name: 'Peach',
    color: '#FB7185',
    highlightColor: '#FFE4E6',
    secondaryColor: '#FDBA74',
    leafColor: '#22C55E',
  },
  {
    id: 'lemon',
    name: 'Lemon',
    color: '#FDE047',
    highlightColor: '#FEFCE8',
    secondaryColor: '#CA8A04',
    leafColor: '#22C55E',
  },
  {
    id: 'coconut',
    name: 'Coconut',
    color: '#78350F',
    highlightColor: '#F8FAFC',
    secondaryColor: '#451A03',
    leafColor: '#16A34A',
  },
  {
    id: 'kiwi',
    name: 'Kiwi',
    color: '#84CC16',
    highlightColor: '#FEF9C3',
    secondaryColor: '#92400E',
    leafColor: '#1C1917',
  },
  {
    id: 'plum',
    name: 'Plum',
    color: '#A855F7',
    highlightColor: '#F3E8FF',
    secondaryColor: '#581C87',
    leafColor: '#22C55E',
  },
  {
    id: 'raspberry',
    name: 'Raspberry',
    color: '#EC4899',
    highlightColor: '#FBCFE8',
    secondaryColor: '#9D174D',
    leafColor: '#16A34A',
  },
  {
    id: 'dragon-fruit',
    name: 'Dragon Fruit',
    color: '#DB2777',
    highlightColor: '#F8FAFC',
    secondaryColor: '#84CC16',
    leafColor: '#4D7C0F',
  },
  {
    id: 'avocado',
    name: 'Avocado',
    color: '#15803D',
    highlightColor: '#D9F99D',
    secondaryColor: '#78350F',
    leafColor: '#052E16',
  },
  {
    id: 'melon',
    name: 'Melon',
    color: '#FDBA74',
    highlightColor: '#FFF7ED',
    secondaryColor: '#34D399',
    leafColor: '#059669',
  },
];

const FOOD_MAP = new Map<NaturalFoodId, NaturalFoodSpec>(
  NATURAL_FOOD_CATALOG.map((item) => [item.id, item]),
);

export const DEFAULT_FOOD_KIND: NaturalFoodId = 'orange';

export function getNaturalFoodSpec(kind?: NaturalFoodId): NaturalFoodSpec {
  if (kind && FOOD_MAP.has(kind)) {
    return FOOD_MAP.get(kind)!;
  }
  return NATURAL_FOOD_CATALOG[0];
}

/**
 * Picks a balanced natural food kind while avoiding the immediately preceding kind(s)
 * so players see all 20 distinct varieties frequently without monotonous repeats.
 */
export function pickBalancedFoodType(
  recentExcluded: readonly (NaturalFoodId | undefined)[] = [],
  rng: () => number = Math.random,
): NaturalFoodSpec {
  const excludedSet = new Set<NaturalFoodId>(
    recentExcluded.filter((x): x is NaturalFoodId => Boolean(x)),
  );
  const candidates = NATURAL_FOOD_CATALOG.filter((f) => !excludedSet.has(f.id));
  const pool = candidates.length > 0 ? candidates : NATURAL_FOOD_CATALOG;
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return pool[idx] ?? NATURAL_FOOD_CATALOG[0];
}
