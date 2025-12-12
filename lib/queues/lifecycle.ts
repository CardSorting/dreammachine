import { closeAllQueues, getQueueNames } from './factory';
import { closeAllWorkers, getWorkerNames } from './workerFactory';
import { closeRedisConnection } from '../redis/server';

/**
 * Lifecycle state
 */
export type LifecycleState = 'initialized' | 'starting' | 'running' | 'stopping' | 'stopped';

/**
 * Lifecycle manager for coordinating startup/shutdown of queues, workers, and Redis
 */
class LifecycleManager {
  private state: LifecycleState = 'initialized';
  private shutdownHandlers: Array<() => Promise<void> | void> = [];

  /**
   * Get current lifecycle state
   */
  getState(): LifecycleState {
    return this.state;
  }

  /**
   * Register a shutdown handler
   * Handlers are called in reverse order of registration
   */
  registerShutdownHandler(handler: () => Promise<void> | void): void {
    this.shutdownHandlers.push(handler);
  }

  /**
   * Start the lifecycle manager
   * Sets up signal handlers for graceful shutdown
   */
  start(): void {
    if (this.state !== 'initialized') {
      console.warn('Lifecycle manager already started');
      return;
    }

    this.state = 'starting';

    // Set up signal handlers
    this.setupSignalHandlers();

    this.state = 'running';
    console.log('✅ Lifecycle manager started');
  }

  /**
   * Set up signal handlers for graceful shutdown
   */
  private setupSignalHandlers(): void {
    const shutdown = async (signal: string) => {
      console.log(`${signal} received, initiating graceful shutdown...`);
      await this.shutdown();
      process.exit(0);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Handle uncaught exceptions and unhandled rejections
    process.on('uncaughtException', (error) => {
      // Filter out common non-fatal connection errors
      // These occur when clients disconnect (navigate away, close tab, etc.)
      const errorCode = (error as NodeJS.ErrnoException)?.code;
      const errorMessage = error?.message?.toLowerCase() || '';
      
      // Ignore connection reset errors (common in web apps)
      if (
        errorCode === 'ECONNRESET' ||
        errorMessage.includes('aborted') ||
        errorMessage.includes('econnreset') ||
        (errorCode === 'ECONNABORTED' && errorMessage.includes('aborted'))
      ) {
        // These are expected when clients disconnect - log at debug level only
        if (process.env.NODE_ENV === 'development') {
          console.debug('Client connection reset (expected):', error.message);
        }
        return;
      }

      // Log actual uncaught exceptions
      console.error('⨯ Uncaught exception:', error);
      // Don't exit immediately - allow graceful shutdown
    });

    process.on('unhandledRejection', (reason, promise) => {
      // Filter out connection-related rejections
      const reasonStr = String(reason);
      const reasonCode = (reason as NodeJS.ErrnoException)?.code;
      
      // Ignore connection reset rejections
      if (
        reasonCode === 'ECONNRESET' ||
        reasonStr.toLowerCase().includes('aborted') ||
        reasonStr.toLowerCase().includes('econnreset')
      ) {
        if (process.env.NODE_ENV === 'development') {
          console.debug('Client connection reset rejection (expected):', reasonStr);
        }
        return;
      }

      // Log actual unhandled rejections
      console.error('⨯ Unhandled rejection:', reason);
      // Don't exit immediately - allow graceful shutdown
    });
  }

  /**
   * Shutdown all components gracefully
   */
  async shutdown(): Promise<void> {
    if (this.state === 'stopping' || this.state === 'stopped') {
      console.warn('Shutdown already in progress or completed');
      return;
    }

    this.state = 'stopping';
    console.log('🛑 Starting graceful shutdown...');

    const errors: Error[] = [];

    try {
      // Execute registered shutdown handlers in reverse order
      for (let i = this.shutdownHandlers.length - 1; i >= 0; i--) {
        try {
          const handler = this.shutdownHandlers[i];
          await handler();
        } catch (error) {
          const err = error instanceof Error ? error : new Error(String(error));
          errors.push(err);
          console.error('Error in shutdown handler:', err);
        }
      }

      // Close all workers first (they need to finish current jobs)
      console.log('Closing workers...');
      const workerNames = getWorkerNames();
      if (workerNames.length > 0) {
        try {
          await closeAllWorkers();
        } catch (error) {
          const err = error instanceof Error ? error : new Error(String(error));
          errors.push(err);
          console.error('Error closing workers:', err);
        }
      }

      // Close all queues
      console.log('Closing queues...');
      const queueNames = getQueueNames();
      if (queueNames.length > 0) {
        try {
          await closeAllQueues();
        } catch (error) {
          const err = error instanceof Error ? error : new Error(String(error));
          errors.push(err);
          console.error('Error closing queues:', err);
        }
      }

      // Close Redis connection last
      console.log('Closing Redis connection...');
      try {
        await closeRedisConnection();
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        errors.push(err);
        console.error('Error closing Redis connection:', err);
      }

      this.state = 'stopped';

      if (errors.length > 0) {
        console.warn(`⚠️ Shutdown completed with ${errors.length} error(s)`);
      } else {
        console.log('✅ Graceful shutdown completed');
      }
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      console.error('Fatal error during shutdown:', err);
      this.state = 'stopped';
      throw err;
    }
  }

  /**
   * Force shutdown (immediate, no graceful cleanup)
   */
  async forceShutdown(): Promise<void> {
    this.state = 'stopping';
    console.log('🛑 Force shutdown initiated...');

    try {
      await closeAllWorkers();
      await closeAllQueues();
      await closeRedisConnection();
    } catch (error) {
      console.error('Error during force shutdown:', error);
    }

    this.state = 'stopped';
    console.log('✅ Force shutdown completed');
  }
}

// Singleton instance
const lifecycleManager = new LifecycleManager();

/**
 * Start the lifecycle manager
 */
export function startLifecycle(): void {
  lifecycleManager.start();
}

/**
 * Shutdown all components gracefully
 */
export async function shutdownLifecycle(): Promise<void> {
  await lifecycleManager.shutdown();
}

/**
 * Force shutdown (immediate, no graceful cleanup)
 */
export async function forceShutdownLifecycle(): Promise<void> {
  await lifecycleManager.forceShutdown();
}

/**
 * Get current lifecycle state
 */
export function getLifecycleState(): LifecycleState {
  return lifecycleManager.getState();
}

/**
 * Register a shutdown handler
 */
export function registerShutdownHandler(handler: () => Promise<void> | void): void {
  lifecycleManager.registerShutdownHandler(handler);
}

