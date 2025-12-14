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
import type { Redis } from 'ioredis';

const logger = loggers.queue;

/**
 * Deduplication key prefix
 */
const DEDUP_PREFIX = 'dedup:image';
const DEDUP_TTL = 300; // 5 minutes - jobs should complete within this time

/**
 * Lua script for atomic check-and-set with return value
 * Returns the existing value if key exists, or sets new value and returns "OK" if key doesn't exist
 * This combines SET NX EX and GET into a single atomic operation
 */
const CHECK_AND_SET_SCRIPT = `
  local exists = redis.call('EXISTS', KEYS[1])
  if exists == 1 then
    return redis.call('GET', KEYS[1])
  else
    redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2], 'NX')
    return 'OK'
  end
`;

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
 * Optimized to reduce Redis commands using Lua scripts
 */
export class JobDeduplicator {
  private checkAndSetScript?: string;

  /**
   * Load Lua script for check-and-set
   * Caches the script SHA for better performance
   */
  private async loadCheckAndSetScript(redis: Redis): Promise<string> {
    if (!this.checkAndSetScript) {
      // Load script and cache SHA
      const scriptSha = await redis.script('LOAD', CHECK_AND_SET_SCRIPT);
      this.checkAndSetScript = scriptSha as string;
    }
    return this.checkAndSetScript;
  }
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
      
      // Use Lua script to atomically check-and-set in a single command
      // This reduces from 2 commands (SET NX EX + GET) to 1 command for duplicates
      try {
        const scriptSha = await this.loadCheckAndSetScript(redis);
        const result = await redis.evalsha(scriptSha, 1, deduplicationKey, jobId, DEDUP_TTL) as string;
        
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
          // Duplicate - result contains existing job ID
          const existingJobId = result;
          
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
        // If script not loaded (e.g., Redis restart), fall back to original method
        if (error instanceof Error && error.message.includes('NOSCRIPT')) {
          this.checkAndSetScript = undefined; // Reset cache
          const scriptSha = await this.loadCheckAndSetScript(redis);
          const result = await redis.evalsha(scriptSha, 1, deduplicationKey, jobId, DEDUP_TTL) as string;
          
          if (result === 'OK') {
            return { isNew: true, deduplicationKey };
          } else {
            return {
              isNew: false,
              existingJobId: result || undefined,
              deduplicationKey,
            };
          }
        }
        
        // Fallback to original method if Lua script fails
        const setResult = await redis.set(deduplicationKey, jobId, 'EX', DEDUP_TTL, 'NX');
        
        if (setResult === 'OK') {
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
