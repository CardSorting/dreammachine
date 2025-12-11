// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Queue service server wrapper can only be used on the server');
}

/**
 * Server-only queue service wrapper
 * This file should only be imported on the server side
 * Use dynamic imports in client-safe code
 */

export {
  enqueueImageGeneration,
  getImageGenerationJobStatus,
  cancelImageGenerationJob,
} from './queueService';
