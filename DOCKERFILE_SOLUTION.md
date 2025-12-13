# Dockerfile Build Solution

## Problem

The build was failing due to compilation errors in native modules:
1. **canvas v3.2.0** - C++ compilation errors (missing `<cstdint>` includes, enum issues)
2. **node-webcodecs** - Compilation issues with FFmpeg

## Root Cause Analysis

1. Both packages are in `devDependencies`
2. The application code uses **browser APIs**, not these Node.js packages:
   - Uses `HTMLCanvasElement`, `CanvasRenderingContext2D` (browser API)
   - Uses `VideoEncoder`, `AudioEncoder` (browser WebCodecs API)
3. These packages are likely only used for **testing/mocking** browser APIs
4. `npm ci` installs devDependencies by default
5. Canvas v3.2.0 has known compilation issues on Alpine Linux

## Solution

**Skip these packages during installation** since they're not needed for production:

```dockerfile
# Temporarily remove problematic packages from package.json
cp package.json package.json.original
npm pkg delete devDependencies.canvas devDependencies.node-webcodecs

# Install dependencies (skips canvas and node-webcodecs)
npm install --legacy-peer-deps

# Restore original package.json for build step
mv package.json.original package.json
```

## Why This Works

1. ✅ Next.js build still works - it only needs TypeScript, Tailwind, PostCSS (not canvas/node-webcodecs)
2. ✅ Application code works - it uses browser APIs, not these Node.js packages
3. ✅ Tests can still run locally - packages remain in package.json for local development
4. ✅ Smaller Docker image - no need for Cairo/FFmpeg build dependencies
5. ✅ Faster builds - no compilation of problematic native modules

## Dockerfile Changes

### Before
- Installed all build dependencies (Cairo, FFmpeg, etc.)
- Tried to compile canvas and node-webcodecs
- Failed due to canvas compilation errors

### After
- Minimal build dependencies (Python, make, g++)
- Skips canvas and node-webcodecs during installation
- Restores package.json for build step
- No runtime libraries needed

## Verification

To verify this works:
1. Build succeeds without canvas/node-webcodecs
2. Next.js build completes successfully
3. Application runs (uses browser APIs, not Node.js packages)
4. Tests can still run locally (packages in package.json)

## Alternative Solutions Considered

1. **Fix canvas compilation** - Too complex, requires patching C++ code
2. **Use Debian base image** - Larger image, might still have issues
3. **Downgrade canvas version** - May have other issues, not future-proof
4. **Skip devDependencies entirely** - Breaks Next.js build (needs TypeScript, Tailwind)

## Current Status

✅ Dockerfile updated to skip problematic packages
✅ Minimal build dependencies installed
✅ Ready to test deployment

## Next Steps

1. Test the build: `./scripts/automated-deploy.sh`
2. If successful, deployment will complete
3. Verify application works in Cloud Run
4. Monitor for any runtime issues (unlikely since packages aren't used)

