# Simplified Audio Flow

This document explains the simplified audio storage flow that resolves errors and removes unnecessary complexity.

## Problem

The previous audio flow had these issues:
1. Audio was only stored in IndexedDB (client-side, temporary)
2. `audioId` stored IndexedDB keys instead of Supabase Storage URLs
3. Audio was lost when switching devices or clearing IndexedDB
4. Complex flow with multiple storage systems that didn't work together

## Solution

The audio flow has been simplified to:
1. **Store audio in Supabase Storage** (persistent, accessible across devices)
2. **Store Supabase Storage URL** in `audio_id` database column
3. **Use IndexedDB as cache** (optional, for faster local access)
4. **Automatic upload** from IndexedDB to Supabase when saving stories

## Flow

### 1. Audio Input
- User uploads audio file or provides text
- Audio is saved to IndexedDB for immediate use (client-side)

### 2. Story Generation
- Story is generated with `audioId` pointing to IndexedDB key
- Audio is available immediately for video generation

### 3. Story Saving
- When story is saved, audio is automatically uploaded to Supabase Storage
- `audioId` is updated to Supabase Storage URL
- Story is saved with the URL in database

### 4. Audio Loading
- `useAudioSync` hook checks if `audioId` is a URL
- If URL: loads directly from Supabase Storage
- If IndexedDB key: tries IndexedDB first, then Supabase (fallback)

## Usage

### Saving Story with Audio

**Option 1: Automatic (Recommended)**
```typescript
import { saveStoryWithAudio } from '@/app/create/utils/saveStoryWithAudio';

// Automatically uploads audio from IndexedDB to Supabase
const result = await saveStoryWithAudio(story, 'audio/mpeg');
```

**Option 2: Manual**
```typescript
import { uploadAudioFromIndexedDBToSupabase } from '@/app/create/utils/audioUploadUtils';
import { saveStoryAction } from '@/app/actions/stories';

// Upload audio first
const audioUrl = await uploadAudioFromIndexedDBToSupabase(
  story.audioId, // IndexedDB key
  storyId,
  'audio/mpeg'
);

// Update story with URL
const updatedStory = { ...story, audioId: audioUrl };
await saveStoryAction(updatedStory);
```

### Loading Audio

The `useAudioSync` hook automatically handles both cases:

```typescript
import { useAudioSync } from '@/hooks/useAudioSync';

// Works with both IndexedDB keys and Supabase URLs
const { audioUrl, audioRef } = useAudioSync(story, currentPageIndex, setCurrentPageIndex);
```

### Direct Upload to Supabase

If you have a File or Blob:

```typescript
import { uploadAudioAction, uploadAudioBlobAction } from '@/app/actions/stories';

// From File
const formData = new FormData();
formData.append('audio', audioFile);
const { audioUrl } = await uploadAudioAction(formData, storyId);

// From Blob (base64)
const { audioUrl } = await uploadAudioBlobAction(
  base64String,
  storyId,
  'audio/mpeg',
  'mp3'
);
```

## Key Functions

### Client-Side Utilities

- **`uploadAudioFromIndexedDBToSupabase`**: Uploads audio from IndexedDB to Supabase Storage
- **`saveStoryWithAudio`**: Saves story and automatically uploads audio if needed
- **`isAudioUrl`**: Checks if audioId is a URL or IndexedDB key

### Server Actions

- **`uploadAudioAction`**: Upload audio file to Supabase Storage
- **`uploadAudioBlobAction`**: Upload audio blob to Supabase Storage
- **`saveStoryAction`**: Save story (assumes audioId is already a URL)

### Storage Functions

- **`uploadAudio`**: Upload File to Supabase Storage (server-side)
- **`uploadAudioFromBlob`**: Upload Blob to Supabase Storage (server-side)
- **`getAudioUrl`**: Get audio URL from Supabase Storage (server-side)

## Migration

For existing stories with IndexedDB keys:

1. Check if `audioId` is a URL:
   ```typescript
   if (isAudioUrl(story.audioId)) {
     // Already a URL, no action needed
   } else {
     // Upload to Supabase
     const audioUrl = await uploadAudioFromIndexedDBToSupabase(
       story.audioId,
       story.id,
       'audio/mpeg'
     );
     // Update story with URL
   }
   ```

## Benefits

1. **Persistent Storage**: Audio survives device switches and IndexedDB clears
2. **Simpler Flow**: One clear path from input to storage
3. **Backward Compatible**: Still works with IndexedDB keys
4. **Automatic**: Upload happens automatically when saving stories
5. **Error Resistant**: Handles both URLs and IndexedDB keys gracefully

## Error Handling

All functions handle errors gracefully:
- If IndexedDB upload fails, story is saved with IndexedDB key (works locally)
- If Supabase upload fails, error is returned but doesn't break the flow
- `useAudioSync` falls back to IndexedDB if URL loading fails

## Future Improvements

- [ ] Automatic migration of existing IndexedDB keys to Supabase URLs
- [ ] Background sync of IndexedDB audio to Supabase
- [ ] Audio compression before upload
- [ ] Progress tracking for large uploads

