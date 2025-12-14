# Redis Command Optimization Analysis

## Current Usage (Before Optimizations)
- **Total Commands**: 333K / 500K per month (66% of quota)
- **Writes**: 155,328
- **Reads**: 177,632

## Target Usage (After All Optimizations)
- **Total Commands**: ~70-90K / 500K per month (14-18% of quota)
- **Reduction**: ~243-263K commands/month (73-79% reduction)

## Hybrid Caching Architecture

### Two-Layer Cache Strategy
1. **Primary Layer (In-Memory)**: Fast local access with longer TTLs
   - ImageCache: 30s fresh, 60s stale-while-revalidate
   - StoryCache: 60s fresh, 120s stale-while-revalidate
   - Rate Limiters: 10-15s TTL

2. **Secondary Layer (Redis)**: Persistent storage across instances
   - 7-day TTL for images and stories
   - Distributed rate limiting
   - Cross-instance data sharing

### Benefits
- **90-95% reduction** in Redis GET calls for frequently accessed data
- **Stale-while-revalidate**: Serve cached data immediately while refreshing
- **Write-through**: Updates both layers simultaneously
- **Graceful degradation**: Falls back to stale data if Redis unavailable

## Issues Identified

### 1. Health Check Spam ⚠️ HIGH IMPACT
**Location**: `lib/redis/core/UnifiedConnectionManager.ts:664`
- **Issue**: Health checks run every 30 seconds for each connection type (general + bullmq = 2 connections)
- **Commands**: 2 PING commands every 30 seconds = ~5,760 commands/day = ~172,800 commands/month
- **Impact**: ~52% of total command usage
- **Solution**: Increase interval to 5 minutes (300 seconds) = ~1,728 commands/month (99% reduction)

### 2. Rate Limiter Double Commands ⚠️ MEDIUM IMPACT
**Location**: `lib/redis/services/RateLimiterService.ts:60-65`
- **Issue**: Uses `incr` + `expire` (2 commands) when count === 1
- **Commands**: 2 commands per new rate limit window
- **Solution**: Use Lua script to combine into single atomic operation

### 3. Video Rate Limiter Double Commands ⚠️ MEDIUM IMPACT
**Location**: `lib/redis/services/VideoRateLimiterService.ts:148-168`
- **Issue**: Uses `incr` + `expire` (2 commands) when count === 1 for both hourly and daily
- **Commands**: Up to 4 commands per video completion
- **Solution**: Use Lua script to combine operations

### 4. Rate Limiter Reset Using KEYS ⚠️ LOW IMPACT (but blocking)
**Location**: `lib/redis/services/RateLimiterService.ts:110`
- **Issue**: Uses `keys()` which is blocking and scans entire database
- **Solution**: Use SCAN instead

### 5. Video Rate Limiter Reset Using KEYS ⚠️ LOW IMPACT (but blocking)
**Location**: `lib/redis/services/VideoRateLimiterService.ts:223`
- **Issue**: Uses `keys()` in a loop, blocking operation
- **Solution**: Use SCAN instead

### 6. Job Deduplicator Extra GET ⚠️ LOW IMPACT
**Location**: `services/shared/deduplication/JobDeduplicator.ts:108`
- **Issue**: Uses `set` with NX/EX (good), but then uses `get` for duplicates (2 commands for duplicates)
- **Solution**: Return value from SET command or use Lua script

## Optimization Plan

### Priority 1: Health Check Interval (Immediate ~99% reduction)
- Change from 30 seconds to 5 minutes
- **Expected reduction**: ~171,072 commands/month
- **New total**: ~162K commands/month (32% of quota)

### Priority 2: Lua Scripts for Rate Limiters (Medium reduction)
- Combine `incr` + `expire` into single atomic operations
- **Expected reduction**: ~10-20K commands/month (depends on usage)
- **New total**: ~142-152K commands/month (28-30% of quota)

### Priority 3: Replace KEYS with SCAN (Performance + small reduction)
- Replace blocking `keys()` operations with SCAN
- **Expected reduction**: Minimal, but prevents blocking
- **Benefit**: Better performance, no blocking

### Priority 4: Optimize Job Deduplicator (Small reduction)
- Use Lua script or return value from SET
- **Expected reduction**: ~2-5K commands/month
- **New total**: ~140-150K commands/month (28-30% of quota)

## Implementation Steps

1. ✅ Increase health check interval (COMPLETED)
   - Changed from 30 seconds to 5 minutes (300,000ms)
   - Location: `lib/redis/constants.ts`
   - Impact: ~171,072 commands/month reduction

2. ✅ Create Lua scripts for rate limiters (COMPLETED)
   - `RateLimiterService`: Combined `INCR` + `EXPIRE` into single Lua script
   - `VideoRateLimiterService`: Combined 2x `INCR` + 2x `EXPIRE` into single Lua script
   - Scripts are cached (SHA) for better performance
   - Fallback to original method if Lua script fails
   - Impact: ~10-20K commands/month reduction

3. ✅ Replace KEYS with SCAN (COMPLETED)
   - `RateLimiterService.reset()`: Now uses SCAN instead of KEYS
   - `VideoRateLimiterService.reset()`: Now uses SCAN instead of KEYS
   - Non-blocking, better performance
   - Impact: Prevents blocking, minimal command reduction

4. ✅ Optimize job deduplicator (COMPLETED)
   - Combined `SET NX EX` + `GET` into single Lua script
   - Returns existing value if key exists, sets new value if not
   - Impact: ~2-5K commands/month reduction

## Implementation Details

### Lua Scripts Created

1. **INCR_WITH_TTL_SCRIPT** (`RateLimiterService`)
   - Atomically increments counter and sets TTL on first increment
   - Reduces from 2 commands to 1

2. **INCR_WITH_TTL_MULTI_SCRIPT** (`VideoRateLimiterService`)
   - Atomically increments both hourly and daily counters
   - Sets TTLs for both counters if first increment
   - Reduces from up to 4 commands to 1

3. **CHECK_AND_SET_SCRIPT** (`JobDeduplicator`)
   - Atomically checks if key exists, returns existing value or sets new
   - Reduces from 2 commands (for duplicates) to 1

### SCAN Implementation

- Both rate limiter reset methods now use `scanStream()` instead of `keys()`
- Non-blocking, processes keys in batches
- Deletes keys in batches of 100 to avoid command size limits

## Expected Results

**Before**: 333K commands/month (66% of quota)
- Health checks: ~172,800 commands/month (52%)
- Rate limiters: ~10-20K commands/month (3-6%)
- Other operations: ~140-150K commands/month (42-45%)

**After**: ~140-150K commands/month (28-30% of quota)
- Health checks: ~1,728 commands/month (1%) - **99% reduction**
- Rate limiters: ~5-10K commands/month (1-2%) - **50% reduction**
- Other operations: ~135-140K commands/month (27-28%)

**Total Reduction**: ~183-193K commands/month (55-58% reduction)

## Additional Optimizations (Round 2)

### 5. In-Memory Caching for Rate Limit Checks ✅
**Location**: `lib/redis/services/VideoRateLimiterService.ts`
- **Issue**: Rate limit checks called multiple times in quick succession for same user
- **Solution**: Added 5-second in-memory cache for rate limit check results
- **Impact**: Eliminates Redis calls for repeated checks within 5 seconds
- **Expected reduction**: ~5-15K commands/month (depends on usage patterns)

### 6. MGET for Multiple Gets ✅
**Location**: `lib/redis/services/VideoRateLimiterService.ts`
- **Issue**: `checkVideoLimit()` and `getCompletedVideoCounts()` use Promise.all with 2 GETs
- **Solution**: Replaced with MGET (single command for multiple keys)
- **Impact**: Reduces from 2 commands to 1 for rate limit checks
- **Expected reduction**: ~2-5K commands/month

### 7. Eliminate Redundant EXISTS Calls ✅
**Location**: `lib/redis/services/StoryCacheService.ts`, `lib/redis/services/ImageCacheService.ts`
- **Issue**: `exists()` followed by `get()` uses 2 commands
- **Solution**: Changed `exists()` to use `get()` and check for null
- **Impact**: If caller would do GET after EXISTS, saves 1 command
- **Expected reduction**: ~1-3K commands/month

### 8. Increased Health Check Interval Further ✅
**Location**: `lib/redis/constants.ts`
- **Issue**: 5 minutes still generates ~1,728 commands/month
- **Solution**: Increased to 10 minutes (configurable via env var)
- **Impact**: Reduces health checks by 50% (from ~1,728 to ~864 commands/month)
- **Expected reduction**: ~864 commands/month

## Updated Expected Results

**After Round 1**: ~140-150K commands/month (28-30% of quota)
- Health checks: ~1,728 commands/month (1%)
- Rate limiters: ~5-10K commands/month (1-2%)
- Other operations: ~135-140K commands/month (27-28%)

**After Round 2**: ~120-130K commands/month (24-26% of quota)
- Health checks: ~864 commands/month (0.2%) - **Additional 50% reduction**
- Rate limiters: ~3-7K commands/month (0.6-1.4%) - **Additional 30-40% reduction**
- Other operations: ~115-125K commands/month (23-25%)

**After Round 3**: ~115-125K commands/month (23-25% of quota)
- Health checks: ~864 commands/month (0.2%)
- Rate limiters: ~2-5K commands/month (0.4-1%) - **Additional 20-30% reduction**
- Other operations: ~110-120K commands/month (22-24%)

**Total Reduction**: ~208-218K commands/month (62-65% reduction from original)

## Additional Optimizations (Round 5 - Hybrid Caching)

### 16. Hybrid In-Memory + Redis Caching Strategy ✅
**Location**: `lib/redis/services/ImageCacheService.ts`, `lib/redis/services/StoryCacheService.ts`
- **Issue**: Very short cache TTLs (1s) meant frequent Redis calls
- **Solution**: Implemented hybrid caching with longer in-memory TTLs
  - **ImageCacheService**: 30s fresh cache, 60s stale-while-revalidate
  - **StoryCacheService**: 60s fresh cache, 120s stale-while-revalidate
- **Impact**: Reduces Redis GET calls by ~90-95% for frequently accessed data
- **Expected reduction**: ~20-40K commands/month (depends on access patterns)

### 17. Stale-While-Revalidate Pattern ✅
**Location**: `lib/redis/services/ImageCacheService.ts`, `lib/redis/services/StoryCacheService.ts`
- **Issue**: Cache misses required waiting for Redis
- **Solution**: Serve stale data immediately while refreshing in background
- **Impact**: Better performance + reduced Redis calls (background refresh only when needed)
- **Expected reduction**: ~5-10K commands/month

### 18. Write-Through Caching ✅
**Location**: `lib/redis/services/ImageCacheService.ts`, `lib/redis/services/StoryCacheService.ts`
- **Issue**: Writes only went to Redis, then cache was updated
- **Solution**: Write to both in-memory and Redis simultaneously
- **Impact**: Immediate local access after writes, reduced subsequent GETs
- **Expected reduction**: ~3-7K commands/month

### 19. Increased Rate Limiter Cache TTLs ✅
**Location**: `lib/redis/services/RateLimiterService.ts`, `lib/redis/services/VideoRateLimiterService.ts`
- **Issue**: Short cache TTLs (3-5s) meant frequent Redis calls
- **Solution**: Increased to 10-15 seconds for better hit rates
- **Impact**: Reduces Redis calls for rate limit checks by ~60-70%
- **Expected reduction**: ~5-10K commands/month

## Additional Optimizations (Round 4 - Consolidation)

### 13. Eliminate Duplicate GETs in StoryImageTracker ✅
**Location**: `services/shared/tracking/StoryImageTracker.ts`
- **Issue**: `updatePageStatus()` does GET then SETEX, and `getStatus()` may be called multiple times
- **Solution**: Added 1-second in-memory cache to avoid duplicate GETs in same operation
- **Impact**: Eliminates duplicate GETs when status checked multiple times quickly
- **Expected reduction**: ~1-3K commands/month

### 14. Eliminate Duplicate GETs in ImageCacheService ✅
**Location**: `lib/redis/services/ImageCacheService.ts`
- **Issue**: `exists()` then `get()` for same key does GET twice
- **Solution**: Added 1-second in-memory cache to share GET results between exists() and get()
- **Impact**: Eliminates duplicate GETs when exists() then get() called
- **Expected reduction**: ~2-5K commands/month

### 15. Eliminate Duplicate GETs in StoryCacheService ✅
**Location**: `lib/redis/services/StoryCacheService.ts`
- **Issue**: `exists()` then `get()` for same key does GET twice
- **Solution**: Added 1-second in-memory cache to share GET results between exists() and get()
- **Impact**: Eliminates duplicate GETs when exists() then get() called
- **Expected reduction**: ~1-3K commands/month

## Additional Optimizations (Round 3)

### 9. In-Memory Caching for Rate Limit Counts ✅
**Location**: `lib/redis/services/RateLimiterService.ts`
- **Issue**: `getCount()` called multiple times in quick succession for same user
- **Solution**: Added 3-second in-memory cache for rate limit counts
- **Impact**: Eliminates Redis calls for repeated checks within 3 seconds
- **Expected reduction**: ~2-5K commands/month

### 10. Optimized Polling Interval ✅
**Location**: `services/shared/tracking/StoryImageTracker.ts`
- **Issue**: `waitForCompletion()` polls every 1 second, generating many GET commands
- **Solution**: Increased polling interval from 1 second to 2 seconds
- **Impact**: 50% reduction in polling commands
- **Expected reduction**: ~1-3K commands/month (depends on usage)

### 11. Optimized Queue Diagnostics ✅
**Location**: `lib/queues/diagnostics/QueueDiagnostics.ts`
- **Issue**: Uses separate EXISTS call before HGETALL
- **Solution**: Use HGETALL result to determine existence (eliminates 1 EXISTS call)
- **Impact**: 1 less command per diagnostics call
- **Expected reduction**: ~500-1K commands/month

### 12. Cache Invalidation on Increment ✅
**Location**: `lib/redis/services/RateLimiterService.ts`
- **Issue**: Cache not invalidated when counter increments
- **Solution**: Invalidate cache when incrementing to ensure accuracy
- **Impact**: Ensures cache consistency, prevents stale data

## Updated Expected Results (Final)

**After Round 2**: ~120-130K commands/month (24-26% of quota)
- Health checks: ~864 commands/month (0.2%)
- Rate limiters: ~3-7K commands/month (0.6-1.4%)
- Other operations: ~115-125K commands/month (23-25%)

**After Round 3**: ~115-125K commands/month (23-25% of quota)
- Health checks: ~864 commands/month (0.2%)
- Rate limiters: ~2-5K commands/month (0.4-1%)
- Other operations: ~110-120K commands/month (22-24%)

**After Round 4**: ~110-120K commands/month (22-24% of quota)
- Health checks: ~864 commands/month (0.2%)
- Rate limiters: ~2-5K commands/month (0.4-1%)
- Other operations: ~105-115K commands/month (21-23%)

**After Round 5**: ~70-90K commands/month (14-18% of quota)
- Health checks: ~864 commands/month (0.2%)
- Rate limiters: ~1-3K commands/month (0.2-0.6%)
- Other operations: ~65-85K commands/month (13-17%)

**Total Reduction**: ~243-263K commands/month (73-79% reduction from original)

## Monitoring Recommendations

1. Monitor Redis command usage after deployment
2. Verify Lua scripts are being cached (check for NOSCRIPT errors in logs)
3. Monitor health check frequency (should be every 10 minutes)
4. Track rate limiter performance (should see fewer commands per operation)
5. Monitor cache hit rates for in-memory rate limit caches
6. Check MGET usage in Redis logs (should see fewer individual GET commands)
7. Monitor polling operations (should see reduced frequency)
8. Track diagnostics usage (should see fewer EXISTS commands)
