import { shortestToroidalDelta } from './engine';
import { syncP2PRenderBuffer } from './p2pEngine';
import { P2P_SIM_TICK_MS, type P2PGameSnapshot } from './p2pProtocol';
import { wrapFloatCoord } from './powerups';
import type { BotMatchState } from './types';

interface BufferedSnapshot {
  snapshot: P2PGameSnapshot;
  simTimeMs: number;
  receivedAtMs: number;
}

export interface P2PInterpolatedSample {
  snapshot: P2PGameSnapshot;
  tickProgress: number;
  renderState: BotMatchState;
  bufferedCount: number;
  interpDelayMs: number;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Buffered snapshot timeline interpolator for WebRTC P2P Snake multiplayer.
 *
 * Decouples 60 FPS requestAnimationFrame rendering from variable-rate WebRTC
 * packet arrivals (~10-20 Hz) and handles delayed/jittered packets without ever
 * rewinding motion or hiding remote snakes.
 */
export class P2PInterpolator {
  private readonly maxHistory: number;
  private buffer: BufferedSnapshot[] = [];
  private renderBuffer: BotMatchState | null = null;

  private clockOffsetMs: number | null = null;
  private lastPacketAtMs: number | null = null;
  private emaPacketIntervalMs = 66;
  private emaJitterMs = 8;
  private lastRenderSimTimeMs: number | null = null;

  constructor(maxHistory = 16) {
    this.maxHistory = Math.max(4, maxHistory);
  }

  reset(): void {
    this.buffer.length = 0;
    this.renderBuffer = null;
    this.clockOffsetMs = null;
    this.lastPacketAtMs = null;
    this.emaPacketIntervalMs = 66;
    this.emaJitterMs = 8;
    this.lastRenderSimTimeMs = null;
  }

  getLatestSnapshot(): P2PGameSnapshot | null {
    return this.buffer.length > 0
      ? this.buffer[this.buffer.length - 1].snapshot
      : null;
  }

  getBufferLength(): number {
    return this.buffer.length;
  }

  pushSnapshot(snapshot: P2PGameSnapshot, receivedAtMs: number): void {
    const simTimeMs = snapshot.elapsedMs;

    // Detect round restart (elapsedMs jumped backwards significantly)
    const latest = this.buffer[this.buffer.length - 1];
    if (latest && simTimeMs + 400 < latest.simTimeMs) {
      this.buffer.length = 0;
      this.clockOffsetMs = simTimeMs - receivedAtMs;
      this.lastPacketAtMs = receivedAtMs;
      this.lastRenderSimTimeMs = null;
    }

    // Ignore duplicate or older sim-time/seq frames
    if (latest && (snapshot.seq <= latest.snapshot.seq || simTimeMs < latest.simTimeMs)) {
      if (snapshot.status === 'ended' && latest.snapshot.status !== 'ended') {
        // Allow terminal ended state through if seq progressed or tick matches
      } else if (snapshot.seq <= latest.snapshot.seq) {
        return;
      }
    }

    // Track arrival interval & jitter for adaptive interpolation buffer sizing
    if (this.lastPacketAtMs !== null) {
      const arrivalDelta = Math.max(10, Math.min(400, receivedAtMs - this.lastPacketAtMs));
      const deviation = Math.abs(arrivalDelta - this.emaPacketIntervalMs);
      this.emaPacketIntervalMs = this.emaPacketIntervalMs * 0.8 + arrivalDelta * 0.2;
      this.emaJitterMs = this.emaJitterMs * 0.82 + deviation * 0.18;
    }
    this.lastPacketAtMs = receivedAtMs;

    // Smooth host->local clock offset estimation (bias slightly toward minimum-latency samples)
    const sampleOffset = simTimeMs - receivedAtMs;
    if (this.clockOffsetMs === null) {
      this.clockOffsetMs = sampleOffset;
    } else {
      const diff = sampleOffset - this.clockOffsetMs;
      const gain = diff > 0 ? 0.35 : 0.08;
      this.clockOffsetMs += diff * gain;
    }

    this.buffer.push({ snapshot, simTimeMs, receivedAtMs });
    if (this.buffer.length > this.maxHistory) {
      this.buffer.splice(0, this.buffer.length - this.maxHistory);
    }
  }

  getAdaptiveInterpDelayMs(): number {
    return clamp(
      Math.max(68, this.emaPacketIntervalMs * 1.15) + this.emaJitterMs * 0.8,
      68,
      165,
    );
  }

  sample(nowMs: number, localPlayerId: string): P2PInterpolatedSample | null {
    const len = this.buffer.length;
    if (len === 0) return null;

    const latest = this.buffer[len - 1];
    if (latest.snapshot.status === 'ended') {
      this.renderBuffer = syncP2PRenderBuffer(
        this.renderBuffer,
        latest.snapshot,
        localPlayerId,
      );
      return {
        snapshot: latest.snapshot,
        tickProgress: 1,
        renderState: this.renderBuffer,
        bufferedCount: len,
        interpDelayMs: 0,
      };
    }

    const interpDelayMs = this.getAdaptiveInterpDelayMs();
    const estHostNowMs =
      this.clockOffsetMs !== null
        ? nowMs + this.clockOffsetMs
        : latest.simTimeMs + (nowMs - latest.receivedAtMs);

    let targetSimTime = estHostNowMs - interpDelayMs;
    if (this.lastRenderSimTimeMs !== null) {
      // Never step backwards across frames unless catching up from large jump
      if (targetSimTime < this.lastRenderSimTimeMs) {
        targetSimTime = this.lastRenderSimTimeMs;
      }
    }

    // Clamp overly stale clock drift so render time stays near buffered window
    const maxHoldTime = latest.simTimeMs + Math.min(200, (latest.snapshot.tickIntervalMs || P2P_SIM_TICK_MS) * 1.25);
    if (targetSimTime > maxHoldTime) {
      targetSimTime = maxHoldTime;
    }
    this.lastRenderSimTimeMs = targetSimTime;

    const earliest = this.buffer[0];
    let activeSnap = latest.snapshot;
    let tickProgress = latest.snapshot.stepProgress ?? 0;

    if (len === 1 || targetSimTime >= latest.simTimeMs) {
      // Hold latest authoritative pose (never drop/hide remote snakes on delayed packet)
      // and glide forward up to 1.0 within the current cell step.
      const interval = Math.max(40, latest.snapshot.tickIntervalMs || P2P_SIM_TICK_MS);
      const baseStep = latest.snapshot.stepProgress ?? 0;
      const extraMs = Math.max(0, targetSimTime - latest.simTimeMs);
      tickProgress = clamp(baseStep + extraMs / interval, 0, 1);
      activeSnap = latest.snapshot;
      this.renderBuffer = syncP2PRenderBuffer(
        this.renderBuffer,
        activeSnap,
        localPlayerId,
      );
    } else if (targetSimTime <= earliest.simTimeMs) {
      activeSnap = earliest.snapshot;
      tickProgress = clamp(earliest.snapshot.stepProgress ?? 0, 0, 1);
      this.renderBuffer = syncP2PRenderBuffer(
        this.renderBuffer,
        activeSnap,
        localPlayerId,
      );
    } else {
      // Find bracketing pair [snapA, snapB]
      let idx = 0;
      while (idx < len - 2 && this.buffer[idx + 1].simTimeMs < targetSimTime) {
        idx++;
      }
      const a = this.buffer[idx];
      const b = this.buffer[idx + 1];
      const span = Math.max(1, b.simTimeMs - a.simTimeMs);
      const alpha = clamp((targetSimTime - a.simTimeMs) / span, 0, 1);
      const interval = Math.max(40, b.snapshot.tickIntervalMs || P2P_SIM_TICK_MS);

      if (b.snapshot.tick === a.snapshot.tick) {
        // Both snapshots belong to the exact same cell transition: interpolate phase smoothly
        const spA = a.snapshot.stepProgress ?? 0;
        const spB = b.snapshot.stepProgress ?? 0;
        tickProgress = clamp(spA + (spB - spA) * alpha, 0, 1);
        activeSnap = b.snapshot;
      } else {
        // Snapshots straddle one or more discrete cell steps
        const spB = b.snapshot.stepProgress ?? 0;
        const bStepTimeMs = b.simTimeMs - spB * interval;
        if (targetSimTime < bStepTimeMs && b.snapshot.tick === a.snapshot.tick + 1) {
          const spA = a.snapshot.stepProgress ?? 0;
          const dtAfterA = Math.max(0, targetSimTime - a.simTimeMs);
          tickProgress = clamp(spA + dtAfterA / interval, 0, 1);
          activeSnap = a.snapshot;
        } else {
          const dtAfterStep = Math.max(0, targetSimTime - bStepTimeMs);
          tickProgress = clamp(dtAfterStep / interval, 0, 1);
          activeSnap = b.snapshot;
        }
      }

      this.renderBuffer = syncP2PRenderBuffer(
        this.renderBuffer,
        activeSnap,
        localPlayerId,
      );

      // Smoothly interpolate magnetic food float coordinates between [a, b]
      if (a.snapshot.foods.length > 0 && b.snapshot.foods.length > 0) {
        for (let fi = 0; fi < this.renderBuffer.foods.length; fi++) {
          const rf = this.renderBuffer.foods[fi];
          const fa = a.snapshot.foods.find((x) => x.id === rf.id);
          const fb = b.snapshot.foods.find((x) => x.id === rf.id);
          if (fa && fb) {
            const dx = shortestToroidalDelta(fa.floatX, fb.floatX, b.snapshot.cols);
            const dy = shortestToroidalDelta(fa.floatY, fb.floatY, b.snapshot.rows);
            if (Math.abs(dx) <= 3 && Math.abs(dy) <= 3) {
              rf.floatX = wrapFloatCoord(fa.floatX + dx * alpha, b.snapshot.cols);
              rf.floatY = wrapFloatCoord(fa.floatY + dy * alpha, b.snapshot.rows);
            }
          }
        }
      }
    }

    return {
      snapshot: activeSnap,
      tickProgress,
      renderState: this.renderBuffer,
      bufferedCount: len,
      interpDelayMs,
    };
  }
}
