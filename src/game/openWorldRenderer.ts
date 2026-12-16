import { DEFAULT_BACKGROUND_ID, getBackgroundById } from './backgrounds';
import type { OpenWorldState, OpenWorldWildRat } from './openWorldEngine';
import type { ParticlePool } from './particles';
import {
  getEffectiveIntervalMs,
  hasActiveRatSpeedBoost,
  hasActiveSpeedBoost,
  isEternalShieldReady,
  isSnakeProtected,
  RAT_STEP_INTERVAL_MS,
} from './powerups';
import {
  drawEnergyShieldAura,
  drawEternalShieldAura,
  drawInfiniteShieldAura,
  drawMagnetHeadWaves,
  drawNaturalFoodItem,
  drawPowerUpProp,
  drawSparkParticles,
  drawSpeedBoostStreaks,
  drawStyledSnake,
  drawWhiteProtectionGlow,
  drawWildRatSprite,
  drawWorldCollectibleProp,
} from './renderer';
import { getSkinById } from './skins';
import { DEFAULT_VFX_SETTINGS } from './storage';
import type {
  BackgroundThemeId,
  Direction,
  GridDimensions,
  GridPoint,
  SpeedPreset,
  VisualEffectsSettings,
} from './types';

export interface OpenWorldCamera {
  x: number;
  y: number;
}

interface Vec2 {
  x: number;
  y: number;
}

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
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

export function computeOpenWorldRatRenderState(
  rat: OpenWorldWildRat,
  smoothMovement: boolean,
): { x: number; y: number; angle: number } {
  const rt = smoothMovement
    ? clamp01(rat.moveAccumulatorMs / RAT_STEP_INTERVAL_MS)
    : 1;
  const rx = rat.prevX + (rat.x - rat.prevX) * rt;
  const ry = rat.prevY + (rat.y - rat.prevY) * rt;
  const dx = rat.x - rat.prevX;
  const dy = rat.y - rat.prevY;
  const angle =
    Math.hypot(dx, dy) > 0.1
      ? Math.atan2(dy, dx)
      : directionToAngle(rat.direction);
  return { x: rx, y: ry, angle };
}

function getOpenWorldBaseInterval(preset: SpeedPreset = 'standard'): number {
  switch (preset) {
    case 'relaxed':
      return 155;
    case 'fast':
      return 102;
    default:
      return 125;
  }
}

function buildOpenWorldSnakePoints(
  segments: readonly GridPoint[],
  prevSegments: readonly GridPoint[],
  cellSize: number,
  t: number,
): Vec2[] {
  if (segments.length === 0) return [];
  const clampedT = Math.max(0, Math.min(1, t));
  const interp: { gx: number; gy: number }[] = new Array(segments.length);

  for (let i = 0; i < segments.length; i++) {
    const curr = segments[i];
    const prev = prevSegments[i] ?? curr;
    interp[i] = {
      gx: prev.x + (curr.x - prev.x) * clampedT,
      gy: prev.y + (curr.y - prev.y) * clampedT,
    };
  }

  const out: Vec2[] = [
    {
      x: (interp[0].gx + 0.5) * cellSize,
      y: (interp[0].gy + 0.5) * cellSize,
    },
  ];

  const needCornerCheck = clampedT > 0.01 && clampedT < 0.99;
  for (let i = 1; i < segments.length; i++) {
    if (needCornerCheck) {
      const a = interp[i - 1];
      const b = interp[i];
      if (Math.abs(a.gx - b.gx) > 0.02 && Math.abs(a.gy - b.gy) > 0.02) {
        const corner = prevSegments[i - 1] ?? segments[i];
        const adx = Math.abs(a.gx - corner.x);
        const ady = Math.abs(a.gy - corner.y);
        const bdx = Math.abs(b.gx - corner.x);
        const bdy = Math.abs(b.gy - corner.y);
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
      x: (interp[i].gx + 0.5) * cellSize,
      y: (interp[i].gy + 0.5) * cellSize,
    });
  }

  return out;
}

let cachedOwBgKey = '';
let cachedOwBgCanvas: HTMLCanvasElement | null = null;
let cachedOwDotKey = '';
let cachedOwDotCanvas: HTMLCanvasElement | null = null;

function getOpenWorldFloorBackdrop(
  width: number,
  height: number,
  themeId: BackgroundThemeId,
  baseColor: string,
  secondaryColor: string,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const key = `${w}x${h}:${themeId}:${baseColor}:${secondaryColor}`;
  if (cachedOwBgCanvas && cachedOwBgKey === key) {
    return cachedOwBgCanvas;
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const bctx = c.getContext('2d');
  if (!bctx) return null;
  const grad = bctx.createRadialGradient(
    w * 0.5,
    h * 0.5,
    20,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.72,
  );
  grad.addColorStop(0, secondaryColor);
  grad.addColorStop(1, baseColor);
  bctx.fillStyle = grad;
  bctx.fillRect(0, 0, w, h);
  cachedOwBgKey = key;
  cachedOwBgCanvas = c;
  return c;
}

function getOpenWorldDotTile(
  cellSize: number,
  gridColor: string,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `${cellSize}:${gridColor}`;
  if (cachedOwDotCanvas && cachedOwDotKey === key) {
    return cachedOwDotCanvas;
  }
  const c = document.createElement('canvas');
  c.width = cellSize;
  c.height = cellSize;
  const dctx = c.getContext('2d');
  if (!dctx) return null;
  dctx.fillStyle = gridColor;
  dctx.fillRect(cellSize * 0.5 - 1, cellSize * 0.5 - 1, 2, 2);
  cachedOwDotKey = key;
  cachedOwDotCanvas = c;
  return c;
}

export function drawOpenWorldArena(
  ctx: CanvasRenderingContext2D,
  state: OpenWorldState,
  camera: OpenWorldCamera,
  width: number,
  height: number,
  dtSec: number,
  timeSec: number,
  speedPreset: SpeedPreset = 'standard',
  particlePool?: ParticlePool,
  deathAgeSec: number | null = null,
  vfx: VisualEffectsSettings = DEFAULT_VFX_SETTINGS,
  eternalShieldEnabled = false,
  infiniteShieldActive = false,
  infiniteMagnetActive = false,
  themeId: BackgroundThemeId = DEFAULT_BACKGROUND_ID,
): void {
  const cols = state.cols;
  const rows = state.rows;
  const cellSize = Math.max(
    20,
    Math.min(30, Math.round(Math.min(width, height) / 26)),
  );
  const baseIntervalMs = getOpenWorldBaseInterval(speedPreset);
  const intensity = Math.max(0.15, vfx.intensity);
  const theme = getBackgroundById(themeId);

  // Compute smooth interpolated player head for camera centering
  const player = state.snakes[0];
  let targetCamX = camera.x;
  let targetCamY = camera.y;
  if (player && player.segments[0]) {
    const pHead = player.segments[0];
    const pPrev = player.prevSegments[0] ?? pHead;
    const pInterval = getEffectiveIntervalMs(baseIntervalMs, player);
    const pt =
      player.alive && vfx.smoothMovement
        ? clamp01(player.moveAccumulatorMs / Math.max(1, pInterval))
        : 1;
    targetCamX = pPrev.x + (pHead.x - pPrev.x) * pt;
    targetCamY = pPrev.y + (pHead.y - pPrev.y) * pt;
  }

  if (dtSec > 0 && player?.alive) {
    const followAlpha = Math.min(1, 1 - Math.exp(-14 * dtSec));
    camera.x += (targetCamX - camera.x) * followAlpha;
    camera.y += (targetCamY - camera.y) * followAlpha;
  } else {
    camera.x = targetCamX;
    camera.y = targetCamY;
  }

  const originX = width * 0.5 - (camera.x + 0.5) * cellSize;
  const originY = height * 0.5 - (camera.y + 0.5) * cellSize;
  const boardW = cols * cellSize;
  const boardH = rows * cellSize;

  ctx.save();

  // Optional impact shake during player death transition
  if (deathAgeSec !== null && deathAgeSec >= 0 && vfx.screenShake) {
    const shakeMag = Math.max(0, 1 - deathAgeSec / 0.28) * 5.2 * intensity;
    if (shakeMag > 0) {
      ctx.translate(
        Math.sin(deathAgeSec * 90) * shakeMag,
        Math.cos(deathAgeSec * 115) * shakeMag,
      );
    }
  }

  // 1. Out-of-bounds crimson-obsidian void backdrop
  ctx.fillStyle = '#090305';
  ctx.fillRect(0, 0, width, height);

  // Visible grid window (clamped to arena bounds)
  const visMinX = camera.x - width / (2 * cellSize) - 2;
  const visMaxX = camera.x + width / (2 * cellSize) + 2;
  const visMinY = camera.y - height / (2 * cellSize) - 2;
  const visMaxY = camera.y + height / (2 * cellSize) + 2;

  const arenaDrawLeft = Math.max(0, originX);
  const arenaDrawTop = Math.max(0, originY);
  const arenaDrawRight = Math.min(width, originX + boardW);
  const arenaDrawBottom = Math.min(height, originY + boardH);

  // 2. Arena interior floor + world-aligned grid dots
  if (arenaDrawRight > arenaDrawLeft && arenaDrawBottom > arenaDrawTop) {
    const drawW = arenaDrawRight - arenaDrawLeft;
    const drawH = arenaDrawBottom - arenaDrawTop;
    const cachedFloor = getOpenWorldFloorBackdrop(
      width,
      height,
      theme.id,
      theme.baseColor,
      theme.secondaryColor,
    );
    if (cachedFloor) {
      ctx.drawImage(
        cachedFloor,
        arenaDrawLeft,
        arenaDrawTop,
        drawW,
        drawH,
        arenaDrawLeft,
        arenaDrawTop,
        drawW,
        drawH,
      );
    } else {
      ctx.fillStyle = theme.baseColor;
      ctx.fillRect(arenaDrawLeft, arenaDrawTop, drawW, drawH);
    }

    const dotTile = getOpenWorldDotTile(cellSize, theme.gridColor);
    const dotPattern = dotTile ? ctx.createPattern(dotTile, 'repeat') : null;
    if (dotPattern) {
      ctx.save();
      ctx.translate(originX, originY);
      ctx.fillStyle = dotPattern;
      ctx.fillRect(
        arenaDrawLeft - originX,
        arenaDrawTop - originY,
        drawW,
        drawH,
      );
      ctx.restore();
    } else {
      const gxStart = Math.max(0, Math.floor(visMinX));
      const gxEnd = Math.min(cols - 1, Math.ceil(visMaxX));
      const gyStart = Math.max(0, Math.floor(visMinY));
      const gyEnd = Math.min(rows - 1, Math.ceil(visMaxY));

      ctx.fillStyle = theme.gridColor;
      for (let gy = gyStart; gy <= gyEnd; gy++) {
        const py = originY + (gy + 0.5) * cellSize;
        for (let gx = gxStart; gx <= gxEnd; gx++) {
          const px = originX + (gx + 0.5) * cellSize;
          ctx.fillRect(px - 1, py - 1, 2, 2);
        }
      }
    }
  }

  // 3. Red Lethal Arena Boundary Wall (drawn only when near viewport)
  if (
    originX > -24 ||
    originY > -24 ||
    originX + boardW < width + 24 ||
    originY + boardH < height + 24
  ) {
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.24)';
    ctx.lineWidth = 14;
    ctx.strokeRect(originX - 2, originY - 2, boardW + 4, boardH + 4);

    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 4;
    ctx.strokeRect(originX, originY, boardW, boardH);

    ctx.strokeStyle = '#FCA5A5';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(originX + 2, originY + 2, boardW - 4, boardH - 4);
    ctx.restore();
  }

  // Compute interpolated head positions for visible snakes for magnetic pull tethers
  const headCanvasById = new Map<string, Vec2>();
  for (let i = 0; i < state.snakes.length; i++) {
    const s = state.snakes[i];
    if (!s.alive || !s.segments[0]) continue;
    const hx = s.segments[0].x;
    const hy = s.segments[0].y;
    if (
      hx < visMinX - 8 ||
      hx > visMaxX + 8 ||
      hy < visMinY - 8 ||
      hy > visMaxY + 8
    ) {
      continue;
    }
    const prev = s.prevSegments[0] ?? s.segments[0];
    const interval = getEffectiveIntervalMs(baseIntervalMs, s);
    const t = vfx.smoothMovement
      ? clamp01(s.moveAccumulatorMs / Math.max(1, interval))
      : 1;
    headCanvasById.set(s.id, {
      x: originX + (prev.x + (hx - prev.x) * t + 0.5) * cellSize,
      y: originY + (prev.y + (hy - prev.y) * t + 0.5) * cellSize,
    });
  }

  // 4. Viewport-culled Power-Ups
  for (let i = 0; i < state.powerUps.length; i++) {
    const prop = state.powerUps[i];
    if (
      prop.x < visMinX ||
      prop.x > visMaxX ||
      prop.y < visMinY ||
      prop.y > visMaxY
    ) {
      continue;
    }
    drawPowerUpProp(
      ctx,
      originX + (prop.x + 0.5) * cellSize,
      originY + (prop.y + 0.5) * cellSize,
      prop.kind,
      cellSize,
      timeSec,
      prop.ttlMs,
    );
  }

  // 4b. Viewport-culled World Chests & Mystery Boxes + Magnet tethers
  const owPlayerHead = headCanvasById.get('player');
  for (const wc of state.worldCollectibles ?? []) {
    if (
      wc.floatX < visMinX - 1 ||
      wc.floatX > visMaxX + 1 ||
      wc.floatY < visMinY - 1 ||
      wc.floatY > visMaxY + 1
    ) {
      continue;
    }
    const wcx = originX + (wc.floatX + 0.5) * cellSize;
    const wcy = originY + (wc.floatY + 0.5) * cellSize;
    if (wc.pulledByMagnet && owPlayerHead) {
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.globalAlpha = 0.42 + 0.15 * Math.sin(timeSec * 14);
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.lineDashOffset = -timeSec * 28;
      ctx.beginPath();
      ctx.moveTo(owPlayerHead.x, owPlayerHead.y);
      ctx.lineTo(wcx, wcy);
      ctx.stroke();
      ctx.restore();
    }
    drawWorldCollectibleProp(ctx, wcx, wcy, wc, cellSize, timeSec);
  }

  // 5. Viewport-culled Clustered Foods + Magnet tethers
  const pulse = vfx.foodGlow
    ? 1 + Math.sin(timeSec * 4.2) * (0.04 + 0.06 * intensity)
    : 1;
  const foodRadius = cellSize * 0.29 * pulse;

  for (let i = 0; i < state.foods.length; i++) {
    const food = state.foods[i];
    const gx = food.floatX ?? food.x;
    const gy = food.floatY ?? food.y;
    if (gx < visMinX || gx > visMaxX || gy < visMinY || gy > visMaxY) {
      continue;
    }
    const fx = originX + (gx + 0.5) * cellSize;
    const fy = originY + (gy + 0.5) * cellSize;

    if (food.pulledBySnakeId) {
      const collector = headCanvasById.get(food.pulledBySnakeId);
      if (collector) {
        ctx.save();
        ctx.strokeStyle = '#38BDF8';
        ctx.globalAlpha = 0.35 + 0.15 * Math.sin(timeSec * 14);
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 4]);
        ctx.lineDashOffset = -timeSec * 28;
        ctx.beginPath();
        ctx.moveTo(collector.x, collector.y);
        ctx.lineTo(fx, fy);
        ctx.stroke();
        ctx.restore();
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

  // 6. Wild Rat
  if (state.rat) {
    const ratRender = computeOpenWorldRatRenderState(
      state.rat,
      vfx.smoothMovement,
    );
    if (
      ratRender.x >= visMinX - 2 &&
      ratRender.x <= visMaxX + 2 &&
      ratRender.y >= visMinY - 2 &&
      ratRender.y <= visMaxY + 2
    ) {
      const ratCx = originX + (ratRender.x + 0.5) * cellSize;
      const ratCy = originY + (ratRender.y + 0.5) * cellSize;
      drawWildRatSprite(
        ctx,
        ratCx,
        ratCy,
        ratRender.angle,
        cellSize,
        timeSec,
        state.rat.lifetimeMs,
      );
    }
  }

  // 7. Spark Particles in world space
  if (particlePool && (vfx.eatParticles || vfx.collisionImpact)) {
    const worldGrid: GridDimensions = {
      cols,
      rows,
      cellSize,
      offsetX: originX,
      offsetY: originY,
    };
    drawSparkParticles(ctx, particlePool, worldGrid, intensity);
  }

  // 8. Living Snakes (and dying player snake during death freeze) — culled to viewport
  for (let i = state.snakes.length - 1; i >= 0; i--) {
    const snake = state.snakes[i];
    if (snake.segments.length === 0) continue;
    const isPlayerDeathFrame = !snake.isBot && !snake.alive && deathAgeSec !== null;
    if (!snake.alive && !isPlayerDeathFrame) continue;

    let anyVisible = false;
    for (let k = 0; k < snake.segments.length; k++) {
      const seg = snake.segments[k];
      if (
        seg.x >= visMinX - 2 &&
        seg.x <= visMaxX + 2 &&
        seg.y >= visMinY - 2 &&
        seg.y <= visMaxY + 2
      ) {
        anyVisible = true;
        break;
      }
    }
    if (!anyVisible) continue;

    const skin = getSkinById(snake.skinId);
    const interval = getEffectiveIntervalMs(baseIntervalMs, snake);
    const t =
      snake.alive && vfx.smoothMovement
        ? clamp01(snake.moveAccumulatorMs / Math.max(1, interval))
        : 1;

    const localPoints = buildOpenWorldSnakePoints(
      snake.segments,
      snake.prevSegments,
      cellSize,
      t,
    );
    const headPt = localPoints[0];
    let headAngle = directionToAngle(snake.direction);
    if (localPoints.length >= 2) {
      const dx = localPoints[0].x - localPoints[1].x;
      const dy = localPoints[0].y - localPoints[1].y;
      if (Math.hypot(dx, dy) > 0.5) {
        headAngle = Math.atan2(dy, dx);
      }
    }

    ctx.save();
    ctx.translate(originX, originY);

    const playerInfShield = !snake.isBot && infiniteShieldActive;
    const playerInfMagnet = !snake.isBot && infiniteMagnetActive;
    const eternalReady =
      !snake.isBot && isEternalShieldReady(snake, eternalShieldEnabled);
    const eternalFlashMs = !snake.isBot ? snake.eternalShieldFlashMs : 0;

    if (snake.alive && playerInfShield) {
      drawInfiniteShieldAura(
        ctx,
        [localPoints],
        headPt,
        headAngle,
        cellSize,
        skin,
        timeSec,
      );
    }
    if (snake.alive && isSnakeProtected(snake)) {
      if (snake.shieldRemainingMs > 0) {
        drawEnergyShieldAura(
          ctx,
          [localPoints],
          headPt,
          headAngle,
          cellSize,
          skin,
          timeSec,
          snake.shieldRemainingMs,
        );
      }
      if (snake.ratProtectionRemainingMs > 0) {
        drawWhiteProtectionGlow(
          ctx,
          [localPoints],
          headPt,
          headAngle,
          cellSize,
          skin,
          timeSec,
          snake.ratProtectionRemainingMs,
        );
      }
    }
    if (
      snake.alive &&
      !playerInfShield &&
      (eternalReady || eternalFlashMs > 0)
    ) {
      drawEternalShieldAura(
        ctx,
        [localPoints],
        headPt,
        headAngle,
        cellSize,
        skin,
        timeSec,
        eternalReady,
        eternalFlashMs,
      );
    }

    const speedActive =
      hasActiveRatSpeedBoost(snake) || hasActiveSpeedBoost(snake);
    if (snake.alive && speedActive && headPt) {
      drawSpeedBoostStreaks(ctx, headPt, headAngle, cellSize, timeSec);
    }

    drawStyledSnake(
      ctx,
      [localPoints],
      headPt,
      headAngle,
      cellSize,
      skin,
      timeSec,
      !snake.alive && vfx.deathAnimation,
    );

    if (
      snake.alive &&
      (snake.magnetRemainingMs > 0 || playerInfMagnet) &&
      headPt
    ) {
      drawMagnetHeadWaves(ctx, headPt, headAngle, cellSize, timeSec);
    }

    ctx.restore();
  }

  ctx.restore();
}

export function drawOpenWorldMinimap(
  ctx: CanvasRenderingContext2D,
  size: number,
  state: OpenWorldState,
  camera: OpenWorldCamera,
  viewportWidth: number,
  viewportHeight: number,
  speedPreset: SpeedPreset = 'standard',
  smoothMovement = true,
  timeSec = 0,
): void {
  const cols = Math.max(1, state.cols);
  const rows = Math.max(1, state.rows);
  const pad = 5;
  const inner = Math.max(1, size - pad * 2);
  const baseIntervalMs = getOpenWorldBaseInterval(speedPreset);

  const mapX = (gx: number) =>
    pad + (Math.max(0, Math.min(cols, gx + 0.5)) / cols) * inner;
  const mapY = (gy: number) =>
    pad + (Math.max(0, Math.min(rows, gy + 0.5)) / rows) * inner;

  ctx.clearRect(0, 0, size, size);

  // Dark arena map surface
  ctx.fillStyle = '#070A12';
  ctx.fillRect(0, 0, size, size);

  // Subtle quadrant crosshair lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  // Visible camera viewport frame inside the 160x160 world
  const safeW = Math.max(320, viewportWidth);
  const safeH = Math.max(240, viewportHeight);
  const cellSize = Math.max(
    20,
    Math.min(30, Math.round(Math.min(safeW, safeH) / 26)),
  );
  const visCols = safeW / cellSize;
  const visRows = safeH / cellSize;
  const camLeft = Math.max(0, camera.x + 0.5 - visCols * 0.5);
  const camRight = Math.min(cols, camera.x + 0.5 + visCols * 0.5);
  const camTop = Math.max(0, camera.y + 0.5 - visRows * 0.5);
  const camBottom = Math.min(rows, camera.y + 0.5 + visRows * 0.5);
  if (camRight > camLeft && camBottom > camTop) {
    const vx = pad + (camLeft / cols) * inner;
    const vy = pad + (camTop / rows) * inner;
    const vw = ((camRight - camLeft) / cols) * inner;
    const vh = ((camBottom - camTop) / rows) * inner;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(vx, vy, vw, vh);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(vx, vy, vw, vh);
  }

  // Power-up pickups across the map
  for (let i = 0; i < state.powerUps.length; i++) {
    const p = state.powerUps[i];
    ctx.fillStyle =
      p.kind === 'magnet'
        ? '#FB7185'
        : p.kind === 'shield'
          ? '#38BDF8'
          : '#FBBF24';
    ctx.beginPath();
    ctx.arc(mapX(p.x), mapY(p.y), 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active Wild Rat smooth beacon
  if (state.rat) {
    const ratRender = computeOpenWorldRatRenderState(state.rat, smoothMovement);
    const rx = mapX(ratRender.x);
    const ry = mapY(ratRender.y);
    const pulse = 3.8 + Math.sin(timeSec * 8) * 1.1;
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(rx, ry, pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw living bots first, then player on top so player never gets obscured
  for (let pass = 0; pass < 2; pass++) {
    const wantPlayer = pass === 1;
    for (let i = 0; i < state.snakes.length; i++) {
      const snake = state.snakes[i];
      const isPlayer = !snake.isBot;
      if (isPlayer !== wantPlayer) continue;
      if (!snake.alive || snake.segments.length === 0) continue;

      const intervalMs = getEffectiveIntervalMs(baseIntervalMs, snake);
      const t = smoothMovement
        ? clamp01(snake.moveAccumulatorMs / Math.max(1, intervalMs))
        : 1;

      const head = snake.segments[0];
      const prevHead = snake.prevSegments[0] ?? head;
      const hx = mapX(prevHead.x + (head.x - prevHead.x) * t);
      const hy = mapY(prevHead.y + (head.y - prevHead.y) * t);

      // Subtle interpolated body polyline
      if (snake.segments.length > 1) {
        ctx.save();
        ctx.strokeStyle = snake.color;
        ctx.globalAlpha = isPlayer ? 0.92 : 0.6;
        ctx.lineWidth = isPlayer ? 2.2 : 1.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        const stride = snake.segments.length > 40 ? 2 : 1;
        for (let sIdx = stride; sIdx < snake.segments.length; sIdx += stride) {
          const seg = snake.segments[sIdx];
          const prevSeg = snake.prevSegments[sIdx] ?? seg;
          const sx = mapX(prevSeg.x + (seg.x - prevSeg.x) * t);
          const sy = mapY(prevSeg.y + (seg.y - prevSeg.y) * t);
          ctx.lineTo(sx, sy);
        }
        const tailIdx = snake.segments.length - 1;
        const tailSeg = snake.segments[tailIdx];
        const prevTail = snake.prevSegments[tailIdx] ?? tailSeg;
        ctx.lineTo(
          mapX(prevTail.x + (tailSeg.x - prevTail.x) * t),
          mapY(prevTail.y + (tailSeg.y - prevTail.y) * t),
        );
        ctx.stroke();
        ctx.restore();
      }

      if (isPlayer) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(hx, hy, 5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = snake.color;
        ctx.beginPath();
        ctx.arc(hx, hy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = snake.color;
        ctx.beginPath();
        ctx.arc(hx, hy, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Crisp red boundary border
  ctx.strokeStyle = '#EF4444';
  ctx.lineWidth = 2;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
}

