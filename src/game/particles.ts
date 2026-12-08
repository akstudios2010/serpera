import { getNaturalFoodSpec, NATURAL_FOOD_CATALOG } from './foods';
import type { NaturalFoodId, ParticleVariationId } from './types';

export type { ParticleVariationId } from './types';

export const PARTICLE_VARIATIONS: readonly ParticleVariationId[] = [
  'fruit-shaped',
  'circular',
  'leaf',
  'sparkle',
  'mini-star',
  'glowing-dot',
  'burst',
  'polygon',
  'confetti',
  'fruit-colored',
  'soft-glow',
  'floating',
  'ring',
  'pixel',
  'mixed-fruit',
];

export interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: string;
  secondaryColor: string;
  style: ParticleVariationId;
  rotation: number;
  spin: number;
}

export interface ParticlePool {
  items: SparkParticle[];
  cursor: number;
  lastStyle: ParticleVariationId | null;
}

const SPARK_COLORS = ['#3B82F6', '#60A5FA', '#93C5FD', '#DBEAFE'];

export function createParticlePool(capacity = 96): ParticlePool {
  const items: SparkParticle[] = new Array(capacity);
  for (let i = 0; i < capacity; i++) {
    items[i] = {
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      age: 0,
      life: 0.35,
      size: 1,
      color: '#60A5FA',
      secondaryColor: '#FFFFFF',
      style: 'circular',
      rotation: 0,
      spin: 0,
    };
  }
  return { items, cursor: 0, lastStyle: null };
}

export function clearParticlePool(pool: ParticlePool): void {
  for (let i = 0; i < pool.items.length; i++) {
    pool.items[i].active = false;
  }
  pool.cursor = 0;
  pool.lastStyle = null;
}

export function pickNextParticleVariation(
  pool: ParticlePool,
  rng: () => number = Math.random,
): ParticleVariationId {
  const candidates = PARTICLE_VARIATIONS.filter((v) => v !== pool.lastStyle);
  const pickPool = candidates.length > 0 ? candidates : PARTICLE_VARIATIONS;
  const chosen =
    pickPool[Math.floor(rng() * pickPool.length) % pickPool.length] ??
    'circular';
  pool.lastStyle = chosen;
  return chosen;
}

/**
 * Spawns a crisp radial burst in grid-cell coordinates using a zero-GC ring buffer,
 * rotating evenly through 15 distinct visual particle variations independent of snake skin.
 */
export function spawnEatBurst(
  pool: ParticlePool,
  gridX: number,
  gridY: number,
  count = 16,
  rng: () => number = Math.random,
  ownerColor?: string,
  foodKind?: NaturalFoodId,
  forcedVariation?: ParticleVariationId,
): ParticleVariationId {
  const len = pool.items.length;
  if (len === 0) return 'circular';

  const variation = forcedVariation ?? pickNextParticleVariation(pool, rng);
  const foodSpec = foodKind ? getNaturalFoodSpec(foodKind) : null;
  const cx = gridX + 0.5;
  const cy = gridY + 0.5;

  for (let i = 0; i < count; i++) {
    const slot = pool.items[pool.cursor];
    pool.cursor = (pool.cursor + 1) % len;

    const baseAngle = (i / Math.max(1, count)) * Math.PI * 2;
    const jitter = (rng() - 0.5) * 0.48;
    const angle = baseAngle + jitter;
    const isFloating = variation === 'floating' || variation === 'leaf';
    const speed = isFloating ? 2.4 + rng() * 3.8 : 4.0 + rng() * 6.8;

    slot.active = true;
    slot.x = cx + Math.cos(angle) * 0.08;
    slot.y = cy + Math.sin(angle) * 0.08;
    slot.vx = Math.cos(angle) * speed;
    slot.vy = Math.sin(angle) * speed - (isFloating ? 1.4 : 0);
    slot.age = 0;
    slot.life = isFloating ? 0.34 + rng() * 0.24 : 0.24 + rng() * 0.2;
    slot.size = 0.72 + rng() * 0.75;
    slot.style = variation;
    slot.rotation = rng() * Math.PI * 2;
    slot.spin = (rng() - 0.5) * 9.5;

    if (variation === 'mixed-fruit') {
      const randFruit =
        NATURAL_FOOD_CATALOG[
          Math.floor(rng() * NATURAL_FOOD_CATALOG.length) %
            NATURAL_FOOD_CATALOG.length
        ];
      slot.color = i % 3 === 0 ? randFruit.highlightColor : randFruit.color;
      slot.secondaryColor = randFruit.leafColor;
    } else if (foodSpec) {
      if (variation === 'leaf') {
        slot.color = foodSpec.leafColor;
        slot.secondaryColor = foodSpec.color;
      } else if (i % 3 === 0) {
        slot.color = foodSpec.highlightColor;
        slot.secondaryColor = foodSpec.color;
      } else if (i % 3 === 1) {
        slot.color = foodSpec.color;
        slot.secondaryColor = foodSpec.secondaryColor;
      } else {
        slot.color = foodSpec.secondaryColor;
        slot.secondaryColor = foodSpec.highlightColor;
      }
    } else {
      slot.color =
        ownerColor ??
        SPARK_COLORS[
          Math.floor(rng() * SPARK_COLORS.length) % SPARK_COLORS.length
        ];
      slot.secondaryColor = '#FFFFFF';
    }
  }

  return variation;
}

/**
 * Celebratory multi-ring Triple Fruit harvest burst: combines luminous golden stars,
 * crisp fruit confetti, and radial sparkles whenever Triple Fruit Snake collects fruit.
 */
export function spawnTripleFruitBurst(
  pool: ParticlePool,
  gridX: number,
  gridY: number,
  count = 24,
  rng: () => number = Math.random,
  foodKind?: NaturalFoodId,
): void {
  const half = Math.max(8, Math.round(count * 0.5));
  spawnEatBurst(pool, gridX, gridY, half, rng, '#FACC15', foodKind, 'mini-star');
  spawnEatBurst(
    pool,
    gridX,
    gridY,
    Math.max(8, count - half),
    rng,
    '#34D399',
    foodKind,
    'mixed-fruit',
  );
}

export function stepParticlePool(pool: ParticlePool, dtSec: number): void {
  if (dtSec <= 0) return;
  const damping = Math.exp(-5.0 * dtSec);

  for (let i = 0; i < pool.items.length; i++) {
    const p = pool.items[i];
    if (!p.active) continue;

    p.age += dtSec;
    if (p.age >= p.life) {
      p.active = false;
      continue;
    }

    p.x += p.vx * dtSec;
    p.y += p.vy * dtSec;
    p.vx *= damping;
    p.vy *= damping;
    p.rotation += p.spin * dtSec;
    if (p.style === 'floating' || p.style === 'leaf') {
      p.vy -= 2.2 * dtSec;
    }
  }
}
