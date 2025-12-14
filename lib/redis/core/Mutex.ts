/**
 * Mutex - Simple async mutex implementation for thread-safe operations
 * 
 * Provides a lock mechanism to prevent race conditions in async code.
 * Uses a promise-based queue to ensure only one operation runs at a time.
 * 
 * @module lib/redis/core/Mutex
 */

/**
 * A simple async mutex for coordinating access to shared resources
 * Implements a promise-based lock pattern that's non-blocking and fair
 */
export class Mutex {
  private locked = false;
  private waitQueue: Array<() => void> = [];

  /**
   * Acquire the lock
   * If the lock is held, waits until it's released
   * 
   * @returns Promise that resolves when lock is acquired
   */
  async acquire(): Promise<void> {
    if (!this.locked) {
      this.locked = true;
      return;
    }

    // Wait in queue
    return new Promise<void>((resolve) => {
      this.waitQueue.push(resolve);
    });
  }

  /**
   * Release the lock
   * If there are waiters, the next one in queue gets the lock
   */
  release(): void {
    if (this.waitQueue.length > 0) {
      // Pass lock to next waiter
      const nextWaiter = this.waitQueue.shift();
      nextWaiter?.();
    } else {
      this.locked = false;
    }
  }

  /**
   * Execute a function while holding the lock
   * Automatically acquires and releases the lock
   * 
   * @param fn - Function to execute while holding the lock
   * @returns Result of the function
   */
  async withLock<T>(fn: () => Promise<T> | T): Promise<T> {
    await this.acquire();
    try {
      return await fn();
    } finally {
      this.release();
    }
  }

  /**
   * Check if mutex is currently locked
   */
  isLocked(): boolean {
    return this.locked;
  }

  /**
   * Get number of waiters in queue
   */
  getWaitQueueLength(): number {
    return this.waitQueue.length;
  }
}

/**
 * Create a new mutex instance
 */
export function createMutex(): Mutex {
  return new Mutex();
}

