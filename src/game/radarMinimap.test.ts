import test from 'node:test';
import assert from 'node:assert/strict';
import { mapWorldToCircularRadar } from './radarMinimap';

test('mapWorldToCircularRadar keeps all arena corners and center strictly inside circular radius', () => {
  const size = 140;
  const pad = 7;
  const cols = 160;
  const rows = 160;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const maxRadius = size * 0.5 - pad;

  const corners = [
    { x: 0, y: 0 },
    { x: cols - 1, y: 0 },
    { x: 0, y: rows - 1 },
    { x: cols - 1, y: rows - 1 },
  ];

  for (const pt of corners) {
    const mapped = mapWorldToCircularRadar(pt.x, pt.y, cols, rows, size, pad);
    const distFromCenter = Math.hypot(mapped.px - cx, mapped.py - cy);
    assert.ok(
      distFromCenter <= maxRadius + 1e-6,
      `Corner (${pt.x}, ${pt.y}) exceeded radar radius: ${distFromCenter} > ${maxRadius}`,
    );
  }

  const center = mapWorldToCircularRadar(79.5, 79.5, cols, rows, size, pad);
  assert.ok(Math.abs(center.px - cx) < 0.01);
  assert.ok(Math.abs(center.py - cy) < 0.01);
});

test('mapWorldToCircularRadar preserves linear relative distances and world directions', () => {
  const size = 140;
  const cols = 160;
  const rows = 160;

  const west = mapWorldToCircularRadar(20, 80, cols, rows, size);
  const center = mapWorldToCircularRadar(80, 80, cols, rows, size);
  const east = mapWorldToCircularRadar(140, 80, cols, rows, size);
  const north = mapWorldToCircularRadar(80, 20, cols, rows, size);
  const south = mapWorldToCircularRadar(80, 140, cols, rows, size);

  assert.ok(west.px < center.px && center.px < east.px);
  assert.ok(north.py < center.py && center.py < south.py);

  const distWest = center.px - west.px;
  const distEast = east.px - center.px;
  const distNorth = center.py - north.py;
  const distSouth = south.py - center.py;
  assert.ok(Math.abs(distWest - distEast) < 1e-6);
  assert.ok(Math.abs(distNorth - distSouth) < 1e-6);
  assert.ok(Math.abs(distWest - distNorth) < 1e-6);
});
