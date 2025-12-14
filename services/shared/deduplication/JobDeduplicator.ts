/**
 * Job Deduplicator
 * Prevents duplicate image generation jobs for the same content
 * Uses Redis to track in-flight jobs across distributed workers
 * 
 * Performance optimization: Avoids regenerating images that are already
 * being processed or have been recently generated.
 * 
 * @module services/shared/deduplication/JobDeduplicator
 */

import { loggers } from '../logging';

const logger = loggers.queue;

/**
 * Deduplication key prefix
 */
const DEDUP_PREFIX = 'dedup:image';
const DEDUP_TTL = 300; // 5 minutes - jobs should complete within this time

/**
 * Job deduplication result
 */
export interface DeduplicationResult {
  /** Whether this is a new job (not a duplicate) */
  isNew: boolean;
  /** If duplicate, the existing job ID */
  existingJobId?: string;
  /** Deduplication key used */
  deduplicationKey: string;
}

/**
 * Generate deduplication key for an image generation request
 * Based on: storyId + pageIndex + promptHash + format
 */
export function generateDeduplicationKey(
  storyId: string,
  pageIndex: number,
  imagePrompt: string,
  format: string
): string {
  // Simple hash for prompt - just need uniqueness, not cryptographic security
  let hash = 0;
  for (let i = 0; i < imagePrompt.length; i++) {
    const char = imagePrompt.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  const promptHash = Math.abs(hash).toString(16);
  
  return `${DEDUP_PREFIX}:${storyId}:${pageIndex}:${format}:${promptHash}`;
}

/**
 * Job Deduplicator
 * Tracks in-flight jobs to prevent duplicates
 */
export class JobDeduplicator {
  /**
   * Check if a job should be processed or is a duplicate
   * If new, registers the job for deduplication
   * 
   * @param storyId - Story ID
   * @param pageIndex - Page index
   * @param imagePrompt - Image prompt
   * @param format - Image format
   * @param jobId - New job ID to register if not duplicate
   * @returns Deduplication result
   */
  async checkAndRegister(
    storyId: string,
    pageIndex: number,
    imagePrompt: string,
    format: string,
    jobId: string
  ): Promise<DeduplicationResult> {
    if (typeof window !== 'undefined') {
      // Client-side - no deduplication
      return { isNew: true, deduplicationKey: '' };
    }

    const deduplicationKey = generateDeduplicationKey(storyId, pageIndex, imagePrompt, format);

    try {
      const { getRedisConnection } = await import('../../../lib/redis/connection');
      const redis = getRedisConnection();
      
      // Use SETNX (SET if Not eXists) for atomic check-and-set
      const result = await redis.set(deduplicationKey, jobId, 'EX', DEDUP_TTL, 'NX');
      
      if (result === 'OK') {
        // New job - we registered it
        logger.debug('Job registered for deduplication', { 
          storyId, 
          pageIndex, 
          jobId,
          deduplicationKey,
        });
        
        return {
          isNew: true,
          deduplicationKey,
        };
      } else {
        // Duplicate - get existing job ID
        const existingJobId = await redis.get(deduplicationKey);
        
        logger.info('Duplicate job detected, skipping', {
          storyId,
          pageIndex,
          newJobId: jobId,
          existingJobId,
          deduplicationKey,
        });
        
        return {
          isNew: false,
          existingJobId: existingJobId || undefined,
          deduplicationKey,
        };
      }
    } catch (error) {
      // On error, allow the job to proceed (fail open)
      logger.warn('Deduplication check failed, allowing job', {
        storyId,
        pageIndex,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      
      return {
        isNew: true,
        deduplicationKey,
      };
    }
  }

  /**
   * Clear deduplication entry when job completes
   * Allows future jobs for the same content
   * 
   * @param deduplicationKey - Key to clear
   */
  async clear(deduplicationKey: string): Promise<void> {
    if (typeof window !== 'undefined' || !deduplicationKey) {
      return;
    }

    try {
      const { getRedisConnection } = await import('../../../lib/redis/connection');
      const redis = getRedisConnection();
      await redis.del(deduplicationKey);
    } catch (error) {
      // Silent failure - cleanup is optional
    }
  }

  /**
   * Extend deduplication TTL for long-running jobs
   * Call periodically for jobs that take longer than DEDUP_TTL
   * 
   * @param deduplicationKey - Key to extend
   * @param additionalSeconds - Additional TTL in seconds
   */
  async extendTTL(deduplicationKey: string, additionalSeconds: number = 300): Promise<void> {
    if (typeof window !== 'undefined' || !deduplicationKey) {
      return;
    }

    try {
      const { getRedisConnection } = await import('../../../lib/redis/connection');
      const redis = getRedisConnection();
      await redis.expire(deduplicationKey, additionalSeconds);
    } catch (error) {
      // Silent failure
    }
  }
}

// Singleton instance
let deduplicatorInstance: JobDeduplicator | null = null;

/**
 * Get the shared job deduplicator instance
 */
export function getJobDeduplicator(): JobDeduplicator {
  if (!deduplicatorInstance) {
    deduplicatorInstance = new JobDeduplicator();
  }
  return deduplicatorInstance;
}
