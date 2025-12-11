/**
 * Usage Tracker
 * Tracks Gemini API usage per authenticated user
 * Uses Redis for rate limiting and database for analytics
 * 
 * @server-only This file should NEVER be imported in client-side code
 */

// Server-only code - should only be used on the server
// Using runtime checks instead of 'server-only' to allow SSR imports
if (typeof window !== 'undefined') {
  throw new Error('Usage tracker can only be used on the server');
}

import { createClient } from '@/lib/supabase/server';
import { getRateLimiterService } from '@/lib/redis/services';
import type { TextStoryGenerationConfig, AudioStoryGenerationConfig } from '../interfaces';
import type { Json } from '@/lib/supabase/types';

export type CallType = 'text' | 'audio';

export interface UsageMetadata {
  textLength?: number;
  audioDuration?: number;
  contextProvided?: boolean;
  [key: string]: unknown;
}

/**
 * Track a Gemini API call
 * Records usage in the database for analytics (fire-and-forget, non-blocking)
 * Rate limiting is handled separately via Redis
 * 
 * @param callType - Type of API call ('text' or 'audio')
 * @param userId - Authenticated user ID
 * @param metadata - Optional metadata about the call
 */
export async function trackUsage(
  callType: CallType,
  userId: string,
  metadata?: UsageMetadata
): Promise<void> {
  // Fire-and-forget database insert for analytics
  // Don't await - analytics shouldn't block the main flow
  createClient()
    .then(async (supabase) => {
      const { error } = await supabase.from('gemini_usage').insert({
        user_id: userId,
        call_type: callType,
        metadata: (metadata ?? {}) as Json,
      });

      if (error) {
        console.error('Failed to track Gemini usage:', error);
      }
    })
    .catch((error) => {
      // Log error but don't throw - usage tracking should not break the main flow
      console.error('Error tracking Gemini usage:', error);
    });
}

/**
 * Get usage count for a user within a time window
 * Useful for rate limiting
 * 
 * @param userId - Authenticated user ID
 * @param windowMinutes - Time window in minutes (default: 60)
 * @returns Number of API calls in the time window
 */
export async function getUsageCount(
  userId: string,
  windowMinutes: number = 60
): Promise<number> {
  try {
    const supabase = await createClient();
    const windowStart = new Date();
    windowStart.setMinutes(windowStart.getMinutes() - windowMinutes);

    const { count, error } = await supabase
      .from('gemini_usage')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', windowStart.toISOString());

    if (error) {
      console.error('Failed to get usage count:', error);
      return 0;
    }

    return count ?? 0;
  } catch (error) {
    console.error('Error getting usage count:', error);
    return 0;
  }
}

/**
 * Check if user has exceeded rate limit
 * Uses Redis for fast, distributed rate limiting
 * 
 * @param userId - Authenticated user ID
 * @param maxCalls - Maximum number of calls allowed (default: 100)
 * @param windowMinutes - Time window in minutes (default: 60)
 * @param callType - Type of call ('text' or 'audio', default: 'text')
 * @returns True if rate limit exceeded, false otherwise
 */
export async function isRateLimitExceeded(
  userId: string,
  maxCalls: number = 100,
  windowMinutes: number = 60,
  callType: CallType = 'text'
): Promise<boolean> {
  const rateLimiter = getRateLimiterService();
  return await rateLimiter.checkLimit(userId, callType, maxCalls, windowMinutes);
}

/**
 * Extract metadata from generation config
 */
export function extractMetadata(
  config: TextStoryGenerationConfig | AudioStoryGenerationConfig
): UsageMetadata {
  const metadata: UsageMetadata = {
    contextProvided: !!config.context,
  };

  if ('text' in config) {
    metadata.textLength = config.text.length;
  }

  if ('audioBase64' in config) {
    // Estimate audio duration from base64 size (rough approximation)
    // This is just for analytics, not precise timing
    const base64Length = config.audioBase64.length;
    // Rough estimate: 1MB base64 ≈ 1 minute of audio
    metadata.audioDuration = Math.round((base64Length / (1024 * 1024)) * 60);
  }

  return metadata;
}
