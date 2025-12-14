/**
 * Storage Repositories Module Exports
 * 
 * @module services/storage/repositories
 */

// Audio Repository
export {
  AudioRepository,
  getAudioRepository,
  type IAudioRepository,
} from './AudioRepository';

// Image Repository
export {
  ImageRepository,
  getImageRepository,
  type IImageRepository,
} from './ImageRepository';

// Story Storage Repository (composite)
export {
  StoryStorageRepository,
  getStoryStorageRepository,
  type IStoryStorageRepository,
  type StoryFilesDeleteResult,
} from './StoryStorageRepository';

// Re-export video repository if it exists
export * from './videoRepository';
