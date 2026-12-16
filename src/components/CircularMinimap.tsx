import type { RefObject } from 'react';

interface CircularMinimapProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  size?: number;
  boxTestId?: string;
  canvasTestId?: string;
  ariaLabel?: string;
}

export function CircularMinimap({
  canvasRef,
  size = 140,
  boxTestId,
  canvasTestId,
  ariaLabel = 'Radar Minimap',
}: CircularMinimapProps) {
  return (
    <div
      data-testid={boxTestId}
      className="absolute bottom-4 right-4 sm:right-5 rounded-full border border-white/18 bg-[#06080F]/92 p-1 shadow-[0_12px_34px_rgba(0,0,0,0.75)]"
    >
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        data-testid={canvasTestId}
        style={{ width: size, height: size }}
        className="block rounded-full"
        aria-label={ariaLabel}
      />
    </div>
  );
}
