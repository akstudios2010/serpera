import { useEffect, useRef } from 'react';
import {
  createParticlePool,
  PARTICLE_VARIATIONS,
  spawnEatBurst,
  stepParticlePool,
} from '../game/particles';
import { drawBackgroundPreview, drawSparkParticles } from '../game/renderer';
import { getSkinById } from '../game/skins';
import type {
  BackgroundThemeId,
  EatParticleStyleSetting,
  GridDimensions,
} from '../game/types';

interface CosmeticPreviewBoxProps {
  skinId: string;
  backgroundId: BackgroundThemeId;
  effectStyle?: EatParticleStyleSetting;
  width?: number;
  height?: number;
  className?: string;
  testId?: string;
  ariaLabel?: string;
}

export function CosmeticPreviewBox({
  skinId,
  backgroundId,
  effectStyle = 'auto',
  width = 220,
  height = 84,
  className = '',
  testId = 'cosmetic-preview-box',
  ariaLabel,
}: CosmeticPreviewBoxProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const skin = getSkinById(skinId);
    const pool = createParticlePool(32);
    const cellSize = Math.max(14, Math.round(height / 4.2));
    const grid: GridDimensions = {
      cols: Math.max(4, Math.floor(width / cellSize)),
      rows: Math.max(2, Math.floor(height / cellSize)),
      cellSize,
      offsetX: 0,
      offsetY: 0,
    };

    const spawnSampleBurst = (burstIdx: number) => {
      const variation =
        effectStyle && effectStyle !== 'auto'
          ? effectStyle
          : PARTICLE_VARIATIONS[burstIdx % PARTICLE_VARIATIONS.length];
      const targetX = (width * 0.78) / cellSize;
      const targetY = (height * 0.48) / cellSize;
      spawnEatBurst(
        pool,
        targetX - 0.5,
        targetY - 0.5,
        12,
        Math.random,
        skin.accentColor,
        burstIdx % 2 === 0 ? 'orange' : 'strawberry',
        variation,
      );
    };

    let burstCounter = 0;
    spawnSampleBurst(burstCounter++);
    // Pre-step slightly so initial frame immediately shows live particles
    stepParticlePool(pool, 0.08);

    let rafId = 0;
    let lastNow = performance.now();
    let lastDrawNow = 0;
    let burstTimer = 0.25;

    const renderFrame = (now: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      if (document.hidden) {
        lastNow = now;
        return;
      }
      if (lastDrawNow > 0 && now - lastDrawNow < 32) {
        return;
      }
      lastDrawNow = now;
      const dtSec = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      burstTimer += dtSec;
      if (burstTimer >= 0.75) {
        burstTimer = 0;
        spawnSampleBurst(burstCounter++);
      }
      stepParticlePool(pool, dtSec);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBackgroundPreview(ctx, width, height, backgroundId, skin, now / 1000);
      drawSparkParticles(ctx, pool, grid, 1.0);
      ctx.restore();
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [skinId, backgroundId, effectStyle, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      data-testid={testId}
      aria-label={ariaLabel ?? 'Active skin, background, and effect preview'}
      className={`block shrink-0 rounded-lg border border-white/20 bg-black object-cover ${className}`}
    />
  );
}
