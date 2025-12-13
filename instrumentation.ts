/**
 * Next.js Instrumentation Hook
 * Runs code on server startup to initialize workers and other server-side services
 * 
 * This file is automatically executed when the Next.js server starts.
 * It's the recommended way to run initialization code in Next.js 13.2+
 * 
 * @see https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation
 */

import type { Worker } from 'bullmq';

export async function register() {
  // Only run on server-side, not during build
  // Skip if we're in build phase to prevent any blocking operations
  if (process.env.NEXT_PHASE === 'phase-production-build') {
    return;
  }
  
  // Only run on server-side runtime
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    try {
      const { startImageGenerationWorker, startStoryGenerationWorker, startWordTimingWorker } = await import('./lib/queues/workers');
      const { startLifecycle, registerShutdownHandler } = await import('./lib/queues/lifecycle');

      console.log('🚀 Initializing BullMQ workers on server startup...');

      // Start lifecycle manager (sets up signal handlers for graceful shutdown)
      startLifecycle();

      // Start workers with error handling
      let imageWorker: Worker | undefined;
      let storyWorker: Worker | undefined;
      let wordTimingWorker: Worker | undefined;

      try {
        imageWorker = startImageGenerationWorker();
      } catch (error: unknown) {
        console.error('❌ Failed to start image generation worker:', error);
        // Continue - one worker failure shouldn't stop the app
      }

      try {
        storyWorker = startStoryGenerationWorker();
      } catch (error: unknown) {
        console.error('❌ Failed to start story generation worker:', error);
        // Continue - one worker failure shouldn't stop the app
      }

      try {
        wordTimingWorker = startWordTimingWorker();
      } catch (error: unknown) {
        console.error('❌ Failed to start word timing worker:', error);
        // Continue - one worker failure shouldn't stop the app
      }

      // Register shutdown handlers (only if workers were created)
      if (imageWorker || storyWorker || wordTimingWorker) {
        registerShutdownHandler(async () => {
          console.log('🛑 Shutting down workers...');
          const closePromises: Promise<void>[] = [];
          
          if (imageWorker) {
            closePromises.push(imageWorker.close().catch((err: unknown) => {
              console.error('Error closing image worker:', err);
            }));
          }
          
          if (storyWorker) {
            closePromises.push(storyWorker.close().catch((err: unknown) => {
              console.error('Error closing story worker:', err);
            }));
          }
          
          if (wordTimingWorker) {
            closePromises.push(wordTimingWorker.close().catch((err: unknown) => {
              console.error('Error closing word timing worker:', err);
            }));
          }
          
          await Promise.allSettled(closePromises);
          console.log('✅ Workers shut down gracefully');
        });

        console.log('✅ BullMQ workers initialized and ready');
      } else {
        console.warn('⚠️ No workers were started. Check Redis connection and configuration.');
      }
    } catch (error: unknown) {
      // Log error but don't crash the app
      // Workers are optional - app can still function without them (jobs will queue but not process)
      console.error('❌ Failed to initialize BullMQ workers:', error);
      console.warn('⚠️ App will continue without workers. Jobs will queue but not process until workers are started.');
    }
  }
}
