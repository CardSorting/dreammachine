/**
 * Throttle Utilities
 * Low-level throttling primitives for memory-conscious operations
 * 
 * Provides:
 * - Main thread yielding to prevent UI freeze
 * - Adaptive delays based on memory pressure
 * - Rate limiting utilities
 * - GC hint utilities
 * 
 * @module services/shared/memory/ThrottleUtils
 */

import { getMemoryPressureMonitor, MemoryPressureLevel } from './MemoryPressureMonitor';
import { createLogger } from '../logging/ImageGenerationLogger';

const logger = createLogger('ThrottleUtils');

/**
 * Yield to the main thread
 * Allows the browser to process pending events and avoid UI freezes
 * Uses scheduler.yield() if available, falls back to setTimeout
 */
export async function yieldToMain(): Promise<void> {
  // Use scheduler.yield() if available (modern browsers)
  if (typeof (globalThis as any).scheduler?.yield === 'function') {
    return (globalThis as any).scheduler.yield();
  }
  
  // Fallback to requestAnimationFrame + setTimeout combo for better yielding
  return new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        setTimeout(resolve, 0);
      });
    } else {
      setTimeout(resolve, 0);
    }
  });
}

/**
 * Sleep for a specified duration
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Get adaptive delay based on memory pressure
 */
export function getAdaptiveDelay(
  baseDelayMs: number,
  options?: {
    warningMultiplier?: number;
    criticalMultiplier?: number;
    maxDelay?: number;
  }
): number {
  const {
    warningMultiplier = 2,
    criticalMultiplier = 5,
    maxDelay = 500,
  } = options || {};

  const monitor = getMemoryPressureMonitor();
  const level = monitor.getCurrentLevel();

  let delay = baseDelayMs;

  switch (level) {
    case 'critical':
      delay = baseDelayMs * criticalMultiplier;
      break;
    case 'warning':
      delay = baseDelayMs * warningMultiplier;
      break;
  }

  return Math.min(delay, maxDelay);
}

/**
 * Apply adaptive delay based on memory pressure
 */
export async function adaptiveDelay(
  baseDelayMs: number,
  options?: {
    warningMultiplier?: number;
    criticalMultiplier?: number;
    maxDelay?: number;
  }
): Promise<void> {
  const delay = getAdaptiveDelay(baseDelayMs, options);
  if (delay > 0) {
    await sleep(delay);
  }
}

/**
 * Yield every N iterations in a loop
 * Use this in tight loops to prevent UI freeze
 */
export async function yieldEvery(
  iteration: number,
  interval: number = 10
): Promise<void> {
  if (iteration > 0 && iteration % interval === 0) {
    await yieldToMain();
  }
}

/**
 * Yield and delay under memory pressure
 * Combines yielding with adaptive delays
 */
export async function yieldUnderPressure(
  baseDelayMs: number = 10
): Promise<void> {
  const monitor = getMemoryPressureMonitor();
  const level = monitor.getCurrentLevel();

  if (level === 'normal') {
    // Just yield, no delay
    await yieldToMain();
    return;
  }

  // Yield and apply delay
  await yieldToMain();
  await adaptiveDelay(baseDelayMs);
}

/**
 * Rate limiter for operations
 * Ensures minimum time between operations
 */
export class RateLimiter {
  private lastOperation: number = 0;
  private readonly minIntervalMs: number;

  constructor(minIntervalMs: number = 50) {
    this.minIntervalMs = minIntervalMs;
  }

  /**
   * Wait until enough time has passed since last operation
   */
  async throttle(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastOperation;
    
    if (elapsed < this.minIntervalMs) {
      await sleep(this.minIntervalMs - elapsed);
    }
    
    this.lastOperation = Date.now();
  }

  /**
   * Execute an operation with rate limiting
   */
  async execute<T>(operation: () => Promise<T>): Promise<T> {
    await this.throttle();
    return operation();
  }
}

/**
 * Adaptive rate limiter that adjusts based on memory pressure
 */
export class AdaptiveRateLimiter {
  private lastOperation: number = 0;
  private readonly baseIntervalMs: number;
  private readonly warningMultiplier: number;
  private readonly criticalMultiplier: number;

  constructor(options?: {
    baseIntervalMs?: number;
    warningMultiplier?: number;
    criticalMultiplier?: number;
  }) {
    this.baseIntervalMs = options?.baseIntervalMs ?? 20;
    this.warningMultiplier = options?.warningMultiplier ?? 2;
    this.criticalMultiplier = options?.criticalMultiplier ?? 5;
  }

  /**
   * Get current interval based on memory pressure
   */
  private getCurrentInterval(): number {
    const monitor = getMemoryPressureMonitor();
    const level = monitor.getCurrentLevel();

    switch (level) {
      case 'critical':
        return this.baseIntervalMs * this.criticalMultiplier;
      case 'warning':
        return this.baseIntervalMs * this.warningMultiplier;
      default:
        return this.baseIntervalMs;
    }
  }

  /**
   * Wait until enough time has passed
   */
  async throttle(): Promise<void> {
    const interval = this.getCurrentInterval();
    const now = Date.now();
    const elapsed = now - this.lastOperation;
    
    if (elapsed < interval) {
      await sleep(interval - elapsed);
    }
    
    this.lastOperation = Date.now();
  }

  /**
   * Execute an operation with adaptive rate limiting
   */
  async execute<T>(operation: () => Promise<T>): Promise<T> {
    await this.throttle();
    return operation();
  }
}

/**
 * Hint to the garbage collector
 * Only works if the global gc() function is exposed (Node.js with --expose-gc)
 * In browsers, this triggers a minor GC by creating and releasing memory
 */
export function hintGC(): void {
  try {
    // Try Node.js gc() if available
    if (typeof (globalThis as any).gc === 'function') {
      (globalThis as any).gc();
      return;
    }

    // Browser hint: allocate and release to trigger minor GC
    // This is not guaranteed to work but can help in some cases
    const hint = new Array(1000).fill(null);
    hint.length = 0;
  } catch {
    // Silently fail
  }
}

/**
 * Batch processor with throttling
 * Processes items in batches with yields and delays between batches
 */
export async function processBatchWithThrottle<T, R>(
  items: T[],
  processor: (item: T, index: number) => Promise<R>,
  options?: {
    batchSize?: number;
    delayBetweenBatches?: number;
    yieldEveryItem?: number;
    onProgress?: (completed: number, total: number) => void;
    signal?: AbortSignal;
  }
): Promise<R[]> {
  const {
    batchSize = 5,
    delayBetweenBatches = 50,
    yieldEveryItem = 3,
    onProgress,
    signal,
  } = options || {};

  const results: R[] = [];
  let processed = 0;

  for (let i = 0; i < items.length; i += batchSize) {
    if (signal?.aborted) {
      throw new Error('Aborted');
    }

    const batch = items.slice(i, i + batchSize);
    
    for (let j = 0; j < batch.length; j++) {
      const item = batch[j];
      const globalIndex = i + j;

      // Yield periodically
      await yieldEvery(globalIndex, yieldEveryItem);

      // Process item
      const result = await processor(item, globalIndex);
      results.push(result);
      processed++;

      // Report progress
      onProgress?.(processed, items.length);
    }

    // Delay between batches (adaptive)
    if (i + batchSize < items.length) {
      await adaptiveDelay(delayBetweenBatches);
    }
  }

  return results;
}

/**
 * Create a throttled version of a function
 * Limits how often the function can be called
 */
export function createThrottledFunction<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  minIntervalMs: number = 100
): T {
  let lastCall = 0;
  let pending: Promise<any> | null = null;

  return (async (...args: Parameters<T>): Promise<ReturnType<T>> => {
    const now = Date.now();
    const elapsed = now - lastCall;

    if (elapsed < minIntervalMs && pending) {
      return pending as ReturnType<T>;
    }

    if (elapsed < minIntervalMs) {
      await sleep(minIntervalMs - elapsed);
    }

    lastCall = Date.now();
    pending = fn(...args);
    
    try {
      return await pending as ReturnType<T>;
    } finally {
      pending = null;
    }
  }) as T;
}

/**
 * Debounced function that delays execution until after wait period
 */
export function createDebouncedFunction<T extends (...args: any[]) => void>(
  fn: T,
  waitMs: number = 100
): T & { cancel: () => void } {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const debounced = ((...args: Parameters<T>) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    timeoutId = setTimeout(() => {
      fn(...args);
      timeoutId = null;
    }, waitMs);
  }) as T & { cancel: () => void };

  debounced.cancel = () => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  return debounced;
}

/**
 * Frame pacer - ensures operations are spread across animation frames
 */
export class FramePacer {
  private lastFrameTime: number = 0;
  private readonly targetFrameTime: number;

  constructor(targetFps: number = 30) {
    this.targetFrameTime = 1000 / targetFps;
  }

  /**
   * Wait for next frame if too fast
   */
  async pace(): Promise<void> {
    const now = performance.now();
    const elapsed = now - this.lastFrameTime;

    if (elapsed < this.targetFrameTime) {
      await sleep(this.targetFrameTime - elapsed);
    }

    // Yield to ensure browser can paint
    await yieldToMain();

    this.lastFrameTime = performance.now();
  }
}
