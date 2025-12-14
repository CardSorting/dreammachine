# Image Generation Prompt Storage Investigation

## Current State

### Problem
Image generation prompts are currently **not being saved to the database**. While prompts are used during the image generation process, they are only stored in:
- In-memory story objects (temporary)
- Job queue data (temporary)
- Redis cache keys (temporary, for deduplication)

### Why This Matters
1. **No audit trail**: Can't track what prompts were used for generated images
2. **No analytics**: Can't analyze prompt effectiveness or patterns
3. **No regeneration history**: Can't see if images were regenerated with different prompts
4. **Lost context**: If story is deleted or cache expires, prompt information is lost

## Current Architecture

### Image Generation Flow
```
1. Story Generation → Creates Story with pages (in-memory)
   - Each page has: imagePrompt, narration, slideTitle
   
2. Image Generation Job → Enqueued for each page
   - Job data includes: storyId, pageIndex, imagePrompt, styleModifier, format
   
3. Image Generation → Replicate API call
   - Final prompt = styleModifier + imagePrompt
   - Returns image URL
   
4. Storage → Image uploaded to Supabase Storage
   - URL stored in Redis cache
   - URL returned to client
   
5. ❌ Prompt NOT saved anywhere
```

### Database Schema
- ✅ `stories` table exists (stores story metadata)
- ❌ `story_pages` table was **removed** in migration 009 (videos don't have pages)
- ❌ No table exists for tracking image generation prompts

### Code Locations
- **Job Data**: `lib/queues/types.ts` - `ImageGenerationJobData` interface
- **Generation**: `lib/queues/processors/image/imageGenerationOrchestrator.ts`
- **Prompt Building**: `services/imageBufferService/core/ImageGenerationCore.ts` - `buildImagePrompt()`

## Solution Options

### Option A: Create `image_generations` Table (Recommended) ✅

**Pros:**
- Dedicated table for tracking all image generations
- Supports analytics and audit trail
- Can track multiple generations per page (regenerations)
- Independent of story lifecycle
- Can track prompt effectiveness over time

**Cons:**
- Additional table to maintain
- Requires migration

**Schema:**
```sql
CREATE TABLE public.image_generations (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  story_id UUID REFERENCES public.stories(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
  page_index INTEGER NOT NULL,
  image_prompt TEXT NOT NULL,              -- Original prompt from story page
  style_modifier TEXT,                     -- Style modifier applied
  final_prompt TEXT NOT NULL,              -- Final prompt sent to API (style + prompt)
  image_url TEXT NOT NULL,                 -- Generated image URL
  format TEXT NOT NULL CHECK (format IN ('square', 'portrait')),
  model TEXT DEFAULT 'prunaai/z-image-turbo', -- AI model used
  generation_time_ms INTEGER,             -- Time taken to generate
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);
```

**Indexes:**
- `idx_image_generations_story_id` on `(story_id, page_index)`
- `idx_image_generations_user_id` on `(user_id, created_at DESC)`
- `idx_image_generations_created_at` on `(created_at DESC)`

### Option B: Recreate `story_pages` Table

**Pros:**
- Matches existing code that references story_pages
- Simple structure

**Cons:**
- Conflicts with video-only approach (migration 009 removed it)
- Less flexible for tracking regenerations
- Would need to undo migration 009

### Option C: JSONB Column in `stories` Table

**Pros:**
- No new table
- Simple to implement

**Cons:**
- Less normalized
- Harder to query/analyze
- No foreign key constraints
- Can't track regenerations easily

## Recommended Implementation

### Step 1: Create Migration
Create `011_create_image_generations_table.sql` with:
- Table creation
- Indexes
- RLS policies
- Comments

### Step 2: Update Image Generation Orchestrator
Modify `lib/queues/processors/image/imageGenerationOrchestrator.ts` to:
- Save prompt data after successful generation
- Include timing information
- Handle errors gracefully (don't fail generation if save fails)

### Step 3: Create Repository
Create `lib/queues/processors/image/repositories/imageGenerationRepository.ts`:
- `saveImageGeneration()` method
- Type-safe database operations
- Error handling

### Step 4: Update Types
- Add TypeScript types for `image_generations` table
- Update `lib/supabase/types.ts` (via Supabase CLI)

## Data to Store

For each image generation, save:
1. **story_id** - Which story this image belongs to
2. **user_id** - Who generated it (for ownership/analytics)
3. **page_index** - Which page in the story
4. **image_prompt** - Original prompt from story page
5. **style_modifier** - Style modifier applied (if any)
6. **final_prompt** - Complete prompt sent to API
7. **image_url** - Generated image URL
8. **format** - 'square' or 'portrait'
9. **model** - AI model used (default: 'prunaai/z-image-turbo')
10. **generation_time_ms** - Time taken (optional, for performance tracking)
11. **created_at** - Timestamp

## Benefits

1. **Audit Trail**: Track all image generations
2. **Analytics**: Analyze prompt patterns and effectiveness
3. **Debugging**: See what prompts were used for problematic images
4. **Regeneration History**: Track if images were regenerated
5. **User Insights**: See which prompts/styles users prefer
6. **Cost Tracking**: Track API usage per user/story

## Migration Strategy

1. Create migration file
2. Test on development database
3. Deploy to production
4. Update code to save prompts (backward compatible - won't break existing flow)
5. Optionally backfill historical data (if needed)

## Next Steps

1. ✅ Create migration file
2. ✅ Create repository for saving prompts
3. ✅ Update image generation orchestrator
4. ✅ Test end-to-end flow
5. ✅ Update TypeScript types
