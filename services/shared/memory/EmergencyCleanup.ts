/**
 * Emergency Cleanup Manager
 * Implements aggressive memory recovery when under critical pressure
 * 
 * Core Philosophy (from oom.doc):
 * - Treat memory as unknowable; respond to pressure instead
 * - Release resources immediately after use
 * 
 * @module services/shared/memory/EmergencyCleanup
 */

import { 
  getMemoryPressureMonitor, 
  MemoryPressureLevel,
  MemoryPressureListener,
} from './MemoryPressureMonitor';
import { hintGC, yieldToMain } from './ThrottleUtils';
import { createLogger } from '../logging';

const logger = createLogger('EmergencyCleanup');

/**
 * Cleanup handler function type
 */
export type CleanupHandler = () => void | Promise<void>;

/**
 * Registered cleanup target
 */
interface CleanupTarget {
  name: string;
  priority: number; // Lower = higher priority (cleared first)
  handler: CleanupHandler;
}

/**
 * Emergency cleanup configuration
 */
export interface EmergencyCleanupConfig {
  /** Enable automatic cleanup on critical pressure */
  autoCleanupOnCritical: boolean;
  /** Delay before auto cleanup (ms) to avoid false positives */
  autoCleanupDelayMs: number;
  /** Number of consecutive critical readings before auto cleanup */
  criticalThreshold: number;
  /** Enable GC hints after cleanup */
  hintGCAfterCleanup: boolean;
}

const DEFAULT_CONFIG: EmergencyCleanupConfig = {
  autoCleanupOnCritical: true,
  autoCleanupDelayMs: 1000,
  criticalThreshold: 2,
  hintGCAfterCleanup: true,
};

/**
 * Emergency Cleanup Manager
 * Coordinates aggressive memory recovery across all registered caches
 */
class EmergencyCleanupManager {
  private readonly config: EmergencyCleanupConfig;
  private readonly targets: Map<string, CleanupTarget> = new Map();
  private readonly memoryMonitor = getMemoryPressureMonitor();
  private consecutiveCritical = 0;
  private isCleanupInProgress = false;
  private lastCleanupTime = 0;
  private cleanupCount = 0;
  private pressureListener: MemoryPressureListener | null = null;

  constructor(config?: Partial<EmergencyCleanupConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.setupAutoCleanup();
  }

  /**
   * Set up automatic cleanup on critical pressure
   */
  private setupAutoCleanup(): void {
    if (!this.config.autoCleanupOnCritical) {
      return;
    }

    this.pressureListener = (level, snapshot) => {
      if (level === 'critical') {
        this.consecutiveCritical++;
        
        if (this.consecutiveCritical >= this.config.criticalThreshold) {
          logger.warn('Critical pressure threshold reached', {
            consecutiveCritical: this.consecutiveCritical,
            usageRatio: `${(snapshot.usageRatio * 100).toFixed(1)}%`,
          });
          
          // Schedule cleanup with delay
          setTimeout(() => {
            this.executeEmergencyCleanup('auto');
          }, this.config.autoCleanupDelayMs);
        }
      } else {
        this.consecutiveCritical = Math.max(0, this.consecutiveCritical - 1);
      }
    };

    this.memoryMonitor.addListener(this.pressureListener);
  }

  /**
   * Register a cleanup target
   */
  register(
    name: string, 
    handler: CleanupHandler, 
    priority: number = 10
  ): void {
    this.targets.set(name, { name, priority, handler });
    logger.debug('Cleanup target registered', { name, priority });
  }

  /**
   * Unregister a cleanup target
   */
  unregister(name: string): void {
    this.targets.delete(name);
  }

  /**
   * Execute emergency cleanup
   * Clears all registered targets in priority order
   */
  async executeEmergencyCleanup(trigger: 'auto' | 'manual' = 'manual'): Promise<void> {
    // Prevent concurrent cleanups
    if (this.isCleanupInProgress) {
      logger.debug('Cleanup already in progress, skipping');
      return;
    }

    // Rate limit cleanups (min 5 seconds between)
    const now = Date.now();
    if (now - this.lastCleanupTime < 5000) {
      logger.debug('Cleanup rate limited');
      return;
    }

    this.isCleanupInProgress = true;
    this.lastCleanupTime = now;
    this.cleanupCount++;

    const startTime = performance.now();
    const targetCount = this.targets.size;

    logger.warn('Starting emergency cleanup', {
      trigger,
      targetCount,
      cleanupCount: this.cleanupCount,
    });

    try {
      // Sort targets by priority
      const sortedTargets = Array.from(this.targets.values())
        .sort((a, b) => a.priority - b.priority);

      // Execute cleanup handlers in priority order
      for (const target of sortedTargets) {
        try {
          logger.debug('Cleaning up target', { name: target.name });
          await Promise.resolve(target.handler());
          await yieldToMain(); // Yield between cleanups
        } catch (error) {
          logger.warn('Cleanup handler failed', { 
            name: target.name, 
            error 
          });
        }
      }

      // Hint GC after all cleanups
      if (this.config.hintGCAfterCleanup) {
        hintGC();
        await yieldToMain();
        hintGC(); // Double hint for good measure
      }

      const elapsed = performance.now() - startTime;
      logger.info('Emergency cleanup complete', {
        trigger,
        targetCount,
        duration: Math.round(elapsed),
      });

      // Reset critical counter after successful cleanup
      this.consecutiveCritical = 0;

    } finally {
      this.isCleanupInProgress = false;
    }
  }

  /**
   * Check if cleanup is recommended based on current pressure
   */
  shouldCleanup(): boolean {
    const level = this.memoryMonitor.getCurrentLevel();
    return level === 'critical' || 
           (level === 'warning' && this.targets.size > 0);
  }

  /**
   * Get cleanup statistics
   */
  getStats(): {
    registeredTargets: number;
    cleanupCount: number;
    lastCleanupTime: number;
    consecutiveCritical: number;
    currentPressure: MemoryPressureLevel;
  } {
    return {
      registeredTargets: this.targets.size,
      cleanupCount: this.cleanupCount,
      lastCleanupTime: this.lastCleanupTime,
      consecutiveCritical: this.consecutiveCritical,
      currentPressure: this.memoryMonitor.getCurrentLevel(),
    };
  }

  /**
   * Dispose the manager
   */
  dispose(): void {
    if (this.pressureListener) {
      this.memoryMonitor.removeListener(this.pressureListener);
      this.pressureListener = null;
    }
    this.targets.clear();
  }
}

// Singleton instance
let emergencyCleanupManager: EmergencyCleanupManager | null = null;

/**
 * Get the emergency cleanup manager singleton
 */
export function getEmergencyCleanupManager(): EmergencyCleanupManager {
  if (!emergencyCleanupManager) {
    emergencyCleanupManager = new EmergencyCleanupManager();
  }
  return emergencyCleanupManager;
}

/**
 * Reset the emergency cleanup manager
 */
export function resetEmergencyCleanupManager(): void {
  if (emergencyCleanupManager) {
    emergencyCleanupManager.dispose();
    emergencyCleanupManager = null;
  }
}

/**
 * Register a cleanup handler with the emergency manager
 * Convenience function for quick registration
 */
export function registerCleanupHandler(
  name: string,
  handler: CleanupHandler,
  priority: number = 10
): void {
  getEmergencyCleanupManager().register(name, handler, priority);
}

/**
 * Trigger emergency cleanup manually
 */
export async function triggerEmergencyCleanup(): Promise<void> {
  await getEmergencyCleanupManager().executeEmergencyCleanup('manual');
}
