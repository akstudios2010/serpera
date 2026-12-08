import { shortestToroidalDelta, wrapCoord } from './engine';
import type { BackgroundSnake } from './types';

const BACKGROUND_SNAKE_PALETTE: { color: string; headColor: string }[] = [
  { color: '#3B82F6', headColor: '#60A5FA' }, // Blue
  { color: '#EC4899', headColor: '#F472B6' }, // Pink
  { color: '#F97316', headColor: '#FB923C' }, // Orange
  { color: '#94A3B8', headColor: '#CBD5E1' }, // Gray
  { color: '#A855F7', headColor: '#C084FC' }, // Purple
  { color: '#06B6D4', headColor: '#22D3EE' }, // Cyan
];

export function createBackgroundSnakes(
  width: number,
  height: number,
): BackgroundSnake[] {
  const safeW = Math.max(320, width);
  const safeH = Math.max(320, height);

  return BACKGROUND_SNAKE_PALETTE.map((swatch, idx) => {
    // Spread headings evenly across 360 degrees so they never move in the same direction
    const baseAngle = (idx / BACKGROUND_SNAKE_PALETTE.length) * Math.PI * 2 + 0.35;
    const segmentCount = 12 + ((idx * 3) % 11); // 12 to 22 segments
    const segmentSpacing = 12 + (idx % 3) * 1.5;
    const radius = 5.5 + (idx % 3) * 0.9;
    const speed = 78 + idx * 14; // 78 to 148 px/s

    // Distribute starting positions around perimeter/quadrants so center menu stays clean at t=0
    const ringAngle = (idx / BACKGROUND_SNAKE_PALETTE.length) * Math.PI * 2 + 0.7;
    const startX = wrapCoord(
      safeW * 0.5 + Math.cos(ringAngle) * safeW * 0.34,
      safeW,
    );
    const startY = wrapCoord(
      safeH * 0.5 + Math.sin(ringAngle) * safeH * 0.34,
      safeH,
    );

    const points: { x: number; y: number }[] = [];
    for (let s = 0; s < segmentCount; s++) {
      points.push({
        x: wrapCoord(startX - Math.cos(baseAngle) * s * segmentSpacing, safeW),
        y: wrapCoord(startY - Math.sin(baseAngle) * s * segmentSpacing, safeH),
      });
    }

    return {
      id: idx,
      color: swatch.color,
      headColor: swatch.headColor,
      opacity: 0.44 + (idx % 2) * 0.08,
      speed,
      angle: baseAngle,
      turnPhase: idx * 1.7,
      turnFreqA: 0.45 + idx * 0.09,
      turnFreqB: 1.05 + idx * 0.13,
      turnBias: (idx % 2 === 0 ? 1 : -1) * (0.12 + idx * 0.025),
      segmentCount,
      segmentSpacing,
      radius,
      points,
    };
  });
}

export function stepBackgroundSnakes(
  snakes: BackgroundSnake[],
  dtSeconds: number,
  width: number,
  height: number,
): void {
  if (width <= 0 || height <= 0 || dtSeconds <= 0) return;

  for (const snake of snakes) {
    snake.turnPhase += dtSeconds;

    // Gentle organic meandering turn rate using dual harmonic oscillation + subtle curve bias
    const angularVelocity =
      Math.sin(snake.turnPhase * snake.turnFreqA) * 0.85 +
      Math.cos(snake.turnPhase * snake.turnFreqB + snake.id) * 0.55 +
      snake.turnBias;

    snake.angle += angularVelocity * dtSeconds;

    const head = snake.points[0];
    head.x = wrapCoord(
      head.x + Math.cos(snake.angle) * snake.speed * dtSeconds,
      width,
    );
    head.y = wrapCoord(
      head.y + Math.sin(snake.angle) * snake.speed * dtSeconds,
      height,
    );

    // Follow-the-leader distance constraints with shortest toroidal delta across screen edges
    for (let i = 1; i < snake.points.length; i++) {
      const prev = snake.points[i - 1];
      const curr = snake.points[i];

      const dx = shortestToroidalDelta(curr.x, prev.x, width);
      const dy = shortestToroidalDelta(curr.y, prev.y, height);
      const dist = Math.hypot(dx, dy);

      if (dist > 0.0001) {
        const pull = dist - snake.segmentSpacing;
        if (Math.abs(pull) > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          curr.x = wrapCoord(curr.x + nx * pull, width);
          curr.y = wrapCoord(curr.y + ny * pull, height);
        }
      }
    }
  }
}
