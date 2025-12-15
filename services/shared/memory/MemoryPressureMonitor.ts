/**
 * Memory Pressure Monitor
 * Monitors actual memory usage and triggers backpressure when thresholds are exceeded
 * 
 * Uses performance.memory API (Chrome) with fallbacks for other browsers
 * 
 * @module services/shared/memory/MemoryPressureMonitor
 */

import { MemoryPressureConfig } from './config';
import { createLogger } from '../logging/ImageGenerationLogger';

const logger = createLogger('MemoryPressureMonitor');

/**
 * Memory pressure levels
 */
export type MemoryPressureLevel = 'normal' | 'warning' | 'critical';

/**
 * Memory usage snapshot
 */
export interface MemoryUsageSnapshot {
  /** Used heap size in bytes (if available) */
  usedHeapSize: number;
  /** Total heap size in bytes (if available) */
  totalHeapSize: number;
  /** Heap size limit in bytes (if available) */
  heapSizeLimit: number;
  /** Usage ratio (0-1) */
  usageRatio: number;
  /** Current pressure level */
  pressureLevel: MemoryPressureLevel;
  /** Whether memory API is available */
  isAccurate: boolean;
  /** Timestamp */
  timestamp: number;
}

/**
 * Memory pressure event listener
 */
export type MemoryPressureListener = (
  level: MemoryPressureLevel,
  snapshot: MemoryUsageSnapshot
) => void;

/**
 * Memory Pressure Monitor
 * Provides real-time memory pressure detection for backpressure control
 */
export class MemoryPressureMonitor {
  private listeners: Set<MemoryPressureListener> = new Set();
  private currentLevel: MemoryPressureLevel = 'normal';
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private lastSnapshot: MemoryUsageSnapshot | null = null;
  private consecutiveCritical: number = 0;
  private readonly config: typeof MemoryPressureConfig;

  constructor(config?: Partial<typeof MemoryPressureConfig>) {
    this.config = { ...MemoryPressureConfig, ...config };
  }

  /**
   * Check if memory API is available
   */
  private isMemoryApiAvailable(): boolean {
    return typeof performance !== 'undefined' && 
           'memory' in performance &&
           (performance as any).memory !== undefined;
  }

  /**
   * Get current memory usage snapshot
   */
  getSnapshot(): MemoryUsageSnapshot {
    const now = Date.now();

    if (this.isMemoryApiAvailable()) {
      const memory = (performance as any).memory;
      const usedHeapSize = memory.usedJSHeapSize || 0;
      const totalHeapSize = memory.totalJSHeapSize || 0;
      const heapSizeLimit = memory.jsHeapSizeLimit || 0;

      const usageRatio = heapSizeLimit > 0 
        ? usedHeapSize / heapSizeLimit 
        : 0;

      const pressureLevel = this.calculatePressureLevel(usageRatio);

      return {
        usedHeapSize,
        totalHeapSize,
        heapSizeLimit,
        usageRatio,
        pressureLevel,
        isAccurate: true,
        timestamp: now,
      };
    }

    // Fallback: Estimate based on cache sizes and heuristics
    return this.getEstimatedSnapshot();
  }

  /**
   * Get estimated snapshot when memory API is unavailable
   * Uses heuristics based on cache pressure
   */
  private getEstimatedSnapshot(): MemoryUsageSnapshot {
    // Try to use Navigator.deviceMemory for rough estimate
    const deviceMemory = (navigator as any).deviceMemory || 4; // Default 4GB
    const estimatedLimit = deviceMemory * 1024 * 1024 * 1024 * 0.5; // 50% of device memory

    // Estimate usage based on consecutive critical events
    // This is a heuristic that increases pressure as we see more issues
    const estimatedUsageRatio = Math.min(0.95, 0.5 + (this.consecutiveCritical * 0.1));
    
    const pressureLevel = this.calculatePressureLevel(estimatedUsageRatio);

    return {
      usedHeapSize: estimatedLimit * estimatedUsageRatio,
      totalHeapSize: estimatedLimit * 0.9,
      heapSizeLimit: estimatedLimit,
      usageRatio: estimatedUsageRatio,
      pressureLevel,
      isAccurate: false,
      timestamp: Date.now(),
    };
  }

  /**
   * Calculate pressure level from usage ratio
   */
  private calculatePressureLevel(usageRatio: number): MemoryPressureLevel {
    if (usageRatio >= this.config.criticalThreshold) {
      return 'critical';
    }
    if (usageRatio >= this.config.warningThreshold) {
      return 'warning';
    }
    return 'normal';
  }

  /**
   * Check memory pressure and notify listeners if level changed
   */
  private checkPressure(): void {
    const snapshot = this.getSnapshot();
    this.lastSnapshot = snapshot;

    // Track consecutive critical events
    if (snapshot.pressureLevel === 'critical') {
      this.consecutiveCritical++;
    } else if (snapshot.pressureLevel === 'normal') {
      this.consecutiveCritical = Math.max(0, this.consecutiveCritical - 1);
    }

    // Notify if level changed
    if (snapshot.pressureLevel !== this.currentLevel) {
      const previousLevel = this.currentLevel;
      this.currentLevel = snapshot.pressureLevel;

      logger.info('Memory pressure level changed', {
        from: previousLevel,
        to: snapshot.pressureLevel,
        usageRatio: `${(snapshot.usageRatio * 100).toFixed(1)}%`,
        isAccurate: snapshot.isAccurate,
      });

      this.notifyListeners(snapshot);
    }
  }

  /**
   * Notify all listeners of pressure change
   */
  private notifyListeners(snapshot: MemoryUsageSnapshot): void {
    for (const listener of this.listeners) {
      try {
        listener(this.currentLevel, snapshot);
      } catch (error) {
        logger.warn('Memory pressure listener error', { error });
      }
    }
  }

  /**
   * Start monitoring memory pressure
   */
  start(): void {
    if (!this.config.enabled || this.intervalId) {
      return;
    }

    logger.info('Starting memory pressure monitoring', {
      intervalMs: this.config.checkIntervalMs,
      warningThreshold: this.config.warningThreshold,
      criticalThreshold: this.config.criticalThreshold,
    });

    this.checkPressure(); // Initial check
    this.intervalId = setInterval(
      () => this.checkPressure(),
      this.config.checkIntervalMs
    );
  }

  /**
   * Stop monitoring memory pressure
   */
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.currentLevel = 'normal';
    this.consecutiveCritical = 0;
  }

  /**
   * Add a pressure change listener
   */
  addListener(listener: MemoryPressureListener): void {
    this.listeners.add(listener);
  }

  /**
   * Remove a pressure change listener
   */
  removeListener(listener: MemoryPressureListener): void {
    this.listeners.delete(listener);
  }

  /**
   * Get current pressure level
   */
  getCurrentLevel(): MemoryPressureLevel {
    return this.currentLevel;
  }

  /**
   * Get last snapshot
   */
  getLastSnapshot(): MemoryUsageSnapshot | null {
    return this.lastSnapshot;
  }

  /**
   * Force check and update pressure level
   */
  forceCheck(): MemoryUsageSnapshot {
    this.checkPressure();
    return this.lastSnapshot!;
  }

  /**
   * Report external memory pressure (e.g., from OOM errors)
   * This helps the monitor when the memory API is not accurate
   */
  reportPressure(level: MemoryPressureLevel): void {
    if (level === 'critical') {
      this.consecutiveCritical += 3; // Significant bump
    } else if (level === 'warning') {
      this.consecutiveCritical += 1;
    }
    this.checkPressure();
  }

  /**
   * Dispose the monitor
   */
  dispose(): void {
    this.stop();
    this.listeners.clear();
  }
}

// Singleton instance
let memoryPressureMonitor: MemoryPressureMonitor | null = null;

/**
 * Get the shared memory pressure monitor singleton
 */
export function getMemoryPressureMonitor(): MemoryPressureMonitor {
  if (!memoryPressureMonitor) {
    memoryPressureMonitor = new MemoryPressureMonitor();
    memoryPressureMonitor.start();
  }
  return memoryPressureMonitor;
}

/**
 * Reset the memory pressure monitor
 */
export function resetMemoryPressureMonitor(): void {
  if (memoryPressureMonitor) {
    memoryPressureMonitor.dispose();
    memoryPressureMonitor = null;
  }
}
