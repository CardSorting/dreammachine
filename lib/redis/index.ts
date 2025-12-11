/**
 * Redis Module - Modern Architecture
 * 
 * This module has been refactored to provide clear separation between
 * client-safe and server-only code. Backward compatibility has been removed.
 * 
 * ⚠️ IMPORTANT: This index no longer exports functionality directly.
 * 
 * **For server-side code:**
 * ```typescript
 * import { getRedisConnection, getImageCacheService } from '@/lib/redis/server';
 * ```
 * 
 * **For client-side code (types/interfaces only):**
 * ```typescript
 * import type { ICacheService } from '@/lib/redis/client';
 * ```
 * 
 * **For shared code (with dynamic imports):**
 * ```typescript
 * import type { ICacheService } from '@/lib/redis/client';
 * 
 * // In your code:
 * const { getImageCacheService } = await import('@/lib/redis/server');
 * const cache: ICacheService = getImageCacheService();
 * ```
 * 
 * @module lib/redis
 */

// No exports - use lib/redis/server or lib/redis/client instead
// This ensures clear separation and prevents accidental client bundling
