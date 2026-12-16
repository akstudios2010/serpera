export interface RadarMinimapActor {
  id: string;
  x: number;
  y: number;
  color: string;
  isPlayer: boolean;
  alive: boolean;
}

export interface RadarMinimapCollectible {
  id: string;
  x: number;
  y: number;
  entityKind: 'chest' | 'mystery-box';
  tier: 'normal' | 'epic' | 'premium';
}

export interface RadarMappedPoint {
  px: number;
  py: number;
  radius: number;
  cx: number;
  cy: number;
}

/**
 * Maps real world grid coordinates `[0..cols] x [0..rows]` linearly into the
 * largest inscribed square inside a circular radar of diameter `size`, ensuring
 * every point (including the 4 arena corners) stays strictly inside the circle
 * with accurate relative distances and directions.
 */
export function mapWorldToCircularRadar(
  wx: number,
  wy: number,
  cols: number,
  rows: number,
  size: number,
  pad = 7,
): RadarMappedPoint {
  const cx = size * 0.5;
  const cy = size * 0.5;
  const radius = Math.max(4, size * 0.5 - pad);
  const halfSide = radius * Math.SQRT1_2;

  const safeCols = Math.max(1, cols);
  const safeRows = Math.max(1, rows);
  const clampedX = Math.max(0, Math.min(safeCols - 0.001, wx + 0.5));
  const clampedY = Math.max(0, Math.min(safeRows - 0.001, wy + 0.5));
  const nx = (clampedX / safeCols - 0.5) * 2;
  const ny = (clampedY / safeRows - 0.5) * 2;

  return {
    px: cx + nx * halfSide,
    py: cy + ny * halfSide,
    radius,
    cx,
    cy,
  };
}

const cachedBackdrops = new Map<string, HTMLCanvasElement>();

function getCircularRadarBackdrop(
  size: number,
  dpr: number,
  pad: number,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${size}:${dpr}:${pad}`;
  const existing = cachedBackdrops.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(size * dpr);
  canvas.height = Math.round(size * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = Math.max(4, size * 0.5 - 1.5);
  const innerR = Math.max(4, size * 0.5 - pad);
  const halfSide = innerR * Math.SQRT1_2;

  // Clip to clean circle
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.clip();

  // Deep radar backdrop matching existing UI palette
  const bgGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, outerR);
  bgGrad.addColorStop(0, '#0B1120');
  bgGrad.addColorStop(1, '#060912');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric radar range rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.075)';
  ctx.lineWidth = 1;
  for (const frac of [0.36, 0.68]) {
    ctx.beginPath();
    ctx.arc(cx, cy, innerR * frac, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle world boundary reference inside the circle
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(
    cx - halfSide,
    cy - halfSide,
    halfSide * 2,
    halfSide * 2,
  );

  // Subtle radar crosshair axes
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  ctx.lineTo(cx, cy + outerR);
  ctx.moveTo(cx - outerR, cy);
  ctx.lineTo(cx + outerR, cy);
  ctx.stroke();

  ctx.restore();
  cachedBackdrops.set(key, canvas);
  return canvas;
}

export function drawCircularRadarMinimap(
  ctx: CanvasRenderingContext2D,
  size: number,
  dpr: number,
  cols: number,
  rows: number,
  actors: readonly RadarMinimapActor[],
  collectibles?: readonly RadarMinimapCollectible[],
): void {
  const pad = 7;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = Math.max(4, size * 0.5 - 1.5);

  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.clip();

  const backdrop = getCircularRadarBackdrop(size, dpr, pad);
  if (backdrop) {
    ctx.drawImage(backdrop, 0, 0, size, size);
  } else {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, size, size);
  }

  // 0. World Chests & Mystery Boxes with pulsing radar beacon rings
  if (collectibles && collectibles.length > 0) {
    const pulsePhase = 0.5 + 0.5 * Math.sin(Date.now() * 0.008);
    for (let i = 0; i < collectibles.length; i++) {
      const c = collectibles[i];
      const pt = mapWorldToCircularRadar(c.x, c.y, cols, rows, size, pad);
      const isChest = c.entityKind === 'chest';
      const beaconColor = isChest
        ? '#FACC15'
        : c.tier === 'premium'
          ? '#FDE047'
          : '#38BDF8';
      ctx.strokeStyle = beaconColor;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(pt.px, pt.py, 4.2 + pulsePhase * 2.2, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = beaconColor;
      ctx.fillRect(pt.px - 2.4, pt.py - 2.4, 4.8, 4.8);
      ctx.strokeStyle = '#060912';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(pt.px - 2.4, pt.py - 2.4, 4.8, 4.8);
    }
  }

  // 1. Alive enemy circular dots first (dead bots excluded immediately)
  for (let i = 0; i < actors.length; i++) {
    const actor = actors[i];
    if (!actor.alive || actor.isPlayer) continue;
    const pt = mapWorldToCircularRadar(actor.x, actor.y, cols, rows, size, pad);
    ctx.fillStyle = actor.color || '#F43F5E';
    ctx.beginPath();
    ctx.arc(pt.px, pt.py, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(6, 9, 18, 0.85)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // 2. Alive player circular dot on top with distinct high-contrast ring
  for (let i = 0; i < actors.length; i++) {
    const actor = actors[i];
    if (!actor.alive || !actor.isPlayer) continue;
    const pt = mapWorldToCircularRadar(actor.x, actor.y, cols, rows, size, pad);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.26)';
    ctx.beginPath();
    ctx.arc(pt.px, pt.py, 6.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(pt.px, pt.py, 4.3, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = actor.color || '#38BDF8';
    ctx.beginPath();
    ctx.arc(pt.px, pt.py, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Crisp circular outer radar rim
  ctx.strokeStyle = 'rgba(239, 68, 68, 0.78)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.stroke();
}
