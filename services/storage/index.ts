/**
 * Storage Module
 * Unified storage operations for the application
 * 
 * @module services/storage
 */

// Core utilities (for advanced usage)
export * from './core';

// Repositories (preferred API)
export * from './repositories';

// Backward-compatible API
export {
  uploadAudio,
  uploadAudioFromBlob,
  uploadImage,
  uploadImageFromUrl,
  getAudioUrl,
  getImageUrl,
  deleteAudio,
  deleteImage,
  deleteStoryFiles,
} from './storyStorage';

// Re-export video storage
export * from './videoStorage';

// Re-export avatar storage
export * from './avatarStorage';
