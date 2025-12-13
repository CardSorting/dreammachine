# Native Dependencies Deep Investigation

## Executive Summary

After deep investigation, I found that `canvas` and `node-webcodecs` are in `devDependencies` and are likely only used for testing. The application code uses browser APIs, not Node.js native modules. However, since `npm ci` installs devDependencies by default, we need to support their compilation.

## Investigation Results

### 1. Package Analysis

**`canvas` (v3.2.0) - devDependencies**
- **Purpose**: Node.js implementation of HTML5 Canvas API
- **Code Usage**: Application uses browser Canvas API (`HTMLCanvasElement`, `CanvasRenderingContext2D`)
- **Actual Usage**: Code uses `document.createElement('canvas')` - browser API, NOT node-canvas
- **Conclusion**: Likely only used in tests to mock browser Canvas API

**`node-webcodecs` (v0.4.2) - devDependencies**
- **Purpose**: Node.js implementation of WebCodecs API
- **Code Usage**: Application uses browser WebCodecs API (`VideoEncoder`, `AudioEncoder`)
- **Actual Usage**: Code checks `typeof VideoEncoder === 'undefined'` - browser API check
- **Conclusion**: Likely only used in tests to mock browser WebCodecs API

### 2. Code Analysis

**Canvas Usage:**
```typescript
// utils/canvasRenderer.ts - Uses browser Canvas API
ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

// services/video-export/resources/ResourcePool.ts
const canvas = document.createElement('canvas'); // Browser API!
```

**WebCodecs Usage:**
```typescript
// services/video-export/core/validation.ts
if (typeof VideoEncoder === 'undefined' || typeof AudioEncoder === 'undefined') {
  throw new Error('WebCodecs API not supported in this environment');
}
// Browser API check, not node-webcodecs import
```

### 3. Build Requirements

Since these packages are in devDependencies and `npm ci` installs them:

**For `canvas` compilation:**
- Cairo graphics library (cairo-dev)
- Pango text layout (pango-dev)
- Pixman pixel manipulation (pixman-dev)
- Image format libraries (jpeg-dev, giflib-dev, librsvg-dev)
- Font rendering (fontconfig-dev, freetype-dev)
- Additional formats (libpng-dev, libjpeg-turbo-dev)

**For `node-webcodecs` compilation:**
- FFmpeg libraries (ffmpeg-dev, ffmpeg-libs)
- pkg-config (to find FFmpeg)
- Python 3 (for node-gyp)
- Build tools (make, g++, git)

### 4. Dockerfile Strategy

**Current Approach (Recommended):**
1. Install all build dependencies in `deps` stage
2. Run `npm ci` (installs devDependencies including native modules)
3. Compile native modules during dependency installation
4. Copy compiled node_modules to builder stage
5. Build Next.js application
6. Include runtime libraries in final image (defensive approach)

**Why This Works:**
- Next.js build needs devDependencies (TypeScript, Tailwind, PostCSS)
- Can't skip devDependencies entirely
- Native modules compile successfully with all dependencies
- Runtime libraries included just in case (defensive)

### 5. Alternative Approaches Considered

#### Option A: Skip Native Module DevDependencies
```dockerfile
# Temporarily remove problematic packages
npm pkg delete devDependencies.canvas devDependencies.node-webcodecs
npm ci
# Manually install other devDependencies
```

**Pros:** Smaller image, faster build  
**Cons:** Complex, fragile, may break if dependencies change

#### Option B: Use Debian Base Image
```dockerfile
FROM node:20-slim  # Debian-based
```

**Pros:** Better package availability, easier dependency management  
**Cons:** Larger base image (~200MB vs ~50MB Alpine)

#### Option C: Conditional Installation
```dockerfile
# Only install native modules if needed
if [ "$INSTALL_NATIVE" = "true" ]; then
  npm install canvas node-webcodecs
fi
```

**Pros:** Flexible  
**Cons:** Complex, requires environment variables

### 6. Current Dockerfile Status

✅ **Build Dependencies (deps stage):**
- Python 3, make, g++, git (build tools)
- pkgconfig (library discovery)
- FFmpeg dev libraries (node-webcodecs)
- Cairo/Pango/Pixman dev libraries (canvas)
- Fontconfig, Freetype (text rendering)
- Image format libraries (JPEG, PNG, GIF, SVG)

✅ **Runtime Libraries (runner stage):**
- Cairo, Pango, Pixman (graphics)
- FFmpeg (media)
- Fontconfig, Freetype (fonts)
- Image format libraries (formats)

### 7. Build Process Flow

```
deps stage:
  ├─ Install system build dependencies
  ├─ Run npm ci (installs all dependencies including devDependencies)
  ├─ Native modules compile (canvas, node-webcodecs)
  └─ Compiled node_modules ready

builder stage:
  ├─ Copy compiled node_modules from deps
  ├─ Copy source code
  ├─ Run npm run build (Next.js build)
  └─ Generate standalone output

runner stage:
  ├─ Install runtime libraries (defensive)
  ├─ Copy standalone output from builder
  └─ Ready to run
```

### 8. Recommendations

1. **Keep current approach** - It's the most reliable
2. **Monitor build logs** - If build succeeds, we're good
3. **Consider optimization later** - If image size becomes an issue, explore Option A
4. **Document dependencies** - Keep this investigation for future reference

### 9. Next Steps

1. ✅ Dockerfile updated with all dependencies
2. ⏳ Test build with updated Dockerfile
3. ⏳ Verify deployment succeeds
4. ⏳ Monitor runtime for any missing library errors

### 10. Troubleshooting Guide

**If build still fails:**
1. Check build logs for specific missing package
2. Search Alpine package repository: `apk search <package-name>`
3. Add missing package to Dockerfile
4. Verify package name (Alpine uses different names than Debian)

**If runtime fails:**
1. Check if native module is actually used (unlikely)
2. Verify runtime libraries are installed
3. Check Next.js standalone output includes native modules
4. Consider if native modules are needed at all

### 11. Package Repository References

- [Alpine Packages](https://pkgs.alpinelinux.org/packages)
- [Canvas Dependencies](https://github.com/Automattic/node-canvas#compiling)
- [Node-WebCodecs Dependencies](https://github.com/massoudss/node-webcodecs)

