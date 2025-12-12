# Replicate API → Supabase Storage Integration

## Overview

This document describes the integration between Replicate image generation and Supabase storage, ensuring generated images are properly uploaded to Supabase buckets.

## Current Status

✅ **Replicate API Integration**: Working
- Image generation via `prunaai/z-image-turbo` model
- URL extraction from Replicate output
- Rate limiting and error handling

✅ **Supabase Storage Function**: Created
- `uploadImageFromUrl()` function added to upload Replicate URLs to Supabase
- Downloads image from Replicate URL
- Uploads to `story-images` bucket
- Returns Supabase public URL

⚠️ **Integration Flow**: Needs verification
- Images are generated as Replicate URLs
- Upload to Supabase should happen automatically when story is saved
- Currently relies on `StoryImageService` which checks for base64 data

## Architecture

### Image Generation Flow

1. **Generate with Replicate**
   ```typescript
   const imageUrl = await generateImageWithReplicate({
     imagePrompt: '...',
     styleModifier: '...',
     format: 'square' | 'portrait',
     storyId: '...',
     pageIndex: 0,
   });
   // Returns: 'https://replicate.delivery/.../image.jpeg'
   ```

2. **Upload to Supabase** (when story is saved)
   ```typescript
   const supabaseUrl = await uploadImageFromUrl(
     imageUrl,      // Replicate URL
     storyId,
     pageId,
     userId
   );
   // Returns: 'https://[project].supabase.co/storage/v1/object/public/story-images/...'
   ```

### Storage Functions

#### `uploadImageFromUrl(imageUrl, storyId, pageId, userId)`
- Downloads image from Replicate URL
- Validates file size and type
- Uploads to Supabase `story-images` bucket
- Returns Supabase public URL
- **Location**: `services/storage/storyStorage.ts:119-202`

#### `uploadImage(base64Data, storyId, pageId, userId)`
- Uploads base64 image data
- Used for images already in base64 format
- **Location**: `services/storage/storyStorage.ts:220-294`

## Supabase Bucket Setup

### Required Bucket: `story-images`

1. **Create bucket** in Supabase Dashboard:
   - Go to Storage → Create bucket
   - Name: `story-images`
   - Public: Yes (for public URLs)

2. **Storage Policies** (RLS):
   ```sql
   -- Allow authenticated users to upload
   CREATE POLICY "Users can upload their own images"
   ON storage.objects FOR INSERT
   TO authenticated
   WITH CHECK (bucket_id = 'story-images' AND (storage.foldername(name))[1] = auth.uid()::text);

   -- Allow public read access
   CREATE POLICY "Public read access"
   ON storage.objects FOR SELECT
   TO public
   USING (bucket_id = 'story-images');
   ```

3. **Folder Structure**:
   ```
   story-images/
   └── {userId}/
       └── {storyId}/
           └── {pageId}.{ext}
   ```

## Testing

### Test Scripts

1. **Replicate API Test**:
   ```bash
   npm run test:replicate:script
   ```
   - Tests Replicate API generation
   - Verifies URL extraction
   - Checks image accessibility

2. **Full Flow Test**:
   ```bash
   npm run test:replicate:supabase
   ```
   - Tests Replicate → Supabase flow
   - Requires Supabase credentials
   - Tests upload function (may fail without auth)

### Manual Testing

1. **Generate Image**:
   ```typescript
   const url = await generateImageWithReplicate({
     imagePrompt: 'A test image',
     format: 'square',
   });
   ```

2. **Upload to Supabase** (with authentication):
   ```typescript
   const supabaseUrl = await uploadImageFromUrl(
     url,
     'test-story-id',
     'test-page-0',
     'user-id'
   );
   ```

## Integration Points

### Story Creation Flow

When a story is created with images:

1. **Story Generation** (`lib/queues/processors/story/`)
   - Generates story structure with image prompts
   - Images are NOT generated at this stage

2. **Image Generation** (on-demand)
   - Images generated when story is viewed/exported
   - Uses Replicate API
   - Returns Replicate URLs

3. **Image Upload** (`lib/queues/processors/story/services/storyImageService.ts`)
   - Currently checks `needsImageUpload()` which only returns true for base64
   - **Issue**: Replicate URLs won't trigger upload automatically

### Solution Options

**Option 1: Always Upload Replicate URLs**
- Modify `StoryImageService` to upload Replicate URLs
- Update `needsImageUpload()` to check for Replicate URLs

**Option 2: Upload During Generation**
- Add option to `generateImageWithReplicate()` to auto-upload
- Requires storyId, pageId, userId at generation time

**Option 3: Upload on Story Save**
- Check for Replicate URLs when story is saved
- Upload all Replicate URLs to Supabase
- Replace URLs in story object

## Configuration

### Environment Variables

Required:
- `NEXT_PUBLIC_REPLICATE_API_TOKEN` - Replicate API token
- `NEXT_PUBLIC_SUPABASE_URL` - Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` - Supabase anon key

### Storage Configuration

Bucket name: `story-images` (defined in `lib/supabase/config.ts`)

## Next Steps

1. ✅ Verify Supabase bucket exists and is configured
2. ✅ Test upload function with authenticated user
3. ⚠️ Update `StoryImageService` to handle Replicate URLs
4. ⚠️ Update `needsImageUpload()` utility
5. ⚠️ Test full flow: Generate → Upload → Display

## Files Modified

- `services/storage/storyStorage.ts` - Added `uploadImageFromUrl()` function
- `scripts/test-replicate-api.ts` - Replicate API test
- `scripts/test-replicate-supabase-flow.ts` - Full flow test
- `tests/replicate-api.test.ts` - Vitest test suite

## Troubleshooting

### Upload Fails with "Unauthorized"
- Check user authentication
- Verify storage policies allow user uploads
- Ensure userId matches authenticated user

### Upload Fails with "Bucket not found"
- Verify `story-images` bucket exists
- Check bucket name in `lib/supabase/config.ts`
- Ensure bucket is public or policies allow access

### Images Not Uploading Automatically
- Check `StoryImageService.uploadStoryImages()`
- Verify `needsImageUpload()` logic
- Ensure Replicate URLs are detected
