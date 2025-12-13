# Build Stall Fixes - Additional Optimizations

This document outlines the additional optimizations made to address build stalling issues on Fly.io.

## Problem

Builds were stalling during deployment, likely due to:
1. Memory constraints (OOM errors)
2. Blocking operations during build
3. Network calls or external service connections during build
4. Insufficient build machine resources

## Solutions Implemented

### 1. Increased Memory Limits

**Dockerfile:**
- Increased Node.js memory from 2GB to 3GB: `NODE_OPTIONS="--max-old-space-size=3072"`
- Updated package.json build script to match

**fly.toml:**
- Increased build machine memory from 4GB to 6GB
- Increased build machine CPUs from 2 to 4

### 2. Build-Time Environment Variables

Added environment variables to prevent blocking operations:
```dockerfile
ENV CI=true
ENV NEXT_PHASE=phase-production-build
ENV SKIP_ENV_VALIDATION=1
ENV NEXT_TELEMETRY_DISABLED=1
```

These ensure:
- Build tools know they're in CI environment
- Next.js knows it's in build phase
- No validation or telemetry calls that might block

### 3. Instrumentation Hook Protection

Updated `instrumentation.ts` to explicitly skip during build:
```typescript
if (process.env.NEXT_PHASE === 'phase-production-build') {
  return;
}
```

This prevents any Redis connections or worker initialization during build.

### 4. Next.js Build Optimizations

**next.config.ts:**
- Disabled CSS optimization during build: `optimizeCss: false`
- This prevents potential stalls from CSS processing

### 5. Improved npm Error Handling

Added retry logic for npm install:
```dockerfile
RUN --mount=type=cache,target=/root/.npm \
    npm ci --prefer-offline --no-audit --progress=false --loglevel=error || \
    (echo "npm ci failed, retrying..." && npm ci --prefer-offline --no-audit --progress=false --loglevel=error)
```

### 6. Build Cache Optimization

- Removed redundant npm cache mount in build stage (already cached in deps stage)
- Kept Next.js cache mount for build optimization

## Resource Allocation

### Build Machines (fly.toml)
- **Memory**: 6GB (increased from 4GB)
- **CPUs**: 4 (increased from 2)

### Node.js Build Process
- **Memory**: 3GB (increased from 2GB)
- **Garbage Collection**: Optimized with explicit memory limits

## Expected Improvements

1. **No OOM Errors**: 3GB memory limit prevents out-of-memory crashes
2. **Faster Builds**: More CPUs allow parallel processing
3. **No Blocking Operations**: Build-time environment variables prevent network calls
4. **Better Error Recovery**: Retry logic handles transient npm failures

## Monitoring

To check if builds are still stalling:

```bash
# Watch build logs in real-time
flyctl logs --app storybook-weaver

# Check build machine resources
flyctl status --app storybook-weaver

# View build history
flyctl releases --app storybook-weaver
```

## Troubleshooting

### If builds still stall:

1. **Check memory usage**: Look for OOM errors in logs
   ```bash
   flyctl logs --app storybook-weaver | grep -i "memory\|oom"
   ```

2. **Increase build machine memory further** (if needed):
   ```toml
   [build.machine]
     memory = "8gb"
     cpus = 4
   ```

3. **Check for blocking operations**: Look for network timeouts
   ```bash
   flyctl logs --app storybook-weaver | grep -i "timeout\|connection\|failed"
   ```

4. **Verify cache is working**: Check if cache mounts are being used
   - Look for cache-related messages in build logs
   - Subsequent builds should be faster if cache is working

### Build Timeout

If builds are timing out (not stalling), you may need to:
- Check for infinite loops in build process
- Verify no external API calls during build
- Ensure all dependencies are properly cached

## Additional Notes

- Build machines are ephemeral - they're created for each build and destroyed after
- Cache mounts persist between builds for faster subsequent builds
- The `NEXT_PHASE` environment variable ensures instrumentation doesn't run during build
- All blocking operations (Redis, workers) are deferred to runtime

## Next Steps

If builds continue to stall:
1. Review build logs for specific error messages
2. Consider breaking the build into smaller stages
3. Check for large files being included in build context
4. Verify .dockerignore is properly excluding unnecessary files

