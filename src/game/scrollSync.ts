export interface ScrollBounds {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  containerTop: number;
  containerBottom: number;
  targetTop: number;
  targetBottom: number;
}

export interface ScrollSyncOptions {
  align?: 'nearest' | 'center';
  margin?: number;
}

/**
 * Computes the next container `scrollTop` needed to keep `target` comfortably
 * visible without starting repeating `behavior: 'smooth'` animations that get
 * aborted mid-flight during held W/S or ArrowUp/ArrowDown scrolling.
 */
export function computeTargetScrollTop(
  bounds: ScrollBounds,
  options: ScrollSyncOptions = {},
): number {
  const align = options.align ?? 'nearest';
  const margin = options.margin ?? 12;
  const maxScrollTop = Math.max(0, bounds.scrollHeight - bounds.clientHeight);
  if (maxScrollTop === 0) return 0;

  let delta = 0;
  if (align === 'center') {
    const tCenter = (bounds.targetTop + bounds.targetBottom) / 2;
    const cCenter = (bounds.containerTop + bounds.containerBottom) / 2;
    delta = tCenter - cCenter;
  } else {
    const targetHeight = bounds.targetBottom - bounds.targetTop;
    const usableHeight = bounds.clientHeight - margin * 2;
    if (targetHeight > usableHeight && usableHeight > 0) {
      delta = bounds.targetTop - (bounds.containerTop + margin);
    } else if (bounds.targetTop < bounds.containerTop + margin) {
      delta = bounds.targetTop - (bounds.containerTop + margin);
    } else if (bounds.targetBottom > bounds.containerBottom - margin) {
      delta = bounds.targetBottom - (bounds.containerBottom - margin);
    }
  }

  return Math.max(
    0,
    Math.min(maxScrollTop, Math.round(bounds.scrollTop + delta)),
  );
}

interface ScrollGlideState {
  targetTop: number;
  lastAppliedTop: number;
  rafId: number;
}

const scrollGlideStates = new WeakMap<HTMLElement, ScrollGlideState>();

function applySmoothScrollTop(
  container: HTMLElement,
  nextTop: number,
  instant = false,
): void {
  const maxScrollTop = Math.max(
    0,
    container.scrollHeight - container.clientHeight,
  );
  const clampedTarget = Math.max(0, Math.min(maxScrollTop, Math.round(nextTop)));

  if (instant || typeof requestAnimationFrame === 'undefined') {
    const existing = scrollGlideStates.get(container);
    if (existing && existing.rafId) {
      cancelAnimationFrame(existing.rafId);
      scrollGlideStates.delete(container);
    }
    if (Math.abs(container.scrollTop - clampedTarget) >= 1) {
      container.scrollTop = clampedTarget;
    }
    return;
  }

  let state = scrollGlideStates.get(container);
  if (Math.abs(clampedTarget - container.scrollTop) < 1) {
    if (state?.rafId) {
      cancelAnimationFrame(state.rafId);
    }
    scrollGlideStates.delete(container);
    return;
  }

  if (state) {
    state.targetTop = clampedTarget;
    return;
  }

  state = {
    targetTop: clampedTarget,
    lastAppliedTop: container.scrollTop,
    rafId: 0,
  };
  scrollGlideStates.set(container, state);

  const step = () => {
    const active = scrollGlideStates.get(container);
    if (!active || !container.isConnected) {
      if (active) scrollGlideStates.delete(container);
      return;
    }
    // If user manually dragged scrollbar / wheeled significantly away, stop gliding
    if (Math.abs(container.scrollTop - active.lastAppliedTop) > 12) {
      scrollGlideStates.delete(container);
      return;
    }
    const diff = active.targetTop - container.scrollTop;
    if (Math.abs(diff) <= 1.2) {
      container.scrollTop = active.targetTop;
      scrollGlideStates.delete(container);
      return;
    }
    const delta = Math.sign(diff) * Math.max(2, Math.abs(diff) * 0.36);
    const nextVal = container.scrollTop + delta;
    container.scrollTop = nextVal;
    active.lastAppliedTop = container.scrollTop;
    active.rafId = requestAnimationFrame(step);
  };

  state.rafId = requestAnimationFrame(step);
}

export function syncContainerScrollToTarget(
  container: HTMLElement | null,
  target: HTMLElement | null,
  options: {
    edge?: 'top' | 'bottom' | 'auto';
    align?: 'nearest' | 'center';
    margin?: number;
    instant?: boolean;
  } = {},
): void {
  if (!container) return;
  const maxScrollTop = Math.max(
    0,
    container.scrollHeight - container.clientHeight,
  );
  if (options.edge === 'top') {
    applySmoothScrollTop(container, 0, options.instant);
    return;
  }
  if (options.edge === 'bottom') {
    applySmoothScrollTop(container, maxScrollTop, options.instant);
    return;
  }
  if (!target) return;

  const cRect = container.getBoundingClientRect();
  const tRect = target.getBoundingClientRect();
  const activeGlide = scrollGlideStates.get(container);
  const effectiveScrollTop = activeGlide
    ? container.scrollTop
    : container.scrollTop;
  const nextTop = computeTargetScrollTop(
    {
      scrollTop: effectiveScrollTop,
      scrollHeight: container.scrollHeight,
      clientHeight: container.clientHeight,
      containerTop: cRect.top,
      containerBottom: cRect.bottom,
      targetTop: tRect.top,
      targetBottom: tRect.bottom,
    },
    { align: options.align, margin: options.margin },
  );
  applySmoothScrollTop(container, nextTop, options.instant);
}
