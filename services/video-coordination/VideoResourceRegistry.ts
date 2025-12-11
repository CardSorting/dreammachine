/**
 * Video Resource Registry
 * Manages all shared resources (replaces all singleton getters)
 * NO global state - registry manages instances with proper lifecycle
 */

import type { IVideoRepository } from './interfaces/IVideoRepository';

/**
 * Registry options
 */
export interface VideoResourceRegistryOptions {
  cacheTtlMs?: number;
}

/**
 * Video resource registry
 * Centralized resource management replacing all singleton patterns
 */
export class VideoResourceRegistry {
  private videoRepository: IVideoRepository | null = null;
  private options: VideoResourceRegistryOptions;

  constructor(options: VideoResourceRegistryOptions = {}) {
    this.options = options;
  }

  /**
   * Get or create video repository instance
   * ⚠️ SERVER-ONLY: This method can only be used in server-side code.
   */
  getVideoRepository(): IVideoRepository {
    // Runtime guard: prevent usage in client-side code
    if (typeof window !== 'undefined') {
      throw new Error(
        'VideoRepository cannot be used in client-side code. ' +
        'This method is server-only.'
      );
    }
    if (!this.videoRepository) {
      // Use Function constructor to create a truly dynamic require
      // This prevents Turbopack from statically analyzing the import
      const requireRepo = new Function('return require("../../services/storage/repositories/videoRepository")');
      const { VideoRepository } = requireRepo();
      this.videoRepository = new VideoRepository();
    }
    // At this point, videoRepository is guaranteed to be non-null
    return this.videoRepository!;
  }


  /**
   * Set video repository (for testing or custom implementations)
   */
  setVideoRepository(repository: IVideoRepository): void {
    this.videoRepository = repository;
  }

  /**
   * Clear all resources (for cleanup/testing)
   */
  clear(): void {
    this.videoRepository = null;
  }
}
