/**
 * Next.js Instrumentation Hook
 * Runs code on server startup to initialize workers and other server-side services
 * 
 * This file is automatically executed when the Next.js server starts.
 * It's the recommended way to run initialization code in Next.js 13.2+
 * 
 * ARCHITECTURE:
 * - Production on Fly.io: Workers run as a separate process (DISABLE_EMBEDDED_WORKERS=true)
 * - Development: Workers run embedded in the Next.js process
 * 
 * @see https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */

export async function register() {
  // Only run on server-side, not during build
  if (process.env.NEXT_PHASE === 'phase-production-build') {
    return;
  }
  
  // Only run on server-side runtime
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  // Check if embedded workers are disabled (production uses separate worker process)
  if (process.env.DISABLE_EMBEDDED_WORKERS === 'true') {
    console.log('ℹ️ Embedded workers disabled (DISABLE_EMBEDDED_WORKERS=true)');
    console.log('   Workers run as a separate process in production.');
    return;
  }

  // Check if Redis URL is configured
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    console.warn('⚠️ REDIS_URL not configured. Workers will not start.');
    console.warn('   Set REDIS_URL to enable background job processing.');
    return;
  }

  try {
    // Dynamic import to avoid loading worker dependencies during build
    const { bootstrapWorkers, setupShutdownHandlers, webLogger } = await import('./lib/workers');

    webLogger.info('Initializing embedded workers');

    // Bootstrap workers with embedded configuration
    const { shutdown, workers } = await bootstrapWorkers({
      redisUrl,
      processType: 'web',
      // Lower health log frequency for embedded workers
      healthLogIntervalMs: 300000, // 5 minutes
    });

    // Register shutdown handler (don't exit process - just cleanup)
    setupShutdownHandlers(shutdown, false);

    webLogger.info('Embedded workers ready', {
      workerCount: workers.length,
      queues: workers.map((w) => w.metadata.queueName),
    });
  } catch (error) {
    // Log error but don't crash the app
    // Workers are optional - app can still function without them
    console.error('❌ Failed to initialize embedded workers:', error);
    console.warn('⚠️ App will continue without workers.');
    console.warn('   Jobs will queue but not process until workers are available.');
  }
}
