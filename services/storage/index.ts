/**
 * Storage Module
 * Unified storage operations for the application
 * 
 * @module services/storage
 */

// Core utilities and repositories must be imported directly:
// - Core: import { ... } from './core/...'
// - Repositories: import { ... } from './repositories/AudioRepository', './repositories/ImageRepository', etc.

// Story storage API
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

// Video storage and avatar storage must be imported directly:
// - Video: import { ... } from './videoStorage'
// - Avatar: import { ... } from './avatarStorage'
