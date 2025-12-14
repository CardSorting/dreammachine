# Redis Command Optimization Analysis

## Current Usage
- **Total Commands**: 333K / 500K per month (66% of quota)
- **Writes**: 155,328
- **Reads**: 177,632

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

## Monitoring Recommendations

1. Monitor Redis command usage after deployment
2. Verify Lua scripts are being cached (check for NOSCRIPT errors in logs)
3. Monitor health check frequency (should be every 5 minutes)
4. Track rate limiter performance (should see fewer commands per operation)
