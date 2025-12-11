/**
 * Video Resource Registry
 * Manages all shared resources (replaces all singleton getters)
 * NO global state - registry manages instances with proper lifecycle
 */

import type { IVideoCacheService } from './interfaces/IVideoCache';
import type { IVideoRepository, IVeoVideoRepository } from './interfaces/IVideoRepository';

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
  private cache: IVideoCacheService | null = null;
  private videoRepository: IVideoRepository | null = null;
  private veoVideoRepository: IVeoVideoRepository | null = null;
  private veoClient: any | null = null;
  private veoVideoClient: any | null = null;
  private options: VideoResourceRegistryOptions;

  constructor(options: VideoResourceRegistryOptions = {}) {
    this.options = options;
  }

  /**
   * Get or create video cache instance
   */
  getVideoCache(): IVideoCacheService {
    if (!this.cache) {
      // Lazy import to avoid circular dependencies
      const { VideoCache } = require('../../services/veo/utils/videoCache');
      const ttlMs = this.options.cacheTtlMs ?? 
        (process.env.VEO_CACHE_TTL_MS ? parseInt(process.env.VEO_CACHE_TTL_MS, 10) : 24 * 60 * 60 * 1000);
      this.cache = new VideoCache(ttlMs);
    }
    // At this point, cache is guaranteed to be non-null
    return this.cache!;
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
   * Get or create Veo video repository instance
   * ⚠️ SERVER-ONLY: This method can only be used in server-side code.
   */
  getVeoVideoRepository(): IVeoVideoRepository {
    // Runtime guard: prevent usage in client-side code
    if (typeof window !== 'undefined') {
      throw new Error(
        'VeoVideoRepository cannot be used in client-side code. ' +
        'This method is server-only.'
      );
    }
    if (!this.veoVideoRepository) {
      // Use Function constructor to create a truly dynamic require
      // This prevents Turbopack from statically analyzing the import
      const requireRepo = new Function('return require("../../services/storage/repositories/veoVideoRepository")');
      const { VeoVideoRepository } = requireRepo();
      this.veoVideoRepository = new VeoVideoRepository(this.getVideoRepository());
    }
    // At this point, veoVideoRepository is guaranteed to be non-null
    return this.veoVideoRepository!;
  }

  /**
   * Get or create Veo client instance
   */
  getVeoClient(): any {
    if (!this.veoClient) {
      const { VeoClient } = require('../../services/veo/core/veoClient');
      this.veoClient = new VeoClient();
    }
    return this.veoClient;
  }

  /**
   * Get or create Veo video client instance
   */
  getVeoVideoClient(): any {
    if (!this.veoVideoClient) {
      const { VeoVideoClient } = require('../../lib/veo/client/veoVideoClient');
      this.veoVideoClient = new VeoVideoClient();
    }
    return this.veoVideoClient;
  }

  /**
   * Set video cache (for testing or custom implementations)
   */
  setVideoCache(cache: IVideoCacheService): void {
    this.cache = cache;
  }

  /**
   * Set video repository (for testing or custom implementations)
   */
  setVideoRepository(repository: IVideoRepository): void {
    this.videoRepository = repository;
  }

  /**
   * Set Veo video repository (for testing or custom implementations)
   */
  setVeoVideoRepository(repository: IVeoVideoRepository): void {
    this.veoVideoRepository = repository;
  }

  /**
   * Set Veo client (for testing or custom implementations)
   */
  setVeoClient(client: any): void {
    this.veoClient = client;
  }

  /**
   * Set Veo video client (for testing or custom implementations)
   */
  setVeoVideoClient(client: any): void {
    this.veoVideoClient = client;
  }

  /**
   * Clear all resources (for cleanup/testing)
   */
  clear(): void {
    this.cache = null;
    this.videoRepository = null;
    this.veoVideoRepository = null;
    this.veoClient = null;
    this.veoVideoClient = null;
  }
}
