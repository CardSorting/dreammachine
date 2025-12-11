# Image Generation Flow Investigation

## Quick Summary

**How images are generated:**
1. **Initial creation**: Stories are created with image **prompts only** (no images)
2. **On-demand generation**: Images are generated when:
   - User views a story page (client-side, square format)
   - Images are loaded for video export (portrait format, if not disabled)
3. **Generation uses**: Replicate API (`prunaai/z-image-turbo` model) - faster than previous Gemini implementation

**Why generation was disabled during video export (OLD - with Gemini):**
- **Performance**: 100 pages × 20s = 33+ minutes (too slow)
- **Timeouts**: Export has 30s initialization timeout
- **Complexity**: Managing 100+ concurrent API calls, abort signals, and error handling is complex

**Current status (with Replicate):**
- **Performance**: 100 pages × 1s = ~10-20 seconds with batching (fast enough!)
- **Timeouts**: 45s timeout provides sufficient margin
- **Solution**: Generation is now **ENABLED** during video export with optimized batching

**Key location**: `services/videoResourceCoordinator.ts:80` - `disableGeneration = false` (generation enabled)

## Overview

This document explains how images are generated in the Storybook Weaver application and why image generation is disabled during video export.

## Image Generation Flow

### 1. **Initial Story Creation** (Server-side)

When a story is first created, images are **NOT automatically generated**. The story generation process only creates:
- Story structure (pages, text, image prompts)
- Image prompts for each page

**Location**: `lib/queues/processors/story/storyGenerationOrchestrator.ts`

The story structure is generated using Gemini API (`generateStoryStructure`), which returns a story with:
- Page text content
- Image prompts for each page
- **No actual image data** (only prompts)

### 2. **On-Demand Image Generation** (Client-side)

Images are generated on-demand in two scenarios:

#### A. **When Viewing Story Pages** (UI)
- **Component**: `components/AsyncPageIllustration.tsx`
- **Trigger**: When a user views a story page that doesn't have an image
- **Method**: Uses React Suspense with `readResource` cache
- **API Call**: `generatePageImage()` from `services/geminiService.ts`
- **Format**: Square (1:1) aspect ratio
- **Model**: Replicate `prunaai/z-image-turbo`

```typescript
// From AsyncPageIllustration.tsx
const fetcher = async () => {
  if (cachedData) return cachedData;
  return await generatePageImage(imagePrompt, styleModifier);
};
```

#### B. **When Loading Images for Video Export** (Background)
- **Service**: `services/imageBufferService/ImageSourceResolver.ts`
- **Trigger**: When `ImageBufferService.getImage()` is called without `disableGeneration=true`
- **Method**: On-demand generation with timeout (20 seconds)
- **Formats**: 
  - Portrait (9:16) for video export (preferred)
  - Square (1:1) as fallback
- **API Calls**: 
  - `generatePageImagePortrait()` for portrait format (uses Replicate)
  - `generatePageImage()` for square format (uses Replicate)

### 3. **Image Resolution Strategy**

The `ImageSourceResolver` follows this priority order:

1. **Page Data** (from story object)
   - Check `page.imageDataPortrait` (if portrait preferred)
   - Fallback to `page.imageData` (square)
   
2. **Memory Cache** (in-browser cache)
   - Check cache for preferred format
   - Fallback to square if portrait not found
   
3. **On-Demand Generation** (if not disabled)
   - Generate using Gemini API
   - Cache the result
   - Update story object with generated data

**Location**: `services/imageBufferService/ImageSourceResolver.ts:39-159`

## Why Generation is Disabled During Video Export

### The Problem

During video export initialization, the system needs to load **all images** for all pages upfront. If image generation were enabled:

1. **Performance Issues**:
   - Each image generation takes ~20 seconds (Gemini API call)
   - For a 100-page story: 100 × 20s = **2000 seconds (33+ minutes)**
   - This would make video export initialization extremely slow

2. **Timeout Risks**:
   - Video export has a 30-second timeout for initialization
   - Multiple concurrent API calls could cause browser timeouts
   - Abort signals become complex with many pending requests

3. **Resource Constraints**:
   - Multiple concurrent Gemini API calls could hit rate limits
   - Browser memory issues with many pending promises
   - Network bandwidth saturation

### The Solution

**Image generation is disabled during video export initialization**:

```typescript
// From videoResourceCoordinator.ts:80
imageBuffer.getImage(i, signal, true).catch(() => null), // disableGeneration = true
```

**Location**: `services/videoResourceCoordinator.ts:77-80`

When `disableGeneration=true`:
- `ImageSourceResolver.resolve()` skips the generation step
- Returns `null` if image not found in page data or cache
- Logs debug message: `"Image not found in cache/page data, generation disabled during video export"`

**Location**: `services/imageBufferService/ImageSourceResolver.ts:104-111`

### Expected Behavior

For video export to work properly, images should be:
1. **Already generated** during story viewing (client-side)
2. **Stored in the story object** (`page.imageData` or `page.imageDataPortrait`)
3. **Uploaded to storage** and converted to URLs (via `StoryImageService`)

If images are missing:
- Video export will continue with available images
- Missing images will result in blank frames
- Warning logged: `"Video initialization: X/Y images loaded successfully"`

**Location**: `services/videoResourceCoordinator.ts:124-137`

## Image Generation API

### Functions

1. **`generatePageImage(imagePrompt, styleModifier, aspectRatio)`**
   - Generates square (1:1) or portrait (9:16) images
   - Uses Replicate `prunaai/z-image-turbo` model
   - Returns base64-encoded image data (converted from URL)
   - **Location**: `services/geminiService.ts:234-307`

2. **`generatePageImagePortrait(imagePrompt, styleModifier)`**
   - Wrapper for portrait format (9:16)
   - Calls `generatePageImage()` with `aspectRatio: "9:16"`
   - **Location**: `services/geminiService.ts:316-320`

### Configuration

- **Model**: `prunaai/z-image-turbo` (Replicate)
- **Image Dimensions**: 
  - Square: 1024x1024
  - Portrait: 576x1024 (9:16 ratio)
- **Output Format**: JPG
- **Quality**: 80 (0-100 scale)
- **Inference Steps**: 8 (Turbo model)
- **Guidance Scale**: 0 (required for Turbo models)
- **Style**: Applied via `styleModifier` from style registry
- **Environment Variable**: `NEXT_PUBLIC_REPLICATE_API_TOKEN` (or `REPLICATE_API_TOKEN`)

## Image Storage Flow

1. **Generation** → Base64 data in memory
2. **Caching** → Stored in browser memory cache (`resourceCache`)
3. **Story Update** → Added to `page.imageData` or `page.imageDataPortrait`
4. **Upload** → Uploaded to Supabase Storage (via `uploadImage()`)
5. **Database Update** → URL stored in database
6. **Story Object Update** → `page.imageData` replaced with URL

**Location**: 
- Upload: `services/storage/storyStorage.ts:118-123`
- Service: `lib/queues/processors/story/services/storyImageService.ts`

## Key Files

### Image Generation
- `services/geminiService.ts` - Gemini API integration
- `components/AsyncPageIllustration.tsx` - Client-side generation (UI)

### Image Loading & Caching
- `services/imageBufferService/ImageBufferService.ts` - Main service
- `services/imageBufferService/ImageSourceResolver.ts` - Resolution logic
- `services/imageBufferService/ImageLoader.ts` - HTMLImageElement creation
- `services/imageBufferService/ImageCacheManager.ts` - Memory cache

### Video Export
- `services/videoResourceCoordinator.ts` - Pre-initializes images (generation disabled)
- `services/video-export/orchestration/VideoExportOrchestrator.ts` - Export orchestration
- `services/video-export/video/VideoRenderingService.ts` - Frame rendering

### Storage & Upload
- `services/storage/storyStorage.ts` - Image upload to Supabase
- `lib/queues/processors/story/services/storyImageService.ts` - Image upload service

## Recommendations

1. **Pre-generate images before export**: Ensure all images are generated and uploaded before video export
2. **Generate portrait images**: For video export, ensure `imageDataPortrait` is populated
3. **Monitor missing images**: Check logs for "Video initialization: X/Y images loaded" warnings
4. **Consider background generation**: Could implement a background job to pre-generate all images after story creation

## Complexity Notes

The complexity mentioned in the codebase likely refers to:
- Managing concurrent API calls during export
- Handling timeouts and abort signals for many images
- Memory management with 100+ images
- Race conditions between generation and export
- Error handling when some images fail to generate

By disabling generation during export, the system assumes images are already available, simplifying the export process significantly.
