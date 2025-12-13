# Dockerfile Analysis and Optimization

## Investigation Summary

### Native Dependencies Found

1. **`canvas`** (devDependencies)
   - Status: In devDependencies, likely only used for testing
   - Code Usage: Application uses browser Canvas API (`HTMLCanvasElement`, `CanvasRenderingContext2D`)
   - Not the node-canvas package - uses `document.createElement('canvas')` which is browser API
   - Required libraries: Cairo, Pango, Pixman, JPEG, GIF, SVG, Fontconfig, Freetype

2. **`node-webcodecs`** (devDependencies)
   - Status: In devDependencies, likely only used for testing
   - Code Usage: Application uses browser WebCodecs API (`VideoEncoder`, `AudioEncoder`)
   - Not the node-webcodecs package - uses native browser APIs
   - Required libraries: FFmpeg, pkg-config

### Key Findings

1. **These packages are likely test-only**: The application code uses browser APIs, not Node.js native modules
2. **Next.js build needs devDependencies**: TypeScript, Tailwind, PostCSS are in devDependencies and required for build
3. **npm ci installs devDependencies by default**: So these native modules will try to compile

### Current Dockerfile Strategy

The Dockerfile installs all build dependencies to support compilation of these native modules, even though they may not be needed in production.

### Optimization Options

#### Option 1: Current Approach (Recommended)
- Install all build dependencies
- Let npm ci install everything
- Compile native modules during build
- Include runtime libraries in final image (just in case)

**Pros:**
- Works reliably
- Handles all edge cases
- No risk of missing dependencies

**Cons:**
- Larger image size
- Longer build time

#### Option 2: Skip Native Module DevDependencies
- Modify package.json temporarily to exclude canvas/node-webcodecs
- Install other devDependencies manually
- Restore package.json

**Pros:**
- Smaller image
- Faster builds

**Cons:**
- More complex Dockerfile
- Risk of breaking if dependencies change
- May break if these packages are actually needed

#### Option 3: Use Debian Base Image
- Switch from Alpine to Debian
- Better package availability
- Easier dependency management

**Pros:**
- More packages available
- Better compatibility

**Cons:**
- Larger base image
- Slower builds

### Recommended Approach

**Use Option 1 (Current Approach)** because:
1. It's the most reliable
2. The image size increase is acceptable for Cloud Run
3. Build time is acceptable (happens once per deployment)
4. No risk of runtime errors from missing dependencies

### Current Dockerfile Status

✅ All required build dependencies installed:
- Python, make, g++, git (build tools)
- pkgconfig (for finding libraries)
- FFmpeg dev libraries (for node-webcodecs)
- Cairo/Pango/Pixman dev libraries (for canvas)
- Fontconfig, Freetype (for text rendering)
- Image format libraries (JPEG, PNG, GIF, SVG)

✅ Runtime libraries included in final image (defensive approach)

### Next Steps

1. Test the current Dockerfile with all dependencies
2. If build succeeds, we're done
3. If build still fails, check specific error and add missing dependency
4. Consider moving canvas/node-webcodecs to optionalDependencies if they're truly test-only

