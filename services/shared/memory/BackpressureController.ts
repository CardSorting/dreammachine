/**
 * Backpressure Controller
 * Unified backpressure management with adaptive throttling
 * Controls the rate of operations based on memory pressure and queue sizes
 * 
 * @module services/shared/memory/BackpressureController
 */

import {
  MemoryPressureMonitor,
  MemoryPressureLevel,
  MemoryUsageSnapshot,
  getMemoryPressureMonitor,
} from './MemoryPressureMonitor';
import { createLogger } from '../logging';

const logger = createLogger('BackpressureController');

/**
 * Backpressure configuration
 */
export interface BackpressureConfig {
  /** Maximum concurrent operations at normal pressure */
  maxConcurrencyNormal: number;
  /** Maximum concurrent operations at warning pressure */
  maxConcurrencyWarning: number;
  /** Maximum concurrent operations at critical pressure */
  maxConcurrencyCritical: number;
  /** Base delay between operations in ms */
  baseDelayMs: number;
  /** Multiplier for delay at warning level */
  warningDelayMultiplier: number;
  /** Multiplier for delay at critical level */
  criticalDelayMultiplier: number;
  /** Enable adaptive concurrency adjustment */
  adaptiveConcurrency: boolean;
  /** Component name for logging */
  componentName: string;
}

const DEFAULT_CONFIG: BackpressureConfig = {
  maxConcurrencyNormal: 4,
  maxConcurrencyWarning: 2,
  maxConcurrencyCritical: 1,
  baseDelayMs: 0,
  warningDelayMultiplier: 2,
  criticalDelayMultiplier: 5,
  adaptiveConcurrency: true,
  componentName: 'Backpressure',
};

/**
 * Backpressure statistics
 */
export interface BackpressureStats {
  totalOperations: number;
  delayedOperations: number;
  totalDelayMs: number;
  currentConcurrency: number;
  maxConcurrency: number;
  currentPressureLevel: MemoryPressureLevel;
  throttleEvents: number;
  averageDelayMs: number;
}

/**
 * Semaphore for concurrency limiting
 */
class Semaphore {
  private permits: number;
  private waitQueue: Array<() => void> = [];

  constructor(permits: number) {
    this.permits = permits;
  }

  async acquire(): Promise<void> {
    if (this.permits > 0) {
      this.permits--;
      return;
    }

    return new Promise<void>((resolve) => {
      this.waitQueue.push(resolve);
    });
  }

  release(): void {
    const next = this.waitQueue.shift();
    if (next) {
      next();
    } else {
      this.permits++;
    }
  }

  getAvailablePermits(): number {
    return this.permits;
  }

  getQueueLength(): number {
    return this.waitQueue.length;
  }

  setPermits(newPermits: number): void {
    const delta = newPermits - this.permits - this.waitQueue.length;
    this.permits = Math.max(0, delta);
    
    // Release waiting operations if we have more permits
    while (this.permits > 0 && this.waitQueue.length > 0) {
      this.permits--;
      const next = this.waitQueue.shift();
      if (next) next();
    }
  }
}

/**
 * Unified Backpressure Controller
 * Manages concurrency and delays based on memory pressure
 */
export class BackpressureController {
  private readonly config: BackpressureConfig;
  private readonly memoryMonitor: MemoryPressureMonitor;
  private readonly semaphore: Semaphore;
  private readonly stats: BackpressureStats;
  private currentPressureLevel: MemoryPressureLevel = 'normal';
  private disposed: boolean = false;

  constructor(config?: Partial<BackpressureConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.memoryMonitor = getMemoryPressureMonitor();
    this.semaphore = new Semaphore(this.config.maxConcurrencyNormal);
    
    this.stats = {
      totalOperations: 0,
      delayedOperations: 0,
      totalDelayMs: 0,
      currentConcurrency: 0,
      maxConcurrency: this.config.maxConcurrencyNormal,
      currentPressureLevel: 'normal',
      throttleEvents: 0,
      averageDelayMs: 0,
    };

    // Listen for pressure changes
    this.memoryMonitor.addListener(this.onPressureChange.bind(this));
  }

  /**
   * Handle memory pressure changes
   */
  private onPressureChange(
    level: MemoryPressureLevel,
    snapshot: MemoryUsageSnapshot
  ): void {
    if (this.disposed) return;

    const previousLevel = this.currentPressureLevel;
    this.currentPressureLevel = level;
    this.stats.currentPressureLevel = level;

    if (this.config.adaptiveConcurrency) {
      this.adjustConcurrency(level);
    }

    if (level !== previousLevel) {
      this.stats.throttleEvents++;
      logger.info('Backpressure adjusted', {
        component: this.config.componentName,
        pressureLevel: level,
        newMaxConcurrency: this.stats.maxConcurrency,
        usageRatio: `${(snapshot.usageRatio * 100).toFixed(1)}%`,
      });
    }
  }

  /**
   * Adjust concurrency based on pressure level
   */
  private adjustConcurrency(level: MemoryPressureLevel): void {
    let newMax: number;
    
    switch (level) {
      case 'critical':
        newMax = this.config.maxConcurrencyCritical;
        break;
      case 'warning':
        newMax = this.config.maxConcurrencyWarning;
        break;
      default:
        newMax = this.config.maxConcurrencyNormal;
    }

    if (newMax !== this.stats.maxConcurrency) {
      this.stats.maxConcurrency = newMax;
      this.semaphore.setPermits(newMax);
    }
  }

  /**
   * Calculate delay based on current pressure
   */
  private calculateDelay(): number {
    let delay = this.config.baseDelayMs;

    switch (this.currentPressureLevel) {
      case 'critical':
        delay *= this.config.criticalDelayMultiplier;
        break;
      case 'warning':
        delay *= this.config.warningDelayMultiplier;
        break;
    }

    return delay;
  }

  /**
   * Acquire permission to perform an operation
   * Waits if at concurrency limit or memory pressure is high
   */
  async acquire(): Promise<void> {
    if (this.disposed) {
      throw new Error('BackpressureController has been disposed');
    }

    // Wait for semaphore permit
    await this.semaphore.acquire();
    this.stats.currentConcurrency++;
    this.stats.totalOperations++;

    // Apply delay if needed
    const delay = this.calculateDelay();
    if (delay > 0) {
      this.stats.delayedOperations++;
      this.stats.totalDelayMs += delay;
      this.stats.averageDelayMs = this.stats.totalDelayMs / this.stats.delayedOperations;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  /**
   * Release permission after operation completes
   */
  release(): void {
    if (this.disposed) return;
    
    this.stats.currentConcurrency = Math.max(0, this.stats.currentConcurrency - 1);
    this.semaphore.release();
  }

  /**
   * Execute an operation with backpressure control
   * Automatically acquires and releases permission
   */
  async execute<T>(operation: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await operation();
    } finally {
      this.release();
    }
  }

  /**
   * Execute multiple operations with backpressure control
   * Respects concurrency limits
   */
  async executeAll<T>(operations: Array<() => Promise<T>>): Promise<T[]> {
    return Promise.all(operations.map((op) => this.execute(op)));
  }

  /**
   * Execute operations in batches with backpressure
   */
  async executeBatch<T>(
    items: T[],
    processor: (item: T, index: number) => Promise<void>,
    options?: { onProgress?: (completed: number, total: number) => void }
  ): Promise<void> {
    const total = items.length;
    let completed = 0;

    const operations = items.map((item, index) => async () => {
      await processor(item, index);
      completed++;
      options?.onProgress?.(completed, total);
    });

    await this.executeAll(operations);
  }

  /**
   * Check if we should pause operations (high pressure)
   */
  shouldPause(): boolean {
    return this.currentPressureLevel === 'critical';
  }

  /**
   * Check if we should slow down operations (moderate pressure)
   */
  shouldSlowDown(): boolean {
    return this.currentPressureLevel !== 'normal';
  }

  /**
   * Get current backpressure statistics
   */
  getStats(): BackpressureStats {
    return { ...this.stats };
  }

  /**
   * Get current pressure level
   */
  getPressureLevel(): MemoryPressureLevel {
    return this.currentPressureLevel;
  }

  /**
   * Get current concurrency limits
   */
  getConcurrencyInfo(): {
    current: number;
    max: number;
    available: number;
    waiting: number;
  } {
    return {
      current: this.stats.currentConcurrency,
      max: this.stats.maxConcurrency,
      available: this.semaphore.getAvailablePermits(),
      waiting: this.semaphore.getQueueLength(),
    };
  }

  /**
   * Force memory pressure check
   */
  forceCheck(): void {
    this.memoryMonitor.forceCheck();
  }

  /**
   * Report external pressure (e.g., from error handling)
   */
  reportPressure(level: MemoryPressureLevel): void {
    this.memoryMonitor.reportPressure(level);
  }

  /**
   * Reset statistics
   */
  resetStats(): void {
    this.stats.totalOperations = 0;
    this.stats.delayedOperations = 0;
    this.stats.totalDelayMs = 0;
    this.stats.throttleEvents = 0;
    this.stats.averageDelayMs = 0;
  }

  /**
   * Dispose the controller
   */
  dispose(): void {
    if (this.disposed) return;
    
    this.disposed = true;
    logger.info('BackpressureController disposed', {
      component: this.config.componentName,
      stats: this.getStats(),
    });
  }
}

/**
 * Pre-configured backpressure controller for image loading
 */
export function createImageLoadingBackpressure(): BackpressureController {
  return new BackpressureController({
    maxConcurrencyNormal: 3,
    maxConcurrencyWarning: 2,
    maxConcurrencyCritical: 1,
    baseDelayMs: 10,
    warningDelayMultiplier: 3,
    criticalDelayMultiplier: 10,
    adaptiveConcurrency: true,
    componentName: 'ImageLoading',
  });
}

/**
 * Pre-configured backpressure controller for video rendering
 */
export function createVideoRenderingBackpressure(): BackpressureController {
  return new BackpressureController({
    maxConcurrencyNormal: 2,
    maxConcurrencyWarning: 1,
    maxConcurrencyCritical: 1,
    baseDelayMs: 5,
    warningDelayMultiplier: 2,
    criticalDelayMultiplier: 5,
    adaptiveConcurrency: true,
    componentName: 'VideoRendering',
  });
}

/**
 * Pre-configured backpressure controller for image generation
 */
export function createImageGenerationBackpressure(): BackpressureController {
  return new BackpressureController({
    maxConcurrencyNormal: 4,
    maxConcurrencyWarning: 2,
    maxConcurrencyCritical: 1,
    baseDelayMs: 100, // Image generation is expensive
    warningDelayMultiplier: 2,
    criticalDelayMultiplier: 5,
    adaptiveConcurrency: true,
    componentName: 'ImageGeneration',
  });
}

// Shared instances for common use cases
let imageLoadingController: BackpressureController | null = null;
let videoRenderingController: BackpressureController | null = null;

/**
 * Get shared image loading backpressure controller
 */
export function getImageLoadingBackpressure(): BackpressureController {
  if (!imageLoadingController) {
    imageLoadingController = createImageLoadingBackpressure();
  }
  return imageLoadingController;
}

/**
 * Get shared video rendering backpressure controller
 */
export function getVideoRenderingBackpressure(): BackpressureController {
  if (!videoRenderingController) {
    videoRenderingController = createVideoRenderingBackpressure();
  }
  return videoRenderingController;
}

/**
 * Reset all shared backpressure controllers
 */
export function resetBackpressureControllers(): void {
  if (imageLoadingController) {
    imageLoadingController.dispose();
    imageLoadingController = null;
  }
  if (videoRenderingController) {
    videoRenderingController.dispose();
    videoRenderingController = null;
  }
}
