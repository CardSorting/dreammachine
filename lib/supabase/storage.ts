/**
 * @deprecated This file is deprecated. Use services/storage/storyStorage.ts instead.
 * This file is kept for backward compatibility and will be removed in a future version.
 * 
 * All storage operations should now use the server-side storage service:
 * import { uploadAudio, uploadImage, ... } from '@/services/storage/storyStorage';
 */

// Re-export from the new location for backward compatibility
export {
  uploadAudio,
  uploadImage,
  getAudioUrl,
  deleteAudio,
  deleteImage,
  deleteStoryFiles,
  getImageUrl,
} from '@/services/storage/storyStorage';

