import { getOrCreateWorker, closeWorker, getWorker } from './workerFactory';
import { QUEUE_NAMES } from './types';
// Story generation queue removed - videos are generated directly
import type { Worker } from 'bullmq';

/**
 * Story generation worker removed
 * Videos are now generated directly without queue processing
 */

