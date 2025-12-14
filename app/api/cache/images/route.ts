/**
 * Cache Images API Routes
 * Handles image cache operations (GET, POST, DELETE)
 * 
 * @module app/api/cache/images
 */

import { NextRequest, NextResponse } from 'next/server';
import { getServerUser } from '@/lib/supabase/auth/server';
import { getImageCacheService } from '@/lib/redis/server';
import { getCachedResource, writeResource } from '@/utils/resourceCache';
import { CacheKeyGenerator } from '@/services/imageBufferService/CacheKeyGenerator';
import type { ImageFormat } from '@/services/imageBufferService/types';

export const maxDuration = 30;

/**
 * GET /api/cache/images
 * 
 * Get cached image URL
 * Query params: storyId, pageIndex, format, promptHash, cacheKey
 */
export async function GET(request: NextRequest) {
  try {
    // Require authentication
    const { user, error: authError } = await getServerUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const storyId = searchParams.get('storyId');
    const pageIndex = searchParams.get('pageIndex');
    const format = searchParams.get('format') as ImageFormat | null;
    const promptHash = searchParams.get('promptHash');
    const cacheKey = searchParams.get('cacheKey');

    if (!cacheKey) {
      return NextResponse.json(
        { error: 'cacheKey is required' },
        { status: 400 }
      );
    }

    let cachedData: string | null = null;

    // Check Redis cache first (if all required params are provided)
    if (storyId && pageIndex !== null && format && promptHash) {
      try {
        const redisCache = getImageCacheService();
        cachedData = await redisCache.get(
          storyId,
          parseInt(pageIndex, 10),
          format,
          promptHash
        );
        
        // If found in Redis, also write to resource cache for faster subsequent access
        if (cachedData) {
          writeResource(cacheKey, cachedData);
        }
      } catch (error) {
        // Fail gracefully - Redis caching is optional
        console.warn('Redis cache get failed:', error);
      }
    }
    
    // If not in Redis, check resource cache
    if (!cachedData) {
      cachedData = getCachedResource<string>(cacheKey) ?? null;
    }

    if (!cachedData) {
      return NextResponse.json(
        { error: 'Image not found in cache' },
        { status: 404 }
      );
    }

    return NextResponse.json({ imageUrl: cachedData });
  } catch (error) {
    console.error('Error fetching cached image:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch cached image',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/cache/images
 * 
 * Set cached image URL
 * Body: { cacheKey, imageUrl, storyId?, pageIndex?, format?, promptHash? }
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
    const { cacheKey, imageUrl, storyId, pageIndex, format, promptHash } = body;

    if (!cacheKey || !imageUrl) {
      return NextResponse.json(
        { error: 'cacheKey and imageUrl are required' },
        { status: 400 }
      );
    }

    // Write to resource cache (always available)
    writeResource(cacheKey, imageUrl);
    
    // Also write to Redis cache if available (server-side)
    if (storyId !== undefined && pageIndex !== undefined && format && promptHash) {
      try {
        const redisCache = getImageCacheService();
        await redisCache.set(
          storyId,
          parseInt(pageIndex, 10),
          format,
          promptHash,
          imageUrl
        );
      } catch (error) {
        // Fail gracefully - Redis caching is optional
        console.warn('Redis cache set failed:', error);
      }
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error setting cached image:', error);
    return NextResponse.json(
      {
        error: 'Failed to set cached image',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/cache/images
 * 
 * Invalidate cached image
 * Query params: storyId, pageIndex? (if pageIndex is provided, only invalidates that page)
 */
export async function DELETE(request: NextRequest) {
  try {
    // Require authentication
    const { user, error: authError } = await getServerUser();
    
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const storyId = searchParams.get('storyId');
    const pageIndex = searchParams.get('pageIndex');

    if (!storyId) {
      return NextResponse.json(
        { error: 'storyId is required' },
        { status: 400 }
      );
    }

    try {
      const redisCache = getImageCacheService();
      await redisCache.invalidate(
        storyId,
        pageIndex ? parseInt(pageIndex, 10) : undefined
      );
    } catch (error) {
      // Fail gracefully - Redis caching is optional
      console.warn('Redis cache invalidate failed:', error);
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error('Error invalidating cached image:', error);
    return NextResponse.json(
      {
        error: 'Failed to invalidate cached image',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
