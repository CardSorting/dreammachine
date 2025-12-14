/**
 * Batch Cache Images API Route
 * Handles batch cache lookups for multiple images at once
 * 
 * @module app/api/cache/images/batch
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerUser } from '@/lib/supabase/auth/server';
import { getImageCacheService } from '@/lib/redis/server';
import { getCachedResource, writeResource } from '@/utils/resourceCache';
import { CacheKeyGenerator } from '@/services/imageBufferService/CacheKeyGenerator';
import type { ImageFormat } from '@/services/imageBufferService/types';
import type { CacheLookupRequest } from '@/lib/redis/interfaces/ICacheService';

export const maxDuration = 30;

/**
 * POST /api/cache/images/batch
 * 
 * Get multiple cached images at once
 * Body: { requests: Array<{ storyId, pageIndex, format, promptHash, cacheKey }> }
 */
export async function POST(request: NextRequest) {
  try {
    // Require authentication
    const { user, error: authError } = await getServerUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { requests } = body;

    if (!Array.isArray(requests) || requests.length === 0) {
      return NextResponse.json(
        { error: 'requests array is required and must not be empty' },
        { status: 400 }
      );
    }

    const results: Record<string, string> = {};

    // Prepare Redis lookup requests
    const redisRequests: CacheLookupRequest[] = [];
    const requestMap = new Map<string, { cacheKey: string; storyId: string; pageIndex: number; format: ImageFormat; promptHash: string }>();

    for (const req of requests) {
      const { cacheKey, storyId, pageIndex, format, promptHash } = req;
      
      if (!cacheKey) {
        continue;
      }

      // Check resource cache first (fastest)
      const resourceCacheData = getCachedResource<string>(cacheKey);
      if (resourceCacheData) {
        results[cacheKey] = resourceCacheData;
        continue;
      }

      // If all Redis params are provided, add to batch request
      if (storyId && pageIndex !== undefined && format && promptHash) {
        redisRequests.push({
          storyId,
          pageIndex: parseInt(pageIndex, 10),
          format,
          promptHash,
        });
        requestMap.set(cacheKey, {
          cacheKey,
          storyId,
          pageIndex: parseInt(pageIndex, 10),
          format,
          promptHash,
        });
      }
    }

    // Batch lookup in Redis if we have requests
    if (redisRequests.length > 0) {
      try {
        const redisCache = getImageCacheService();
        const redisResults = await redisCache.getMany(redisRequests);

        // Map Redis results back to cache keys
        for (const [cacheKey, req] of requestMap.entries()) {
          const redisKey = CacheKeyGenerator.generateRedisKey(
            req.storyId,
            req.pageIndex,
            '', // We don't have the prompt here, but Redis uses the promptHash
            req.format
          );
          
          // Find matching result (Redis returns a Map)
          for (const [key, value] of redisResults.entries()) {
            // Extract format and pageIndex from Redis key to match
            const keyParts = key.split(':');
            if (
              keyParts[1] === req.storyId &&
              keyParts[2] === req.pageIndex.toString() &&
              keyParts[3] === req.format &&
              keyParts[4] === req.promptHash
            ) {
              results[cacheKey] = value;
              // Also write to resource cache for faster subsequent access
              writeResource(cacheKey, value);
              break;
            }
          }
        }
      } catch (error) {
        // Fail gracefully - Redis caching is optional
        console.warn('Redis batch cache get failed:', error);
      }
    }

    return NextResponse.json({ results }, { status: 200 });
  } catch (error) {
    console.error('Error fetching batch cached images:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch batch cached images',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
