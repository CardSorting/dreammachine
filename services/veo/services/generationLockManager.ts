/**
 * Generation Lock Manager
 * Provides story-level and page-level locks to prevent concurrent generation collisions
 * Critical for preventing expensive duplicate operations
 */

/**
 * Lock metadata
 */
interface LockMetadata {
  lockId: string;
  storyId?: string;
  pageNumber?: number;
  userId: string;
  acquiredAt: number;
  expiresAt: number;
  type: 'story' | 'page';
}

/**
 * Lock acquisition result
 */
export interface LockAcquisitionResult {
  acquired: boolean;
  lockId?: string;
  reason?: string;
  existingLock?: LockMetadata;
}

/**
 * Generation lock manager
 * Prevents concurrent operations on same story/page
 */
export class GenerationLockManager {
  private locks = new Map<string, LockMetadata>(); // lockKey -> metadata
  private readonly defaultTimeout: number; // Default lock timeout in milliseconds
  private cleanupTimer?: NodeJS.Timeout;

  constructor(defaultTimeoutMs: number = 30 * 60 * 1000) {
    // Default 30 minutes timeout
    this.defaultTimeout = defaultTimeoutMs;
    this.startCleanupTimer();
  }

  /**
   * Acquire a story-level lock
   * Prevents concurrent batch operations on the same story
   */
  async acquireStoryLock(
    storyId: string,
    userId: string,
    timeoutMs?: number
  ): Promise<LockAcquisitionResult> {
    const lockKey = `story:${storyId}`;
    const timeout = timeoutMs ?? this.defaultTimeout;
    
    return this.acquireLock(lockKey, {
      storyId,
      userId,
      type: 'story',
      timeout,
    });
  }

  /**
   * Acquire a page-level lock
   * Prevents concurrent operations on the same page
   */
  async acquirePageLock(
    storyId: string,
    pageNumber: number,
    userId: string,
    timeoutMs?: number
  ): Promise<LockAcquisitionResult> {
    const lockKey = `page:${storyId}:${pageNumber}`;
    const timeout = timeoutMs ?? this.defaultTimeout;
    
    return this.acquireLock(lockKey, {
      storyId,
      pageNumber,
      userId,
      type: 'page',
      timeout,
    });
  }

  /**
   * Internal lock acquisition logic
   */
  private acquireLock(
    lockKey: string,
    params: {
      storyId?: string;
      pageNumber?: number;
      userId: string;
      type: 'story' | 'page';
      timeout: number;
    }
  ): LockAcquisitionResult {
    const existing = this.locks.get(lockKey);

    // Check if lock exists and is still valid
    if (existing) {
      const now = Date.now();
      if (now < existing.expiresAt) {
        // Lock is still valid
        return {
          acquired: false,
          reason: 'Lock already held',
          existingLock: existing,
        };
      } else {
        // Lock expired, remove it
        this.locks.delete(lockKey);
      }
    }

    // Acquire new lock
    const lockId = `${lockKey}:${Date.now()}:${Math.random().toString(36).substring(7)}`;
    const now = Date.now();

    const metadata: LockMetadata = {
      lockId,
      storyId: params.storyId,
      pageNumber: params.pageNumber,
      userId: params.userId,
      acquiredAt: now,
      expiresAt: now + params.timeout,
      type: params.type,
    };

    this.locks.set(lockKey, metadata);

    return {
      acquired: true,
      lockId,
    };
  }

  /**
   * Release a lock
   */
  releaseLock(lockId: string): boolean {
    for (const [key, metadata] of this.locks.entries()) {
      if (metadata.lockId === lockId) {
        this.locks.delete(key);
        return true;
      }
    }
    return false;
  }

  /**
   * Release story lock
   */
  releaseStoryLock(storyId: string, userId: string): boolean {
    const lockKey = `story:${storyId}`;
    const lock = this.locks.get(lockKey);
    
    if (lock && lock.userId === userId) {
      this.locks.delete(lockKey);
      return true;
    }
    
    return false;
  }

  /**
   * Release page lock
   */
  releasePageLock(storyId: string, pageNumber: number, userId: string): boolean {
    const lockKey = `page:${storyId}:${pageNumber}`;
    const lock = this.locks.get(lockKey);
    
    if (lock && lock.userId === userId) {
      this.locks.delete(lockKey);
      return true;
    }
    
    return false;
  }

  /**
   * Check if story is locked
   */
  isStoryLocked(storyId: string): boolean {
    const lockKey = `story:${storyId}`;
    const lock = this.locks.get(lockKey);
    
    if (!lock) {
      return false;
    }

    const now = Date.now();
    if (now >= lock.expiresAt) {
      // Lock expired
      this.locks.delete(lockKey);
      return false;
    }

    return true;
  }

  /**
   * Check if page is locked
   */
  isPageLocked(storyId: string, pageNumber: number): boolean {
    const lockKey = `page:${storyId}:${pageNumber}`;
    const lock = this.locks.get(lockKey);
    
    if (!lock) {
      return false;
    }

    const now = Date.now();
    if (now >= lock.expiresAt) {
      // Lock expired
      this.locks.delete(lockKey);
      return false;
    }

    return true;
  }

  /**
   * Get lock metadata
   */
  getLock(lockId: string): LockMetadata | null {
    for (const metadata of this.locks.values()) {
      if (metadata.lockId === lockId) {
        const now = Date.now();
        if (now >= metadata.expiresAt) {
          // Lock expired
          return null;
        }
        return metadata;
      }
    }
    return null;
  }

  /**
   * Get all locks for a story
   */
  getStoryLocks(storyId: string): LockMetadata[] {
    const locks: LockMetadata[] = [];
    const now = Date.now();

    for (const metadata of this.locks.values()) {
      if (metadata.storyId === storyId) {
        if (now < metadata.expiresAt) {
          locks.push(metadata);
        }
      }
    }

    return locks;
  }

  /**
   * Cleanup expired locks
   */
  private cleanupExpiredLocks(): void {
    const now = Date.now();
    const toRemove: string[] = [];

    for (const [key, metadata] of this.locks.entries()) {
      if (now >= metadata.expiresAt) {
        toRemove.push(key);
      }
    }

    for (const key of toRemove) {
      this.locks.delete(key);
    }
  }

  /**
   * Start cleanup timer
   */
  private startCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }

    // Cleanup every minute
    this.cleanupTimer = setInterval(() => {
      this.cleanupExpiredLocks();
    }, 60 * 1000);
  }

  /**
   * Stop cleanup timer
   */
  stopCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = undefined;
    }
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalLocks: number;
    storyLocks: number;
    pageLocks: number;
    expiredLocks: number;
  } {
    const now = Date.now();
    let storyLocks = 0;
    let pageLocks = 0;
    let expiredLocks = 0;

    for (const metadata of this.locks.values()) {
      if (now >= metadata.expiresAt) {
        expiredLocks++;
      } else {
        if (metadata.type === 'story') {
          storyLocks++;
        } else {
          pageLocks++;
        }
      }
    }

    return {
      totalLocks: this.locks.size,
      storyLocks,
      pageLocks,
      expiredLocks,
    };
  }

  /**
   * Clear all locks (useful for testing)
   */
  clear(): void {
    this.locks.clear();
  }
}

/**
 * Singleton instance
 */
let lockManagerInstance: GenerationLockManager | null = null;

/**
 * Get or create the lock manager instance
 */
export function getGenerationLockManager(): GenerationLockManager {
  if (!lockManagerInstance) {
    const timeout = process.env.VEO_LOCK_TIMEOUT_MS
      ? parseInt(process.env.VEO_LOCK_TIMEOUT_MS, 10)
      : 30 * 60 * 1000; // 30 minutes default
    lockManagerInstance = new GenerationLockManager(timeout);
  }
  return lockManagerInstance;
}

/**
 * Reset lock manager instance (useful for testing)
 */
export function resetGenerationLockManager(): void {
  if (lockManagerInstance) {
    lockManagerInstance.stopCleanupTimer();
    lockManagerInstance.clear();
  }
  lockManagerInstance = null;
}
