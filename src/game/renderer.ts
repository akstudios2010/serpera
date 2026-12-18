import {
  DEFAULT_BACKGROUND_ID,
  getBackgroundById,
} from './backgrounds';
import { shortestToroidalDelta } from './engine';
import { getNaturalFoodSpec } from './foods';
import type { ParticlePool } from './particles';
import {
  hasActiveRatSpeedBoost,
  hasActiveSpeedBoost,
  isEternalShieldReady,
  isSnakeProtected,
  NATURAL_FOOD_HIGHLIGHT,
  wrapFloatCoord,
} from './powerups';
import { DEFAULT_SKIN_ID, getSkinById, type SnakeSkin } from './skins';
import { DEFAULT_VFX_SETTINGS } from './storage';
import type {
  ArenaSnapshot,
  BackgroundSnake,
  BackgroundThemeId,
  BotMatchState,
  Direction,
  GridDimensions,
  GridPoint,
  NaturalFoodId,
  PlayableSnakeState,
  PowerUpKind,
  VisualEffectsSettings,
  WorldCollectibleItem,
} from './types';

interface Vec2 {
  x: number;
  y: number;
}

function directionToAngle(dir: Direction): number {
  switch (dir) {
    case 'RIGHT':
      return 0;
    case 'DOWN':
      return Math.PI / 2;
    case 'LEFT':
      return Math.PI;
    case 'UP':
      return -Math.PI / 2;
  }
}

/**
 * Builds corner-preserving toroidal spline control points during sub-tick
 * movement so 90-degree and rapid multi-key turns bend cleanly around grid
 * corners instead of cutting diagonally across the neck.
 */
export function buildInterpolatedSnakePoints(
  segments: readonly GridPoint[],
  prevSegments: readonly GridPoint[],
  cols: number,
  rows: number,
  cellSize: number,
  t: number,
): Vec2[] {
  if (segments.length === 0) return [];
  const clampedT = Math.max(0, Math.min(1, t));
  const interpGrid: { gx: number; gy: number }[] = new Array(segments.length);

  for (let i = 0; i < segments.length; i++) {
    const curr = segments[i];
    const prev = prevSegments[i] ?? curr;
    const dx = shortestToroidalDelta(prev.x, curr.x, cols);
    const dy = shortestToroidalDelta(prev.y, curr.y, rows);
    const snapJump = Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5;
    interpGrid[i] = snapJump
      ? { gx: curr.x, gy: curr.y }
      : {
          gx: wrapFloatCoord(prev.x + dx * clampedT, cols),
          gy: wrapFloatCoord(prev.y + dy * clampedT, rows),
        };
  }

  const out: Vec2[] = [
    {
      x: (interpGrid[0].gx + 0.5) * cellSize,
      y: (interpGrid[0].gy + 0.5) * cellSize,
    },
  ];

  const needCornerCheck = clampedT > 0.01 && clampedT < 0.99;

  for (let i = 1; i < segments.length; i++) {
    if (needCornerCheck) {
      const a = interpGrid[i - 1];
      const b = interpGrid[i];
      const abDx = Math.abs(shortestToroidalDelta(a.gx, b.gx, cols));
      const abDy = Math.abs(shortestToroidalDelta(a.gy, b.gy, rows));

      if (abDx > 0.02 && abDy > 0.02) {
        const corner = prevSegments[i - 1] ?? segments[i];
        const adx = Math.abs(shortestToroidalDelta(a.gx, corner.x, cols));
        const ady = Math.abs(shortestToroidalDelta(a.gy, corner.y, rows));
        const bdx = Math.abs(shortestToroidalDelta(b.gx, corner.x, cols));
        const bdy = Math.abs(shortestToroidalDelta(b.gy, corner.y, rows));

        const aAligned =
          (adx < 0.02 && ady <= 1.05 && ady > 0.02) ||
          (ady < 0.02 && adx <= 1.05 && adx > 0.02);
        const bAligned =
          (bdx < 0.02 && bdy <= 1.05 && bdy > 0.02) ||
          (bdy < 0.02 && bdx <= 1.05 && bdx > 0.02);

        if (aAligned && bAligned) {
          out.push({
            x: (corner.x + 0.5) * cellSize,
            y: (corner.y + 0.5) * cellSize,
          });
        }
      }
    }

    out.push({
      x: (interpGrid[i].gx + 0.5) * cellSize,
      y: (interpGrid[i].gy + 0.5) * cellSize,
    });
  }

  return out;
}

/**
 * Smoothly eases the head orientation across 90-degree turns instead of wobbling
 * to ~45 degrees mid-tick and snapping at tick completion.
 */
export function computeSmoothHeadAngle(
  direction: Direction,
  prevSegments: readonly GridPoint[],
  cols: number,
  rows: number,
  t: number,
  queuedDirection?: Direction,
): number {
  const targetAngle = directionToAngle(direction);
  if (prevSegments.length < 2) {
    return targetAngle;
  }

  const settleT = 0.26;
  if (t < settleT) {
    const pdx = shortestToroidalDelta(prevSegments[1].x, prevSegments[0].x, cols);
    const pdy = shortestToroidalDelta(prevSegments[1].y, prevSegments[0].y, rows);
    if (Math.hypot(pdx, pdy) >= 0.5) {
      const prevAngle = Math.atan2(pdy, pdx);
      let diff = targetAngle - prevAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) >= 0.01) {
        const u = Math.max(0, Math.min(1, t / settleT));
        const eased = u * (2 - u);
        return prevAngle + diff * eased;
      }
    }
  }

  if (queuedDirection && queuedDirection !== direction && t > 0.35) {
    const nextAngle = directionToAngle(queuedDirection);
    let qDiff = nextAngle - targetAngle;
    while (qDiff > Math.PI) qDiff -= Math.PI * 2;
    while (qDiff < -Math.PI) qDiff += Math.PI * 2;
    if (Math.abs(qDiff) >= 0.01) {
      const bankU = Math.max(0, Math.min(1, (t - 0.35) / 0.65));
      return targetAngle + qDiff * (bankU * bankU * 0.24);
    }
  }

  return targetAngle;
}

const HEX_RGB_CACHE = new Map<string, [number, number, number]>();
const LERP_PALETTE_BUCKETS = 64;
const LERP_PALETTE_CACHE = new Map<string, string[]>();
const HSL_RAINBOW_COLORS: string[] = Array.from(
  { length: 360 },
  (_, h) => `hsl(${h}, 86%, 56%)`,
);
const HSLA_HOLO_COLORS: string[] = Array.from(
  { length: 360 },
  (_, h) => `hsla(${h}, 92%, 68%, 0.78)`,
);

function parseHexRgb(hex: string): [number, number, number] {
  const cached = HEX_RGB_CACHE.get(hex);
  if (cached) return cached;
  const clean = hex.replace('#', '');
  let rgb: [number, number, number] = [59, 130, 246];
  if (clean.length === 6) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    rgb = [
      Number.isFinite(r) ? r : 59,
      Number.isFinite(g) ? g : 130,
      Number.isFinite(b) ? b : 246,
    ];
  }
  HEX_RGB_CACHE.set(hex, rgb);
  return rgb;
}

function lerpColor(hexA: string, hexB: string, t: number): string {
  const key = `${hexA}|${hexB}`;
  let palette = LERP_PALETTE_CACHE.get(key);
  if (!palette) {
    const [ar, ag, ab] = parseHexRgb(hexA);
    const [br, bg, bb] = parseHexRgb(hexB);
    palette = new Array<string>(LERP_PALETTE_BUCKETS + 1);
    for (let i = 0; i <= LERP_PALETTE_BUCKETS; i++) {
      const k = i / LERP_PALETTE_BUCKETS;
      const r = Math.round(ar + (br - ar) * k);
      const g = Math.round(ag + (bg - ag) * k);
      const b = Math.round(ab + (bb - ab) * k);
      palette[i] = `rgb(${r}, ${g}, ${b})`;
    }
    LERP_PALETTE_CACHE.set(key, palette);
  }
  const clamped = Math.max(0, Math.min(1, t));
  return palette[Math.round(clamped * LERP_PALETTE_BUCKETS)];
}

/**
 * Splits a toroidal polyline into screen-continuous sub-chains, extending one
 * virtual point past any wrapped boundary so curves exit and enter seamlessly.
 */
function splitWrappedPolyline(
  points: readonly Vec2[],
  width: number,
  height: number,
): Vec2[][] {
  if (points.length === 0) return [];
  const chains: Vec2[][] = [];
  let currentChain: Vec2[] = [{ x: points[0].x, y: points[0].y }];

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const rawDx = curr.x - prev.x;
    const rawDy = curr.y - prev.y;

    const wrapped =
      Math.abs(rawDx) > width * 0.5 || Math.abs(rawDy) > height * 0.5;

    if (wrapped) {
      const dx = shortestToroidalDelta(prev.x, curr.x, width);
      const dy = shortestToroidalDelta(prev.y, curr.y, height);
      const isEdgeWrap = Math.hypot(dx, dy) <= Math.max(width, height) * 0.22;
      if (isEdgeWrap) {
        currentChain.push({ x: prev.x + dx, y: prev.y + dy });
        chains.push(currentChain);

        currentChain = [
          { x: curr.x - dx, y: curr.y - dy },
          { x: curr.x, y: curr.y },
        ];
      } else {
        chains.push(currentChain);
        currentChain = [{ x: curr.x, y: curr.y }];
      }
    } else {
      currentChain.push({ x: curr.x, y: curr.y });
    }
  }

  chains.push(currentChain);
  return chains;
}

function traceSmoothSpline(ctx: CanvasRenderingContext2D, pts: readonly Vec2[]): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);

  if (pts.length === 2) {
    ctx.lineTo(pts[1].x, pts[1].y);
    return;
  }

  const firstMidX = (pts[0].x + pts[1].x) * 0.5;
  const firstMidY = (pts[0].y + pts[1].y) * 0.5;
  ctx.lineTo(firstMidX, firstMidY);

  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) * 0.5;
    const midY = (pts[i].y + pts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
  }

  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
}

interface SampledPoint {
  x: number;
  y: number;
  angle: number;
  t: number; // 0 at head -> 1 at tail
  radius: number;
}

const segLengthsScratch: number[] = [];

function sampleChainPoints(
  chain: readonly Vec2[],
  bodyWidth: number,
  isTailChain: boolean,
  stepDist: number,
): SampledPoint[] {
  if (chain.length < 2) return [];
  const out: SampledPoint[] = [];

  // Compute cumulative arc length into scratch buffer
  segLengthsScratch.length = 0;
  let totalLen = 0;
  for (let i = 0; i < chain.length - 1; i++) {
    const len = Math.hypot(
      chain[i + 1].x - chain[i].x,
      chain[i + 1].y - chain[i].y,
    );
    segLengthsScratch.push(len);
    totalLen += len;
  }
  if (totalLen < 0.5) return [];

  const safeStep = Math.max(2.5, stepDist);
  const rawSamples = Math.max(2, Math.floor(totalLen / safeStep));
  const sampleCount = Math.min(160, rawSamples);
  const baseRadius = bodyWidth * 0.5;

  let segIdx = 0;
  let segStartDist = 0;

  for (let s = 0; s <= sampleCount; s++) {
    const dist = (s / sampleCount) * totalLen;
    while (
      segIdx < segLengthsScratch.length - 1 &&
      dist > segStartDist + segLengthsScratch[segIdx]
    ) {
      segStartDist += segLengthsScratch[segIdx];
      segIdx++;
    }
    const segLen = Math.max(0.001, segLengthsScratch[segIdx]);
    const localT = Math.max(0, Math.min(1, (dist - segStartDist) / segLen));
    const a = chain[segIdx];
    const b = chain[segIdx + 1];
    const x = a.x + (b.x - a.x) * localT;
    const y = a.y + (b.y - a.y) * localT;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    const t = s / sampleCount;

    let radius = baseRadius;
    if (isTailChain && t > 0.72) {
      const tailT = (t - 0.72) / 0.28;
      radius = baseRadius * (1 - 0.52 * tailT * tailT);
    }

    out.push({ x, y, angle, t, radius });
  }

  return out;
}

/**
 * Draws a sleek, hardware-friendly smooth snake body (used for menu background snakes)
 */
export function drawFastTaperedBody(
  ctx: CanvasRenderingContext2D,
  chains: readonly Vec2[][],
  bodyWidth: number,
  color: string,
  highlightColor?: string,
  outlineColor?: string,
): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let c = 0; c < chains.length; c++) {
    const chain = chains[c];
    if (chain.length < 2) continue;

    const isTailChain = c === chains.length - 1;
    const mainPts =
      isTailChain && chain.length >= 3 ? chain.slice(0, chain.length - 1) : chain;

    if (mainPts.length >= 2) {
      if (outlineColor) {
        traceSmoothSpline(ctx, mainPts);
        ctx.strokeStyle = outlineColor;
        ctx.lineWidth = bodyWidth + 2.2;
        ctx.stroke();
      }

      traceSmoothSpline(ctx, mainPts);
      ctx.strokeStyle = color;
      ctx.lineWidth = bodyWidth;
      ctx.stroke();

      if (highlightColor) {
        traceSmoothSpline(ctx, mainPts);
        ctx.strokeStyle = highlightColor;
        ctx.lineWidth = bodyWidth * 0.56;
        ctx.stroke();
      }
    }

    if (isTailChain && chain.length >= 2) {
      const a = chain[chain.length - 2];
      const b = chain[chain.length - 1];
      const startR = bodyWidth * 0.5;
      const endR = bodyWidth * 0.24;
      const steps = 10;

      if (outlineColor) {
        ctx.fillStyle = outlineColor;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const px = a.x + (b.x - a.x) * t;
          const py = a.y + (b.y - a.y) * t;
          const r = startR - (startR - endR) * (t * t);
          ctx.beginPath();
          ctx.arc(px, py, r + 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.fillStyle = color;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const px = a.x + (b.x - a.x) * t;
        const py = a.y + (b.y - a.y) * t;
        const r = startR - (startR - endR) * (t * t);
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (highlightColor) {
        ctx.fillStyle = highlightColor;
        for (let s = 1; s <= 7; s++) {
          const t = s / steps;
          const px = a.x + (b.x - a.x) * t;
          const py = a.y + (b.y - a.y) * t;
          const r = (startR - (startR - endR) * (t * t)) * 0.56;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  headRadius: number,
  eyeAlpha = 1,
  dead = false,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const eyeForward = headRadius * 0.28;
  const eyeSpread = headRadius * 0.44;
  const eyeR = Math.max(2.0, headRadius * 0.24);
  const pupilR = Math.max(1.1, eyeR * 0.56);

  ctx.globalAlpha *= eyeAlpha;

  if (dead) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.6, eyeR * 0.68);
    ctx.lineCap = 'round';
    const r = eyeR * 0.92;
    for (const side of [-1, 1]) {
      const ex = eyeForward;
      const ey = side * eyeSpread;
      ctx.beginPath();
      ctx.moveTo(ex - r, ey - r);
      ctx.lineTo(ex + r, ey + r);
      ctx.moveTo(ex + r, ey - r);
      ctx.lineTo(ex - r, ey + r);
      ctx.stroke();
    }
  } else {
    for (const side of [-1, 1]) {
      const ex = eyeForward;
      const ey = side * eyeSpread;

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex, ey, eyeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#070B14';
      ctx.beginPath();
      ctx.arc(ex + pupilR * 0.32, ey, pupilR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawStyledTailTip(
  ctx: CanvasRenderingContext2D,
  tailPt: SampledPoint,
  skin: SnakeSkin,
): void {
  if (skin.tailStyle === 'tapered') return;
  ctx.save();
  ctx.translate(tailPt.x, tailPt.y);
  ctx.rotate(tailPt.angle);

  const r = Math.max(2.2, tailPt.radius);
  if (skin.tailStyle === 'tipped') {
    ctx.fillStyle = skin.accentColor;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin.tailStyle === 'banded') {
    ctx.fillStyle = skin.secondaryColor;
    ctx.fillRect(-r * 0.9, -r * 0.95, r * 0.7, r * 1.9);
    ctx.fillStyle = skin.accentColor;
    ctx.beginPath();
    ctx.arc(r * 0.15, 0, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin.tailStyle === 'glow-tip') {
    ctx.fillStyle = skin.accentColor;
    ctx.globalAlpha = 0.38;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (skin.tailStyle === 'chevron') {
    ctx.strokeStyle = skin.accentColor;
    ctx.lineWidth = Math.max(1.5, r * 0.45);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.65, -r * 0.75);
    ctx.lineTo(r * 0.35, 0);
    ctx.lineTo(-r * 0.65, r * 0.75);
    ctx.stroke();
  }

  ctx.restore();
}

function drawStyledHead(
  ctx: CanvasRenderingContext2D,
  head: Vec2,
  headAngle: number,
  cellSize: number,
  skin: SnakeSkin,
  dead: boolean,
): void {
  const headRadius = cellSize * 0.41;

  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headAngle);

  if (skin.headStyle === 'pixel') {
    const s = headRadius * 1.85;
    const rad = Math.max(2, cellSize * 0.12);
    ctx.fillStyle = skin.outlineColor;
    ctx.beginPath();
    ctx.roundRect(-s * 0.46, -s * 0.5, s + 2, s, rad);
    ctx.fill();

    ctx.fillStyle = skin.primaryColor;
    ctx.beginPath();
    ctx.roundRect(-s * 0.42, -s * 0.46, s - 1, s - 2, rad * 0.8);
    ctx.fill();

    ctx.fillStyle = skin.accentColor;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(-s * 0.28, -s * 0.34, s * 0.45, s * 0.16);
    ctx.globalAlpha = 1;
  } else if (skin.headStyle === 'diamond') {
    ctx.fillStyle = skin.outlineColor;
    ctx.beginPath();
    ctx.moveTo(headRadius * 1.32, 0);
    ctx.lineTo(0, -headRadius * 1.05);
    ctx.lineTo(-headRadius * 1.05, 0);
    ctx.lineTo(0, headRadius * 1.05);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = skin.primaryColor;
    ctx.beginPath();
    ctx.moveTo(headRadius * 1.2, 0);
    ctx.lineTo(0, -headRadius * 0.92);
    ctx.lineTo(-headRadius * 0.92, 0);
    ctx.lineTo(0, headRadius * 0.92);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = skin.accentColor;
    ctx.beginPath();
    ctx.moveTo(headRadius * 0.6, 0);
    ctx.lineTo(0, -headRadius * 0.36);
    ctx.lineTo(-headRadius * 0.36, 0);
    ctx.lineTo(0, headRadius * 0.36);
    ctx.closePath();
    ctx.fill();
  } else {
    // Base oval head
    ctx.fillStyle = skin.outlineColor;
    ctx.beginPath();
    ctx.ellipse(
      cellSize * 0.04,
      0,
      headRadius * 1.15,
      headRadius * 0.96,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    ctx.fillStyle = skin.primaryColor;
    ctx.beginPath();
    ctx.ellipse(
      cellSize * 0.04,
      0,
      headRadius * 1.06,
      headRadius * 0.87,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    if (skin.headStyle === 'split') {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(
        cellSize * 0.04,
        0,
        headRadius * 1.06,
        headRadius * 0.87,
        0,
        0,
        Math.PI,
      );
      ctx.fillStyle = skin.secondaryColor;
      ctx.fill();
      ctx.restore();
    } else if (skin.headStyle === 'striped') {
      ctx.fillStyle = skin.secondaryColor;
      ctx.beginPath();
      ctx.ellipse(
        cellSize * 0.02,
        0,
        headRadius * 0.72,
        headRadius * 0.24,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    } else if (skin.headStyle === 'visor') {
      ctx.fillStyle = skin.secondaryColor;
      ctx.beginPath();
      ctx.roundRect(
        headRadius * 0.05,
        -headRadius * 0.62,
        headRadius * 0.45,
        headRadius * 1.24,
        headRadius * 0.2,
      );
      ctx.fill();
      ctx.fillStyle = skin.accentColor;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.roundRect(
        headRadius * 0.14,
        -headRadius * 0.52,
        headRadius * 0.2,
        headRadius * 1.04,
        headRadius * 0.1,
      );
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (skin.headStyle === 'crowned') {
      ctx.fillStyle = skin.accentColor;
      ctx.beginPath();
      ctx.moveTo(-headRadius * 0.25, -headRadius * 0.45);
      ctx.lineTo(-headRadius * 0.65, -headRadius * 0.85);
      ctx.lineTo(-headRadius * 0.45, -headRadius * 0.18);
      ctx.lineTo(-headRadius * 0.82, 0);
      ctx.lineTo(-headRadius * 0.45, headRadius * 0.18);
      ctx.lineTo(-headRadius * 0.65, headRadius * 0.85);
      ctx.lineTo(-headRadius * 0.25, headRadius * 0.45);
      ctx.closePath();
      ctx.fill();
    } else if (skin.headStyle === 'ringed') {
      ctx.strokeStyle = skin.accentColor;
      ctx.lineWidth = Math.max(1.4, headRadius * 0.2);
      ctx.beginPath();
      ctx.arc(-headRadius * 0.35, 0, headRadius * 0.64, -Math.PI * 0.55, Math.PI * 0.55);
      ctx.stroke();
    } else if (skin.headStyle === 'magnet-crest') {
      // Twin magnetic pole prongs (crimson north & electric cyan south) flanking the snout
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(2, headRadius * 0.28);
      ctx.strokeStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(headRadius * 0.15, -headRadius * 0.58, headRadius * 0.44, Math.PI * 0.7, Math.PI * 1.9);
      ctx.stroke();
      ctx.strokeStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(headRadius * 0.15, headRadius * 0.58, headRadius * 0.44, -Math.PI * 1.9, -Math.PI * 0.7);
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(headRadius * 0.62, -headRadius * 0.48, headRadius * 0.14, 0, Math.PI * 2);
      ctx.arc(headRadius * 0.62, headRadius * 0.48, headRadius * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (skin.headStyle === 'shield-helm') {
      // Paladin armored crest + luminous cyan/gold shield core
      ctx.fillStyle = skin.secondaryColor;
      ctx.beginPath();
      ctx.moveTo(headRadius * 0.85, 0);
      ctx.lineTo(-headRadius * 0.1, -headRadius * 0.82);
      ctx.lineTo(-headRadius * 0.78, -headRadius * 0.45);
      ctx.lineTo(-headRadius * 0.78, headRadius * 0.45);
      ctx.lineTo(-headRadius * 0.1, headRadius * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = skin.accentColor;
      ctx.lineWidth = Math.max(1.2, headRadius * 0.16);
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(-headRadius * 0.16, 0, headRadius * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (skin.headStyle === 'tri-crown') {
      // Triple-gem sovereign crown symbolizing Triple Fruit harvest
      ctx.fillStyle = '#4C1D95';
      ctx.beginPath();
      ctx.moveTo(-headRadius * 0.18, -headRadius * 0.55);
      ctx.lineTo(-headRadius * 0.72, -headRadius * 0.96);
      ctx.lineTo(-headRadius * 0.42, -headRadius * 0.25);
      ctx.lineTo(-headRadius * 0.94, 0);
      ctx.lineTo(-headRadius * 0.42, headRadius * 0.25);
      ctx.lineTo(-headRadius * 0.72, headRadius * 0.96);
      ctx.lineTo(-headRadius * 0.18, headRadius * 0.55);
      ctx.closePath();
      ctx.fill();
      const gemColors = ['#EF4444', '#FACC15', '#34D399'];
      const gemPts = [
        { x: -headRadius * 0.7, y: -headRadius * 0.88 },
        { x: -headRadius * 0.9, y: 0 },
        { x: -headRadius * 0.7, y: headRadius * 0.88 },
      ];
      gemPts.forEach((pt, idx) => {
        ctx.fillStyle = gemColors[idx];
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1.4, headRadius * 0.16), 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  ctx.restore();

  drawEyes(ctx, head.x, head.y, headAngle, headRadius, 1, dead);
}

/**
 * Renders any SnakeSkin pattern dynamically along spline chains!
 */
export function drawStyledSnake(
  ctx: CanvasRenderingContext2D,
  chains: readonly Vec2[][],
  head: Vec2 | undefined,
  headAngle: number,
  cellSize: number,
  skin: SnakeSkin,
  timeSec: number,
  dead = false,
): void {
  const bodyWidth = cellSize * 0.66;
  const pattern = skin.patternType;

  // Base continuous body / outline pass
  if (pattern === 'solid') {
    drawFastTaperedBody(
      ctx,
      chains,
      bodyWidth,
      skin.secondaryColor,
      skin.primaryColor,
      skin.outlineColor,
    );
  } else if (pattern === 'two-tone') {
    drawFastTaperedBody(
      ctx,
      chains,
      bodyWidth,
      skin.primaryColor,
      skin.secondaryColor,
      skin.outlineColor,
    );
  } else if (pattern === 'neon') {
    drawFastTaperedBody(
      ctx,
      chains,
      bodyWidth,
      skin.secondaryColor,
      skin.primaryColor,
      skin.outlineColor,
    );
    // Thin crisp neon center filament
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const chain of chains) {
      if (chain.length < 2) continue;
      traceSmoothSpline(ctx, chain);
      ctx.strokeStyle = skin.accentColor;
      ctx.lineWidth = Math.max(1.4, bodyWidth * 0.22);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // Patterned skins: draw clean outline + base body, then stamp crisp pattern details
    drawFastTaperedBody(
      ctx,
      chains,
      bodyWidth,
      skin.primaryColor,
      undefined,
      skin.outlineColor,
    );

    const stepDist =
      pattern === 'pixel' || pattern === 'checker' || pattern === 'color-block'
        ? Math.max(4, cellSize * 0.42)
        : Math.max(3.5, cellSize * 0.36);

    let globalSampleIdx = 0;
    for (let c = 0; c < chains.length; c++) {
      const chain = chains[c];
      const isTailChain = c === chains.length - 1;
      const samples = sampleChainPoints(chain, bodyWidth, isTailChain, stepDist);

      for (let i = 0; i < samples.length; i++) {
        const sp = samples[i];
        const idx = globalSampleIdx++;

        if (pattern === 'striped') {
          if (idx % 2 === 1) {
            ctx.save();
            ctx.translate(sp.x, sp.y);
            ctx.rotate(sp.angle);
            ctx.fillStyle = skin.secondaryColor;
            ctx.beginPath();
            ctx.roundRect(
              -sp.radius * 0.34,
              -sp.radius * 0.96,
              sp.radius * 0.68,
              sp.radius * 1.92,
              sp.radius * 0.25,
            );
            ctx.fill();
            ctx.restore();
          }
        } else if (pattern === 'checker') {
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.angle);
          const half = sp.radius * 0.82;
          const topColor = idx % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
          const botColor = idx % 2 === 0 ? skin.primaryColor : skin.secondaryColor;
          ctx.fillStyle = topColor;
          ctx.fillRect(-half * 0.65, -half, half * 1.3, half);
          ctx.fillStyle = botColor;
          ctx.fillRect(-half * 0.65, 0, half * 1.3, half);
          ctx.restore();
        } else if (pattern === 'dotted') {
          if (idx % 2 === 0) {
            ctx.fillStyle = skin.secondaryColor;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.radius * 0.56, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = skin.accentColor;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.radius * 0.24, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (pattern === 'gradient') {
          ctx.fillStyle = lerpColor(skin.primaryColor, skin.secondaryColor, sp.t);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.radius * 0.95, 0, Math.PI * 2);
          ctx.fill();
        } else if (pattern === 'alternating') {
          ctx.fillStyle = idx % 2 === 0 ? skin.primaryColor : skin.secondaryColor;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.radius * 0.94, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = skin.accentColor;
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y - sp.radius * 0.2, sp.radius * 0.34, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (pattern === 'geometric') {
          if (idx % 2 === 0) {
            ctx.save();
            ctx.translate(sp.x, sp.y);
            ctx.rotate(sp.angle);
            const r = sp.radius * 0.72;
            ctx.fillStyle = skin.secondaryColor;
            ctx.beginPath();
            ctx.moveTo(r, 0);
            ctx.lineTo(0, -r * 0.78);
            ctx.lineTo(-r, 0);
            ctx.lineTo(0, r * 0.78);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = skin.accentColor;
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        } else if (pattern === 'pixel') {
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.angle);
          const s = sp.radius * 1.75;
          ctx.fillStyle = idx % 3 === 0 ? skin.secondaryColor : skin.primaryColor;
          ctx.beginPath();
          ctx.roundRect(-s * 0.48, -s * 0.48, s * 0.96, s * 0.96, Math.max(1.5, s * 0.14));
          ctx.fill();
          ctx.fillStyle = skin.accentColor;
          ctx.globalAlpha = 0.45;
          ctx.fillRect(-s * 0.32, -s * 0.36, s * 0.48, s * 0.18);
          ctx.globalAlpha = 1;
          ctx.restore();
        } else if (pattern === 'rainbow') {
          const hue = ((Math.floor(idx * 24 + timeSec * 42) % 360) + 360) % 360;
          ctx.fillStyle = HSL_RAINBOW_COLORS[hue];
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.radius * 0.95, 0, Math.PI * 2);
          ctx.fill();
        } else if (pattern === 'metallic') {
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.angle);
          ctx.fillStyle = idx % 2 === 0 ? skin.primaryColor : skin.secondaryColor;
          ctx.beginPath();
          ctx.arc(0, 0, sp.radius * 0.92, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = skin.accentColor;
          ctx.globalAlpha = 0.62;
          ctx.beginPath();
          ctx.ellipse(0, -sp.radius * 0.28, sp.radius * 0.55, sp.radius * 0.22, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.restore();
        } else if (pattern === 'color-block') {
          const blockIdx = Math.floor(idx / 3) % 3;
          ctx.fillStyle =
            blockIdx === 0
              ? skin.primaryColor
              : blockIdx === 1
                ? skin.secondaryColor
                : skin.accentColor;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.radius * 0.94, 0, Math.PI * 2);
          ctx.fill();
        } else if (pattern === 'color-shifting') {
          const wave = 0.5 + 0.5 * Math.sin(idx * 0.65 - timeSec * 3.2);
          ctx.fillStyle = lerpColor(skin.primaryColor, skin.secondaryColor, wave);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.radius * 0.94, 0, Math.PI * 2);
          ctx.fill();
        } else if (pattern === 'circuit') {
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.angle);
          ctx.strokeStyle = skin.accentColor;
          ctx.lineWidth = Math.max(1.1, sp.radius * 0.22);
          ctx.beginPath();
          ctx.moveTo(-sp.radius * 0.6, 0);
          ctx.lineTo(sp.radius * 0.6, 0);
          if (idx % 2 === 0) {
            ctx.moveTo(0, 0);
            ctx.lineTo(0, -sp.radius * 0.65);
          } else {
            ctx.moveTo(0, 0);
            ctx.lineTo(0, sp.radius * 0.65);
          }
          ctx.stroke();
          if (idx % 2 === 0) {
            ctx.fillStyle = skin.secondaryColor;
            ctx.beginPath();
            ctx.arc(0, -sp.radius * 0.65, sp.radius * 0.22, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (pattern === 'scales') {
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.angle);
          ctx.fillStyle = idx % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
          ctx.beginPath();
          ctx.arc(0, 0, sp.radius * 0.88, -Math.PI * 0.55, Math.PI * 0.55);
          ctx.fill();
          ctx.strokeStyle = skin.accentColor;
          ctx.globalAlpha = 0.65;
          ctx.lineWidth = Math.max(1, sp.radius * 0.16);
          ctx.beginPath();
          ctx.arc(-sp.radius * 0.12, 0, sp.radius * 0.72, -Math.PI * 0.5, Math.PI * 0.5);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.restore();
        } else if (pattern === 'glitch') {
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.angle);
          const jitter = Math.sin(idx * 3.7 + timeSec * 14) * sp.radius * 0.28;
          ctx.fillStyle = skin.secondaryColor;
          ctx.fillRect(-sp.radius * 0.55, jitter - sp.radius * 0.45, sp.radius * 1.1, sp.radius * 0.38);
          ctx.fillStyle = skin.accentColor;
          ctx.fillRect(-sp.radius * 0.35, -jitter + sp.radius * 0.08, sp.radius * 0.9, sp.radius * 0.26);
          ctx.restore();
        } else if (pattern === 'holographic') {
          const hue = ((Math.floor(idx * 18 + timeSec * 55) % 360) + 360) % 360;
          ctx.fillStyle = HSLA_HOLO_COLORS[hue];
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.radius * 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.beginPath();
          ctx.arc(sp.x - sp.radius * 0.2, sp.y - sp.radius * 0.2, sp.radius * 0.3, 0, Math.PI * 2);
          ctx.fill();
        } else if (pattern === 'galaxy') {
          ctx.fillStyle = lerpColor(skin.primaryColor, skin.secondaryColor, 0.5 + 0.5 * Math.sin(idx * 0.45));
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.radius * 0.92, 0, Math.PI * 2);
          ctx.fill();
          if (idx % 2 === 0) {
            ctx.fillStyle = '#FFFFFF';
            const sx = sp.x + Math.cos(idx * 2.1) * sp.radius * 0.42;
            const sy = sp.y + Math.sin(idx * 2.1) * sp.radius * 0.42;
            ctx.beginPath();
            ctx.arc(sx, sy, Math.max(1, sp.radius * 0.16), 0, Math.PI * 2);
            ctx.fill();
          }
          if (idx % 3 === 1) {
            ctx.fillStyle = skin.accentColor;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, Math.max(1.2, sp.radius * 0.24), 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (pattern === 'flame') {
          const flicker = 0.5 + 0.5 * Math.sin(idx * 0.9 - timeSec * 8);
          ctx.fillStyle = lerpColor(skin.secondaryColor, skin.primaryColor, 1 - sp.t * 0.6);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.radius * 0.95, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = skin.accentColor;
          ctx.globalAlpha = 0.5 + flicker * 0.4;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.radius * (0.34 + flicker * 0.22), 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else if (pattern === 'crystal') {
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.angle);
          const r = sp.radius * 0.86;
          ctx.fillStyle = idx % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = skin.accentColor;
          ctx.lineWidth = Math.max(1, r * 0.18);
          ctx.stroke();
          ctx.restore();
        } else if (pattern === 'magnetic-flux') {
          const pulse = 0.5 + 0.5 * Math.sin(idx * 0.85 - timeSec * 5.2);
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.angle);
          ctx.fillStyle = idx % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
          ctx.beginPath();
          ctx.arc(0, 0, sp.radius * 0.92, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = idx % 2 === 0 ? skin.accentColor : '#F472B6';
          ctx.globalAlpha = 0.55 + pulse * 0.45;
          ctx.lineWidth = Math.max(1.1, sp.radius * 0.2);
          ctx.beginPath();
          ctx.arc(0, 0, sp.radius * (0.58 + pulse * 0.2), -Math.PI * 0.65, Math.PI * 0.65);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.restore();
        } else if (pattern === 'aegis-hex') {
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.angle);
          const r = sp.radius * 0.9;
          ctx.fillStyle = idx % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3 + Math.PI / 6;
            if (k === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = skin.accentColor;
          ctx.lineWidth = Math.max(1.1, r * 0.18);
          ctx.stroke();
          if (idx % 2 === 0) {
            ctx.fillStyle = '#FDE047';
            ctx.beginPath();
            ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (pattern === 'triple-harvest') {
          const band = idx % 3;
          const gemColor = band === 0 ? '#34D399' : band === 1 ? '#FB7185' : '#FACC15';
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.angle);
          ctx.fillStyle = idx % 2 === 0 ? skin.secondaryColor : skin.primaryColor;
          ctx.beginPath();
          ctx.arc(0, 0, sp.radius * 0.94, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = gemColor;
          const r = sp.radius * 0.5;
          ctx.beginPath();
          ctx.moveTo(r, 0);
          ctx.lineTo(0, -r * 0.72);
          ctx.lineTo(-r, 0);
          ctx.lineTo(0, r * 0.72);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      if (isTailChain && samples.length > 0) {
        drawStyledTailTip(ctx, samples[samples.length - 1], skin);
      }
    }
  }

  // Draw styled head + eyes
  if (head) {
    drawStyledHead(ctx, head, headAngle, cellSize, skin, dead);
  }
}

/**
 * Renders a crisp miniature snake preview for the Skin Gallery and Result Card!
 */
export function drawSkinPreview(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  skin: SnakeSkin,
  timeSec = 0,
  dead = false,
  showFoods = false,
): void {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#05070B';
  ctx.fillRect(0, 0, width, height);

  // Subtle mini dotted grid
  const step = Math.max(12, Math.round(height / 5));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  for (let y = step * 0.5; y < height; y += step) {
    for (let x = step * 0.5; x < width; x += step) {
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  if (showFoods) {
    const dots: { x: number; y: number; kind: NaturalFoodId }[] = [
      { x: width * 0.14, y: height * 0.28, kind: 'apple' },
      { x: width * 0.85, y: height * 0.24, kind: 'banana' },
      { x: width * 0.16, y: height * 0.78, kind: 'watermelon' },
      { x: width * 0.84, y: height * 0.74, kind: 'grapes' },
    ];
    const r = Math.max(3.6, height * 0.064);
    for (const d of dots) {
      drawNaturalFoodItem(ctx, d.x, d.y, r, d.kind, timeSec, false, 0.8);
    }
  }

  // Build an S-curved preview spine from head (right) to tail (left)
  const pts: Vec2[] = [];
  const count = 8;
  const startX = width * 0.76;
  const endX = width * 0.22;
  const amp = height * 0.16;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x = startX + (endX - startX) * t;
    const y =
      height * 0.52 +
      Math.sin(t * Math.PI * 2.1 + (dead ? 0 : timeSec * 1.6)) * amp * (1 - t * 0.25);
    pts.push({ x, y });
  }

  const cellSize = Math.min(height * 0.34, width * 0.14);
  const head = pts[0];
  const neck = pts[1];
  const headAngle = Math.atan2(head.y - neck.y, head.x - neck.x);

  if (skin.id === 'infinite-shield-snake') {
    drawInfiniteShieldAura(ctx, [pts], head, headAngle, cellSize, skin, timeSec);
  }

  drawStyledSnake(ctx, [pts], head, headAngle, cellSize, skin, timeSec, dead);

  if (skin.id === 'infinite-magnet-snake' && !dead) {
    drawMagnetHeadWaves(ctx, head, headAngle, cellSize, timeSec);
  } else if (skin.id === 'triple-fruit-snake' && !dead) {
    const orbitColors = ['#EF4444', '#FACC15', '#34D399'];
    for (let i = 0; i < 3; i++) {
      const a = timeSec * 2.2 + (i * Math.PI * 2) / 3;
      const gx = head.x + Math.cos(a) * cellSize * 0.72;
      const gy = head.y + Math.sin(a) * cellSize * 0.72;
      ctx.fillStyle = orbitColors[i];
      ctx.beginPath();
      ctx.arc(gx, gy, Math.max(2, cellSize * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (dead) {
    // Small shatter pixels near head (inspired by reference card!)
    const sx = head.x + cellSize * 0.6;
    const sy = head.y - cellSize * 0.1;
    const sparks = [
      { dx: 8, dy: -12, s: 4.5 },
      { dx: 18, dy: -4, s: 3.2 },
      { dx: 12, dy: 9, s: 3.8 },
      { dx: 22, dy: 6, s: 2.6 },
    ];
    ctx.fillStyle = skin.accentColor;
    for (const sp of sparks) {
      ctx.fillRect(sx + sp.dx, sy + sp.dy, sp.s, sp.s);
    }
  }
}

/**
 * Renders a crisp miniature camera-framed snapshot of the actual arena at the moment the match ended.
 */
export function drawArenaDeathSnapshot(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  snapshot: ArenaSnapshot,
  fallbackSkin: SnakeSkin,
  dead = true,
): void {
  const playerSnap =
    snapshot.snakes.find((s) => s.isPlayer) ?? snapshot.snakes[0];
  if (!playerSnap || playerSnap.segments.length === 0) {
    drawSkinPreview(ctx, width, height, fallbackSkin, 0, dead, true);
    return;
  }

  const { cols, rows } = snapshot;

  // Unwrap player snake into continuous grid coordinates from head
  const playerUnwrapped: Vec2[] = [
    { x: playerSnap.segments[0].x, y: playerSnap.segments[0].y },
  ];
  for (let i = 1; i < playerSnap.segments.length; i++) {
    const prevSeg = playerSnap.segments[i - 1];
    const currSeg = playerSnap.segments[i];
    const prevU = playerUnwrapped[i - 1];
    playerUnwrapped.push({
      x: prevU.x + shortestToroidalDelta(prevSeg.x, currSeg.x, cols),
      y: prevU.y + shortestToroidalDelta(prevSeg.y, currSeg.y, rows),
    });
  }

  let minX = playerUnwrapped[0].x;
  let maxX = playerUnwrapped[0].x;
  let minY = playerUnwrapped[0].y;
  let maxY = playerUnwrapped[0].y;
  for (let i = 1; i < playerUnwrapped.length; i++) {
    const p = playerUnwrapped[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const midX = (minX + maxX) * 0.5;
  const midY = (minY + maxY) * 0.5;
  // Bias camera center gently toward the player head so X eyes and impact sparks stay well framed
  const centerX = midX + (playerUnwrapped[0].x - midX) * 0.25;
  const centerY = midY + (playerUnwrapped[0].y - midY) * 0.25;

  const spanX = Math.max(12, maxX - minX + 7);
  const spanY = Math.max(6.2, maxY - minY + 4.4);
  const fitCell = Math.min(width / spanX, height / spanY);
  const cellSize = Math.max(12, Math.min(22, fitCell));

  const toCanvas = (gx: number, gy: number): Vec2 => ({
    x: width * 0.5 + (gx - centerX) * cellSize,
    y: height * 0.5 + (gy - centerY) * cellSize,
  });

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#05070B';
  ctx.fillRect(0, 0, width, height);

  // Subtle aligned world dotted grid
  const halfCellsX = width / (2 * cellSize) + 1;
  const halfCellsY = height / (2 * cellSize) + 1;
  const startCellX = Math.floor(centerX - halfCellsX);
  const endCellX = Math.ceil(centerX + halfCellsX);
  const startCellY = Math.floor(centerY - halfCellsY);
  const endCellY = Math.ceil(centerY + halfCellsY);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  for (let gy = startCellY; gy <= endCellY; gy++) {
    for (let gx = startCellX; gx <= endCellX; gx++) {
      const pt = toCanvas(gx, gy);
      ctx.fillRect(pt.x - 1, pt.y - 1, 2, 2);
    }
  }

  // Draw actual natural fruits wrapped nearest to camera center
  const foodRadius = Math.max(3.6, cellSize * 0.34);
  for (const food of snapshot.foods) {
    const wx = centerX + shortestToroidalDelta(centerX, food.x, cols);
    const wy = centerY + shortestToroidalDelta(centerY, food.y, rows);
    const fp = toCanvas(wx, wy);
    if (
      fp.x < -foodRadius * 2.4 ||
      fp.x > width + foodRadius * 2.4 ||
      fp.y < -foodRadius * 2.4 ||
      fp.y > height + foodRadius * 2.4
    ) {
      continue;
    }
    drawNaturalFoodItem(ctx, fp.x, fp.y, foodRadius, food.foodKind, 0, true, 0.7);
  }

  // Draw captured power-ups & wild rat in death snapshot if present
  for (const prop of snapshot.powerUps ?? []) {
    const wx = centerX + shortestToroidalDelta(centerX, prop.x, cols);
    const wy = centerY + shortestToroidalDelta(centerY, prop.y, rows);
    const pp = toCanvas(wx, wy);
    drawPowerUpProp(ctx, pp.x, pp.y, prop.kind, cellSize, 0);
  }
  if (snapshot.rat) {
    const wx = centerX + shortestToroidalDelta(centerX, snapshot.rat.x, cols);
    const wy = centerY + shortestToroidalDelta(centerY, snapshot.rat.y, rows);
    const rp = toCanvas(wx, wy);
    drawWildRatSprite(
      ctx,
      rp.x,
      rp.y,
      directionToAngle(snapshot.rat.direction),
      cellSize,
      0,
    );
  }

  // Draw other snakes (bots in Bot Match) first, then player snake on top
  for (const snake of snapshot.snakes) {
    if (snake.isPlayer || snake.segments.length === 0) continue;

    const headRelX =
      centerX + shortestToroidalDelta(centerX, snake.segments[0].x, cols);
    const headRelY =
      centerY + shortestToroidalDelta(centerY, snake.segments[0].y, rows);

    const unwrapped: Vec2[] = [{ x: headRelX, y: headRelY }];
    for (let i = 1; i < snake.segments.length; i++) {
      const prevSeg = snake.segments[i - 1];
      const currSeg = snake.segments[i];
      const prevU = unwrapped[i - 1];
      unwrapped.push({
        x: prevU.x + shortestToroidalDelta(prevSeg.x, currSeg.x, cols),
        y: prevU.y + shortestToroidalDelta(prevSeg.y, currSeg.y, rows),
      });
    }

    const canvasPts = unwrapped.map((u) => toCanvas(u.x, u.y));
    const skin = getSkinById(snake.skinId);
    const headAngle = directionToAngle(snake.direction);

    ctx.save();
    if (!snake.alive) ctx.globalAlpha = 0.6;
    if (snake.alive && snake.shieldActive) {
      drawEnergyShieldAura(ctx, [canvasPts], canvasPts[0], headAngle, cellSize, skin, 0, 10_000);
    }
    if (snake.alive && snake.ratProtectionActive) {
      drawWhiteProtectionGlow(ctx, [canvasPts], canvasPts[0], headAngle, cellSize, skin, 0, 10_000);
    }
    drawStyledSnake(
      ctx,
      [canvasPts],
      canvasPts[0],
      headAngle,
      cellSize,
      skin,
      0,
      !snake.alive,
    );
    ctx.restore();
  }

  // Draw player snake
  const playerPts = playerUnwrapped.map((u) => toCanvas(u.x, u.y));
  const playerHead = playerPts[0];
  let playerHeadAngle = directionToAngle(playerSnap.direction);
  if (playerPts.length >= 2) {
    const hdx = playerPts[0].x - playerPts[1].x;
    const hdy = playerPts[0].y - playerPts[1].y;
    if (Math.hypot(hdx, hdy) > 0.5) {
      playerHeadAngle = Math.atan2(hdy, hdx);
    }
  }

  const playerSkin = getSkinById(playerSnap.skinId || fallbackSkin.id);
  if (playerSnap.shieldActive) {
    drawEnergyShieldAura(ctx, [playerPts], playerHead, playerHeadAngle, cellSize, playerSkin, 0, 10_000);
  }
  if (playerSnap.infiniteShieldActive) {
    drawInfiniteShieldAura(ctx, [playerPts], playerHead, playerHeadAngle, cellSize, playerSkin, 0);
  }
  if (playerSnap.ratProtectionActive) {
    drawWhiteProtectionGlow(ctx, [playerPts], playerHead, playerHeadAngle, cellSize, playerSkin, 0, 10_000);
  }
  drawStyledSnake(
    ctx,
    [playerPts],
    playerHead,
    playerHeadAngle,
    cellSize,
    playerSkin,
    0,
    dead,
  );

  if (dead && playerHead) {
    // Crisp impact shatter sparks bursting ahead of the head
    const cos = Math.cos(playerHeadAngle);
    const sin = Math.sin(playerHeadAngle);
    const perpX = -sin;
    const perpY = cos;
    const sparks = [
      { fwd: 0.72, lat: -0.45, s: 4.2 },
      { fwd: 1.15, lat: -0.1, s: 3.2 },
      { fwd: 0.85, lat: 0.42, s: 3.6 },
      { fwd: 1.32, lat: 0.25, s: 2.5 },
      { fwd: 0.98, lat: -0.62, s: 2.4 },
    ];
    ctx.fillStyle = playerSkin.accentColor;
    for (const sp of sparks) {
      const sx =
        playerHead.x + (cos * sp.fwd + perpX * sp.lat) * cellSize - sp.s * 0.5;
      const sy =
        playerHead.y + (sin * sp.fwd + perpY * sp.lat) * cellSize - sp.s * 0.5;
      ctx.fillRect(sx, sy, sp.s, sp.s);
    }
  }
}

let cachedGridCanvas: HTMLCanvasElement | null = null;
let cachedGridKey = '';

export const ANIMATED_BACKGROUND_IDS = new Set<BackgroundThemeId>([
  'aurora',
  'ocean-depth',
  'solar-eclipse',
  'velvet-nebula',
  'quantum-rift',
  'chrono-void',
  'dragon-sanctum',
  'shadow-veil',
]);

function renderStaticBackgroundLayer(
  gctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  grid: GridDimensions,
  themeId: BackgroundThemeId,
): void {
  const theme = getBackgroundById(themeId);
  const step = grid.cellSize;
  const startX = (((grid.offsetX + step * 0.5) % step) + step) % step;
  const startY = (((grid.offsetY + step * 0.5) % step) + step) % step;

  // Base fill or subtle gradient backdrop
  if (themeId === 'dotted-dark') {
    gctx.fillStyle = '#000000';
    gctx.fillRect(0, 0, width, height);
  } else if (themeId === 'minimal-grey') {
    const grad = gctx.createRadialGradient(
      width * 0.5,
      height * 0.45,
      Math.min(width, height) * 0.1,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.78,
    );
    grad.addColorStop(0, '#1B1F26');
    grad.addColorStop(1, '#0F1115');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, width, height);
  } else if (themeId === 'shadow-veil') {
    // Clean twilight-obsidian matte stage so moving snake shadows read with crisp contrast
    const grad = gctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.08,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.8,
    );
    grad.addColorStop(0, '#1B2232');
    grad.addColorStop(0.62, '#121723');
    grad.addColorStop(1, '#0A0D14');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, width, height);
  } else if (
    themeId === 'midnight' ||
    themeId === 'ocean-depth' ||
    themeId === 'sunset' ||
    themeId === 'neon-city' ||
    themeId === 'aurora' ||
    themeId === 'forest-canopy' ||
    themeId === 'crimson-forge' ||
    themeId === 'emerald-matrix'
  ) {
    const grad = gctx.createLinearGradient(0, 0, width * 0.35, height);
    grad.addColorStop(0, theme.baseColor);
    grad.addColorStop(0.55, theme.secondaryColor);
    grad.addColorStop(1, theme.baseColor);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, width, height);

    if (themeId === 'sunset') {
      const glow = gctx.createRadialGradient(
        width * 0.5,
        height * 0.85,
        20,
        width * 0.5,
        height * 0.85,
        Math.max(width, height) * 0.65,
      );
      glow.addColorStop(0, 'rgba(251, 146, 60, 0.16)');
      glow.addColorStop(0.5, 'rgba(219, 39, 119, 0.08)');
      glow.addColorStop(1, 'rgba(13, 6, 11, 0)');
      gctx.fillStyle = glow;
      gctx.fillRect(0, 0, width, height);
    } else if (themeId === 'neon-city') {
      gctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      const barW = Math.max(26, Math.round(width / 22));
      for (let i = 0; i * barW < width; i++) {
        const hash = ((i * 37 + 13) % 7) / 7;
        const bh = height * (0.06 + hash * 0.11);
        gctx.fillRect(i * barW, height - bh, barW - 3, bh);
      }
      const horizon = gctx.createLinearGradient(0, height * 0.68, 0, height);
      horizon.addColorStop(0, 'rgba(244, 114, 182, 0)');
      horizon.addColorStop(1, 'rgba(244, 114, 182, 0.14)');
      gctx.fillStyle = horizon;
      gctx.fillRect(0, height * 0.68, width, height * 0.32);
    } else if (themeId === 'forest-canopy') {
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 0.19 + 0.1) % 0.92) * width;
        const cy = ((i * 0.31 + 0.15) % 0.85) * height;
        const r = Math.min(width, height) * (0.16 + (i % 3) * 0.06);
        const shade = gctx.createRadialGradient(cx, cy, 4, cx, cy, r);
        shade.addColorStop(0, 'rgba(74, 222, 128, 0.09)');
        shade.addColorStop(1, 'rgba(4, 13, 8, 0)');
        gctx.fillStyle = shade;
        gctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
    } else if (themeId === 'crimson-forge') {
      gctx.strokeStyle = 'rgba(244, 63, 94, 0.13)';
      gctx.lineWidth = 1.4;
      gctx.beginPath();
      gctx.moveTo(0, height * 0.72);
      gctx.lineTo(width * 0.32, height * 0.56);
      gctx.lineTo(width * 0.66, height * 0.68);
      gctx.lineTo(width, height * 0.44);
      gctx.stroke();
    } else if (themeId === 'emerald-matrix') {
      gctx.fillStyle = 'rgba(16, 185, 129, 0.07)';
      const colStep = Math.max(24, step * 2);
      for (let x = startX; x < width; x += colStep) {
        const hFrac = 0.25 + (((Math.round(x) * 19) % 11) / 11) * 0.55;
        gctx.fillRect(x - 1, 0, 2, height * hFrac);
      }
    }
  } else {
    const grad = gctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      10,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72,
    );
    grad.addColorStop(0, theme.secondaryColor);
    grad.addColorStop(1, theme.baseColor);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, width, height);
  }

  // Theme-specific architectural / atmospheric surface patterns
  if (themeId === 'cyber-grid') {
    gctx.strokeStyle = 'rgba(34, 211, 238, 0.075)';
    gctx.lineWidth = 1;
    gctx.beginPath();
    for (let x = startX; x < width; x += step) {
      gctx.moveTo(x, 0);
      gctx.lineTo(x, height);
    }
    for (let y = startY; y < height; y += step) {
      gctx.moveTo(0, y);
      gctx.lineTo(width, y);
    }
    gctx.stroke();
  } else if (themeId === 'glass-world') {
    const facets = [
      { x: 0.08, y: 0.12, w: 0.28, h: 0.32, a: 0.045 },
      { x: 0.64, y: 0.08, w: 0.3, h: 0.28, a: 0.04 },
      { x: 0.22, y: 0.58, w: 0.36, h: 0.3, a: 0.035 },
      { x: 0.68, y: 0.52, w: 0.26, h: 0.36, a: 0.045 },
    ];
    for (const f of facets) {
      gctx.fillStyle = `rgba(147, 197, 253, ${f.a})`;
      gctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      gctx.lineWidth = 1;
      gctx.beginPath();
      gctx.roundRect(width * f.x, height * f.y, width * f.w, height * f.h, 18);
      gctx.fill();
      gctx.stroke();
    }
  } else if (themeId === 'deep-space' || themeId === 'velvet-nebula') {
    const starCount = themeId === 'velvet-nebula' ? 110 : 90;
    for (let i = 0; i < starCount; i++) {
      const sx = (((i * 197 + 43) % 997) / 997) * width;
      const sy = (((i * 313 + 71) % 991) / 991) * height;
      const size = i % 7 === 0 ? 2.1 : 1.3;
      const alpha = i % 5 === 0 ? 0.42 : 0.2;
      gctx.fillStyle =
        i % 9 === 0
          ? themeId === 'velvet-nebula'
            ? `rgba(244, 114, 182, ${alpha})`
            : `rgba(196, 181, 253, ${alpha})`
          : `rgba(255, 255, 255, ${alpha})`;
      gctx.fillRect(sx, sy, size, size);
    }
  } else if (themeId === 'royal-amethyst') {
    gctx.strokeStyle = 'rgba(192, 132, 252, 0.09)';
    gctx.lineWidth = 1;
    for (const [fx, fy, fr] of [
      [0.2, 0.3, 0.16],
      [0.8, 0.25, 0.14],
      [0.5, 0.72, 0.19],
    ]) {
      const rad = Math.min(width, height) * fr;
      gctx.beginPath();
      gctx.moveTo(width * fx, height * fy - rad);
      gctx.lineTo(width * fx + rad * 0.7, height * fy);
      gctx.lineTo(width * fx, height * fy + rad);
      gctx.lineTo(width * fx - rad * 0.7, height * fy);
      gctx.closePath();
      gctx.stroke();
    }
  } else if (themeId === 'arctic-tundra') {
    gctx.strokeStyle = 'rgba(186, 230, 253, 0.1)';
    gctx.lineWidth = 1;
    gctx.beginPath();
    gctx.moveTo(width * 0.1, 0);
    gctx.lineTo(width * 0.38, height * 0.55);
    gctx.lineTo(width * 0.24, height);
    gctx.moveTo(width * 0.78, 0);
    gctx.lineTo(width * 0.62, height * 0.46);
    gctx.lineTo(width * 0.9, height);
    gctx.stroke();
  } else if (themeId === 'prism-horizon') {
    const rays = [
      { x1: 0.05, x2: 0.45, color: 'rgba(56, 189, 248, 0.07)' },
      { x1: 0.28, x2: 0.68, color: 'rgba(232, 121, 249, 0.07)' },
      { x1: 0.52, x2: 0.92, color: 'rgba(250, 204, 21, 0.05)' },
    ];
    for (const ray of rays) {
      gctx.fillStyle = ray.color;
      gctx.beginPath();
      gctx.moveTo(width * ray.x1, 0);
      gctx.lineTo(width * (ray.x1 + 0.1), 0);
      gctx.lineTo(width * (ray.x2 + 0.12), height);
      gctx.lineTo(width * ray.x2, height);
      gctx.closePath();
      gctx.fill();
    }
  } else if (themeId === 'astral-cathedral') {
    const cx = width * 0.5;
    const cy = height * 0.5;
    const minDim = Math.min(width, height);
    gctx.strokeStyle = 'rgba(250, 204, 21, 0.11)';
    gctx.lineWidth = 1;
    for (const frac of [0.22, 0.38, 0.52]) {
      gctx.beginPath();
      gctx.arc(cx, cy, minDim * frac, 0, Math.PI * 2);
      gctx.stroke();
    }
  } else if (themeId === 'imperial-obsidian') {
    const pad = Math.max(10, Math.round(Math.min(width, height) * 0.05));
    gctx.strokeStyle = 'rgba(245, 158, 11, 0.15)';
    gctx.lineWidth = 1.2;
    gctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);
    gctx.strokeStyle = 'rgba(245, 158, 11, 0.07)';
    gctx.strokeRect(pad + 6, pad + 6, width - (pad + 6) * 2, height - (pad + 6) * 2);
  }

  // Precision arena grid dots
  gctx.fillStyle = theme.gridColor;
  const dotSize = themeId === 'dotted-dark' ? 2.2 : 2.0;
  const halfDot = dotSize * 0.5;
  for (let y = startY; y < height; y += step) {
    for (let x = startX; x < width; x += step) {
      gctx.fillRect(x - halfDot, y - halfDot, dotSize, dotSize);
    }
  }
}

function drawDynamicBackgroundAccents(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  themeId: BackgroundThemeId,
  timeSec: number,
): void {
  if (themeId === 'aurora') {
    ctx.save();
    const waveX = width * (0.5 + Math.sin(timeSec * 0.25) * 0.14);
    const aurora = ctx.createRadialGradient(
      waveX,
      height * 0.28,
      20,
      waveX,
      height * 0.28,
      Math.max(width, height) * 0.52,
    );
    aurora.addColorStop(0, 'rgba(52, 211, 153, 0.11)');
    aurora.addColorStop(0.55, 'rgba(59, 130, 246, 0.06)');
    aurora.addColorStop(1, 'rgba(3, 8, 14, 0)');
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } else if (themeId === 'ocean-depth') {
    ctx.save();
    const drift = Math.sin(timeSec * 0.35) * 28;
    const caustic = ctx.createRadialGradient(
      width * 0.5 + drift,
      height * 0.2,
      15,
      width * 0.5 + drift,
      height * 0.2,
      Math.max(width, height) * 0.55,
    );
    caustic.addColorStop(0, 'rgba(56, 189, 248, 0.09)');
    caustic.addColorStop(1, 'rgba(2, 11, 18, 0)');
    ctx.fillStyle = caustic;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } else if (themeId === 'solar-eclipse') {
    ctx.save();
    const cx = width * 0.5;
    const cy = height * 0.46;
    const ringR = Math.min(width, height) * 0.24;
    const corona = ctx.createRadialGradient(cx, cy, ringR * 0.8, cx, cy, ringR * 2.2);
    corona.addColorStop(0, 'rgba(0, 0, 0, 0.55)');
    corona.addColorStop(0.38, 'rgba(251, 191, 36, 0.18)');
    corona.addColorStop(0.65, 'rgba(249, 115, 22, 0.08)');
    corona.addColorStop(1, 'rgba(7, 5, 6, 0)');
    ctx.fillStyle = corona;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.28 + Math.sin(timeSec * 1.4) * 0.06})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (themeId === 'velvet-nebula') {
    ctx.save();
    const dx = Math.sin(timeSec * 0.28) * width * 0.08;
    const neb = ctx.createRadialGradient(
      width * 0.48 + dx,
      height * 0.42,
      14,
      width * 0.48 + dx,
      height * 0.42,
      Math.max(width, height) * 0.5,
    );
    neb.addColorStop(0, 'rgba(244, 114, 182, 0.13)');
    neb.addColorStop(0.5, 'rgba(139, 92, 246, 0.08)');
    neb.addColorStop(1, 'rgba(6, 3, 13, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } else if (themeId === 'quantum-rift') {
    ctx.save();
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.12)';
    ctx.lineWidth = 1.3;
    for (let line = 0; line < 2; line++) {
      ctx.beginPath();
      const baseY = height * (0.36 + line * 0.28);
      for (let x = 0; x <= width; x += Math.max(18, width / 18)) {
        const y =
          baseY +
          Math.sin((x / Math.max(1, width)) * Math.PI * 3 + timeSec * 1.1 + line * 1.6) *
            Math.min(18, height * 0.06);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else if (themeId === 'chrono-void') {
    ctx.save();
    const cx = width * 0.5;
    const cy = height * 0.5;
    const r = Math.min(width, height) * 0.34;
    ctx.translate(cx, cy);
    ctx.rotate(timeSec * 0.18);
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r * 0.88), Math.sin(a) * (r * 0.88));
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.restore();
  } else if (themeId === 'dragon-sanctum') {
    ctx.save();
    const pulse = 0.09 + Math.sin(timeSec * 1.2) * 0.03;
    const ember = ctx.createRadialGradient(
      width * 0.5,
      height * 0.55,
      12,
      width * 0.5,
      height * 0.55,
      Math.max(width, height) * 0.55,
    );
    ember.addColorStop(0, `rgba(251, 146, 60, ${pulse + 0.05})`);
    ember.addColorStop(0.5, `rgba(220, 38, 38, ${pulse * 0.6})`);
    ember.addColorStop(1, 'rgba(11, 4, 4, 0)');
    ctx.fillStyle = ember;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

export function drawBackgroundTheme(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  grid: GridDimensions,
  showBoundary: boolean,
  themeId: BackgroundThemeId = DEFAULT_BACKGROUND_ID,
  timeSec = 0,
): void {
  const step = grid.cellSize;
  const key = `${themeId}:${width}x${height}:${step}:${grid.offsetX}:${grid.offsetY}`;

  if (typeof document !== 'undefined') {
    if (!cachedGridCanvas || cachedGridKey !== key) {
      if (!cachedGridCanvas) {
        cachedGridCanvas = document.createElement('canvas');
      }
      cachedGridCanvas.width = width;
      cachedGridCanvas.height = height;
      const gctx = cachedGridCanvas.getContext('2d');
      if (gctx) {
        renderStaticBackgroundLayer(gctx, width, height, grid, themeId);
      }
      cachedGridKey = key;
    }
    ctx.drawImage(cachedGridCanvas, 0, 0);
  } else {
    ctx.fillStyle = getBackgroundById(themeId).baseColor;
    ctx.fillRect(0, 0, width, height);
  }

  drawDynamicBackgroundAccents(ctx, width, height, themeId, timeSec);

  if (showBoundary) {
    const bw = grid.cols * grid.cellSize;
    const bh = grid.rows * grid.cellSize;
    const bx = grid.offsetX;
    const by = grid.offsetY;

    // Subtle letterbox/pillarbox darkening outside the fixed logical arena so wrap edges are unmistakable
    if (bx > 0 || by > 0 || bx + bw < width || by + bh < height) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      if (by > 0) ctx.fillRect(0, 0, width, by);
      if (by + bh < height) ctx.fillRect(0, by + bh, width, height - (by + bh));
      if (bx > 0) ctx.fillRect(0, by, bx, bh);
      if (bx + bw < width) ctx.fillRect(bx + bw, by, width - (bx + bw), bh);
    }

    ctx.strokeStyle = getBackgroundById(themeId).boundaryColor;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx + 0.75, by + 0.75, bw - 1.5, bh - 1.5);
  }
}

export function drawDottedGrid(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  grid: GridDimensions,
  showBoundary: boolean,
): void {
  drawBackgroundTheme(ctx, width, height, grid, showBoundary, 'dotted-dark', 0);
}

interface ShadowWakeSample {
  x: number;
  y: number;
  r: number;
  timeSec: number;
}

const shadowVeilWakeMap = new Map<string, ShadowWakeSample[]>();
let shadowVeilLastTimeSec = -1;

function drawSnakeGroundShadow(
  ctx: CanvasRenderingContext2D,
  chains: readonly Vec2[][],
  head: Vec2 | undefined,
  headAngle: number,
  cellSize: number,
  alphaScale = 1,
): void {
  const ox = cellSize * 0.22;
  const oy = cellSize * 0.28;
  ctx.save();
  ctx.translate(ox, oy);

  // Soft outer penumbra
  ctx.globalAlpha = 0.34 * alphaScale;
  drawFastTaperedBody(ctx, chains, cellSize * 0.94, '#000000');

  // Crisp inner umbra shadow directly beneath moving snake
  ctx.globalAlpha = 0.78 * alphaScale;
  drawFastTaperedBody(ctx, chains, cellSize * 0.68, '#020306');

  if (head) {
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(headAngle);
    ctx.fillStyle = '#000000';
    ctx.globalAlpha = 0.36 * alphaScale;
    ctx.beginPath();
    ctx.ellipse(0, 0, cellSize * 0.68, cellSize * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.8 * alphaScale;
    ctx.beginPath();
    ctx.ellipse(0, 0, cellSize * 0.5, cellSize * 0.41, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function renderShadowVeilMovementWake(
  ctx: CanvasRenderingContext2D,
  key: string,
  headCanvasPos: Vec2 | undefined,
  cellSize: number,
  timeSec: number,
  alive: boolean,
): void {
  if (timeSec < shadowVeilLastTimeSec - 0.5) {
    shadowVeilWakeMap.clear();
  }
  shadowVeilLastTimeSec = timeSec;

  let samples = shadowVeilWakeMap.get(key);
  if (!samples) {
    samples = [];
    shadowVeilWakeMap.set(key, samples);
  }

  // Expire samples older than 1.25s so shadow only lingers where the snake moved recently
  const maxAge = 1.25;
  while (samples.length > 0 && timeSec - samples[0].timeSec > maxAge) {
    samples.shift();
  }

  if (alive && headCanvasPos) {
    const last = samples[samples.length - 1];
    const minDist = Math.max(3, cellSize * 0.24);
    if (
      !last ||
      Math.hypot(headCanvasPos.x - last.x, headCanvasPos.y - last.y) >= minDist
    ) {
      samples.push({
        x: headCanvasPos.x,
        y: headCanvasPos.y,
        r: cellSize * 0.44,
        timeSec,
      });
      if (samples.length > 48) {
        samples.shift();
      }
    }
  }

  if (samples.length === 0) return;

  const ox = cellSize * 0.18;
  const oy = cellSize * 0.24;
  ctx.save();
  ctx.fillStyle = '#000000';
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const ageT = Math.min(1, Math.max(0, (timeSec - s.timeSec) / maxAge));
    const alpha = Math.pow(1 - ageT, 1.5) * 0.38;
    if (alpha <= 0.015) continue;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(s.x + ox, s.y + oy, s.r * (1.05 - ageT * 0.35), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Renders a crisp preview card for any background theme with sample food & player snake.
 */
export function drawBackgroundPreview(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  themeId: BackgroundThemeId,
  skin: SnakeSkin,
  timeSec = 0,
): void {
  const cellSize = Math.max(14, Math.round(height / 6));
  const cols = Math.max(8, Math.floor(width / cellSize));
  const rows = Math.max(4, Math.floor(height / cellSize));
  const previewGrid: GridDimensions = {
    cols,
    rows,
    cellSize,
    offsetX: Math.floor((width - cols * cellSize) / 2),
    offsetY: Math.floor((height - rows * cellSize) / 2),
  };

  ctx.clearRect(0, 0, width, height);
  // Render directly via renderStaticBackgroundLayer so preview canvases never thrash the main cache
  renderStaticBackgroundLayer(ctx, width, height, previewGrid, themeId);
  drawDynamicBackgroundAccents(ctx, width, height, themeId, timeSec);

  // Sample crisp generalized natural fruits
  const foods: { x: number; y: number; kind: NaturalFoodId }[] = [
    { x: width * 0.16, y: height * 0.28, kind: 'orange' },
    { x: width * 0.85, y: height * 0.72, kind: 'strawberry' },
  ];
  for (const f of foods) {
    const r = Math.max(3.6, height * 0.064);
    drawNaturalFoodItem(ctx, f.x, f.y, r, f.kind, timeSec, false, 0.8);
  }

  const buildPreviewWave = (phaseTime: number): Vec2[] => {
    const pts: Vec2[] = [];
    const count = 7;
    const startX = width * 0.74;
    const endX = width * 0.25;
    const amp = height * 0.14;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      pts.push({
        x: startX + (endX - startX) * t,
        y: height * 0.54 + Math.sin(t * Math.PI * 2 + phaseTime * 1.4) * amp,
      });
    }
    return pts;
  };

  const snakeCell = Math.min(height * 0.28, width * 0.11);
  const pts = buildPreviewWave(timeSec);

  if (themeId === 'shadow-veil') {
    // Trailing earlier-phase movement shadows + grounded cast shadow directly beneath snake
    for (let echo = 3; echo >= 1; echo--) {
      const echoPts = buildPreviewWave(timeSec - echo * 0.16);
      ctx.save();
      ctx.translate(snakeCell * 0.18, snakeCell * 0.24);
      ctx.globalAlpha = 0.28 * (1 - echo * 0.24);
      drawFastTaperedBody(ctx, [echoPts], snakeCell * 0.72, '#000000');
      ctx.restore();
    }
    const previewHead = pts[0];
    const previewNeck = pts[1];
    const previewAngle = Math.atan2(
      previewHead.y - previewNeck.y,
      previewHead.x - previewNeck.x,
    );
    drawSnakeGroundShadow(ctx, [pts], previewHead, previewAngle, snakeCell, 1);
  }

  const head = pts[0];
  const neck = pts[1];
  const headAngle = Math.atan2(head.y - neck.y, head.x - neck.x);
  drawStyledSnake(ctx, [pts], head, headAngle, snakeCell, skin, timeSec, false);
}

export function drawBackgroundSnakes(
  ctx: CanvasRenderingContext2D,
  snakes: readonly BackgroundSnake[],
  width: number,
  height: number,
  masterOpacity: number,
  castMovementShadow = false,
): void {
  if (masterOpacity <= 0.01) return;

  for (const snake of snakes) {
    const alpha = snake.opacity * masterOpacity;
    if (alpha <= 0.01) continue;

    ctx.save();
    ctx.globalAlpha = alpha;

    const chains = splitWrappedPolyline(snake.points, width, height);
    if (castMovementShadow) {
      const headPt = snake.points[0];
      drawSnakeGroundShadow(
        ctx,
        chains,
        headPt,
        snake.angle,
        snake.radius * 2.1,
        0.95,
      );
    }

    drawFastTaperedBody(
      ctx,
      chains,
      snake.radius * 1.65,
      snake.color,
    );

    const head = snake.points[0];
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(snake.angle);
    ctx.fillStyle = snake.headColor;
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      snake.radius * 1.16,
      snake.radius * 0.94,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();

    drawEyes(ctx, head.x, head.y, snake.angle, snake.radius * 1.15, 0.92);
    ctx.restore();
  }
}

export function drawSparkParticles(
  ctx: CanvasRenderingContext2D,
  particlePool: ParticlePool,
  grid: GridDimensions,
  intensity = 1,
): void {
  const { cellSize, offsetX, offsetY } = grid;
  const scale = 0.58 + intensity * 0.65;
  ctx.save();
  ctx.lineCap = 'round';
  const items = particlePool.items;

  for (let i = 0; i < items.length; i++) {
    const sp = items[i];
    if (!sp.active) continue;

    const lifeT = Math.min(1, sp.age / sp.life);
    const alpha = Math.pow(1 - lifeT, 1.35) * Math.min(1, 0.48 + intensity * 0.52);
    if (alpha <= 0.01) continue;

    const sx = offsetX + sp.x * cellSize;
    const sy = offsetY + sp.y * cellSize;
    const r = Math.max(1.5, cellSize * 0.14 * sp.size * scale * (1 - lifeT * 0.35));
    const style = sp.style;

    ctx.globalAlpha = alpha;

    if (style === 'burst') {
      const trailScale = 0.025 * cellSize * scale;
      const tx = sx - sp.vx * trailScale;
      const ty = sy - sp.vy * trailScale;
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = Math.max(1.2, r * 0.65);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(sx, sy);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.9, r * 0.35), 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'circular' || style === 'fruit-colored' || style === 'mixed-fruit') {
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = style === 'mixed-fruit' ? sp.secondaryColor : 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(sx - r * 0.25, sy - r * 0.25, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'fruit-shaped') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sp.rotation);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.15, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sp.secondaryColor;
      ctx.fillRect(-r * 0.15, -r * 1.15, r * 0.3, r * 0.45);
      ctx.restore();
    } else if (style === 'leaf') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sp.rotation);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.35, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, 0);
      ctx.lineTo(r * 0.9, 0);
      ctx.stroke();
      ctx.restore();
    } else if (style === 'sparkle') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sp.rotation);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      const outer = r * 1.45;
      const inner = r * 0.34;
      for (let k = 0; k < 8; k++) {
        const rad = k % 2 === 0 ? outer : inner;
        const a = (k * Math.PI) / 4;
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (style === 'mini-star') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sp.rotation);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      const outer = r * 1.35;
      const inner = r * 0.55;
      for (let k = 0; k < 10; k++) {
        const rad = k % 2 === 0 ? outer : inner;
        const a = (k * Math.PI) / 5 - Math.PI / 2;
        if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (style === 'glowing-dot' || style === 'soft-glow') {
      const haloR = style === 'soft-glow' ? r * 2.1 : r * 1.55;
      const savedAlpha = ctx.globalAlpha;
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = savedAlpha * 0.32;
      ctx.beginPath();
      ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = savedAlpha * 0.9;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = savedAlpha;
    } else if (style === 'polygon') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sp.rotation);
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        if (k === 0) ctx.moveTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1);
        else ctx.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (style === 'confetti') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sp.rotation);
      ctx.fillStyle = sp.color;
      const w = r * 1.55;
      const h = Math.max(1.2, r * 0.65 * Math.abs(Math.cos(sp.rotation * 2)));
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    } else if (style === 'floating') {
      ctx.strokeStyle = sp.color;
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (style === 'ring') {
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = Math.max(1.1, (1 - lifeT) * 2.2);
      ctx.beginPath();
      ctx.arc(sx, sy, r * (0.7 + lifeT * 1.45), 0, Math.PI * 2);
      ctx.stroke();
    } else if (style === 'pixel') {
      const side = Math.max(2, r * 1.5);
      ctx.fillStyle = sp.color;
      ctx.fillRect(Math.round(sx - side * 0.5), Math.round(sy - side * 0.5), side, side);
    } else {
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Draws one of 20 distinct natural fruit/food illustrations on the arena canvas,
 * always crisp against any background theme and independent of snake skin.
 */
export function drawNaturalFoodItem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  foodKind: NaturalFoodId | undefined,
  timeSec: number,
  glowEnabled: boolean,
  intensity: number,
): void {
  const spec = getNaturalFoodSpec(foodKind);
  const r = radius * 1.14;
  ctx.save();

  if (glowEnabled) {
    const glowR = r * (1.72 + intensity * 0.65);
    ctx.globalAlpha = 0.14 + intensity * 0.1;
    ctx.fillStyle = spec.color;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.22 + intensity * 0.12;
    ctx.fillStyle = spec.highlightColor;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.32, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  ctx.translate(cx, cy);
  const sway = Math.sin(timeSec * 3.0 + cx * 0.03) * 0.08;
  const drawLeaf = (lx: number, ly: number, ang: number, sc = 1) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang + sway);
    ctx.fillStyle = spec.leafColor;
    ctx.beginPath();
    ctx.ellipse(r * 0.25 * sc, -r * 0.1 * sc, r * 0.34 * sc, r * 0.17 * sc, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  switch (spec.id) {
    case 'orange': {
      ctx.fillStyle = '#7C2D12';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FED7AA';
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.28, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
      drawLeaf(0, -r * 0.85, -0.2);
      break;
    }
    case 'apple': {
      ctx.fillStyle = '#7F1D1D';
      ctx.beginPath();
      ctx.arc(-r * 0.22, 0, r * 0.78, 0, Math.PI * 2);
      ctx.arc(r * 0.22, 0, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(-r * 0.2, 0, r * 0.7, 0, Math.PI * 2);
      ctx.arc(r * 0.2, 0, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FECACA';
      ctx.beginPath();
      ctx.ellipse(-r * 0.35, -r * 0.25, r * 0.22, r * 0.14, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = Math.max(1.2, r * 0.18);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.58);
      ctx.lineTo(r * 0.08, -r * 1.0);
      ctx.stroke();
      drawLeaf(r * 0.08, -r * 0.92, -0.15);
      break;
    }
    case 'strawberry': {
      ctx.fillStyle = '#E11D48';
      ctx.strokeStyle = '#881337';
      ctx.lineWidth = Math.max(1.1, r * 0.12);
      ctx.beginPath();
      ctx.moveTo(0, r * 0.98);
      ctx.bezierCurveTo(r * 1.05, r * 0.2, r * 0.9, -r * 0.8, 0, -r * 0.65);
      ctx.bezierCurveTo(-r * 0.9, -r * 0.8, -r * 1.05, r * 0.2, 0, r * 0.98);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FDE047';
      for (const [sx, sy] of [[-0.3, -0.2], [0.3, -0.2], [0, 0.12], [-0.22, 0.42], [0.22, 0.42]]) {
        ctx.beginPath();
        ctx.arc(r * sx, r * sy, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#16A34A';
      for (const a of [-0.6, 0, 0.6]) {
        ctx.beginPath();
        ctx.ellipse(a * r * 0.55, -r * 0.68, r * 0.28, r * 0.13, a * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'banana': {
      ctx.rotate(-0.35);
      ctx.strokeStyle = '#713F12';
      ctx.lineWidth = Math.max(2, r * 0.72);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -r * 0.2, r * 0.85, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = Math.max(1.6, r * 0.56);
      ctx.beginPath();
      ctx.arc(0, -r * 0.2, r * 0.85, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.stroke();
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = Math.max(0.9, r * 0.18);
      ctx.beginPath();
      ctx.arc(0, -r * 0.24, r * 0.8, 0.3 * Math.PI, 0.7 * Math.PI);
      ctx.stroke();
      break;
    }
    case 'grapes': {
      ctx.strokeStyle = '#16A34A';
      ctx.lineWidth = Math.max(1.2, r * 0.18);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(r * 0.15, -r * 1.0);
      ctx.stroke();
      const berries = [
        [-0.36, -0.35], [0, -0.35], [0.36, -0.35],
        [-0.22, 0.08], [0.22, 0.08],
        [0, 0.52],
      ];
      for (const [bx, by] of berries) {
        ctx.fillStyle = '#4C1D95';
        ctx.beginPath();
        ctx.arc(r * bx, r * by, r * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8B5CF6';
        ctx.beginPath();
        ctx.arc(r * bx, r * by, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#DDD6FE';
        ctx.beginPath();
        ctx.arc(r * (bx - 0.08), r * (by - 0.08), r * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'watermelon': {
      ctx.rotate(0.25);
      // Outer green rind arc
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.arc(0, -r * 0.55, r * 1.35, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.closePath();
      ctx.fill();
      // White pith
      ctx.fillStyle = '#ECFCCB';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.arc(0, -r * 0.55, r * 1.18, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.closePath();
      ctx.fill();
      // Red flesh
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.arc(0, -r * 0.55, r * 1.04, 0.23 * Math.PI, 0.77 * Math.PI);
      ctx.closePath();
      ctx.fill();
      // Black seeds
      ctx.fillStyle = '#18181B';
      for (const [sx, sy] of [[-0.25, 0.1], [0.25, 0.1], [0, 0.25]]) {
        ctx.beginPath();
        ctx.arc(r * sx, r * sy, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'pineapple': {
      // Spiky green crown
      ctx.fillStyle = '#15803D';
      for (const [dx, rot] of [[-0.25, -0.4], [0, 0], [0.25, 0.4]]) {
        ctx.save();
        ctx.translate(r * dx, -r * 0.62);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.22, r * 0.14, r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Golden body
      ctx.fillStyle = '#EAB308';
      ctx.strokeStyle = '#854D0E';
      ctx.lineWidth = Math.max(1, r * 0.12);
      ctx.beginPath();
      ctx.ellipse(0, r * 0.15, r * 0.68, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#A16207';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, -r * 0.2);
      ctx.lineTo(r * 0.45, r * 0.5);
      ctx.moveTo(r * 0.45, -r * 0.2);
      ctx.lineTo(-r * 0.45, r * 0.5);
      ctx.stroke();
      break;
    }
    case 'pear': {
      ctx.fillStyle = '#65A30D';
      ctx.beginPath();
      ctx.arc(0, r * 0.28, r * 0.72, 0, Math.PI * 2);
      ctx.arc(0, -r * 0.28, r * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#A3E635';
      ctx.beginPath();
      ctx.arc(0, r * 0.26, r * 0.64, 0, Math.PI * 2);
      ctx.arc(0, -r * 0.28, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ECFCCB';
      ctx.beginPath();
      ctx.ellipse(-r * 0.22, r * 0.15, r * 0.14, r * 0.24, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = Math.max(1.1, r * 0.16);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.65);
      ctx.lineTo(r * 0.06, -r * 0.98);
      ctx.stroke();
      break;
    }
    case 'cherry': {
      ctx.strokeStyle = '#22C55E';
      ctx.lineWidth = Math.max(1.2, r * 0.16);
      ctx.beginPath();
      ctx.moveTo(-r * 0.44, r * 0.25);
      ctx.quadraticCurveTo(-r * 0.1, -r * 0.55, r * 0.05, -r * 0.85);
      ctx.quadraticCurveTo(r * 0.22, -r * 0.45, r * 0.44, r * 0.25);
      ctx.stroke();
      for (const cxOff of [-0.46, 0.46]) {
        ctx.fillStyle = '#7F1D1D';
        ctx.beginPath();
        ctx.arc(r * cxOff, r * 0.34, r * 0.46, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.arc(r * cxOff, r * 0.32, r * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FECACA';
        ctx.beginPath();
        ctx.arc(r * (cxOff - 0.12), r * 0.18, r * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'blueberry': {
      const pts = [
        [-0.32, 0.2], [0.32, 0.2], [0, -0.32],
      ];
      for (const [bx, by] of pts) {
        ctx.fillStyle = '#1E3A8A';
        ctx.beginPath();
        ctx.arc(r * bx, r * by, r * 0.48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#3B82F6';
        ctx.beginPath();
        ctx.arc(r * bx, r * by, r * 0.41, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#DBEAFE';
        ctx.beginPath();
        ctx.arc(r * (bx - 0.12), r * (by - 0.12), r * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'mango': {
      ctx.rotate(-0.35);
      ctx.fillStyle = '#FB923C';
      ctx.strokeStyle = '#9A3412';
      ctx.lineWidth = Math.max(1, r * 0.11);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.96, r * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.14, r * 0.42, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      drawLeaf(-r * 0.65, -r * 0.45, -0.7, 0.85);
      break;
    }
    case 'peach': {
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(-r * 0.2, 0.05 * r, r * 0.72, 0, Math.PI * 2);
      ctx.arc(r * 0.2, 0.05 * r, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FB7185';
      ctx.beginPath();
      ctx.arc(-r * 0.18, 0.04 * r, r * 0.65, 0, Math.PI * 2);
      ctx.arc(r * 0.18, 0.04 * r, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFE4E6';
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.22, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      drawLeaf(0, -r * 0.78, 0.1);
      break;
    }
    case 'lemon': {
      ctx.rotate(-0.2);
      ctx.fillStyle = '#A16207';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.05, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.96, r * 0.64, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEFCE8';
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.22, r * 0.34, r * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      drawLeaf(r * 0.55, -r * 0.5, 0.1, 0.8);
      break;
    }
    case 'coconut': {
      // Hairy brown shell
      ctx.fillStyle = '#78350F';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = Math.max(1.2, r * 0.14);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // White meat inner ring
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.15, r * 0.72, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.12, r * 0.44, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'kiwi': {
      // Fuzzy brown outer ring
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
      ctx.fill();
      // Bright green slice
      ctx.fillStyle = '#84CC16';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.fill();
      // Pale core
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      // Seed ring
      ctx.fillStyle = '#1C1917';
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'plum': {
      ctx.fillStyle = '#581C87';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.84, r * 0.96, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.76, r * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6B21A8';
      ctx.lineWidth = Math.max(1, r * 0.1);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.72);
      ctx.quadraticCurveTo(r * 0.16, 0, 0, r * 0.72);
      ctx.stroke();
      ctx.fillStyle = '#F3E8FF';
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, -r * 0.3, r * 0.16, r * 0.28, -0.2, 0, Math.PI * 2);
      ctx.fill();
      drawLeaf(0, -r * 0.88, -0.2, 0.75);
      break;
    }
    case 'raspberry': {
      const bumps = [
        [-0.3, -0.35], [0.3, -0.35], [0, -0.38],
        [-0.42, 0.05], [0, 0.05], [0.42, 0.05],
        [-0.22, 0.45], [0.22, 0.45],
      ];
      for (const [bx, by] of bumps) {
        ctx.fillStyle = '#9D174D';
        ctx.beginPath();
        ctx.arc(r * bx, r * by, r * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#EC4899';
        ctx.beginPath();
        ctx.arc(r * bx, r * by, r * 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      drawLeaf(0, -r * 0.72, 0, 0.85);
      break;
    }
    case 'dragon-fruit': {
      // Magenta spiky body
      ctx.fillStyle = '#84CC16';
      for (const a of [-0.9, -0.3, 0.3, 0.9]) {
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.65);
        ctx.lineTo(-r * 0.2, -r * 1.12);
        ctx.lineTo(r * 0.2, -r * 0.75);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#DB2777';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.78, r * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(0, 0.08 * r, r * 0.44, r * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      for (const [sx, sy] of [[-0.15, -0.15], [0.16, -0.1], [-0.1, 0.2], [0.14, 0.25]]) {
        ctx.beginPath();
        ctx.arc(r * sx, r * sy, r * 0.055, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'avocado': {
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.14, r * 0.76, r * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#D9F99D';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.14, r * 0.6, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.arc(0, r * 0.22, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(-r * 0.1, r * 0.12, r * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'melon': {
      ctx.rotate(-0.2);
      ctx.fillStyle = '#059669';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.arc(0, -r * 0.5, r * 1.32, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.arc(0, -r * 0.5, r * 1.1, 0.22 * Math.PI, 0.78 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFF7ED';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.5);
      ctx.arc(0, -r * 0.5, r * 0.45, 0.25 * Math.PI, 0.75 * Math.PI);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

function drawMagneticPullTether(
  ctx: CanvasRenderingContext2D,
  headX: number,
  headY: number,
  foodX: number,
  foodY: number,
  boardW: number,
  boardH: number,
  timeSec: number,
): void {
  const dx = shortestToroidalDelta(headX, foodX, boardW);
  const dy = shortestToroidalDelta(headY, foodY, boardH);
  const dist = Math.hypot(dx, dy);
  if (dist < 2 || dist > Math.max(boardW, boardH) * 0.6) return;

  ctx.save();
  ctx.strokeStyle = '#38BDF8';
  ctx.globalAlpha = 0.35 + 0.15 * Math.sin(timeSec * 14);
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.lineDashOffset = -timeSec * 28;
  ctx.beginPath();
  ctx.moveTo(headX, headY);
  ctx.lineTo(headX + dx, headY + dy);
  ctx.stroke();
  ctx.restore();
}

export function drawPowerUpProp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  kind: PowerUpKind,
  cellSize: number,
  timeSec: number,
  ttlMs?: number,
): void {
  const pulse = 1 + Math.sin(timeSec * 4.5 + (kind === 'magnet' ? 0 : kind === 'speed' ? 0.9 : 1.7)) * 0.07;
  const bobY = Math.sin(timeSec * 3.4 + (kind === 'magnet' ? 0 : kind === 'speed' ? 1.1 : 2.1)) * cellSize * 0.06;
  const r = cellSize * 0.38 * pulse;
  const fadeAlpha = ttlMs !== undefined && ttlMs < 3_000 ? 0.5 + 0.5 * Math.sin(timeSec * 16) : 1;

  ctx.save();
  ctx.translate(cx, cy + bobY);
  ctx.globalAlpha = Math.max(0.35, fadeAlpha);

  if (kind === 'magnet') {
    // Pulsing magnetic aura
    ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Subtle dark backing badge so magnet reads cleanly over dark or busy themes
    ctx.fillStyle = 'rgba(10, 14, 24, 0.86)';
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp U-magnet tilted -30deg
    ctx.rotate(-Math.PI / 6);
    const uW = r * 0.68;
    const uH = r * 0.72;
    const armW = r * 0.34;

    // Crimson U body
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = armW;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(-uW * 0.55, -uH * 0.45);
    ctx.lineTo(-uW * 0.55, uH * 0.15);
    ctx.arc(0, uH * 0.15, uW * 0.55, Math.PI, 0, true);
    ctx.lineTo(uW * 0.55, -uH * 0.45);
    ctx.stroke();

    // Cyan secondary prong accent on right side
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = armW * 0.82;
    ctx.beginPath();
    ctx.moveTo(uW * 0.55, -uH * 0.15);
    ctx.lineTo(uW * 0.55, -uH * 0.45);
    ctx.stroke();

    // Silver-white metallic tips
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-uW * 0.55 - armW * 0.52, -uH * 0.64, armW * 1.04, armW * 0.58);
    ctx.fillRect(uW * 0.55 - armW * 0.52, -uH * 0.64, armW * 1.04, armW * 0.58);
  } else if (kind === 'speed') {
    // Speed Boost Electric Gold Lightning Bolt Aura
    ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Circular amber-rimmed dark medal
    ctx.fillStyle = 'rgba(22, 14, 4, 0.9)';
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bold lightning bolt polygon
    ctx.fillStyle = '#FDE047';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(r * 0.18, -r * 0.78);
    ctx.lineTo(-r * 0.44, r * 0.08);
    ctx.lineTo(r * 0.02, r * 0.08);
    ctx.lineTo(-r * 0.22, r * 0.8);
    ctx.lineTo(r * 0.48, -r * 0.1);
    ctx.lineTo(r * 0.02, -r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Energy Shield Aura
    ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Outer hexagonal badge
    ctx.fillStyle = 'rgba(8, 22, 34, 0.88)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const hx = Math.cos(a) * r * 1.15;
      const hy = Math.sin(a) * r * 1.15;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright shield emblem
    ctx.fillStyle = '#06B6D4';
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.lineTo(r * 0.62, -r * 0.42);
    ctx.quadraticCurveTo(r * 0.58, r * 0.34, 0, r * 0.78);
    ctx.quadraticCurveTo(-r * 0.58, r * 0.34, -r * 0.62, -r * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Core glint
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(-r * 0.14, -r * 0.14, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawWorldCollectibleProp(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  item: WorldCollectibleItem,
  cellSize: number,
  timeSec: number,
): void {
  const bobY = Math.sin(timeSec * 3.4 + item.x + item.y) * cellSize * 0.08;
  const pulse = 1 + Math.sin(timeSec * 4.4) * 0.06;
  const r = cellSize * 0.44 * pulse;
  const fadeAlpha =
    item.ttlMs < 3_500 ? 0.45 + 0.55 * Math.abs(Math.sin(timeSec * 12)) : 1;

  const isChest = item.entityKind === 'chest';
  const trim =
    item.tier === 'premium'
      ? '#FEF08A'
      : item.tier === 'epic'
        ? isChest
          ? '#38BDF8'
          : '#C084FC'
        : isChest
          ? '#F59E0B'
          : '#38BDF8';
  const primary = isChest
    ? item.tier === 'premium'
      ? '#B45309'
      : item.tier === 'epic'
        ? '#5B21B6'
        : '#92400E'
    : item.tier === 'premium'
      ? '#1D4ED8'
      : item.tier === 'epic'
        ? '#6D28D9'
        : '#1E293B';
  const auraColor =
    item.tier === 'premium'
      ? 'rgba(250, 204, 21, 0.26)'
      : item.tier === 'epic'
        ? 'rgba(168, 85, 247, 0.26)'
        : 'rgba(56, 189, 248, 0.22)';

  ctx.save();
  ctx.translate(cx, cy + bobY);
  ctx.globalAlpha = fadeAlpha;

  // Pulsing outer glow
  ctx.fillStyle = auraColor;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  if (isChest) {
    // Warm circular halo ring (distinct from Mystery Box diamond)
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
    ctx.stroke();

    // Ornate arched Treasure Chest body & domed lid
    const w = r * 1.62;
    const h = r * 1.24;
    ctx.fillStyle = primary;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-w * 0.48, -h * 0.08, w * 0.96, h * 0.58, r * 0.14);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-w * 0.52, -h * 0.06);
    ctx.quadraticCurveTo(0, -h * 0.72, w * 0.52, -h * 0.06);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vertical gold straps & central keyhole clasp
    ctx.fillStyle = trim;
    ctx.fillRect(-w * 0.28, -h * 0.36, w * 0.11, h * 0.86);
    ctx.fillRect(w * 0.17, -h * 0.36, w * 0.11, h * 0.86);
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = trim;
    ctx.fillRect(-r * 0.2, -h * 0.16, r * 0.4, r * 0.42);
    ctx.strokeRect(-r * 0.2, -h * 0.16, r * 0.4, r * 0.42);
  } else {
    // Rotated diamond backing + glowing '?' Mystery Cube
    ctx.save();
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = 'rgba(8, 14, 30, 0.92)';
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-r * 0.9, -r * 0.9, r * 1.8, r * 1.8, r * 0.24);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    const s = r * 1.28;
    ctx.fillStyle = primary;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-s * 0.5, -s * 0.5, s, s, r * 0.22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.max(10, Math.round(r * 1.05))}px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
  }

  ctx.restore();
}

export function drawWildRatSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  cellSize: number,
  timeSec: number,
  lifetimeMs?: number,
): void {
  const r = cellSize * 0.44;
  const fadeAlpha =
    lifetimeMs !== undefined && lifetimeMs < 3_500
      ? 0.45 + 0.55 * Math.sin(timeSec * 16)
      : 1;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = fadeAlpha;

  // Soft pale ground ring so the wild rat stays clearly readable over any backdrop
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
  ctx.fill();

  const scurryTilt = Math.sin(timeSec * 15) * 0.08;
  ctx.rotate(angle + scurryTilt);

  // Scurrying pink tail waving behind
  const tailWag = Math.sin(timeSec * 14) * r * 0.36;
  ctx.strokeStyle = '#9D174D';
  ctx.lineWidth = Math.max(2.2, r * 0.28);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.62, 0);
  ctx.bezierCurveTo(-r * 1.05, tailWag * 0.6, -r * 1.32, -tailWag, -r * 1.65, tailWag * 0.55);
  ctx.stroke();

  ctx.strokeStyle = '#F472B6';
  ctx.lineWidth = Math.max(1.4, r * 0.17);
  ctx.beginPath();
  ctx.moveTo(-r * 0.62, 0);
  ctx.bezierCurveTo(-r * 1.05, tailWag * 0.6, -r * 1.32, -tailWag, -r * 1.65, tailWag * 0.55);
  ctx.stroke();

  // Tiny scurrying feet
  const footShift = Math.sin(timeSec * 18) * r * 0.12;
  ctx.fillStyle = '#FBCFE8';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(-r * 0.32 - side * footShift, side * r * 0.5, r * 0.18, r * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(r * 0.26 + side * footShift, side * r * 0.46, r * 0.16, r * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Furry teardrop rat body & snout
  ctx.fillStyle = '#1F2937';
  ctx.beginPath();
  ctx.ellipse(r * 0.06, 0, r * 0.88, r * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#9CA3AF';
  ctx.beginPath();
  ctx.ellipse(r * 0.06, 0, r * 0.8, r * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#D1D5DB';
  ctx.beginPath();
  ctx.ellipse(r * 0.04, -r * 0.12, r * 0.62, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tapered pointed snout
  ctx.fillStyle = '#B8BFC9';
  ctx.beginPath();
  ctx.ellipse(r * 0.72, 0, r * 0.32, r * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rounded ears with pink inner shell
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#6B7280';
    ctx.beginPath();
    ctx.arc(r * 0.18, side * r * 0.42, r * 0.26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F9A8D4';
    ctx.beginPath();
    ctx.arc(r * 0.2, side * r * 0.42, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glossy dark eyes
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(r * 0.52, side * r * 0.2, r * 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(r * 0.55, side * r * 0.2 - r * 0.03, r * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pink nose tip
  ctx.fillStyle = '#FB7185';
  ctx.beginPath();
  ctx.arc(r * 1.0, 0, r * 0.12, 0, Math.PI * 2);
  ctx.fill();

  // Whiskers
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 0.9;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(r * 0.85, side * r * 0.08);
    ctx.lineTo(r * 1.08, side * r * 0.42);
    ctx.moveTo(r * 0.8, side * r * 0.12);
    ctx.lineTo(r * 0.88, side * r * 0.48);
    ctx.stroke();
  }

  ctx.restore();
}

function drawHeadOutlineShape(
  ctx: CanvasRenderingContext2D,
  head: Vec2,
  headAngle: number,
  cellSize: number,
  skin: SnakeSkin,
  padScale: number,
): void {
  const headRadius = cellSize * 0.41;
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headAngle);
  if (skin.headStyle === 'pixel') {
    const s = headRadius * 1.85 * padScale;
    const rad = Math.max(2, cellSize * 0.12 * padScale);
    ctx.beginPath();
    ctx.roundRect(-s * 0.46, -s * 0.5, s + 2, s, rad);
    ctx.fill();
  } else if (skin.headStyle === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(headRadius * 1.32 * padScale, 0);
    ctx.lineTo(0, -headRadius * 1.05 * padScale);
    ctx.lineTo(-headRadius * 1.05 * padScale, 0);
    ctx.lineTo(0, headRadius * 1.05 * padScale);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(
      cellSize * 0.04,
      0,
      headRadius * 1.15 * padScale,
      headRadius * 0.96 * padScale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();
}

export function drawEnergyShieldAura(
  ctx: CanvasRenderingContext2D,
  chains: readonly Vec2[][],
  head: Vec2 | undefined,
  headAngle: number,
  cellSize: number,
  skin: SnakeSkin,
  timeSec: number,
  remainingMs: number,
): void {
  if (remainingMs <= 0) return;
  const blink = remainingMs < 1_200 ? 0.45 + 0.55 * Math.abs(Math.sin(timeSec * 14)) : 1;
  const bodyWidth = cellSize * 0.66;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.85 * blink;

  // Translucent cyan energy shell around spline without obscuring skin or using shadowBlur
  for (const chain of chains) {
    if (chain.length < 2) continue;
    traceSmoothSpline(ctx, chain);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.26)';
    ctx.lineWidth = bodyWidth + cellSize * 0.34;
    ctx.stroke();

    traceSmoothSpline(ctx, chain);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.75)';
    ctx.lineWidth = bodyWidth + cellSize * 0.14;
    ctx.stroke();
  }

  if (head) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.38)';
    drawHeadOutlineShape(ctx, head, headAngle, cellSize, skin, 1.24);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.78)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(head.x, head.y, cellSize * 0.56, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawEternalShieldAura(
  ctx: CanvasRenderingContext2D,
  chains: readonly Vec2[][],
  head: Vec2 | undefined,
  headAngle: number,
  cellSize: number,
  skin: SnakeSkin,
  timeSec: number,
  ready: boolean,
  flashMs: number,
): void {
  if (!ready && flashMs <= 0) return;
  const bodyWidth = cellSize * 0.66;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (flashMs > 0) {
    const p = Math.max(0, Math.min(1, flashMs / 1_400));
    ctx.globalAlpha = 0.85 * p;
    for (const chain of chains) {
      if (chain.length < 2) continue;
      traceSmoothSpline(ctx, chain);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
      ctx.lineWidth = bodyWidth + cellSize * (0.34 + (1 - p) * 0.28);
      ctx.stroke();

      traceSmoothSpline(ctx, chain);
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = bodyWidth + cellSize * (0.18 + (1 - p) * 0.22);
      ctx.stroke();
    }
    if (head) {
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(head.x, head.y, cellSize * (0.58 + (1 - p) * 0.65), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (ready && head) {
    const pulse = 0.55 + 0.22 * Math.sin(timeSec * 3.5);
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 1.6;
    drawHeadOutlineShape(ctx, head, headAngle, cellSize, skin, 1.18);
    ctx.beginPath();
    ctx.arc(head.x, head.y, cellSize * 0.54, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawInfiniteShieldAura(
  ctx: CanvasRenderingContext2D,
  chains: readonly Vec2[][],
  head: Vec2 | undefined,
  headAngle: number,
  cellSize: number,
  skin: SnakeSkin,
  timeSec: number,
): void {
  const pulse = 0.78 + 0.22 * Math.sin(timeSec * 3.8);
  const bodyWidth = cellSize * 0.66;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.88 * pulse;

  for (const chain of chains) {
    if (chain.length < 2) continue;
    traceSmoothSpline(ctx, chain);
    ctx.strokeStyle = 'rgba(147, 51, 234, 0.32)';
    ctx.lineWidth = bodyWidth + cellSize * 0.34;
    ctx.stroke();

    traceSmoothSpline(ctx, chain);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
    ctx.lineWidth = bodyWidth + cellSize * 0.16;
    ctx.stroke();
  }

  if (head) {
    ctx.fillStyle = 'rgba(250, 204, 21, 0.26)';
    drawHeadOutlineShape(ctx, head, headAngle, cellSize, skin, 1.26);
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.88)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(head.x, head.y, cellSize * 0.58, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Clean, distinct pure-white glowing outline/border around the snake for Wild Rat protection.
 */
export function drawWhiteProtectionGlow(
  ctx: CanvasRenderingContext2D,
  chains: readonly Vec2[][],
  head: Vec2 | undefined,
  headAngle: number,
  cellSize: number,
  skin: SnakeSkin,
  timeSec: number,
  remainingMs: number,
): void {
  if (remainingMs <= 0) return;
  const blink = remainingMs < 1_200 ? 0.42 + 0.58 * Math.abs(Math.sin(timeSec * 14)) : 1;
  const bodyWidth = cellSize * 0.66;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.96 * blink;

  for (const chain of chains) {
    if (chain.length < 2) continue;
    traceSmoothSpline(ctx, chain);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.lineWidth = bodyWidth + cellSize * 0.36;
    ctx.stroke();

    traceSmoothSpline(ctx, chain);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = bodyWidth + cellSize * 0.17;
    ctx.stroke();
  }

  if (head) {
    ctx.fillStyle = '#FFFFFF';
    drawHeadOutlineShape(ctx, head, headAngle, cellSize, skin, 1.22);
  }
  ctx.restore();
}

export function drawMagnetHeadWaves(
  ctx: CanvasRenderingContext2D,
  head: Vec2,
  headAngle: number,
  cellSize: number,
  timeSec: number,
): void {
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headAngle);
  ctx.lineCap = 'round';
  const pulse = (timeSec * 2.4) % 1;
  for (let i = 0; i < 2; i++) {
    const t = (pulse + i * 0.5) % 1;
    const rad = cellSize * (0.48 + t * 0.44);
    ctx.strokeStyle = i === 0 ? '#38BDF8' : '#F43F5E';
    ctx.globalAlpha = (1 - t) * 0.62;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cellSize * 0.12, 0, rad, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSpeedBoostStreaks(
  ctx: CanvasRenderingContext2D,
  head: Vec2,
  headAngle: number,
  cellSize: number,
  timeSec: number,
  color = 'rgba(255, 255, 255, 0.64)',
): void {
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(headAngle);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    const phase = ((timeSec * 6.5 + (side > 0 ? 0.5 : 0)) % 1) * cellSize * 0.42;
    ctx.beginPath();
    ctx.moveTo(-cellSize * 0.35 - phase, side * cellSize * 0.42);
    ctx.lineTo(-cellSize * 0.94 - phase, side * cellSize * 0.42);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPlayableGame(
  ctx: CanvasRenderingContext2D,
  state: PlayableSnakeState,
  grid: GridDimensions,
  tickProgress: number,
  timeSec: number,
  eatEffectAgeSec: number | null,
  particlePool?: ParticlePool,
  playerSkin: SnakeSkin = getSkinById(DEFAULT_SKIN_ID),
  deathAgeSec: number | null = null,
  vfx: VisualEffectsSettings = DEFAULT_VFX_SETTINGS,
  eternalShieldEnabled = false,
  infiniteShieldActive = false,
  infiniteMagnetActive = false,
  themeId: BackgroundThemeId = DEFAULT_BACKGROUND_ID,
): void {
  const { cols, rows, cellSize, offsetX, offsetY } = grid;
  const boardW = cols * cellSize;
  const boardH = rows * cellSize;
  const intensity = Math.max(0.15, vfx.intensity);

  ctx.save();

  // Subtle camera zoom-out & micro-shake during death transition (controlled by VFX toggles)
  if (deathAgeSec !== null && deathAgeSec >= 0) {
    const zoom = vfx.deathAnimation
      ? 1 - Math.min(1, deathAgeSec / 0.65) * 0.035 * (0.5 + intensity * 0.65)
      : 1;
    const shakeMag = vfx.screenShake
      ? Math.max(0, 1 - deathAgeSec / 0.28) * 5.2 * intensity
      : 0;
    const sx = shakeMag > 0 ? Math.sin(deathAgeSec * 90) * shakeMag : 0;
    const sy = shakeMag > 0 ? Math.cos(deathAgeSec * 115) * shakeMag : 0;
    const cx = offsetX + boardW * 0.5;
    const cy = offsetY + boardH * 0.5;
    ctx.translate(cx + sx, cy + sy);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);
  }

  ctx.beginPath();
  ctx.rect(offsetX, offsetY, boardW, boardH);
  ctx.clip();

  // 1. Compute smooth corner-preserving snake spine first so magnet tether & head align cleanly
  const effectiveT = vfx.smoothMovement ? tickProgress : 1;
  const t = state.alive ? Math.max(0, Math.min(1, effectiveT)) : 1;
  const localPoints = buildInterpolatedSnakePoints(
    state.segments,
    state.prevSegments,
    cols,
    rows,
    cellSize,
    t,
  );

  const chains = splitWrappedPolyline(localPoints, boardW, boardH);
  const headAngle = state.alive
    ? computeSmoothHeadAngle(
        state.direction,
        state.prevSegments,
        cols,
        rows,
        t,
        state.directionQueue[0],
      )
    : directionToAngle(state.direction);

  // 2. Draw Power-Up Props
  for (const prop of state.powerUps ?? []) {
    drawPowerUpProp(
      ctx,
      offsetX + (prop.x + 0.5) * cellSize,
      offsetY + (prop.y + 0.5) * cellSize,
      prop.kind,
      cellSize,
      timeSec,
      prop.ttlMs,
    );
  }

  // 2b. Draw World Chests & Mystery Boxes + optional Magnet tether
  for (const wc of state.worldCollectibles ?? []) {
    const wcx = offsetX + (wc.floatX + 0.5) * cellSize;
    const wcy = offsetY + (wc.floatY + 0.5) * cellSize;
    if (wc.pulledByMagnet && localPoints[0]) {
      drawMagneticPullTether(
        ctx,
        offsetX + localPoints[0].x,
        offsetY + localPoints[0].y,
        wcx,
        wcy,
        boardW,
        boardH,
        timeSec,
      );
    }
    drawWorldCollectibleProp(ctx, wcx, wcy, wc, cellSize, timeSec);
  }

  // 3. Draw Generalized Natural Foods + optional Magnetic Pull tethers
  const pulse = vfx.foodGlow
    ? 1 + Math.sin(timeSec * 4.2) * (0.04 + 0.06 * intensity)
    : 1;
  const foodRadius = cellSize * 0.29 * pulse;
  const singleFoods =
    state.foods && state.foods.length > 0
      ? state.foods
      : [
          {
            id: 1,
            x: state.food.x,
            y: state.food.y,
            floatX: state.foodFloatX ?? state.food.x,
            floatY: state.foodFloatY ?? state.food.y,
            foodKind: state.foodKind ?? 'apple',
            pulledByMagnet: Boolean(state.foodPulledByMagnet),
          },
        ];

  for (let i = 0; i < singleFoods.length; i++) {
    const fItem = singleFoods[i];
    const foodGridX = fItem.floatX ?? fItem.x;
    const foodGridY = fItem.floatY ?? fItem.y;
    const foodCenterX = offsetX + (foodGridX + 0.5) * cellSize;
    const foodCenterY = offsetY + (foodGridY + 0.5) * cellSize;

    if (fItem.pulledByMagnet && localPoints[0]) {
      drawMagneticPullTether(
        ctx,
        offsetX + localPoints[0].x,
        offsetY + localPoints[0].y,
        foodCenterX,
        foodCenterY,
        boardW,
        boardH,
        timeSec,
      );
    }
    drawNaturalFoodItem(
      ctx,
      foodCenterX,
      foodCenterY,
      foodRadius,
      fItem.foodKind,
      timeSec,
      vfx.foodGlow,
      intensity,
    );
  }

  // 4. Draw Wild Rat (2D animated roaming sprite)
  if (state.rat) {
    const ratCx = offsetX + (state.rat.floatX + 0.5) * cellSize;
    const ratCy = offsetY + (state.rat.floatY + 0.5) * cellSize;
    const ratDx = shortestToroidalDelta(state.rat.prevX, state.rat.x, cols);
    const ratDy = shortestToroidalDelta(state.rat.prevY, state.rat.y, rows);
    const ratAngle =
      Math.hypot(ratDx, ratDy) > 0.1
        ? Math.atan2(ratDy, ratDx)
        : directionToAngle(state.rat.direction);
    drawWildRatSprite(
      ctx,
      ratCx,
      ratCy,
      ratAngle,
      cellSize,
      timeSec,
      state.rat.lifetimeMs,
    );
  }

  if (
    vfx.eatParticles &&
    eatEffectAgeSec !== null &&
    eatEffectAgeSec < 0.35 &&
    state.lastEatPoint
  ) {
    const p = eatEffectAgeSec / 0.35;
    const rx = offsetX + (state.lastEatPoint.x + 0.5) * cellSize;
    const ry = offsetY + (state.lastEatPoint.y + 0.5) * cellSize;
    ctx.strokeStyle = NATURAL_FOOD_HIGHLIGHT;
    ctx.globalAlpha = (1 - p) * (0.4 + intensity * 0.35);
    ctx.lineWidth = 2 * (1 - p) + 0.5;
    ctx.beginPath();
    ctx.arc(rx, ry, cellSize * (0.3 + p * 0.7), 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Spark burst particles
  if (particlePool && (vfx.eatParticles || vfx.collisionImpact)) {
    drawSparkParticles(ctx, particlePool, grid, intensity);
  }

  // Optional smooth motion trail behind player snake (skip on very long snakes to keep 60fps)
  if (
    vfx.snakeTrail &&
    state.alive &&
    state.prevSegments.length >= 2 &&
    state.segments.length <= 140
  ) {
    const trailT = Math.max(0, t - 0.35);
    const trailPts = buildInterpolatedSnakePoints(
      state.segments,
      state.prevSegments,
      cols,
      rows,
      cellSize,
      trailT,
    );
    const trailChains = splitWrappedPolyline(trailPts, boardW, boardH);
    ctx.save();
    ctx.globalAlpha = 0.14 * intensity;
    ctx.translate(offsetX, offsetY);
    drawFastTaperedBody(
      ctx,
      trailChains,
      cellSize * 0.44,
      playerSkin.accentColor,
    );
    ctx.restore();
  }

  const shieldMs = state.shieldRemainingMs ?? 0;
  const ratProtMs = state.ratProtectionRemainingMs ?? 0;
  const eternalReady = isEternalShieldReady(state, eternalShieldEnabled);
  const eternalFlashMs = state.eternalShieldFlashMs ?? 0;
  const magnetMs = state.magnetRemainingMs ?? 0;
  const ratSpeedActive = hasActiveRatSpeedBoost(state);
  const collectibleSpeedActive = hasActiveSpeedBoost(state);
  const speedActive = ratSpeedActive || collectibleSpeedActive;
  const edgeMargin = cellSize * 1.5;

  const drawAtOffset = (
    ox: number,
    oy: number,
    activeChains: readonly Vec2[][],
    activeHead: Vec2 | undefined,
  ) => {
    if (activeChains.length === 0 && !activeHead) return;
    ctx.save();
    ctx.translate(offsetX + ox, offsetY + oy);

    if (state.alive && infiniteShieldActive) {
      drawInfiniteShieldAura(
        ctx,
        activeChains,
        activeHead,
        headAngle,
        cellSize,
        playerSkin,
        timeSec,
      );
    }
    if (state.alive && shieldMs > 0) {
      drawEnergyShieldAura(
        ctx,
        activeChains,
        activeHead,
        headAngle,
        cellSize,
        playerSkin,
        timeSec,
        shieldMs,
      );
    }
    if (state.alive && !infiniteShieldActive && (eternalReady || eternalFlashMs > 0)) {
      drawEternalShieldAura(
        ctx,
        activeChains,
        activeHead,
        headAngle,
        cellSize,
        playerSkin,
        timeSec,
        eternalReady,
        eternalFlashMs,
      );
    }
    if (state.alive && ratProtMs > 0) {
      drawWhiteProtectionGlow(
        ctx,
        activeChains,
        activeHead,
        headAngle,
        cellSize,
        playerSkin,
        timeSec,
        ratProtMs,
      );
    }
    if (state.alive && speedActive && activeHead) {
      drawSpeedBoostStreaks(
        ctx,
        activeHead,
        headAngle,
        cellSize,
        timeSec,
        collectibleSpeedActive && !ratSpeedActive
          ? 'rgba(250, 204, 21, 0.85)'
          : 'rgba(255, 255, 255, 0.65)',
      );
    }

    if (themeId === 'shadow-veil') {
      if (ox === 0 && oy === 0) {
        renderShadowVeilMovementWake(
          ctx,
          'single-player',
          activeHead,
          cellSize,
          timeSec,
          state.alive,
        );
      }
      drawSnakeGroundShadow(
        ctx,
        activeChains,
        activeHead,
        headAngle,
        cellSize,
        state.alive ? 1 : 0.45,
      );
    }

    drawStyledSnake(
      ctx,
      activeChains,
      activeHead,
      headAngle,
      cellSize,
      playerSkin,
      timeSec,
      !state.alive && vfx.deathAnimation,
    );

    if (state.alive && (magnetMs > 0 || infiniteMagnetActive) && activeHead) {
      drawMagnetHeadWaves(ctx, activeHead, headAngle, cellSize, timeSec);
    }

    ctx.restore();
  };

  drawAtOffset(0, 0, chains, localPoints[0]);

  const headPt = localPoints[0];
  const filterChains = (pred: (p: Vec2) => boolean) =>
    chains.filter((ch) => ch.some(pred));
  const leftChains = filterChains((p) => p.x < edgeMargin);
  if (leftChains.length > 0) {
    drawAtOffset(
      boardW,
      0,
      leftChains,
      headPt && headPt.x < edgeMargin ? headPt : undefined,
    );
  }
  const rightChains = filterChains((p) => p.x > boardW - edgeMargin);
  if (rightChains.length > 0) {
    drawAtOffset(
      -boardW,
      0,
      rightChains,
      headPt && headPt.x > boardW - edgeMargin ? headPt : undefined,
    );
  }
  const topChains = filterChains((p) => p.y < edgeMargin);
  if (topChains.length > 0) {
    drawAtOffset(
      0,
      boardH,
      topChains,
      headPt && headPt.y < edgeMargin ? headPt : undefined,
    );
  }
  const bottomChains = filterChains((p) => p.y > boardH - edgeMargin);
  if (bottomChains.length > 0) {
    drawAtOffset(
      0,
      -boardH,
      bottomChains,
      headPt && headPt.y > boardH - edgeMargin ? headPt : undefined,
    );
  }

  // Expanding death shockwave ring at head
  if (
    vfx.collisionImpact &&
    !state.alive &&
    deathAgeSec !== null &&
    deathAgeSec < 0.55 &&
    localPoints[0]
  ) {
    const dp = deathAgeSec / 0.55;
    ctx.strokeStyle = playerSkin.accentColor;
    ctx.globalAlpha = (1 - dp) * (0.45 + intensity * 0.4);
    ctx.lineWidth = Math.max(1.2, (1 - dp) * 3.5);
    ctx.beginPath();
    ctx.arc(
      offsetX + localPoints[0].x,
      offsetY + localPoints[0].y,
      cellSize * (0.45 + dp * (1.2 + intensity * 0.85)),
      0,
      Math.PI * 2,
    );
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

export function drawBotMatch(
  ctx: CanvasRenderingContext2D,
  match: BotMatchState,
  grid: GridDimensions,
  tickProgress: number,
  timeSec: number,
  particlePool?: ParticlePool,
  botTickProgress?: number,
  deathAgeSec: number | null = null,
  deadBotFadeMap?: ReadonlyMap<string, number>,
  vfx: VisualEffectsSettings = DEFAULT_VFX_SETTINGS,
  eternalShieldEnabled = false,
  infiniteShieldActive = false,
  infiniteMagnetActive = false,
  themeId: BackgroundThemeId = DEFAULT_BACKGROUND_ID,
): void {
  const { cols, rows, cellSize, offsetX, offsetY } = grid;
  const boardW = cols * cellSize;
  const boardH = rows * cellSize;
  const intensity = Math.max(0.15, vfx.intensity);

  ctx.save();

  if (deathAgeSec !== null && deathAgeSec >= 0) {
    const zoom = vfx.deathAnimation
      ? 1 - Math.min(1, deathAgeSec / 0.65) * 0.035 * (0.5 + intensity * 0.65)
      : 1;
    const shakeMag = vfx.screenShake
      ? Math.max(0, 1 - deathAgeSec / 0.28) * 5.2 * intensity
      : 0;
    const sx = shakeMag > 0 ? Math.sin(deathAgeSec * 90) * shakeMag : 0;
    const sy = shakeMag > 0 ? Math.cos(deathAgeSec * 115) * shakeMag : 0;
    const cx = offsetX + boardW * 0.5;
    const cy = offsetY + boardH * 0.5;
    ctx.translate(cx + sx, cy + sy);
    ctx.scale(zoom, zoom);
    ctx.translate(-cx, -cy);
  }

  ctx.beginPath();
  ctx.rect(offsetX, offsetY, boardW, boardH);
  ctx.clip();

  // Compute interpolated head canvas coordinates first for magnetic pull tether rendering
  const effectivePlayerT = vfx.smoothMovement ? tickProgress : 1;
  const effectiveBotT = vfx.smoothMovement ? (botTickProgress ?? tickProgress) : 1;
  const playerT =
    match.status === 'playing' ? Math.max(0, Math.min(1, effectivePlayerT)) : 1;
  const botT =
    match.status === 'playing' ? Math.max(0, Math.min(1, effectiveBotT)) : 1;

  const headCanvasById = new Map<string, Vec2>();
  for (const snake of match.snakes) {
    if (!snake.alive || snake.segments.length === 0) continue;
    const curr = snake.segments[0];
    const prev = snake.prevSegments[0] ?? curr;
    const t = snake.isBot ? botT : playerT;
    const gx = wrapFloatCoord(prev.x + shortestToroidalDelta(prev.x, curr.x, cols) * t, cols);
    const gy = wrapFloatCoord(prev.y + shortestToroidalDelta(prev.y, curr.y, rows) * t, rows);
    headCanvasById.set(snake.id, {
      x: offsetX + (gx + 0.5) * cellSize,
      y: offsetY + (gy + 0.5) * cellSize,
    });
  }

  // 1. Draw Power-Up Props
  for (const prop of match.powerUps ?? []) {
    drawPowerUpProp(
      ctx,
      offsetX + (prop.x + 0.5) * cellSize,
      offsetY + (prop.y + 0.5) * cellSize,
      prop.kind,
      cellSize,
      timeSec,
      prop.ttlMs,
    );
  }

  // 1b. Draw World Chests & Mystery Boxes
  const playerHeadPt = headCanvasById.get('player');
  for (const wc of match.worldCollectibles ?? []) {
    const wcx = offsetX + (wc.floatX + 0.5) * cellSize;
    const wcy = offsetY + (wc.floatY + 0.5) * cellSize;
    if (wc.pulledByMagnet && playerHeadPt) {
      drawMagneticPullTether(
        ctx,
        playerHeadPt.x,
        playerHeadPt.y,
        wcx,
        wcy,
        boardW,
        boardH,
        timeSec,
      );
    }
    drawWorldCollectibleProp(ctx, wcx, wcy, wc, cellSize, timeSec);
  }

  // 2. Draw all shared Generalized Natural Foods + Magnetic pull tethers
  const pulse = vfx.foodGlow
    ? 1 + Math.sin(timeSec * 4.2) * (0.04 + 0.06 * intensity)
    : 1;
  const foodRadius = cellSize * 0.29 * pulse;

  for (let fIdx = 0; fIdx < match.foods.length; fIdx++) {
    const food = match.foods[fIdx];
    const fx = offsetX + ((food.floatX ?? food.x) + 0.5) * cellSize;
    const fy = offsetY + ((food.floatY ?? food.y) + 0.5) * cellSize;

    if (food.pulledBySnakeId) {
      const collectorHead = headCanvasById.get(food.pulledBySnakeId);
      if (collectorHead) {
        drawMagneticPullTether(
          ctx,
          collectorHead.x,
          collectorHead.y,
          fx,
          fy,
          boardW,
          boardH,
          timeSec,
        );
      }
    }
    drawNaturalFoodItem(
      ctx,
      fx,
      fy,
      foodRadius,
      food.foodKind,
      timeSec,
      vfx.foodGlow,
      intensity,
    );
  }

  // 3. Draw Wild Rat
  if (match.rat) {
    const ratCx = offsetX + (match.rat.floatX + 0.5) * cellSize;
    const ratCy = offsetY + (match.rat.floatY + 0.5) * cellSize;
    const ratDx = shortestToroidalDelta(match.rat.prevX, match.rat.x, cols);
    const ratDy = shortestToroidalDelta(match.rat.prevY, match.rat.y, rows);
    const ratAngle =
      Math.hypot(ratDx, ratDy) > 0.1
        ? Math.atan2(ratDy, ratDx)
        : directionToAngle(match.rat.direction);
    drawWildRatSprite(
      ctx,
      ratCx,
      ratCy,
      ratAngle,
      cellSize,
      timeSec,
      match.rat.lifetimeMs,
    );
  }

  // 4. Spark burst particles
  if (particlePool && (vfx.eatParticles || vfx.collisionImpact)) {
    drawSparkParticles(ctx, particlePool, grid, intensity);
  }

  // 5. Draw every snake (alive snakes, plus dying player/bots during their death animation)
  for (let sIdx = 0; sIdx < match.snakes.length; sIdx++) {
    const snake = match.snakes[sIdx];
    if (snake.segments.length === 0) continue;

    let snakeAlpha = 1;
    if (!snake.alive) {
      if (!snake.isBot && deathAgeSec !== null) {
        snakeAlpha = 1;
      } else if (deadBotFadeMap && deadBotFadeMap.has(snake.id)) {
        const age = deadBotFadeMap.get(snake.id)!;
        if (age >= 0.9) continue;
        snakeAlpha = Math.max(0, 1 - age / 0.9);
      } else {
        continue;
      }
    }

    const skin = getSkinById(snake.skinId);
    const t = snake.alive ? (snake.isBot ? botT : playerT) : 1;

    if (
      vfx.snakeTrail &&
      snake.alive &&
      snake.prevSegments.length >= 2 &&
      snake.segments.length <= 140
    ) {
      const trailT = Math.max(0, t - 0.35);
      const trailPts = buildInterpolatedSnakePoints(
        snake.segments,
        snake.prevSegments,
        cols,
        rows,
        cellSize,
        trailT,
      );
      const trailChains = splitWrappedPolyline(trailPts, boardW, boardH);
      ctx.save();
      ctx.globalAlpha = 0.13 * intensity;
      ctx.translate(offsetX, offsetY);
      drawFastTaperedBody(ctx, trailChains, cellSize * 0.42, skin.accentColor);
      ctx.restore();
    }

    const localPoints = buildInterpolatedSnakePoints(
      snake.segments,
      snake.prevSegments,
      cols,
      rows,
      cellSize,
      t,
    );

    const chains = splitWrappedPolyline(localPoints, boardW, boardH);
    const headAngle = snake.alive
      ? computeSmoothHeadAngle(
          snake.direction,
          snake.prevSegments,
          cols,
          rows,
          t,
          snake.directionQueue[0],
        )
      : directionToAngle(snake.direction);

    const shieldMs = snake.shieldRemainingMs ?? 0;
    const ratProtMs = snake.ratProtectionRemainingMs ?? 0;
    const eternalReady =
      !snake.isBot && isEternalShieldReady(snake, eternalShieldEnabled);
    const eternalFlashMs = !snake.isBot ? (snake.eternalShieldFlashMs ?? 0) : 0;
    const magnetMs = snake.magnetRemainingMs ?? 0;
    const ratSpeedActive = hasActiveRatSpeedBoost(snake);
    const collectibleSpeedActive = hasActiveSpeedBoost(snake);
    const speedActive = ratSpeedActive || collectibleSpeedActive;
    const protectedState = isSnakeProtected(snake);
    const edgeMargin = cellSize * 1.5;

    const drawSnakeAtOffset = (
      ox: number,
      oy: number,
      activeChains: readonly Vec2[][],
      activeHead: Vec2 | undefined,
    ) => {
      if (activeChains.length === 0 && !activeHead) return;
      ctx.save();
      ctx.globalAlpha = snakeAlpha;
      ctx.translate(offsetX + ox, offsetY + oy);

      const playerInfiniteShield = !snake.isBot && infiniteShieldActive;
      const playerInfiniteMagnet = !snake.isBot && infiniteMagnetActive;

      if (snake.alive && playerInfiniteShield) {
        drawInfiniteShieldAura(
          ctx,
          activeChains,
          activeHead,
          headAngle,
          cellSize,
          skin,
          timeSec,
        );
      }
      if (snake.alive && protectedState) {
        if (shieldMs > 0) {
          drawEnergyShieldAura(
            ctx,
            activeChains,
            activeHead,
            headAngle,
            cellSize,
            skin,
            timeSec,
            shieldMs,
          );
        }
        if (ratProtMs > 0) {
          drawWhiteProtectionGlow(
            ctx,
            activeChains,
            activeHead,
            headAngle,
            cellSize,
            skin,
            timeSec,
            ratProtMs,
          );
        }
      }
      if (snake.alive && !playerInfiniteShield && (eternalReady || eternalFlashMs > 0)) {
        drawEternalShieldAura(
          ctx,
          activeChains,
          activeHead,
          headAngle,
          cellSize,
          skin,
          timeSec,
          eternalReady,
          eternalFlashMs,
        );
      }

      if (snake.alive && speedActive && activeHead) {
        drawSpeedBoostStreaks(
          ctx,
          activeHead,
          headAngle,
          cellSize,
          timeSec,
          collectibleSpeedActive && !ratSpeedActive
            ? 'rgba(250, 204, 21, 0.85)'
            : 'rgba(255, 255, 255, 0.65)',
        );
      }

      if (themeId === 'shadow-veil') {
        if (ox === 0 && oy === 0) {
          renderShadowVeilMovementWake(
            ctx,
            `match-${snake.id}`,
            activeHead,
            cellSize,
            timeSec,
            snake.alive,
          );
        }
        drawSnakeGroundShadow(
          ctx,
          activeChains,
          activeHead,
          headAngle,
          cellSize,
          snake.alive ? 1 : 0.45,
        );
      }

      drawStyledSnake(
        ctx,
        activeChains,
        activeHead,
        headAngle,
        cellSize,
        skin,
        timeSec,
        !snake.alive && vfx.deathAnimation,
      );

      if (snake.alive && (magnetMs > 0 || playerInfiniteMagnet) && activeHead) {
        drawMagnetHeadWaves(ctx, activeHead, headAngle, cellSize, timeSec);
      }

      ctx.restore();
    };

    drawSnakeAtOffset(0, 0, chains, localPoints[0]);

    const headPt = localPoints[0];
    const filterChains = (pred: (p: Vec2) => boolean) =>
      chains.filter((ch) => ch.some(pred));
    const leftChains = filterChains((p) => p.x < edgeMargin);
    if (leftChains.length > 0) {
      drawSnakeAtOffset(
        boardW,
        0,
        leftChains,
        headPt && headPt.x < edgeMargin ? headPt : undefined,
      );
    }
    const rightChains = filterChains((p) => p.x > boardW - edgeMargin);
    if (rightChains.length > 0) {
      drawSnakeAtOffset(
        -boardW,
        0,
        rightChains,
        headPt && headPt.x > boardW - edgeMargin ? headPt : undefined,
      );
    }
    const topChains = filterChains((p) => p.y < edgeMargin);
    if (topChains.length > 0) {
      drawSnakeAtOffset(
        0,
        boardH,
        topChains,
        headPt && headPt.y < edgeMargin ? headPt : undefined,
      );
    }
    const bottomChains = filterChains((p) => p.y > boardH - edgeMargin);
    if (bottomChains.length > 0) {
      drawSnakeAtOffset(
        0,
        -boardH,
        bottomChains,
        headPt && headPt.y > boardH - edgeMargin ? headPt : undefined,
      );
    }

    if (
      vfx.collisionImpact &&
      !snake.alive &&
      !snake.isBot &&
      deathAgeSec !== null &&
      deathAgeSec < 0.55 &&
      localPoints[0]
    ) {
      const dp = deathAgeSec / 0.55;
      ctx.strokeStyle = skin.accentColor;
      ctx.globalAlpha = (1 - dp) * (0.45 + intensity * 0.4);
      ctx.lineWidth = Math.max(1.2, (1 - dp) * 3.5);
      ctx.beginPath();
      ctx.arc(
        offsetX + localPoints[0].x,
        offsetY + localPoints[0].y,
        cellSize * (0.45 + dp * (1.2 + intensity * 0.85)),
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  ctx.restore();
}
