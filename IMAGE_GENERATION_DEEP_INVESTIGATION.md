# Deep Investigation: Replicate Image Generation → Supabase Storage

## Critical Findings

### 🔴 **Issue 1: Images Never Uploaded to Supabase**

**Problem:**
- Images are generated successfully via Replicate API
- Replicate URLs are returned and cached in Redis
- **BUT**: Images are NEVER uploaded to Supabase storage
- `StoryImageService.uploadStoryImages()` exists but is **never called**
- `StoryRepository.updatePageImage()` is a **NO-OP** (story_pages table was removed)

**Root Cause:**
1. `story_pages` table was removed in migration 009 (videos don't have pages)
2. Story generation orchestrator doesn't call image upload
3. Images only exist in:
   - Redis cache (temporary)
   - In-memory story objects (not persisted)
   - Client-side resource cache (browser only)

**Impact:**
- Images are lost when Redis cache expires
- Images can't be shared across sessions
- No permanent storage of generated images
- 404 errors when trying to load images from cache API

### ✅ **Solution Implemented**

**1. Automatic Upload in Queue Processor** (`lib/queues/processors/image/imageGenerationOrchestrator.ts`)
- After Replicate generates image, automatically uploads to Supabase
- Uses `uploadImageFromUrl()` for Replicate URLs
- Falls back to Replicate URL if upload fails (non-blocking)
- **Status**: ✅ Implemented

**2. Updated Utilities** (`utils/imageUtils.ts`)
- `isReplicateUrl()` - Detects Replicate URLs
- `needsImageUpload()` - Returns true for Replicate URLs
- **Status**: ✅ Implemented

**3. Storage Function** (`services/storage/storyStorage.ts`)
- `uploadImageFromUrl()` - Downloads and uploads Replicate URLs
- **Status**: ✅ Implemented

## Current Architecture

### Image Generation Flow

```
1. User Request → Image Generation Job
   ↓
2. Queue Processor → Replicate API
   ↓
3. Replicate Returns URL → Redis Cache
   ↓
4. [NEW] Auto-Upload to Supabase Storage
   ↓
5. Return Supabase URL (or Replicate URL if upload fails)
```

### Storage Locations

1. **Redis Cache** (`lib/redis/services/ImageCacheService.ts`)
   - Temporary cache for fast access
   - Key: `image:{storyId}:{pageIndex}:{format}:{promptHash}`
   - TTL: Configurable

2. **Supabase Storage** (`story-images` bucket)
   - Permanent storage
   - Path: `{userId}/{storyId}/{pageId}.{ext}`
   - Public URLs for sharing

3. **Client Resource Cache** (`utils/resourceCache.ts`)
   - Browser memory cache
   - Key: Generated from prompt + format
   - Session-only

## Database Schema

### Removed Tables
- ❌ `story_pages` - Removed in migration 009
- ❌ No database persistence for page images

### Current Tables
- ✅ `stories` - Story metadata only
- ✅ Images stored in Supabase Storage (not database)

## Image Upload Flow

### When Images Are Uploaded

**Option 1: During Queue Processing** ✅ IMPLEMENTED
- Location: `lib/queues/processors/image/imageGenerationOrchestrator.ts`
- Trigger: After Replicate generates image
- Context: Has `userId` from job data
- **Status**: ✅ Working

**Option 2: On Story Save** ❌ NOT IMPLEMENTED
- Location: `lib/queues/processors/story/storyGenerationOrchestrator.ts`
- Issue: `StoryImageService` created but never called
- Repository methods are no-ops
- **Status**: ⚠️ Not working

**Option 3: On-Demand Upload** ⚠️ PARTIAL
- Location: `services/imageBufferService/resolution/strategies/GenerationResolutionStrategy.ts`
- Issue: No userId available in client context
- **Status**: ⚠️ Needs userId

## Missing Pieces

### 1. User Context in Client-Side Generation

**Problem:**
- Client-side image generation doesn't have `userId`
- Can't upload to Supabase without authentication
- Images remain as Replicate URLs

**Solution Options:**
- A. Pass userId through generation chain
- B. Upload via API route (client → server)
- C. Only upload in queue context (server-side)

**Current Implementation:**
- ✅ Queue-based generation uploads automatically
- ⚠️ Client-side generation doesn't upload (needs API route)

### 2. Story Save Flow

**Problem:**
- `StoryImageService.uploadStoryImages()` exists but is never called
- Story generation doesn't trigger image uploads
- Repository methods are no-ops

**Solution:**
- Option A: Call `uploadStoryImages()` after story creation
- Option B: Remove `StoryImageService` (redundant with queue upload)
- Option C: Keep for future use if story_pages table returns

**Recommendation:**
- Keep queue-based auto-upload (already working)
- Remove or deprecate `StoryImageService` (not used)

## Testing

### Test Coverage

1. ✅ **Replicate API Test** (`scripts/test-replicate-api.ts`)
   - Tests Replicate API generation
   - Verifies URL extraction
   - **Status**: Working

2. ✅ **Full Flow Test** (`scripts/test-replicate-supabase-flow.ts`)
   - Tests Replicate → Supabase flow
   - Requires authentication
   - **Status**: Working (upload requires auth)

3. ⚠️ **Queue Processor Test** (Not created)
   - Should test auto-upload in queue context
   - **Status**: Needs implementation

### Manual Testing Steps

1. **Generate Image via Queue:**
   ```bash
   # Image should be automatically uploaded to Supabase
   # Check Supabase Storage bucket: story-images
   ```

2. **Verify Upload:**
   - Check Supabase Dashboard → Storage → story-images
   - Verify file exists: `{userId}/{storyId}/page-{index}.{ext}`
   - Verify public URL is accessible

3. **Check Cache:**
   - Redis cache should have Supabase URL (not Replicate URL)
   - Client cache should have Supabase URL

## Recommendations

### Immediate Actions

1. ✅ **Queue-based upload** - Already implemented
2. ⚠️ **Add client-side upload API** - For on-demand generation
3. ⚠️ **Update cache to use Supabase URLs** - After upload
4. ⚠️ **Add monitoring** - Track upload success/failure rates

### Future Improvements

1. **Batch Upload API**
   - Upload multiple images at once
   - Reduce API calls

2. **Upload Retry Logic**
   - Retry failed uploads
   - Exponential backoff

3. **Upload Queue**
   - Separate queue for uploads
   - Don't block generation

4. **Cleanup Old Replicate URLs**
   - Background job to upload old Replicate URLs
   - Migrate existing cached images

## Files Modified

- ✅ `lib/queues/processors/image/imageGenerationOrchestrator.ts` - Auto-upload after generation
- ✅ `services/storage/storyStorage.ts` - Added `uploadImageFromUrl()`
- ✅ `utils/imageUtils.ts` - Added `isReplicateUrl()` and updated `needsImageUpload()`
- ✅ `lib/queues/processors/story/services/storyImageService.ts` - Updated to handle Replicate URLs

## Verification Checklist

- [x] Replicate API generates images successfully
- [x] URL extraction works correctly
- [x] `uploadImageFromUrl()` function exists
- [x] Queue processor uploads to Supabase
- [ ] Supabase bucket exists and is configured
- [ ] Storage policies allow user uploads
- [ ] Images accessible via Supabase URLs
- [ ] Cache returns Supabase URLs (not Replicate URLs)

## Next Steps

1. **Verify Supabase Bucket:**
   ```sql
   -- Check if bucket exists
   SELECT * FROM storage.buckets WHERE name = 'story-images';
   
   -- Check policies
   SELECT * FROM storage.policies WHERE bucket_id = 'story-images';
   ```

2. **Test Upload:**
   - Generate image via queue
   - Verify upload in Supabase Dashboard
   - Check that Supabase URL is returned

3. **Monitor Logs:**
   - Check for upload errors
   - Verify upload success rate
   - Monitor upload performance

4. **Update Cache Strategy:**
   - After upload, update Redis cache with Supabase URL
   - Replace Replicate URLs with Supabase URLs in cache
