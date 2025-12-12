# Audio Storage Flow Improvements

This document outlines the improvements made to the audio storage flow in the application.

## Overview

The audio storage system has been significantly improved with better error handling, retry logic, performance optimizations, and additional utility functions.

## Key Improvements

### 1. Fixed File Path Construction
- **Issue**: File paths incorrectly included the bucket name twice
- **Fix**: Removed duplicate bucket name from file path construction
- **Files**: `services/storage/storyStorage.ts`, `services/storage/videoStorage.ts`

### 2. Added Retry Logic with Exponential Backoff
- **Feature**: Automatic retry for transient upload failures
- **Configuration**:
  - Max retries: 3
  - Initial delay: 1 second
  - Exponential backoff: delay * 2^attempt
  - Retryable status codes: 408, 429, 500, 502, 503, 504
- **Benefits**: More resilient uploads, handles network issues gracefully

### 3. Enhanced `uploadAudio` Function
- **New Options**:
  - `upsert`: Control whether to overwrite existing files (default: `true`)
  - `contentType`: Override content type
  - `fileExtension`: Override file extension
- **Improvements**:
  - Better error handling for existing files
  - Returns existing URL if file exists and upsert is false
  - Improved validation

### 4. Added `uploadAudioFromBlob` Function
- **Purpose**: Upload audio directly from Blob objects (not just File)
- **Use Cases**: 
  - Uploading audio generated programmatically
  - Uploading audio from IndexedDB
  - Uploading audio from other sources
- **Options**: Same as `uploadAudio` (upsert, contentType, fileExtension)

### 5. Optimized `getAudioUrl` Function
- **Before**: Used inefficient `list()` with search
- **After**: 
  - Tries direct path first (more efficient)
  - Falls back to listing only if needed
  - Supports specific file extension lookup
  - Tries common extensions in order of preference
- **Performance**: Significantly faster for most cases

### 6. Improved Cache Control
- **Before**: 3600 seconds (1 hour)
- **After**: 31536000 seconds (1 year)
- **Rationale**: Audio files rarely change, longer cache improves performance

### 7. Enhanced IndexedDB Storage Service
- **New Functions**:
  - `hasAudio(id)`: Check if audio exists
  - `getAllAudioIds()`: Get all stored audio IDs
  - `clearAllAudio()`: Clear all stored audio
  - `getTotalAudioSize()`: Get total size of all stored audio
- **Improvements**:
  - Better error handling
  - Input validation
  - IndexedDB availability check
  - More descriptive error messages

### 8. Added Server Actions
- **`uploadAudioAction`**: Upload audio file from FormData
- **`uploadAudioBlobAction`**: Upload audio from base64-encoded blob
- **Location**: `app/actions/stories.ts`
- **Benefits**: Easy client-side integration

## Usage Examples

### Upload Audio File
```typescript
import { uploadAudio } from '@/services/storage/storyStorage';

const audioUrl = await uploadAudio(file, storyId, userId, {
  upsert: true, // Overwrite if exists
  contentType: 'audio/mpeg',
  fileExtension: 'mp3'
});
```

### Upload Audio from Blob
```typescript
import { uploadAudioFromBlob } from '@/services/storage/storyStorage';

const audioUrl = await uploadAudioFromBlob(blob, storyId, userId, {
  upsert: true,
  contentType: 'audio/wav',
  fileExtension: 'wav'
});
```

### Get Audio URL
```typescript
import { getAudioUrl } from '@/services/storage/storyStorage';

// Try specific extension first
const audioUrl = await getAudioUrl(userId, storyId, {
  fileExtension: 'mp3'
});

// Or let it try common extensions automatically
const audioUrl = await getAudioUrl(userId, storyId);
```

### Use Server Actions
```typescript
import { uploadAudioAction, uploadAudioBlobAction } from '@/app/actions/stories';

// From FormData
const formData = new FormData();
formData.append('audio', audioFile);
const { audioUrl, error } = await uploadAudioAction(formData, storyId);

// From base64 blob
const { audioUrl, error } = await uploadAudioBlobAction(
  base64String,
  storyId,
  'audio/mpeg',
  'mp3'
);
```

### IndexedDB Utilities
```typescript
import { 
  hasAudio, 
  getAllAudioIds, 
  getTotalAudioSize,
  clearAllAudio 
} from '@/services/storageService';

// Check if audio exists
const exists = await hasAudio(audioId);

// Get all audio IDs
const ids = await getAllAudioIds();

// Get total storage used
const totalSize = await getTotalAudioSize();
console.log(`Total audio storage: ${(totalSize / 1024 / 1024).toFixed(2)} MB`);

// Clear all audio (use with caution)
await clearAllAudio();
```

## Error Handling

All functions now provide:
- Specific error messages
- Proper error types (`StorageError`, `ValidationError`)
- Retry logic for transient failures
- Graceful handling of edge cases

## Performance Improvements

1. **Faster URL retrieval**: Direct path lookup instead of listing
2. **Better caching**: 1-year cache control for audio files
3. **Retry logic**: Reduces failed uploads due to transient issues
4. **Optimized queries**: Tries most common paths first

## Backward Compatibility

All changes are backward compatible:
- Default parameters maintain existing behavior
- Existing function signatures unchanged (new optional parameters added)
- No breaking changes to API

## Testing Recommendations

1. Test upload with various file sizes
2. Test retry logic with network interruptions
3. Test upsert behavior (true/false)
4. Test getAudioUrl with different file extensions
5. Test IndexedDB utilities with various scenarios
6. Test server actions from client components

## Future Enhancements

Potential future improvements:
- [ ] Upload progress tracking
- [ ] Audio compression before upload
- [ ] Automatic cleanup of old IndexedDB entries
- [ ] Batch upload support
- [ ] Audio format conversion
- [ ] CDN integration for better performance

