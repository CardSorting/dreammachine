/**
 * Shutdown Handlers
 * 
 * Graceful shutdown handling for workers
 * 
 * @module lib/workers/shutdown
 */

import { createLogger } from './logger';

const logger = createLogger('shutdown');

/**
 * Set up graceful shutdown handlers
 */
export function setupShutdownHandlers(
  shutdown: () => Promise<void>,
  exitAfterShutdown: boolean = true
): void {
  let isShuttingDown = false;

  const handleShutdown = async (signal: string) => {
    if (isShuttingDown) {
      logger.warn('Shutdown already in progress, ignoring signal');
      return;
    }

    isShuttingDown = true;
    logger.info('Received shutdown signal', { signal });

    try {
      await shutdown();
    } catch (error) {
      logger.error('Error during shutdown', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }

    if (exitAfterShutdown) {
      process.exit(0);
    }
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));

  // Handle uncaught errors
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught exception', {
      error: error.message,
      stack: error.stack,
    });
    // Don't exit immediately - let graceful shutdown happen
  });

  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection', {
      reason: String(reason),
    });
    // Don't exit - just log
  });

  logger.debug('Shutdown handlers registered');
}
